import { useEffect, useRef } from "react"
import { audio } from "../audio/manager"
import { fanzineFor } from "../data/fanzines"

const FOLDERS = {
  brighton: "brighton",
  "nottingham-f": "nottingham",
  "crystal-palace": "crystal-palace",
}

function clamp01(value) {
  return Math.min(1, Math.max(0, value))
}

function segment(value, start, end) {
  return clamp01((value - start) / (end - start))
}

function smooth(value) {
  return value * value * (3 - 2 * value)
}

function lerp(from, to, value) {
  return from + (to - from) * value
}

function srcFor(clubId, file) {
  return `${import.meta.env.BASE_URL}fanzines/${FOLDERS[clubId]}/${file}`
}

function fitName(root) {
  const name = root.querySelector(".zine-name")
  if (!name) return
  const probe = name.cloneNode(true)
  probe.style.cssText = "position:absolute;visibility:hidden;left:auto;right:auto;width:max-content;font-size:100px;white-space:nowrap;"
  root.appendChild(probe)
  const width = probe.getBoundingClientRect().width
  probe.remove()
  const narrow = root.clientWidth <= 760
  const usable = narrow ? root.clientWidth - 44 : root.clientWidth
  const font = width > 0 ? (100 * usable * (narrow ? 0.92 : 0.9)) / width : 96
  const max = narrow ? 46 : 150
  const min = narrow ? 22 : 48
  name.style.fontSize = `${Math.max(min, Math.min(font, max))}px`
}

function bookFaces(zine) {
  return (zine?.pages ?? [])
    .filter((page) => !/inside page|^fanzine page$/i.test(page[1]))
    .slice(0, 12)
}

function showFace(image, page, clubId) {
  if (!image || !page || image.dataset.file === page[0]) return
  image.dataset.file = page[0]
  image.src = srcFor(clubId, page[0])
  image.alt = page[1]
}

function pose(progress, reduced) {
  const form = smooth(segment(progress, 0.04, 0.62))
  const settle = smooth(segment(progress, 0.45, 0.88))
  const tilt = reduced ? 0.15 : 1
  return {
    form,
    open: window.innerWidth > 760 ? 1.3 : 0.58,
    rx: lerp(0, 6, form) * tilt,
    ry: (lerp(0, -38, form) + lerp(0, 8, settle)) * tilt,
    x: 0,
    thick: form,
    story: smooth(segment(progress, 0.22, 0.7)),
  }
}

function bookTransform(x, y, pivot, rx, ry, rz, scrollRx, scrollRy, scale) {
  return `translate(-50%, 0) translate3d(${x}px, ${y + pivot}px, 0) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) translate3d(0px, ${-pivot}px, 0) rotateX(${scrollRx}deg) rotateY(${scrollRy}deg) scale(${scale})`
}

function pageFits(layoutW, layoutH, scale, rx, ry, rz, perspective, limitW, limitH) {
  const halfW = (layoutW * scale) / 2
  const halfH = (layoutH * scale) / 2
  const cz = Math.cos(rz)
  const sz = Math.sin(rz)
  const cy = Math.cos(ry)
  const sy = Math.sin(ry)
  const cx = Math.cos(rx)
  const sx = Math.sin(rx)
  for (const x0 of [-halfW, halfW]) {
    for (const y0 of [-halfH, halfH]) {
      let x = x0 * cz - y0 * sz
      let y = x0 * sz + y0 * cz
      let z = 0
      const yawed = x * cy + z * sy
      z = -x * sy + z * cy
      x = yawed
      const pitched = y * cx - z * sx
      z = y * sx + z * cx
      y = pitched
      const denom = perspective - z
      if (denom < 120) return false
      if (Math.abs((x * perspective) / denom) > limitW) return false
      if (Math.abs((y * perspective) / denom) > limitH) return false
    }
  }
  return true
}

function contain(stage, book, placed, held, next) {
  const tilt = Math.min(1, Math.max(Math.abs(held.rx), Math.abs(held.ry), Math.abs(held.rz)) / 12)
  if (tilt <= 0) return { x: next.x, y: placed.y, pivot: 0, scale: placed.scale }
  const width = stage.clientWidth || 1
  const height = stage.clientHeight || 1
  const layoutW = book.offsetWidth || width
  const layoutH = book.offsetHeight || height
  const perspective = Number.parseFloat(getComputedStyle(stage).perspective) || 1600
  const limitW = width / 2 - 36
  const limitH = height / 2 - 36
  const rx = ((held.rx + next.rx) * Math.PI) / 180
  const ry = ((held.ry + next.ry) * Math.PI) / 180
  const rz = (held.rz * Math.PI) / 180
  let low = 0.2
  let high = placed.scale
  if (!pageFits(layoutW, layoutH, low, rx, ry, rz, perspective, limitW, limitH)) {
    high = low
  } else {
    for (let i = 0; i < 12; i += 1) {
      const mid = (low + high) / 2
      if (pageFits(layoutW, layoutH, mid, rx, ry, rz, perspective, limitW, limitH)) low = mid
      else high = mid
    }
  }
  const eased = smooth(tilt)
  const scale = lerp(placed.scale, low * 0.92, eased)
  const pivot = ((layoutH * scale) / 2) * eased
  const y = lerp(placed.y, height / 2 - (layoutH * scale) / 2, eased)
  return { x: next.x, y, pivot, scale }
}

function seat(metrics, next) {
  const height = metrics.height || 1
  const width = metrics.width || 1
  const layoutWidth = metrics.layoutWidth || 0
  const wide = width > 760
  const open = wide && layoutWidth > 0 ? width / layoutWidth : next.open
  const titleBottom = metrics.titleBottom || 0
  const storyTop = metrics.storyTop || height
  const gap = 28
  const room = Math.max(240, storyTop - titleBottom - gap * 2)
  const endScale = Math.min(open, (room * 0.86) / height)
  const scale = lerp(open, endScale, next.form)
  if (!wide) {
    const endY = titleBottom + gap - (height * (1 - endScale)) / 2
    return { scale, y: lerp(0, endY, next.form), origin: "center center" }
  }
  return { scale, y: lerp(0, titleBottom + gap + 40, next.form), origin: "center top" }
}

export default function Fanzine({ clubId, onAbout, onTable, onBack }) {
  const zine = fanzineFor(clubId)
  const poster = zine?.poster
  const faces = bookFaces(zine)
  const cover = faces[0]
  const facesRef = useRef(faces)
  facesRef.current = faces
  const rootRef = useRef(null)
  const bookRef = useRef(null)
  const dragRef = useRef({ rx: 0, ry: 0, rz: 0, active: false, id: -1, px: 0, py: 0, spring: 0 })

  useEffect(() => {
    const scroller = rootRef.current
    const book = bookRef.current
    if (!scroller || !book) return undefined
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const drag = dragRef.current
    const stage = book.parentElement
    const front = book.querySelector(".zine-front:not(.zine-front-next)")
    const incoming = book.querySelector(".zine-front-next")
    const warm = facesRef.current.map((page) => {
      const img = new Image()
      img.decoding = "async"
      img.src = srcFor(clubId, page[0])
      return img
    })
    let metrics = { height: 1, width: 1, layoutWidth: 0, titleBottom: 0, storyTop: 1 }
    let shown = 0
    let loop = 0
    let liveUntil = 0
    let told = false
    let alive = true

    function measure() {
      const port = scroller.clientHeight || 1
      scroller.style.setProperty("--zine-port", `${port}px`)
      fitName(scroller)
      const name = stage.querySelector(".zine-name")
      const story = stage.querySelector(".zine-story")
      const height = stage.clientHeight || 1
      metrics = {
        height,
        width: stage.clientWidth || 1,
        layoutWidth: book.offsetWidth || 0,
        titleBottom: name ? name.offsetTop + name.offsetHeight : 0,
        storyTop: story ? story.offsetTop : height,
      }
    }

    function progress() {
      const max = scroller.scrollHeight - scroller.clientHeight
      if (max <= 1) return 0
      if (scroller.scrollTop >= max - 2) return 1
      return scroller.scrollTop / max
    }

    function render() {
      const next = pose(shown, reduced)
      const placed = seat(metrics, next)
      const held = dragRef.current
      const turned = contain(stage, book, placed, held, next)
      const transform = bookTransform(turned.x, turned.y, turned.pivot, held.rx, held.ry, held.rz, next.rx, next.ry, turned.scale)
      if (book.style.transform !== transform) {
        book.style.transformOrigin = placed.origin
        book.style.transform = transform
      }
      scroller.style.setProperty("--thick", next.thick.toFixed(3))
      scroller.style.setProperty("--story", next.story.toFixed(3))
      const pages = facesRef.current
      const count = pages.length
      const scaled = segment(shown, 0.24, 0.84) * Math.max(count - 1, 0)
      const index = Math.min(Math.max(count - 1, 0), Math.floor(scaled))
      showFace(front, pages[index], clubId)
      showFace(incoming, pages[Math.min(count - 1, index + 1)], clubId)
      if (incoming) incoming.style.opacity = String(count > 1 && index < count - 1 ? scaled - index : 0)
      if (next.thick > 0.35 && !told) {
        told = true
        audio.play("paperRustle", { gain: 0.2, throttle: 700, key: "zine-form" })
      } else if (next.thick < 0.08) {
        told = false
      }
    }

    function tick() {
      const target = progress()
      const gap = target - shown
      if (drag.active || reduced || Math.abs(gap) < 0.0004) shown = target
      else shown += gap * 0.5
      render()
      const follow = drag.active || drag.spring || performance.now() < liveUntil || Math.abs(target - shown) >= 0.0004
      if (alive && follow) loop = requestAnimationFrame(tick)
      else loop = 0
    }

    function wake() {
      if (!loop) loop = requestAnimationFrame(tick)
    }

    function onScroll() {
      liveUntil = performance.now() + 220
      wake()
    }

    function settle() {
      if (!alive || drag.active) return
      const ease = reduced ? 1 : 0.18
      drag.rx = lerp(drag.rx, 0, ease)
      drag.ry = lerp(drag.ry, 0, ease)
      drag.rz = lerp(drag.rz, 0, ease)
      const left = Math.abs(drag.rx) + Math.abs(drag.ry) + Math.abs(drag.rz)
      if (left < 0.4) {
        drag.rx = 0
        drag.ry = 0
        drag.rz = 0
        drag.spring = 0
      } else {
        drag.spring = requestAnimationFrame(settle)
      }
      wake()
    }

    function onPointerDown(event) {
      if (event.pointerType === "touch" || event.button !== 0) return
      event.preventDefault()
      drag.active = true
      drag.id = event.pointerId
      drag.px = event.clientX
      drag.py = event.clientY
      book.classList.add("is-dragging")
      if (drag.spring) cancelAnimationFrame(drag.spring)
      drag.spring = 0
      try {
        book.setPointerCapture(event.pointerId)
      } catch {
        /* pointer already gone */
      }
    }

    function onPointerMove(event) {
      if (!drag.active || event.pointerId !== drag.id) return
      const dx = event.clientX - drag.px
      const dy = event.clientY - drag.py
      drag.px = event.clientX
      drag.py = event.clientY
      const yaw = reduced ? 8 : 28
      const pitch = reduced ? 6 : 20
      const roll = reduced ? 4 : 12
      drag.ry = Math.min(yaw, Math.max(-yaw, drag.ry + dx * 0.16))
      drag.rx = Math.min(pitch, Math.max(-pitch, drag.rx - dy * 0.14))
      drag.rz = Math.min(roll, Math.max(-roll, drag.rz + dx * 0.045 - dy * 0.03))
      wake()
    }

    function onPointerUp(event) {
      if (!drag.active || event.pointerId !== drag.id) return
      drag.active = false
      drag.id = -1
      book.classList.remove("is-dragging")
      if (drag.spring) cancelAnimationFrame(drag.spring)
      drag.spring = requestAnimationFrame(settle)
    }

    function onResize() {
      measure()
      wake()
    }

    measure()
    shown = progress()
    render()
    warm.forEach((img) => {
      if (img.decode) img.decode().catch(() => {})
    })
    scroller.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onResize)
    book.addEventListener("pointerdown", onPointerDown)
    book.addEventListener("pointermove", onPointerMove)
    book.addEventListener("pointerup", onPointerUp)
    book.addEventListener("pointercancel", onPointerUp)
    return () => {
      alive = false
      scroller.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onResize)
      book.removeEventListener("pointerdown", onPointerDown)
      book.removeEventListener("pointermove", onPointerMove)
      book.removeEventListener("pointerup", onPointerUp)
      book.removeEventListener("pointercancel", onPointerUp)
      book.classList.remove("is-dragging")
      if (loop) cancelAnimationFrame(loop)
      if (drag.spring) cancelAnimationFrame(drag.spring)
      drag.active = false
      drag.rx = 0
      drag.ry = 0
      drag.rz = 0
    }
  }, [clubId, poster?.name, faces.length, cover?.[0], poster?.bg])

  useEffect(() => {
    function onKey(event) {
      const scroller = rootRef.current
      if (!scroller) return
      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault()
        scroller.scrollBy({ top: scroller.clientHeight * 0.72, behavior: "auto" })
      }
      if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault()
        scroller.scrollBy({ top: -scroller.clientHeight * 0.72, behavior: "auto" })
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  if (!zine || !poster || !cover) return null

  const style = {
    "--poster-bg": poster.bg,
    "--poster-title": poster.title,
    "--poster-copy": poster.copy,
    "--poster-menu": poster.menu,
    "--poster-stroke": poster.stroke,
  }

  return (
    <div className="zine" style={style} ref={rootRef}>
      <nav className="zine-menu" aria-label="Sections">
        <button type="button" onClick={onAbout}>
          ABOUT
        </button>
        <button type="button" onClick={onTable}>
          TABLE
        </button>
        <button type="button" aria-current="true">
          FANZINE
        </button>
        <button type="button" onClick={onBack}>
          REEL
        </button>
      </nav>
      <div className="zine-sticky">
        <div className="zine-stage">
          <h1 className="zine-name" data-text={poster.name}>
            {poster.name}
          </h1>
          <div className="zine-book" ref={bookRef}>
            <div className="zine-binding">
              <img
                className="zine-front"
                draggable={false}
                decoding="async"
                data-file={cover[0]}
                src={srcFor(clubId, cover[0])}
                alt={cover[1]}
                onLoad={(event) => {
                  const image = event.currentTarget
                  if (!image.naturalWidth || !bookRef.current) return
                  bookRef.current.style.aspectRatio = `${image.naturalWidth} / ${image.naturalHeight}`
                  window.dispatchEvent(new Event("resize"))
                }}
              />
              {faces[1] ? (
                <img
                  className="zine-front zine-front-next"
                  draggable={false}
                  decoding="async"
                  data-file={faces[1][0]}
                  src={srcFor(clubId, faces[1][0])}
                  alt=""
                />
              ) : null}
              <div className="zine-spine" />
              <div className="zine-edge" />
            </div>
          </div>
          <p className="zine-story">{zine.story}</p>
        </div>
      </div>
      <div className="zine-spacer" />
    </div>
  )
}
