import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { CanvasTexture, SRGBColorSpace } from "three"
import { audio } from "../audio/manager"

// 5×7 lamp glyphs. Each row is five bulbs, left to right.
const FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10011", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "!": ["00100", "00100", "00100", "00100", "00000", "00100", "00100"],
}

const CELL = 20
const GAP = 1

function measure(text) {
  let width = 0
  for (const char of text) {
    width += (char === " " ? 3 : 5) + GAP
  }
  return Math.max(0, width - GAP)
}

function buildGrid(lines) {
  const content = lines.map((line) => line.toUpperCase()).filter(Boolean)
  const textWidth = Math.max(...content.map(measure))
  const cols = textWidth + 4
  const gap = 3
  const block = content.length * 7 + (content.length - 1) * gap
  const rows = block + 4
  const mask = new Uint8Array(cols * rows)
  const origin = Math.floor((rows - block) / 2)
  content.forEach((text, index) => {
    let col = Math.floor((cols - measure(text)) / 2)
    const y0 = origin + index * (7 + gap)
    for (const char of text) {
      const glyph = FONT[char]
      if (glyph) {
        glyph.forEach((bits, row) => {
          for (let x = 0; x < bits.length; x += 1) {
            if (bits[x] === "1") mask[(y0 + row) * cols + col + x] = 1
          }
        })
      }
      col += (char === " " ? 3 : 5) + GAP
    }
  })
  return { mask, cols, rows }
}

function paintLamps(mask, cols, rows, lit) {
  const canvas = document.createElement("canvas")
  canvas.width = cols * CELL
  canvas.height = rows * CELL
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#050505"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const fill = (radius, color, alpha, onlyLit) => {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.beginPath()
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (onlyLit && mask[row * cols + col] !== 1) continue
        const x = col * CELL + CELL / 2
        const y = row * CELL + CELL / 2
        ctx.moveTo(x + radius, y)
        ctx.arc(x, y, radius, 0, Math.PI * 2)
      }
    }
    ctx.fill()
  }

  fill(CELL * 0.34, "#2b2b2b", 1, false)
  fill(CELL * 0.16, "#101010", 1, false)
  if (lit) {
    fill(CELL * 0.46, "#ffc56a", 0.7, true)
    fill(CELL * 0.32, "#fff3dc", 1, true)
    fill(CELL * 0.12, "#ffffff", 1, true)
  }
  ctx.globalAlpha = 1
  return canvas
}

function makeBoard(grid) {
  const dark = paintLamps(grid.mask, grid.cols, grid.rows, false)
  const light = paintLamps(grid.mask, grid.cols, grid.rows, true)
  const canvas = document.createElement("canvas")
  canvas.width = dark.width
  canvas.height = dark.height
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  const lampW = 15.2
  const lampH = lampW * (grid.rows / grid.cols)
  return { canvas, texture, dark, light, lampW, lampH }
}

export default function TifoStand({ lines, accent, onDone, onReady }) {
  const done = useRef(onDone)
  const readyTell = useRef(onReady)
  const elapsed = useRef(0)
  const rustle = useRef(0)
  const settled = useRef(false)
  const ready = useRef(false)
  const opened = useRef(false)
  const pointer = useRef({ x: 0, y: 0, hot: false })
  done.current = onDone
  readyTell.current = onReady
  const lineKey = lines.join("|")
  const board = useMemo(() => makeBoard(buildGrid(lineKey.split("|"))), [lineKey])

  useEffect(() => () => {
    board.texture.dispose()
    if (document.body.style.cursor === "pointer") document.body.style.cursor = ""
  }, [board])

  function movePointer(event) {
    const uv = event.uv
    if (!uv) return
    pointer.current.x = uv.x - 0.5
    pointer.current.y = uv.y - 0.5
    pointer.current.hot = true
    if (ready.current) document.body.style.cursor = "pointer"
  }

  function leavePointer() {
    pointer.current.hot = false
    if (document.body.style.cursor === "pointer") document.body.style.cursor = ""
  }

  function openBoard(event) {
    event.stopPropagation()
    if (!ready.current || opened.current) return
    opened.current = true
    done.current()
  }

  useFrame((state, delta) => {
    elapsed.current += Math.min(delta, 0.05)
    const time = elapsed.current
    const move = Math.min(1, time / 1.5)
    const ease = move * move * (3 - 2 * move)
    const look = pointer.current.hot ? pointer.current : { x: 0, y: 0 }
    const camera = state.camera
    camera.position.set(
      0.35 * (1 - ease) + look.x * 1.15,
      2.4 * (1 - ease) + 0.12 * ease + look.y * 0.45,
      18 * (1 - ease) + 8.35 * ease,
    )
    camera.lookAt(look.x * 0.35, 0.12 + look.y * 0.2, 0)
    camera.rotation.z = 0
    audio.approach(ease + (pointer.current.hot ? 0.45 : 0))
    if (time > 0.45 && rustle.current < 1) {
      rustle.current = 1
      audio.play("paperRustle", { gain: 0.14, key: "tifo-rustle" })
    }
    if (time > 1.55 && rustle.current < 2) {
      rustle.current = 2
      audio.play("paperRustle", { gain: 0.12, key: "tifo-rustle-2" })
    }
    if (time > 2.2 && !settled.current) {
      settled.current = true
      audio.settleCrowd()
    }

    const ctx = board.canvas.getContext("2d")
    const width = board.canvas.width
    const height = board.canvas.height
    const revealed = Math.min(width, Math.max(0, (time - 0.25) / 1.8) * width)
    ctx.drawImage(board.dark, 0, 0)
    if (revealed > 0) ctx.drawImage(board.light, 0, 0, revealed, height, 0, 0, revealed, height)
    if (ready.current && pointer.current.hot) {
      const gx = (pointer.current.x + 0.5) * width
      const gy = (1 - (pointer.current.y + 0.5)) * height
      const glow = ctx.createRadialGradient(gx, gy, CELL, gx, gy, CELL * 9)
      glow.addColorStop(0, "rgba(255, 246, 220, 0.55)")
      glow.addColorStop(1, "rgba(255, 246, 220, 0)")
      ctx.save()
      ctx.globalCompositeOperation = "lighter"
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)
      ctx.restore()
    }
    board.texture.needsUpdate = true

    if (!ready.current && revealed >= width - 1) {
      ready.current = true
      readyTell.current?.()
    }
  })

  return (
    <group position={[0, 0.12, 0]}>
      <mesh position={[0, 0, -0.16]}>
        <planeGeometry args={[board.lampW + 1.05, board.lampH + 0.72]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.08]}>
        <planeGeometry args={[board.lampW + 0.42, board.lampH + 0.28]} />
        <meshBasicMaterial color="#050505" toneMapped={false} />
      </mesh>
      <mesh>
        <planeGeometry args={[board.lampW, board.lampH]} />
        <meshBasicMaterial map={board.texture} toneMapped={false} />
      </mesh>
      <mesh
        position={[0, 0, 0.15]}
        onPointerMove={movePointer}
        onPointerOut={leavePointer}
        onClick={openBoard}
      >
        <planeGeometry args={[18, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
