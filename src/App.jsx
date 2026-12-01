import { useEffect, useState } from "react"
import Intro from "./components/Intro"
import LeagueTable from "./components/LeagueTable"
import SurvivorReel from "./components/SurvivorReel"
import Timeline from "./components/Timeline"
import { clubHistory, getArchive } from "./data/archive"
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
  }

  function openReel() {
    setReelHeld(false)
    setReelOpen(true)
  }

  function closeReel() {
    setReelOpen(false)
    setReelHeld(false)
  }

  function openSpace(clubId) {
    setReelClubId(clubId)
    setReelHeld(true)
    setArchiveClubId(clubId)
  }

  function closeArchive() {
    setArchiveClubId(null)
  }

  const inArchive = Boolean(archiveClubId)
  const inReel = reelOpen && !inArchive
  const bare = inArchive || inReel
  const view = inArchive ? "archive" : inReel ? "reel" : engaged ? "table" : "intro"
  const theme = tableTheme(season.startYear)
  const standing = archiveClubId ? standingFor(archiveClubId, season) : null

  useEffect(() => {
    const color = inArchive ? "#07080b" : inReel ? "#240805" : !engaged ? "#cbff00" : THEME_BACKGROUND[theme]
    document.documentElement.style.background = color
    document.body.style.background = color
  }, [engaged, inArchive, inReel, theme])

  return (
    <div
      className="app"
      data-view={view}
      data-theme={engaged ? theme : "intro"}
      data-season={engaged ? season.id : "intro"}
    >
      {!bare && (
        <header className="top">
          {engaged ? (
            <button type="button" className="title title-button" onClick={returnToIntro}>
              ITS FOOTBALL NOT SOCCER!
            </button>
          ) : (
            <h1 className="title">ITS FOOTBALL NOT SOCCER!</h1>
          )}
        </header>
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
          />
        ) : inReel ? (
          <SurvivorReel
            resumeId={reelHeld ? reelClubId : null}
            onOpen={openSpace}
            onBack={closeReel}
          />
        ) : engaged ? (
          <LeagueTable season={season} onOpenReel={openReel} />
        ) : (
          <Intro />
        )}
      </main>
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
