import { useSyncExternalStore } from "react"
import { audio } from "../audio/manager"

function subscribe(listener) {
  return audio.subscribe(listener)
}

function snapshot() {
  return audio.enabled
}

function Speaker({ off }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M1.6 6.1h2.3L7.4 3.1v9.8L3.9 9.9H1.6z" fill="currentColor" stroke="none" />
      {off ? (
        <path d="M9.6 6.1l4.2 3.8M13.8 6.1L9.6 9.9" />
      ) : (
        <path d="M10 5.5a3 3 0 0 1 0 5M12 3.6a5.2 5.2 0 0 1 0 8.8" />
      )}
    </svg>
  )
}

export default function SoundToggle() {
  const on = useSyncExternalStore(subscribe, snapshot, snapshot)
  return (
    <button
      type="button"
      className={on ? "sound-toggle" : "sound-toggle is-off"}
      aria-pressed={on}
      onClick={() => audio.setEnabled(!on)}
    >
      <Speaker off={!on} />
      <span className="sound-label">{on ? "Sound on" : "Sound off"}</span>
    </button>
  )
}
