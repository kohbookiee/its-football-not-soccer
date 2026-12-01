import { seasons, clubs } from "./seasons"

const GIANTS = new Set([
  "manchester-utd",
  "arsenal",
  "chelsea",
  "liverpool",
  "manchester-city",
  "tottenham",
])

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

function buildSurvivors() {
  const finishes = new Map()
  const stayed = new Map()
  const relegated = new Map()

  for (const season of seasons) {
    const rows = season.table
    if (!rows) continue
    const safety = rows.length - 3
    for (const row of rows) {
      if (!finishes.has(row.clubId)) finishes.set(row.clubId, [])
      finishes.get(row.clubId).push(row.pos)
      if (row.pos === 1) relegated.set(`${row.clubId}:title`, true)
      if (row.pos > safety) relegated.set(row.clubId, (relegated.get(row.clubId) || 0) + 1)
      if (row.pos >= 9 && row.pos <= safety) stayed.set(row.clubId, (stayed.get(row.clubId) || 0) + 1)
    }
  }

  const names = new Map(clubs.map((club) => [club.id, club.name]))

  return [...finishes.entries()]
    .filter(([id, places]) => {
      if (GIANTS.has(id)) return false
      if (relegated.get(`${id}:title`)) return false
      const stays = stayed.get(id) || 0
      const drops = relegated.get(id) || 0
      return places.length >= 5 && stays >= 4 && drops < stays && median(places) >= 10
    })
    .map(([id, places]) => ({
      id,
      name: names.get(id) || id,
      place: median(places),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const survivors = buildSurvivors()

export function standingFor(clubId, currentSeason) {
  const here = currentSeason.table?.find((row) => row.clubId === clubId)
  if (here) return { row: here, label: currentSeason.label }
  for (let index = seasons.length - 1; index >= 0; index -= 1) {
    const row = seasons[index].table?.find((item) => item.clubId === clubId)
    if (row) return { row, label: seasons[index].label }
  }
  return { row: null, label: currentSeason.label }
}
