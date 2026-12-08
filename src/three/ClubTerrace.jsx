import { Component, Suspense, useEffect, useRef, useState } from "react"
import { audio } from "../audio/manager"
import { Canvas, useFrame } from "@react-three/fiber"
import { useTexture } from "@react-three/drei"
import { DoubleSide, SRGBColorSpace } from "three"
import ArchiveHud, { ArchiveEnlarge } from "../components/ArchiveHud"
import Fanzine from "../components/Fanzine"
import { fanzineFor } from "../data/fanzines"
import { wordsFor } from "../data/words"
import TifoStand from "./TifoStand"

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
const GAP = 4.6
const CAMERA_Z = 6.4
const PASS_Z = CAMERA_Z - 3.4
const DRIFT = 1.65

function fieldDepth(total) {
  return Math.max(total, 1) * GAP
}

function measure(image, index) {
  const aspect = image.width / image.height || 1.4
  const portrait = aspect < 0.92
  if (portrait) {
    const height = 2.15 + (index % 3) * 0.32
    return { width: height * aspect, height, portrait }
  }
  let width = 1.75 + (index % 5) * 0.42
  let height = width / aspect
  if (height > 2.05) {
    height = 2.05
    width = height * aspect
  }
  return { width, height, portrait }
}

function place(index, total, portrait) {
  const turn = index * 2.399963
  const ring = 0.62 + (index % 5) * 0.46
  const z = PASS_Z - 0.85 - (portrait ? 0 : 0.7) - (index / Math.max(total, 1)) * fieldDepth(total)
  return {
    position: [Math.cos(turn) * ring, Math.sin(turn) * ring * 0.52, z],
    rotation: [((index % 5) - 2) * 0.02, Math.sin(turn) * 0.16, ((index % 7) - 3) * 0.012],
  }
}

function useFieldDrag(group, enabled) {
  const drag = useRef({ moved: false, active: false })

  useEffect(() => {
    if (!enabled) return undefined
    const state = { originX: 0, originY: 0, lastX: 0, lastY: 0 }
    function down(event) {
      if (event.button !== 0) return
      if (event.target.closest?.("button, a, .archive-note")) return
      drag.current.active = true
      drag.current.moved = false
      state.originX = event.clientX
      state.originY = event.clientY
      state.lastX = event.clientX
      state.lastY = event.clientY
    }
    function move(event) {
      if (!drag.current.active || !group.current) return
      if (Math.hypot(event.clientX - state.originX, event.clientY - state.originY) < 8) return
      drag.current.moved = true
      const dx = event.clientX - state.lastX
      const dy = event.clientY - state.lastY
      state.lastX = event.clientX
      state.lastY = event.clientY
      const node = group.current
      node.position.x = Math.min(2.4, Math.max(-2.4, node.position.x + dx * 0.008))
      node.position.y = Math.min(1.5, Math.max(-1.5, node.position.y - dy * 0.008))
      document.body.style.cursor = "grabbing"
    }
    function up() {
      drag.current.active = false
      if (document.body.style.cursor === "grabbing") document.body.style.cursor = ""
    }
    window.addEventListener("pointerdown", down)
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", up)
    return () => {
      window.removeEventListener("pointerdown", down)
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
    }
  }, [enabled, group])

  return drag
}

function Flight({ paused }) {
  const pointer = useRef({ x: 0, y: 0 })

  useEffect(() => {
    function onMove(event) {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener("pointermove", onMove)
    return () => window.removeEventListener("pointermove", onMove)
  }, [])

  const placed = useRef(false)

  useFrame((state) => {
    const camera = state.camera
    if (!placed.current) {
      camera.position.set(0, 0.08, CAMERA_Z)
      placed.current = true
    }
    const ease = reduceMotion ? 1 : 0.07
    const aimX = pointer.current.x * 1.85
    const aimY = 0.08 - pointer.current.y * 0.95
    camera.position.x += (aimX - camera.position.x) * ease
    camera.position.y += (aimY - camera.position.y) * ease
    camera.lookAt(
      camera.position.x + pointer.current.x * 2.6,
      camera.position.y - pointer.current.y * 1.15,
      camera.position.z - 9,
    )
    camera.rotation.z = -pointer.current.x * 0.045
    camera.userData.paused = paused
  })

  return null
}

function PhotoField({ images, paused, onSelect, onOpen, onHover }) {
  const group = useRef(null)
  const nearest = useRef(-1)
  const drag = useFieldDrag(group, !paused)
  const loaded = useTexture(images.map((image) => image.src))
  const textures = Array.isArray(loaded) ? loaded : [loaded]
  textures.forEach((texture) => {
    texture.colorSpace = SRGBColorSpace
  })

  useFrame((state, delta) => {
    const root = group.current
    if (!root) return
    const step = paused || reduceMotion || drag.current.active ? 0 : delta * DRIFT
    const depth = fieldDepth(root.children.length)
    let best = Infinity
    let bestIndex = -1
    root.children.forEach((mesh) => {
      mesh.position.z += step
      if (mesh.position.z > PASS_Z) mesh.position.z -= depth
      const distance = state.camera.position.z - mesh.position.z
      if (distance > 3.2 && distance < best) {
        best = distance
        bestIndex = mesh.userData.imageIndex
      }
    })
    if (bestIndex >= 0 && bestIndex !== nearest.current) {
      nearest.current = bestIndex
      onSelect(bestIndex)
    }
  })

  const total = images.length

  return (
    <group ref={group}>
      {images.map((image, index) => {
        const size = measure(image, index)
        const { width, height } = size
        const spot = place(index, total, size.portrait)
        return (
          <mesh
            key={image.id}
            rotation={spot.rotation}
            ref={(mesh) => {
              if (!mesh || mesh.userData.placed) return
              mesh.position.set(spot.position[0], spot.position[1], spot.position[2])
              mesh.userData.placed = true
              mesh.userData.imageIndex = index
            }}
            onClick={(event) => {
              event.stopPropagation()
              onSelect(index)
              if (!drag.current.moved) onOpen()
            }}
            onPointerOver={(event) => {
              event.stopPropagation()
              document.body.style.cursor = "pointer"
              onSelect(index)
            }}
            onPointerMove={(event) => {
              onHover({
                title: image.title,
                year: image.captureYear,
                x: event.nativeEvent.clientX,
                y: event.nativeEvent.clientY,
              })
            }}
            onPointerOut={() => {
              document.body.style.cursor = ""
              onHover(null)
            }}
          >
            <planeGeometry args={[width, height]} />
            <meshBasicMaterial map={textures[index]} toneMapped={false} side={DoubleSide} />
          </mesh>
        )
      })}
    </group>
  )
}

class SpaceGuard extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return null
    return this.props.children
  }
}

export default function ClubTerrace({ club, archive, history, seasonRow, seasonLabel, onBack, onAbout, onTable }) {
  const images = archive?.images ?? []
  const word = wordsFor(club?.id)
  const fanzine = fanzineFor(club?.id)
  const [phase, setPhase] = useState(reduceMotion ? "archive" : "tifo")
  const [tifoReady, setTifoReady] = useState(false)
  const [index, setIndex] = useState(0)
  const [enlarged, setEnlarged] = useState(false)
  const [hover, setHover] = useState(null)
  const count = images.length
  const current = images[index] ?? null
  const opened = useRef(false)

  function openFanzine() {
    if (opened.current) return
    opened.current = true
    audio.cheer()
    setPhase("archive")
  }

  useEffect(() => {
    return () => {
      document.body.style.cursor = ""
    }
  }, [])

  useEffect(() => {
    audio.setScene(phase === "tifo" ? "tifo" : "fanzine")
  }, [phase])

  useEffect(() => {
    if (!fanzine || phase !== "archive") return undefined
    const app = document.querySelector(".app")
    app?.setAttribute("data-poster", "on")
    return () => app?.removeAttribute("data-poster")
  }, [fanzine, phase])

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Enter" && phase === "tifo" && tifoReady) {
        event.preventDefault()
        openFanzine()
        return
      }
      if (event.key === "Escape") {
        if (enlarged) {
          audio.play("paperRustle", { gain: 0.12, throttle: 300, key: "photo-down" })
          setEnlarged(false)
        } else {
          if (phase === "archive") {
            audio.play("paperRustle", { gain: 0.16, throttle: 400, key: "zine-close" })
          }
          onBack()
        }
        return
      }
      if (fanzine || enlarged || count < 2) return
      if (event.key === "ArrowRight") setIndex((value) => (value + 1) % count)
      if (event.key === "ArrowLeft") setIndex((value) => (value - 1 + count) % count)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [count, enlarged, fanzine, onBack, phase, tifoReady])

  const lines = word.board?.length ? word.board : [word.text]
  const backdrop = fanzine?.backdrop ? `${import.meta.env.BASE_URL}${fanzine.backdrop}` : ""

  return (
    <section className={enlarged ? "terrace is-enlarged" : "terrace"} data-phase={phase}>
      {phase === "tifo" && backdrop ? <img className="tifo-backdrop" src={backdrop} alt="" /> : null}
      {phase === "archive" && fanzine ? null : (
        <SpaceGuard>
          <Canvas
            camera={{ position: phase === "tifo" ? [2.1, 1.65, 13] : [0, 0.08, CAMERA_Z], fov: 58 }}
            dpr={[1, 1.5]}
            gl={{ alpha: true }}
            onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
          >
            {phase === "tifo" ? null : (
              <>
                <color attach="background" args={["#07080b"]} />
                <fog attach="fog" args={["#07080b", 7, 24]} />
              </>
            )}
            {phase === "tifo" ? (
              <TifoStand
                lines={lines}
                accent={fanzine?.ground || "#e10600"}
                onReady={() => setTifoReady(true)}
                onDone={openFanzine}
              />
            ) : (
              <>
                <Flight paused={enlarged} />
                {count > 0 && (
                  <Suspense fallback={null}>
                    <PhotoField
                      images={images}
                      paused={enlarged}
                      onSelect={setIndex}
                      onOpen={() => setEnlarged(true)}
                      onHover={setHover}
                    />
                  </Suspense>
                )}
              </>
            )}
          </Canvas>
        </SpaceGuard>
      )}
      {phase === "archive" && hover && !enlarged && !fanzine ? (
        <p className="archive-hover" style={{ left: hover.x, top: hover.y }}>
          <strong>{hover.title}</strong>
          <span>{hover.year ?? "Year unconfirmed"}</span>
        </p>
      ) : null}
      {phase === "tifo" || !fanzine ? (
        <ArchiveHud
          club={club}
          archive={archive}
          image={phase === "archive" ? current : null}
          word={phase === "archive" && !fanzine ? word : null}
          quiet={phase !== "archive" || Boolean(fanzine)}
          history={history}
          seasonRow={seasonRow}
          seasonLabel={seasonLabel}
          onBack={() => {
            if (phase === "archive") {
              audio.play("paperRustle", { gain: 0.16, throttle: 400, key: "zine-close" })
            }
            onBack()
          }}
          onEnlarge={() => setEnlarged(true)}
        />
      ) : null}
      {phase === "archive" && fanzine ? (
        <Fanzine
          clubId={club.id}
          seasonRow={seasonRow}
          seasonLabel={seasonLabel}
          onAbout={onAbout}
          onTable={onTable}
          onBack={onBack}
        />
      ) : null}
      {enlarged && current ? (
        <ArchiveEnlarge
          club={club}
          image={current}
          onClose={() => {
            audio.play("paperRustle", { gain: 0.12, throttle: 300, key: "photo-down" })
            setEnlarged(false)
          }}
        />
      ) : null}
    </section>
  )
}
