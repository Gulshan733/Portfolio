import { useCallback, useEffect, useRef, useState } from 'react'

export const IDS = ['open', 'build', 'work', 'mind', 'exp', 'end']
const COUNT = { build: 5, work: 4 }
const clamp = (x) => Math.min(Math.max(x, 0), 1)
const stepOf = (p, n) => {
  const v = Math.min(clamp(p), 0.99999) * n
  const i = Math.floor(v)
  return i < n - 1 && v - i > 0.78 ? i + 1 : i
}
let box = []
let view = 0 // height of a pinned screen: unlike innerHeight it stays put when a phone's address bar slides away
const measure = () => {
  view = document.getElementById(IDS[0]).firstElementChild.offsetHeight
  box = IDS.map((id) => {
    const el = document.getElementById(id)
    return [el.offsetTop, el.offsetHeight]
  })
}
/** Scroll position -> timeline. Room number + 0..0.8 while its words are pinned, 0.8..1 while travelling. */
function timeline(y = scrollY, vh = view) {
  let i = IDS.length - 1
  while (i > 0 && y < box[i][0]) i--
  const [top, h] = box[i]
  const hold = Math.max(h - vh, 1)
  const d = y - top
  if (i === IDS.length - 1) return i + 0.8 * clamp(d / hold)
  return d < hold ? i + (0.8 * d) / hold : i + 0.8 + (0.2 * (d - hold)) / vh
}

export function useWorld(canvas, ride) {
  const world = useRef(null)
  const [mode, setMode] = useState('loading') // loading | ready | flat
  const [at, setAt] = useState({ room: 0, build: 0, work: 0 })

  const goTo = useCallback((id, step) => {
    measure()
    const i = IDS.indexOf(id)
    const [top, h] = box[i]
    const f = COUNT[id] ? ((step ?? 0) + 0.28) / COUNT[id] : id === 'open' ? 0 : id === 'end' ? 0.6 : 0.35
    scrollTo({ top: top + (h - view) * f, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [])

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let dead = false
    let cur = ''
    const root = document.documentElement
    const meta = document.querySelector('meta[name=theme-color]')
    measure()
    const pins = IDS.map((id) => document.getElementById(id).firstElementChild)
    const seen = []
    const read = () => {
      const T = timeline()
      const next = { room: Math.min(Math.floor(T + 0.1), 5), build: stepOf((T - 1) / 0.8, 5), work: stepOf((T - 2) / 0.8, 4) }
      const k = JSON.stringify(next)
      if (k !== cur) {
        cur = k
        setAt(next)
      }
      // words leave before they reach the header, and arrive once the last ones are gone
      pins.forEach((el, i) => {
        const gone = (scrollY - (box[i][0] + box[i][1] - view)) / view
        const come = (box[i][0] - scrollY) / view
        const o = Math.min(i === 5 ? 1 : clamp(1 - (gone - 0.04) * 3.4), i === 0 ? 1 : clamp(1 - (come - 0.12) * 1.7))
        if (o !== seen[i]) el.style.opacity = seen[i] = o
      })
      if (world.current) world.current.target = T
      if (still || !world.current || import.meta.env.MODE === 'test') ride.current?.(T)
    }
    read()
    const size = () => {
      measure()
      world.current?.resize()
      read()
    }
    const move = (e) => {
      const w = world.current
      if (!w) return
      w.pointer(e.clientX, e.clientY)
      if (!e.target.closest?.('a,button,input')) w.pressLetter()
    }
    addEventListener('scroll', read, { passive: true })
    addEventListener('resize', size)
    addEventListener('pointermove', move, { passive: true })
    addEventListener('pointerdown', move, { passive: true })

    const start = async () => {
      try {
        const [{ World }] = await Promise.all([
          import('./world/world.js'),
          document.fonts.load('900 100px "Mona Sans Variable"', 'Swim'),
          document.fonts.load('500 40px "Mona Sans Variable"', 'Stock'),
        ])
        if (dead) return
        const w = new World(canvas.current, { still })
        world.current = w
        w.on('ink', (ink, th) => {
          const c = '#' + th.fog.getHexString()
          root.style.setProperty('--ink', ink)
          root.style.setProperty('--ground', c)
          root.style.setProperty('--bar', th.bar)
          root.style.setProperty('--on-bar', th.onBar)
          if (meta) meta.content = c
        })
        measure()
        read()
        w.T = w.target
        await w.prepare(import.meta.env.MODE !== 'test')
        if (dead) return
        read()
        w.T = w.target
        w.tick(performance.now() / 1000)
        setMode('ready')
        if (import.meta.env.MODE === 'test') return void (window.__w = w)
        const loop = (ms) => {
          raf = requestAnimationFrame(loop)
          w.beat(ms)
          if (!still) ride.current?.(w.T)
        }
        raf = requestAnimationFrame(loop)
      } catch (err) {
        console.warn('3D is off:', err?.message)
        setMode('flat')
      }
    }
    start()
    return () => {
      dead = true
      cancelAnimationFrame(raf)
      removeEventListener('scroll', read)
      removeEventListener('resize', size)
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', move)
      world.current?.dispose()
      world.current = null
    }
  }, [canvas, ride])

  return { world, mode, at, goTo }
}
