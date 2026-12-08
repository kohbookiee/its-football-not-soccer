const COLUMNS = [
  ["p", "P"],
  ["w", "W"],
  ["d", "D"],
  ["l", "L"],
  ["gd", "GD"],
  ["pts", "PTS"],
]

function formatGd(value) {
  if (value > 0) return `+${value}`
  return String(value)
}

export default function LeagueTable({ season }) {
  const rows = season.table

  return (
    <div className="table-view">
      <p className="table-date">
        <a href={season.sourceUrl} target="_blank" rel="noreferrer noopener">
          {season.finalDateLabel || season.label}
        </a>
      </p>
      {rows ? (
        <div className="table-scroll" key={season.id}>
          <div className="board-head" aria-hidden="true">
            <span />
            <span />
            {COLUMNS.map(([, label]) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <ol className="board">
            {rows.map((row) => (
              <li key={row.clubId}>
                <div className="board-row">
                  <span className="pos">{row.pos}</span>
                  <span className="club">{row.club}</span>
                  {COLUMNS.map(([key]) => (
                    <span key={key} className={key === "pts" ? "stat pts" : "stat"}>
                      {key === "gd" ? formatGd(row[key]) : row[key]}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="table-pending">
          {season.label} standings connect from the Premier League table.
        </p>
      )}
    </div>
  )
}
