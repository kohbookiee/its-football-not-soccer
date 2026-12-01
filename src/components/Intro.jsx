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

export default function Intro() {
  return (
    <div className="intro">
      <div className="slogans">
        {SLOGANS.map((slogan) => (
          <p
            key={slogan.club}
            className="slogan"
            style={{ background: slogan.bg, color: slogan.color }}
          >
            <span>
              {slogan.line} — {slogan.club}
            </span>
          </p>
        ))}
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
