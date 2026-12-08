import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { audio } from "../audio/manager"
import { FANZINE_IDS, fanzineFor } from "../data/fanzines"

const COPIES = 10
const SPIN_MS = 3200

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

function applyScale(root) {
  const pick = root.querySelector(".reel-pick")
  if (!pick) return
  const longest = field.reduce((best, club) => {
    const span = `${club.reel}#${club.place}`.length
    const bestSpan = `${best.reel}#${best.place}`.length
    return span > bestSpan ? club : best
  })
  const probe = pick.cloneNode(true)
  probe.style.cssText = "position:absolute;visibility:hidden;display:inline-flex;left:auto;right:auto;top:0;width:max-content;height:auto;font-size:100px;transform:none;"
  const spans = probe.querySelectorAll("span")
  spans[0].textContent = longest.reel
  spans[1].textContent = `#${longest.place}`
  root.appendChild(probe)
  const width = probe.getBoundingClientRect().width
  probe.remove()
  const font = width > 0 ? (100 * root.clientWidth * 0.96) / width : 140
  root.style.setProperty("--reel-pick", `${font}px`)
  root.style.setProperty("--reel-row", `${font * 1.08}px`)
}

const field = FANZINE_IDS.map((id) => fanzineFor(id))

export default function SurvivorReel({ landId, onOpen }) {
  const count = field.length
  const rootRef = useRef(null)
  const hotRef = useRef(0)
  const onOpenRef = useRef(onOpen)
  const [offset, setOffset] = useState(0)
  const [hot, setHot] = useState(0)
  const [settled, setSettled] = useState(false)
  const settledRef = useRef(false)
  onOpenRef.current = onOpen

  const rows = []
  for (let copy = 0; copy < COPIES; copy += 1) {
    field.forEach((club) => {
      rows.push({ ...club, key: `${copy}-${club.id}` })
    })
  }

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root || count === 0) return undefined
    applyScale(root)
    const rowH = rowPitch(root)
    const viewH = root.clientHeight
    const chosen = Math.max(0, field.findIndex((club) => club.id === landId))
    const endIndex = 6 * count + chosen
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const startIndex = reduce ? endIndex : endIndex - 4 * count
    let frame = 0

    if (reduce) {
      hotRef.current = endIndex
      setOffset(placeOf(endIndex, rowH, viewH))
      setHot(endIndex)
      setSettled(true)
      settledRef.current = true
      audio.play("select", { gain: 0.16, throttle: 800, key: "reel-lock" })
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
        if (next !== hotRef.current) {
          audio.play("scoreboardBeep", { gain: 0.08, throttle: 300, key: "reel" })
        }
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
          audio.play("select", { gain: 0.16, throttle: 800, key: "reel-lock" })
        }
      }
      frame = requestAnimationFrame(tick)
    }

    function onKey(event) {
      if (event.key === "Enter" && settledRef.current) {
        audio.play("transition", { gain: 0.15, key: "open-space" })
        onOpenRef.current(field[chosen].id)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("keydown", onKey)
    }
  }, [count, landId])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const observer = new ResizeObserver(() => {
      applyScale(root)
      if (!settledRef.current) return
      const rowH = rowPitch(root)
      const viewH = root.clientHeight
      setOffset(placeOf(hotRef.current, rowH, viewH))
    })
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  const club = rows[hot]

  return (
    <section className="reel" ref={rootRef} aria-label="Fanzine clubs">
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
                if (settled && active) {
                  audio.play("transition", { gain: 0.15, key: "open-space" })
                  onOpen(row.id)
                }
              }}
            >
              <span>{row.reel}</span>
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
            if (settled) {
              audio.play("transition", { gain: 0.15, key: "open-space" })
              onOpen(club.id)
            }
          }}
        >
          <span>{club.reel}</span>
          <span>#{club.place}</span>
        </button>
      ) : null}
    </section>
  )
}
