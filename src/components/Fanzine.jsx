import { useEffect, useRef } from "react"
import { audio } from "../audio/manager"
import { fanzineFor } from "../data/fanzines"

const FOLDERS = {
  brighton: "brighton",
  "nottingham-f": "nottingham",
  "crystal-palace": "crystal-palace",
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value))
}

function segment(value, start, end) {
  return clamp01((value - start) / (end - start))
}

function smooth(value) {
  return value * value * (3 - 2 * value)
}

function lerp(from, to, value) {
  return from + (to - from) * value
}

function srcFor(clubId, file) {
  return `${import.meta.env.BASE_URL}fanzines/${FOLDERS[clubId]}/${file}`
}

function fitName(root) {
  const name = root.querySelector(".zine-name")
  if (!name) return
  const probe = name.cloneNode(true)
  probe.style.cssText = "position:absolute;visibility:hidden;left:auto;right:auto;width:max-content;font-size:100px;white-space:nowrap;"
  root.appendChild(probe)
  const width = probe.getBoundingClientRect().width
  probe.remove()
  const font = width > 0 ? (100 * root.clientWidth * 0.9) / width : 96
  name.style.fontSize = `${Math.max(48, Math.min(font, 150))}px`
}

function bookFaces(zine) {
  return (zine?.pages ?? [])
    .filter((page) => !/inside page|^fanzine page$/i.test(page[1]))
    .slice(0, 12)
}

function showFace(image, page, clubId) {
  if (!image || !page || image.dataset.file === page[0]) return
  image.dataset.file = page[0]
  image.src = srcFor(clubId, page[0])
  image.alt = page[1]
}

function pose(progress, reduced) {
  const form = smooth(segment(progress, 0.04, 0.62))
  const settle = smooth(segment(progress, 0.45, 0.88))
  const tilt = reduced ? 0.15 : 1
  return {
    form,
    open: window.innerWidth > 760 ? 1.3 : 1.08,
    rx: lerp(0, 6, form) * tilt,
    ry: (lerp(0, -38, form) + lerp(0, 8, settle)) * tilt,
    x: 0,
    thick: form,
    story: smooth(segment(progress, 0.22, 0.7)),
  }
}

function seat(stage, next) {
  const name = stage.querySelector(".zine-name")
  const story = stage.querySelector(".zine-story")
  const height = stage.clientHeight || 1
  const titleBottom = name ? name.offsetTop + name.offsetHeight : 0
  const storyTop = story ? story.offsetTop : height
  const gap = 28
  const room = Math.max(240, storyTop - titleBottom - gap * 2)
  const endScale = Math.min(next.open, (room * 0.86) / height)
  const scale = lerp(next.open, endScale, next.form)
  const endY = titleBottom + gap - (height * (1 - endScale)) / 2
  return { scale, y: lerp(0, endY, next.form) }
}

export default function Fanzine({ clubId, onAbout, onTable, onBack }) {
  const zine = fanzineFor(clubId)
  const poster = zine?.poster
  const faces = bookFaces(zine)
  const cover = faces[0]
  const facesRef = useRef(faces)
  facesRef.current = faces
  const rootRef = useRef(null)
  const bookRef = useRef(null)

  useEffect(() => {
    const scroller = rootRef.current
    const book = bookRef.current
    if (!scroller || !book) return undefined
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0
    let told = false

    function apply() {
      frame = 0
      fitName(scroller)
      const max = scroller.scrollHeight - scroller.clientHeight
      const progress = max > 0 ? scroller.scrollTop / max : 0
      const next = pose(progress, reduced)
      const placed = seat(book.parentElement, next)
      book.style.transform = `translate(-50%, 0) translate3d(${next.x}px, ${placed.y}px, 0) rotateX(${next.rx}deg) rotateY(${next.ry}deg) scale(${placed.scale})`
      scroller.style.setProperty("--thick", next.thick.toFixed(3))
      scroller.style.setProperty("--story", next.story.toFixed(3))
      const pages = facesRef.current
      const count = pages.length
      const scaled = segment(progress, 0.3, 0.98) * Math.max(count - 1, 0)
      const index = Math.min(Math.max(count - 1, 0), Math.floor(scaled))
      const front = book.querySelector(".zine-front:not(.zine-front-next)")
      const incoming = book.querySelector(".zine-front-next")
      showFace(front, pages[index], clubId)
      showFace(incoming, pages[Math.min(count - 1, index + 1)], clubId)
      if (incoming) incoming.style.opacity = String(count > 1 && index < count - 1 ? scaled - index : 0)
      if (next.thick > 0.35 && !told) {
        told = true
        audio.play("paperRustle", { gain: 0.2, throttle: 700, key: "zine-form" })
      } else if (next.thick < 0.08) {
        told = false
      }
    }

    function onScroll() {
      if (frame) return
      frame = requestAnimationFrame(apply)
    }

    apply()
    scroller.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      scroller.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [clubId, poster?.name, faces.length, cover?.[0], poster?.bg])

  useEffect(() => {
    function onKey(event) {
      const scroller = rootRef.current
      if (!scroller) return
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault()
        scroller.scrollBy({ top: scroller.clientHeight * 0.72, behavior: "auto" })
      }
      if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault()
        scroller.scrollBy({ top: -scroller.clientHeight * 0.72, behavior: "auto" })
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  if (!zine || !poster || !cover) return null

  const style = {
    "--poster-bg": poster.bg,
    "--poster-title": poster.title,
    "--poster-copy": poster.copy,
    "--poster-menu": poster.menu,
    "--poster-stroke": poster.stroke,
  }

  return (
    <div className="zine" style={style} ref={rootRef}>
      <nav className="zine-menu" aria-label="Sections">
        <button type="button" onClick={onAbout}>
          ABOUT
        </button>
        <button type="button" onClick={onTable}>
          TABLE
        </button>
        <button type="button" aria-current="true">
          FANZINE
        </button>
        <button type="button" onClick={onBack}>
          REEL
        </button>
      </nav>
      <div className="zine-scroll">
        <div className="zine-sticky">
          <div className="zine-stage">
            <h1 className="zine-name" data-text={poster.name}>
              {poster.name}
            </h1>
            <div className="zine-book" ref={bookRef}>
              <div className="zine-binding">
                <img
                  className="zine-front"
                  data-file={cover[0]}
                  src={srcFor(clubId, cover[0])}
                  alt={cover[1]}
                  onLoad={(event) => {
                    const image = event.currentTarget
                    if (!image.naturalWidth || !bookRef.current) return
                    bookRef.current.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`
                  }}
                />
                {faces[1] ? (
                  <img
                    className="zine-front zine-front-next"
                    data-file={faces[1][0]}
                    src={srcFor(clubId, faces[1][0])}
                    alt=""
                  />
                ) : null}
                <div className="zine-spine" />
                <div className="zine-edge" />
              </div>
            </div>
            <p className="zine-story">{zine.story}</p>
          </div>
        </div>
        <div className="zine-spacer" />
      </div>
    </div>
  )
}
