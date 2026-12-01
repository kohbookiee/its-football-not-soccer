import { useLayoutEffect, useRef } from "react"

const LINES = [
  "Through Premier League data from 1992 to 2026",
  "Discover the stories of underdogs, relegated clubs,",
  "and forgotten teams beyond the winners.",
  "Explore decades of league history through retro",
  "scoreboards, interactive standings, and the",
  "passionate culture of football fandom.",
  "AND ITS FOOTBALL NOT SOCCER!",
]

const SLOGANS = [
  { club: "Everton", line: "Nil satis nisi optimum", bg: "#028800", color: "#12240c" },
  { club: "West Ham Utd.", line: "I'm forever blowing bubbles", bg: "#e0e781", color: "#cdcdcd" },
  { club: "Leeds Utd.", line: "Marching on together", bg: "#ff0200", color: "#ffffff" },
  { club: "Newcastle Utd.", line: "Howay the lads", bg: "#0e18ff", color: "#3a1a0c" },
  { club: "Crystal Palace", line: "Glad all over", bg: "#3a1a0c", color: "#cdcdcd" },
  { club: "Southampton", line: "When the saints go marching in", bg: "#028800", color: "#12240c" },
  { club: "Birmingham", line: "Keep right on", bg: "#e0e781", color: "#cdcdcd" },
  { club: "Portsmouth", line: "Play up Pompey", bg: "#ff0200", color: "#ffffff" },
  { club: "Brighton", line: "Good old Sussex by the sea", bg: "#0e18ff", color: "#3a1a0c" },
  { club: "Stoke", line: "Delilah", bg: "#3a1a0c", color: "#cdcdcd" },
]

const LOOP = 4
const SPEEDS = [68, 150, 90, 172, 76, 136, 104, 158, 82, 122]

export default function Intro() {
  const rootRef = useRef(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const tracks = [...root.querySelectorAll(".slogan-track")]
    function pace() {
      tracks.forEach((track, index) => {
        const distance = track.scrollWidth / 2
        const speed = SPEEDS[index] ?? 110
        const next = `${Math.max(12, distance / speed).toFixed(2)}s`
        if (track.style.animationDuration !== next) track.style.animationDuration = next
      })
    }
    pace()
    const observer = new ResizeObserver(pace)
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="intro" ref={rootRef}>
      <h1 className="intro-title">ITS FOOTBALL NOT SOCCER!</h1>
      <div className="slogans">
        {SLOGANS.map((slogan, index) => {
          const text = `${slogan.line} — ${slogan.club}`
          const copies = Array.from({ length: LOOP }, (_, copy) => copy)
          return (
            <p
              key={slogan.club}
              className="slogan"
              style={{ background: slogan.bg, color: slogan.color }}
            >
              <span className="sr-only">{text}</span>
              <span
                className="slogan-track"
                aria-hidden="true"
                style={{ animationDelay: `${-index * 4.5}s` }}
              >
                {[0, 1].map((run) => (
                  <span className="slogan-run" key={run}>
                    {copies.map((copy) => (
                      <span key={copy}>{text}</span>
                    ))}
                  </span>
                ))}
              </span>
            </p>
          )
        })}
      </div>
      <div className="intro-copy">
        {LINES.map((line) => (
          <p className="intro-line" key={line}>
            <span className="dot" aria-hidden="true" />
            <span>{line}</span>
          </p>
        ))}
      </div>
    </div>
  )
}
