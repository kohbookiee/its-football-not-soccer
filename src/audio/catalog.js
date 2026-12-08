const base = import.meta.env.BASE_URL

function file(path) {
  return `${base}${path}`
}

// Per-file trims. Scene beds scale these further in the manager.
export const LEVELS = {
  stadium: 0.2,
  ui: 0.14,
  cheer: 0.4,
  page: 0.3,
  voice: 0.68,
}

export const CATALOG = {
  stadiumAmbience: {
    src: file("audio/stadium/stadium-ambience.mp3"),
    volume: LEVELS.stadium,
    loop: true,
  },
  crowdCheer: {
    src: file("audio/stadium/crowd-cheer.mp3"),
    volume: LEVELS.cheer,
  },
  crowdClap: {
    src: file("audio/stadium/crowd-clap.mp3"),
    volume: 0.16,
  },
  radioStatic: {
    src: file("audio/broadcast/radio-static.mp3"),
    volume: 0.14,
  },
  tvSwitch: {
    src: file("audio/broadcast/tv-switch.mp3"),
    volume: 0.18,
  },
  scoreboardBeep: {
    src: file("audio/broadcast/scoreboard-beep.mp3"),
    volume: LEVELS.ui,
  },
  pageTurn: {
    src: file("audio/fanzine/page-turn.mp3"),
    volume: LEVELS.page,
  },
  paperRustle: {
    src: file("audio/fanzine/paper-rustle.mp3"),
    volume: 0.2,
  },
  photocopier: {
    src: file("audio/fanzine/photocopier.mp3"),
    volume: 0.08,
    loop: true,
  },
  typewriter: {
    src: file("audio/fanzine/typewriter.mp3"),
    volume: 0.1,
  },
  select: {
    src: file("audio/ui/select.mp3"),
    volume: 0.16,
  },
  transition: {
    src: file("audio/ui/transition.mp3"),
    volume: 0.15,
  },
}

export const SCENES = {
  intro: { bed: null, gain: 0, fade: 0.6 },
  table: { bed: "stadiumAmbience", gain: 0.1, fade: 0.8 },
  reel: { bed: "stadiumAmbience", gain: 0.12, fade: 0.7 },
  gate: { bed: "stadiumAmbience", gain: 0.22, fade: 0.9 },
  tifo: { bed: "stadiumAmbience", gain: 0.24, fade: 1.1 },
  fanzine: { bed: "photocopier", gain: 0.07, fade: 1.6 },
}
