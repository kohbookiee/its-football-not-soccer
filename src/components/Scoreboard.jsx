import { useEffect, useRef } from "react"

function drawBoard(canvas, text) {
  const width = canvas.width
  const height = canvas.height
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = "#120c07"
  ctx.fillRect(0, 0, width, height)

  const sample = document.createElement("canvas")
  sample.width = width
  sample.height = height
  const pen = sample.getContext("2d")
  const upper = text.toUpperCase()
  let size = 86
  pen.textAlign = "center"
  pen.textBaseline = "middle"
  if ("letterSpacing" in pen) pen.letterSpacing = "-0.01em"
  pen.font = `${size}px "SF Mono", ui-monospace, Menlo, monospace`
  while (pen.measureText(upper).width > width - 36 && size > 28) {
    size -= 2
    pen.font = `${size}px "SF Mono", ui-monospace, Menlo, monospace`
  }
  pen.fillStyle = "#ffffff"
  pen.fillText(upper, width / 2, height / 2 + size * 0.04)

  const pixels = pen.getImageData(0, 0, width, height).data
  const step = 6
  for (let y = 5; y < height - 2; y += step) {
    for (let x = 5; x < width - 2; x += step) {
      const lit = pixels[(y * width + x) * 4] > 48
      ctx.fillStyle = lit ? "#ffb000" : "#2a1d10"
      ctx.fillRect(x, y, 3.2, 3.2)
    }
  }
}

export default function Scoreboard({ text, label }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    drawBoard(canvas, text)
  }, [text])

  return (
    <div className="scoreboard">
      <p>{label}</p>
      <canvas ref={ref} width={1100} height={148} aria-hidden="true" />
    </div>
  )
}
