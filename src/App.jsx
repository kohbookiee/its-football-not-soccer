import { useEffect, useState } from "react"
import { audio } from "./audio/manager"
import flagPoint from "./assets/flag-point.png"
import flagStripe from "./assets/flag-stripe.png"
import pennants from "./assets/pennant-tile.png"
import Intro from "./components/Intro"
import LeagueTable from "./components/LeagueTable"
import SoundToggle from "./components/SoundToggle"
import SurvivorReel from "./components/SurvivorReel"
import Timeline from "./components/Timeline"
import { clubHistory, getArchive } from "./data/archive"
import { fanzineFor, pickFanzineId } from "./data/fanzines"
import { YEAR_END, YEAR_START, getClub, seasonForYear } from "./data/seasons"
import { standingFor } from "./data/survivors"
import ClubTerrace from "./three/ClubTerrace"

const THEME_BACKGROUND = {
  green: "#128516",
  gray: "#C6C6C7",
  blue: "#002DF4",
}

function tableTheme(startYear) {
  const span = (startYear - YEAR_START) / (YEAR_END - YEAR_START)
  if (span < 1 / 3) return "green"
  if (span < 2 / 3) return "gray"
  return "blue"
}

export default function App() {
  const [engaged, setEngaged] = useState(false)
  const [year, setYear] = useState(YEAR_START)
  const [reelOpen, setReelOpen] = useState(false)
  const [reelHeld, setReelHeld] = useState(false)
  const [reelClubId, setReelClubId] = useState(null)
  const [archiveClubId, setArchiveClubId] = useState(null)
  const [gate, setGate] = useState(null)

  const season = seasonForYear(year)

  function scrub(nextYear) {
    setEngaged(true)
    setYear(Math.min(YEAR_END, Math.max(YEAR_START, nextYear)))
  }

  function step(direction) {
    const anchor = year >= YEAR_END ? YEAR_END : season.startYear
    if (!engaged) {
      if (direction > 0) setEngaged(true)
      return
    }
    const next = anchor + direction
    if (next < YEAR_START) {
      setEngaged(false)
      setYear(YEAR_START)
      setArchiveClubId(null)
      setReelOpen(false)
      return
    }
    setYear(Math.min(YEAR_END, next))
  }

  function returnToIntro() {
    setEngaged(false)
    setYear(YEAR_START)
    setArchiveClubId(null)
    setReelOpen(false)
    setReelHeld(false)
    setGate(null)
  }

  function openFanzine() {
    setReelClubId(pickFanzineId())
    setReelHeld(false)
    setReelOpen(true)
    setArchiveClubId(null)
    setGate(null)
  }

  function closeReel() {
    setReelOpen(false)
    setReelHeld(false)
    setGate(null)
  }

  function openSpace(clubId) {
    const zine = fanzineFor(clubId)
    if (!zine) return
    setGate(zine)
  }

  function closeArchive() {
    setArchiveClubId(null)
    setReelClubId(pickFanzineId())
    setReelHeld(false)
  }

  function showTable() {
    setArchiveClubId(null)
    setReelOpen(false)
    setReelHeld(false)
    setGate(null)
    setEngaged(true)
  }

  useEffect(() => {
    if (!gate) return undefined
    const timer = window.setTimeout(() => {
      setReelClubId(gate.id)
      setReelHeld(true)
      setArchiveClubId(gate.id)
      setGate(null)
    }, 1100)
    return () => window.clearTimeout(timer)
  }, [gate])

  const inArchive = Boolean(archiveClubId)
  const inReel = reelOpen && !inArchive
  const bare = inArchive || inReel
  const view = inArchive ? "archive" : inReel ? "reel" : engaged ? "table" : "intro"
  const theme = tableTheme(season.startYear)
  const standing = archiveClubId ? standingFor(archiveClubId, season) : null

  useEffect(() => {
    const color = inArchive ? "#07080b" : inReel ? "#000000" : !engaged ? "#000000" : THEME_BACKGROUND[theme]
    document.documentElement.style.background = color
    document.body.style.background = color
  }, [engaged, inArchive, inReel, theme])

  useEffect(() => {
    if (gate) audio.setScene("gate")
    else if (view !== "archive") audio.setScene(view)
  }, [view, gate])

  return (
    <div
      className={gate ? "app is-gating" : "app"}
      data-view={view}
      data-theme={engaged ? theme : "intro"}
      data-season={engaged ? season.id : "intro"}
    >
      <SoundToggle />
      {!bare && (engaged ? (
        <header className="top">
          <button type="button" className="title title-button" onClick={returnToIntro}>
            ITS FOOTBALL NOT SOCCER!
          </button>
        </header>
      ) : (
        <header className="top">
          <div className="intro-pennants" style={{ backgroundImage: `url("${pennants}")` }} aria-hidden="true" />
          <h1 className="title">ITS FOOTBALL NOT SOCCER!</h1>
          <p className="intro-range">Premier league 1992 – 2026</p>
        </header>
      ))}
      {view === "intro" && (
        <div className="intro-flags" aria-hidden="true">
          <img src={flagStripe} alt="" />
          <img src={flagPoint} alt="" />
          <img src={flagStripe} alt="" />
        </div>
      )}
      <main className={bare ? "stage stage-archive" : "stage"} key={view}>
        {inArchive ? (
          <ClubTerrace
            key={archiveClubId}
            club={getClub(archiveClubId)}
            archive={getArchive(archiveClubId)}
            history={clubHistory(archiveClubId)}
            seasonRow={standing?.row ?? null}
            seasonLabel={standing?.label ?? season.label}
            onBack={closeArchive}
            onAbout={returnToIntro}
            onTable={showTable}
          />
        ) : inReel ? (
          <SurvivorReel key={reelClubId} landId={reelClubId} onOpen={openSpace} />
        ) : engaged ? (
          <LeagueTable season={season} />
        ) : (
          <Intro />
        )}
      </main>
      {engaged && !inArchive && !gate && (
        <nav className="nav-box" aria-label="Sections">
          <button type="button" onClick={returnToIntro}>
            ABOUT
          </button>
          <button type="button" className={inReel ? "" : "is-on"} onClick={closeReel}>
            TABLE
          </button>
          <button type="button" className={inReel ? "is-on" : ""} onClick={openFanzine}>
            FANZINE
          </button>
        </nav>
      )}
      {gate && (
        <div
          className="gate"
          style={{
            background: gate.id === "crystal-palace" ? gate.poster.bg : gate.ground,
            color: gate.ink,
          }}
        >
          <p
            className="gate-name"
            style={{
              color: gate.poster?.title || gate.ink,
              WebkitTextStroke: `0.045em ${gate.poster?.stroke || "transparent"}`,
            }}
          >
            {gate.poster?.name || gate.display}
          </p>
        </div>
      )}
      {!bare && (
        <Timeline
          year={year}
          engaged={engaged}
          onYear={scrub}
          onStep={step}
          onHome={returnToIntro}
        />
      )}
    </div>
  )
}
