// kind marks where a line comes from.
// motto — a line the club itself uses
// chant — a song or call supporters actually sing
// made — written for this archive, and never shown as a historical chant

const LABEL = {
  motto: "CLUB MOTTO",
  chant: "SUPPORTERS",
  made: "FOR THIS ARCHIVE",
}

const MADE_TEXT = "Kept for this archive"

function line(text, kind, letters, cards, motif = "standard", board) {
  return { text, kind, label: LABEL[kind], letters, cards, motif, board: board ?? [text] }
}

const WORDS = {
  birmingham: line("Keep right on", "chant", "#3a3208", "#e0e781"),
  bournemouth: line("Up the Cherries", "chant", "#fff7f2", "#da291c"),
  brentford: line("Hey Jude", "chant", "#fff7f2", "#e30613"),
  brighton: line("SEAGULLS! SEAGULLS!", "chant", "#ffffff", "#0057ff", "resistance", ["SEAGULLS!", "SEAGULLS!"]),
  charlton: line("Valley Floyd Road", "chant", "#fff7f2", "#c8102e"),
  coventry: line("Let's all sing together", "chant", "#10233f", "#7ec8ea"),
  "crystal-palace": line("SOUTH LONDON AND PROUD", "chant", "#ffffff", "#e10600", "belonging", ["SOUTH LONDON", "AND PROUD"]),
  "derby-county": line("Steve Bloomer's watching", "chant", "#161616", "#f2f2f2"),
  everton: line("Nil satis nisi optimum", "motto", "#12240c", "#028800"),
  "leeds-utd": line("Marching on together", "chant", "#ffffff", "#ff0200"),
  "newcastle-utd": line("Howay the lads", "chant", "#3a1a0c", "#0e18ff"),
  "nottingham-f": line("WE SHALL OVERCOME", "chant", "#ffffff", "#e10600", "return", ["WE SHALL", "OVERCOME"]),
  portsmouth: line("Play up Pompey", "chant", "#ffffff", "#ff0200"),
  southampton: line("When the saints go marching in", "chant", "#12240c", "#028800"),
  stoke: line("Delilah", "chant", "#cdcdcd", "#3a1a0c"),
  sunderland: line("Can't help falling in love", "chant", "#fff7f2", "#e10600"),
  swansea: line("Hymns and arias", "chant", "#161616", "#f4f4f4"),
  "west-bromwich": line("The Lord's my shepherd", "chant", "#fff7f2", "#12285f"),
  "west-ham-utd": line("I'm forever blowing bubbles", "chant", "#3a3208", "#e0e781"),
  wolves: line("Those were the days", "chant", "#161616", "#fdb913"),
}

const MADE_COLORS = {
  bolton: ["#0a2240", "#f4f4f4"],
  fulham: ["#161616", "#f3f3f3"],
  middlesbrough: ["#fff7f2", "#e11b22"],
  "sheffield-weds": ["#fff7f2", "#163a86"],
  wigan: ["#fff7f2", "#1a4a96"],
  wimbledon: ["#161616", "#f0c400"],
}

export function wordsFor(clubId) {
  if (WORDS[clubId]) return WORDS[clubId]
  const colors = MADE_COLORS[clubId] ?? ["#161616", "#d8ff00"]
  return line(MADE_TEXT, "made", colors[0], colors[1])
}
