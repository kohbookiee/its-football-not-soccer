import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { survivors } from "../data/survivors"

const COPIES = 8
const SPIN_MS = 3600

function placeOf(index, rowH, viewH) {
  return viewH / 2 - (index + 0.5) * rowH
}

function rowPitch(root) {
  const rows = root.querySelectorAll(".reel-row:not(.is-hot)")
  if (rows.length > 1) {
    return rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top
  }
  return rows[0]?.getBoundingClientRect().height || 96
}

export default function SurvivorReel({ resumeId, onOpen, onBack }) {
  const field = survivors
  const count = field.length
  const rootRef = useRef(null)
  const hotRef = useRef(0)
  const onOpenRef = useRef(onOpen)
  const onBackRef = useRef(onBack)
  const [offset, setOffset] = useState(0)
  const [hot, setHot] = useState(0)
  const [settled, setSettled] = useState(false)
  const settledRef = useRef(false)
  onOpenRef.current = onOpen
  onBackRef.current = onBack

  const rows = []
  for (let copy = 0; copy < COPIES; copy += 1) {
    field.forEach((club) => {
      rows.push({ ...club, key: `${copy}-${club.id}` })
    })
  }

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || count === 0) return undefined
    const rowH = rowPitch(root)
    const viewH = root.clientHeight
    const chosen = resumeId
      ? Math.max(0, field.findIndex((club) => club.id === resumeId))
      : Math.floor(Math.random() * count)
    const endIndex = 4 * count + chosen
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const startIndex = reduce || resumeId ? endIndex : endIndex - 3 * count
    let frame = 0

    if (reduce || resumeId) {
      hotRef.current = endIndex
      setOffset(placeOf(endIndex, rowH, viewH))
      setHot(endIndex)
      setSettled(true)
      settledRef.current = true
    } else {
      const from = placeOf(startIndex, rowH, viewH)
      const to = placeOf(endIndex, rowH, viewH)
      const started = performance.now()
      setSettled(false)
      settledRef.current = false
      hotRef.current = startIndex
      setOffset(from)
      setHot(startIndex)
      const tick = (now) => {
        const t = Math.min(1, (now - started) / SPIN_MS)
        const eased = 1 - (1 - t) ** 3
        const y = from + (to - from) * eased
        const next = Math.round((viewH / 2 - y) / rowH - 0.5)
        hotRef.current = next
        setOffset(y)
        setHot(next)
        if (t < 1) frame = requestAnimationFrame(tick)
        else {
          hotRef.current = endIndex
          setOffset(to)
          setHot(endIndex)
          setSettled(true)
          settledRef.current = true
        }
      }
      frame = requestAnimationFrame(tick)
    }

    function onKey(event) {
      if (event.key === "Escape") onBackRef.current()
      if (event.key === "Enter" && settledRef.current) onOpenRef.current(field[chosen].id)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("keydown", onKey)
    }
  }, [count, field, resumeId])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const observer = new ResizeObserver(() => {
      if (!settledRef.current) return
      const rowH = rowPitch(root)
      const viewH = root.clientHeight
      setOffset(placeOf(hotRef.current, rowH, viewH))
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const club = rows[hot]

  useLayoutEffect(() => {
    const root = rootRef.current
    const el = root?.querySelector(".reel-pick")
    if (!root || !el) return
    const row = root.querySelector(".reel-row")
    const rowH = row?.getBoundingClientRect().height || 96
    const grayCap = rowH * 0.92 * 0.7
    const clear = Math.max(64, 2 * (rowH - grayCap / 2) - 28)
    const base = Math.min(root.clientWidth, root.clientHeight) * 0.22
    el.style.fontSize = `${base}px`
    const spans = [...el.querySelectorAll("span")]
    const width = spans.reduce((sum, node) => sum + node.getBoundingClientRect().width, 0) + base * 0.28
    const max = root.clientWidth * 0.9
    const fitted = width > max ? (base * max) / width : base
    const size = Math.min(fitted, clear / 0.86)
    root.style.setProperty("--reel-pick", `${size}px`)
    el.style.fontSize = ""
  }, [club])

  return (
    <section className="reel" ref={rootRef} aria-label="Clubs that stayed up">
      <button type="button" className="reel-back" onClick={onBack}>
        TABLE
      </button>
      <div className="reel-strip" style={{ transform: `translateY(${offset}px)` }}>
        {rows.map((row, index) => {
          const active = index === hot
          return (
            <button
              key={row.key}
              type="button"
              className={active ? "reel-row is-hot" : "reel-row"}
              tabIndex={settled && active ? 0 : -1}
              aria-current={active ? "true" : undefined}
              onClick={() => {
                if (settled && active) onOpen(row.id)
              }}
            >
              <span>{row.name}</span>
            </button>
          )
        })}
      </div>
      <div className="reel-band" aria-hidden="true" />
      {club ? (
        <button
          type="button"
          className="reel-pick"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => {
            if (settled) onOpen(club.id)
          }}
        >
          <span>{club.name}</span>
          <span>#{club.place}</span>
        </button>
      ) : null}
      <p className="reel-hint">{settled && club ? "OPEN THE SPACE" : "STAYING UP"}</p>
    </section>
  )
}
