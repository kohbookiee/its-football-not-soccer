import { CATALOG, SCENES } from "./catalog"

const STORAGE_KEY = "ifns-sound"
const MAX_VOICES = 4

function readEnabled() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "on"
  } catch {
    return false
  }
}

function writeEnabled(enabled) {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off")
  } catch {
    // Private mode can block storage. The button still works for this visit.
  }
}

class AudioManager {
  constructor() {
    this.enabled = readEnabled()
    this.running = false
    this.scene = null
    this.context = null
    this.master = null
    this.buses = null
    this.bed = null
    this.bedTarget = 0
    this.bedToken = 0
    this.tifoSettled = false
    this.broken = false
    this.buffers = new Map()
    this.missing = new Set()
    this.inflight = new Map()
    this.last = new Map()
    this.voices = 0
    this.listeners = new Set()
    this.scrubFrom = null
    this.scrubNow = null
    this.armGesture()
  }

  subscribe(listener) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  emit() {
    this.listeners.forEach((listener) => listener())
  }

  armGesture() {
    const startIfChosen = () => {
      if (!this.enabled || this.running) return
      this.start()
    }
    window.addEventListener("pointerdown", startIfChosen)
    window.addEventListener("keydown", startIfChosen)
  }

  async unlock() {
    if (this.broken) return
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) {
        this.broken = true
        return
      }
      try {
        this.context = new Context()
        this.master = this.context.createGain()
        this.master.gain.value = 0
        this.master.connect(this.context.destination)
        this.buses = {
          ambience: this.context.createGain(),
          sfx: this.context.createGain(),
        }
        this.buses.ambience.connect(this.master)
        this.buses.sfx.connect(this.master)
      } catch {
        this.broken = true
        this.context = null
        return
      }
    }
    if (this.context.state === "suspended") {
      try {
        await this.context.resume()
      } catch {
        // A second gesture can resume it. The rest of the site keeps working.
      }
    }
  }

  fade(param, value, seconds) {
    if (!this.context || !param) return
    const now = this.context.currentTime
    const current = Number.isFinite(param.value) ? param.value : 0
    param.cancelScheduledValues(now)
    param.setValueAtTime(current, now)
    param.linearRampToValueAtTime(value, now + Math.max(0.05, seconds))
  }

  async start() {
    if (!this.enabled || this.broken) return
    await this.unlock()
    if (!this.context) return
    this.missing.clear()
    this.running = true
    // A ramp scheduled in the same turn the context starts is dropped, so the
    // master stays at 0 and every bus is silent. Set the level directly.
    // The bed still fades in once its file has decoded.
    if (this.context.currentTime < 0.05) this.master.gain.value = 1
    else this.fade(this.master.gain, 1, 0.45)
    this.applyBed()
  }

  setEnabled(enabled) {
    this.enabled = enabled
    writeEnabled(enabled)
    this.emit()
    if (!enabled) {
      if (this.master) this.fade(this.master.gain, 0, 0.25)
      return
    }
    this.start()
  }

  setScene(next) {
    if (!SCENES[next] || next === this.scene) return
    const previous = this.scene
    this.scene = next
    if (next !== "tifo") this.tifoSettled = false
    this.applyBed()
    if (!this.running || !this.enabled) return
    if (next === "table" && previous === "intro") {
      this.play("scoreboardBeep", { gain: 0.1, key: "enter-table" })
    }
  }

  approach(amount) {
    if (this.scene !== "tifo" || !this.bed) return
    if (this.bed.id !== "stadiumAmbience") return
    const base = this.tifoSettled ? 0.16 : 0.18
    const target = base + Math.min(1, Math.max(0, amount)) * 0.16
    if (Math.abs(this.bedTarget - target) < 0.02) return
    this.bedTarget = target
    this.fade(this.bed.gain.gain, target, 0.4)
  }

  settleCrowd() {
    if (this.scene !== "tifo" || !this.bed) return
    this.tifoSettled = true
    this.bedTarget = 0.15
    this.fade(this.bed.gain.gain, 0.15, 0.8)
  }

  cheer() {
    this.play("crowdCheer", { gain: 0.42, duration: 4.2, key: "tifo-cheer" })
  }

  beginScrub(seasonId) {
    this.scrubFrom = seasonId
    this.scrubNow = seasonId
    this.play("scoreboardBeep", { gain: 0.06, throttle: 180, key: "scrub" })
  }

  scrubTick(seasonId) {
    if (!seasonId || seasonId === this.scrubNow) return
    this.scrubNow = seasonId
    this.play("scoreboardBeep", { gain: 0.07, throttle: 220, key: "scrub" })
  }

  endScrub() {
    if (this.scrubFrom && this.scrubNow && this.scrubFrom !== this.scrubNow) {
      this.play("tvSwitch", { gain: 0.18, throttle: 360, key: "season" })
    }
    this.scrubFrom = null
    this.scrubNow = null
  }

  confirmSeason() {
    this.play("tvSwitch", { gain: 0.16, throttle: 320, key: "season" })
  }

  play(id, options = {}) {
    if (!this.enabled || !this.running || this.broken) return
    const entry = CATALOG[id]
    if (!entry || this.missing.has(id)) return
    const slot = options.key || id
    const nowMs = performance.now()
    if (options.throttle) {
      const last = this.last.get(slot) || 0
      if (nowMs - last < options.throttle) return
    }
    this.last.set(slot, nowMs)
    if (this.voices >= MAX_VOICES) return
    this.voices += 1
    this.load(id).then((buffer) => {
      if (!buffer || !this.enabled || !this.running || !this.context) {
        this.voices = Math.max(0, this.voices - 1)
        return
      }
      const gain = this.context.createGain()
      const level = options.gain ?? entry.volume
      const when = this.context.currentTime + (options.delay || 0)
      gain.gain.setValueAtTime(level, when)
      if (options.duration) {
        const end = when + options.duration
        gain.gain.setValueAtTime(level, Math.max(when, end - 0.45))
        gain.gain.linearRampToValueAtTime(0, end)
      }
      gain.connect(this.buses.sfx)
      const source = this.context.createBufferSource()
      source.buffer = buffer
      source.connect(gain)
      source.onended = () => {
        this.voices = Math.max(0, this.voices - 1)
        source.disconnect()
        gain.disconnect()
      }
      try {
        source.start(when)
        if (options.duration) source.stop(when + options.duration + 0.05)
      } catch {
        this.voices = Math.max(0, this.voices - 1)
      }
    })
  }

  async applyBed() {
    if (!this.running || !this.context) return
    const scene = this.scene
    const spec = SCENES[scene]
    if (!spec) return
    const token = ++this.bedToken
    if (!spec.bed) {
      this.stopBed(spec.fade)
      return
    }
    const buffer = await this.load(spec.bed)
    if (token !== this.bedToken || this.scene !== scene || !this.running) return
    if (!buffer) {
      this.stopBed(spec.fade)
      return
    }
    if (this.bed && this.bed.id === spec.bed) {
      this.bedTarget = spec.gain
      this.fade(this.bed.gain.gain, spec.gain, spec.fade)
      return
    }
    this.stopBed(spec.fade)
    const gain = this.context.createGain()
    gain.gain.setValueAtTime(0, this.context.currentTime)
    gain.connect(this.buses.ambience)
    const source = this.context.createBufferSource()
    source.buffer = buffer
    source.loop = Boolean(CATALOG[spec.bed]?.loop)
    source.connect(gain)
    try {
      source.start()
    } catch {
      gain.disconnect()
      return
    }
    this.bed = { id: spec.bed, source, gain }
    this.bedTarget = spec.gain
    this.fade(gain.gain, spec.gain, spec.fade)
  }

  stopBed(fade = 0.5) {
    const bed = this.bed
    if (!bed || !this.context) return
    this.bed = null
    const now = this.context.currentTime
    const current = Number.isFinite(bed.gain.gain.value) ? bed.gain.gain.value : 0
    bed.gain.gain.cancelScheduledValues(now)
    bed.gain.gain.setValueAtTime(current, now)
    bed.gain.gain.linearRampToValueAtTime(0, now + fade)
    window.setTimeout(() => {
      try {
        bed.source.stop()
      } catch {
        // The source may already have ended.
      }
      bed.source.disconnect()
      bed.gain.disconnect()
    }, fade * 1000 + 40)
  }

  load(id) {
    if (this.buffers.has(id)) return Promise.resolve(this.buffers.get(id))
    if (this.missing.has(id)) return Promise.resolve(null)
    if (this.inflight.has(id)) return this.inflight.get(id)
    const entry = CATALOG[id]
    if (!entry || !this.context) return Promise.resolve(null)
    const job = (async () => {
      try {
        const response = await fetch(entry.src)
        if (!response.ok) throw new Error("missing")
        const data = await response.arrayBuffer()
        const buffer = await this.context.decodeAudioData(data.slice(0))
        this.buffers.set(id, buffer)
        return buffer
      } catch {
        this.missing.add(id)
        return null
      } finally {
        this.inflight.delete(id)
      }
    })()
    this.inflight.set(id, job)
    return job
  }
}

export const audio = window.__ifnsAudio || new AudioManager()
if (!window.__ifnsAudio) window.__ifnsAudio = audio
