import { useRef } from "react"
import { audio } from "../audio/manager"
import kicker from "../assets/kicker.gif"
import { TICKS, YEAR_END, YEAR_START, seasonForYear } from "../data/seasons"

export default function Timeline({ year, engaged, onYear, onStep, onHome }) {
  const trackRef = useRef(null)
  const season = seasonForYear(year)
  const ratio = (year - YEAR_START) / (YEAR_END - YEAR_START)

  function yearFromPointer(event) {
    const rect = trackRef.current.getBoundingClientRect()
    if (rect.width <= 0) return YEAR_START
    const next = (event.clientX - rect.left) / rect.width
    const clamped = Math.min(1, Math.max(0, next))
    return YEAR_START + clamped * (YEAR_END - YEAR_START)
  }

  function onPointerDown(event) {
    event.preventDefault()
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    const next = yearFromPointer(event)
    audio.beginScrub(seasonForYear(next).id)
    onYear(next)
  }

  function onPointerMove(event) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    const next = yearFromPointer(event)
    audio.scrubTick(seasonForYear(next).id)
    onYear(next)
  }

  function onPointerUp() {
    audio.endScrub()
  }

  function onKeyDown(event) {
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault()
      if (engaged) audio.confirmSeason()
      onStep(1)
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault()
      const leaving = engaged && season.startYear <= YEAR_START
      if (!leaving) audio.confirmSeason()
      onStep(-1)
    } else if (event.key === "Home") {
      event.preventDefault()
      onHome()
    } else if (event.key === "End") {
      event.preventDefault()
      if (engaged && season.startYear < YEAR_END - 1) audio.confirmSeason()
      onYear(YEAR_END)
    }
  }

  return (
    <footer className="timeline">
      <div
        ref={trackRef}
        className="timeline-track"
        role="slider"
        tabIndex={0}
        aria-label="Premier League seasons from 1992 to 2026"
        aria-orientation="horizontal"
        aria-valuemin={YEAR_START}
        aria-valuemax={YEAR_END}
        aria-valuenow={Math.round(year)}
        aria-valuetext={engaged ? `${season.label} final table` : "Introduction"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <div className="timeline-line" />
        <div className="timeline-ball" style={{ left: `${ratio * 100}%` }}>
          <img className="timeline-kicker" src={kicker} alt="" />
        </div>
        {TICKS.map((tick) => (
          <span
            key={tick}
            className="timeline-year"
            style={{ left: `${((tick - YEAR_START) / (YEAR_END - YEAR_START)) * 100}%` }}
            aria-hidden="true"
          >
            {tick}
          </span>
        ))}
      </div>
      <p className="site-credit">© 2026. Seoyoung Koh @takawakoh All rights reserved.</p>
    </footer>
  )
}
