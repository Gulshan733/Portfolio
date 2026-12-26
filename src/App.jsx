import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useWorld, IDS } from './useWorld.js'
import { person, make, jobs } from './data/person.js'
import { projects } from './data/projects.js'
import { facts } from './data/facts.js'
import Ask from './ui/Ask.jsx'
import { Arrow } from './ui/icons.jsx'

const NAV = [['build', 'What I build'], ['work', 'Work'], ['mind', 'AI'], ['exp', 'Experience'], ['end', 'Contact']]
const SCRIM = [0.42, 0.42, 0.56, 1, 0.84, 0.56] // how far the ground rises behind the words on tall screens
const FLAT = ['#d23c08', '#8a1545', '#17100a', '#1523c9', '#05402c', '#a33d00']

// Big words arrive letter by letter; screen readers get the plain text
function Big({ children, lines }) {
  let n = 0
  return (
    <>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {(lines || children.split(' ')).map((word) => (
          <span className="lift" key={word}>
            {[...word].map((c, i) => <span key={i} style={{ '--i': n++ }}>{c === ' ' ? '\u00a0' : c}</span>)}
          </span>
        ))}
      </span>
    </>
  )
}
// The menu's own track: its ball crosses each label while you are in that room
function Menu({ current, jump, ride }) {
  const strip = useRef(null)
  const ball = useRef(null)
  useLayoutEffect(() => {
    let stops = []
    let T = 0
    const place = (t) => {
      T = t
      let i = 0
      while (i < stops.length - 2 && t > stops[i + 1][0]) i++
      const [a, x] = stops[i]
      const [b, y] = stops[i + 1]
      const p = x + (y - x) * Math.min(Math.max((t - a) / (b - a), 0), 1)
      ball.current.style.transform = `translateX(${p.toFixed(2)}px) rotate(${(p / 6).toFixed(3)}rad)`
    }
    const measure = () => {
      stops = [[0, 15]]
      for (const el of strip.current.querySelectorAll('a[data-t]')) if (el.offsetWidth) stops.push([+el.dataset.t, el.offsetLeft + 14], [+el.dataset.t + 0.8, el.offsetLeft + el.offsetWidth - 26])
      place(T)
    }
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(strip.current)
    ride.current = place
    return () => seen.disconnect()
  }, [ride])
  return (
    <nav ref={strip} aria-label="Rooms" className="strip">
      {NAV.map(([id, label]) => (
        <a key={id} aria-label={label} data-t={IDS.indexOf(id)} href={`#${id}`} onClick={jump(id)} aria-current={current === id ? 'true' : undefined} className={id === 'build' || id === 'mind' ? 'wide' : ''}>
          <span className="flip" data-label={label}><span>{label}</span></span>
        </a>
      ))}
      {person.resume && <a href={person.resume} target="_blank" rel="noreferrer">Résumé</a>}
      <i className="rail" aria-hidden="true" />
      <i ref={ball} className="bead" aria-hidden="true" />
    </nav>
  )
}
function Room({ id, vh, label, children }) {
  return (
    <section id={id} aria-label={label} style={{ height: `${vh}svh` }}>
      <div className="pin">{children}</div>
    </section>
  )
}

export default function App() {
  const canvas = useRef(null)
  const ride = useRef(null)
  const { world, mode, at, goTo } = useWorld(canvas, ride)
  const [copied, setCopied] = useState(false)
  const tip = useRef(null)
  const project = projects[at.work]

  useEffect(() => {
    if (mode === 'flat') document.documentElement.style.setProperty('--ground', FLAT[at.room])
  }, [mode, at.room])

  // point at any sphere in the AI room to read the fact it stands for
  useEffect(() => {
    if (at.room !== 3 || mode !== 'ready') return
    const over = (e) => {
      const w = world.current
      const el = tip.current
      if (!w || !el) return
      let best = 34
      let hit = -1
      if (!e.target.closest?.('a,button,input,.col'))
        facts.forEach((_, i) => {
          const [x, y] = w.where(i)
          const d = Math.hypot(x - e.clientX, y - e.clientY)
          if (d < best) [best, hit] = [d, i]
        })
      el.classList.toggle('on', hit >= 0)
      if (hit < 0) return
      el.textContent = facts[hit].t
      const [x, y] = w.where(hit)
      const W = el.offsetWidth
      const H = el.offsetHeight
      el.style.transform = `translate(${Math.min(Math.max(x - W / 2, 12), innerWidth - W - 12)}px, ${y - H - 30 < 70 ? y + 30 : y - H - 30}px)`
    }
    const el = tip.current
    addEventListener('pointermove', over, { passive: true })
    addEventListener('pointerdown', over, { passive: true })
    return () => {
      removeEventListener('pointermove', over)
      removeEventListener('pointerdown', over)
      el?.classList.remove('on')
    }
  }, [at.room, mode, world])

  const hits = (list) => {
    const w = world.current
    if (!w) return
    w.rooms.mind.ask(list, w.still ? 0 : w.clock)
    w.dirty = true
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      location.href = `mailto:${person.email}`
    }
  }
  const jump = (id) => (e) => {
    e.preventDefault()
    goTo(id)
  }

  return (
    <div className={mode}>
      <a href="#work" onClick={jump('work')} className="pill sr-only z-50 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:inline-flex">Skip to work</a>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <div className="scrim" aria-hidden="true" style={{ '--s': SCRIM[at.room] }} />

      <header className="bar">
        <a href="#open" onClick={jump('open')} className={`strip name ${at.room ? 'big' : 'home'}`} aria-label="Gulshan Lulla, start">
          {at.room ? <><b>Gulshan Lulla</b><b aria-hidden="true">GL</b></> : 'AI engineer, India'}
        </a>
        <Menu current={IDS[at.room]} jump={jump} ride={ride} />
      </header>

      <main>
        <Room id="open" vh={165} label="Start">
          <div className="hero">
            <h1 className={mode === 'flat' ? 'big mb-6 text-[clamp(3rem,13vw,6rem)]' : 'sr-only'}>Gulshan Lulla</h1>
            <p className="big text-[clamp(2.1rem,4.6vw,4.25rem)]">I build everything.</p>
            {mode === 'flat' ? (
              <p className="mt-3 text-xl font-bold">Apps, websites, ERPs and AI agents.</p>
            ) : (
              <a href="#build" onClick={jump('build')} className="big follow">
                <span className="sr-only">Follow the ball.</span>
                <span aria-hidden="true">{[...'Follow the ball.'].map((c, i) => <span key={i} style={{ '--i': i }}>{c === ' ' ? '\u00a0' : c}</span>)}</span>
                <i aria-hidden="true"><i /></i>
              </a>
            )}
          </div>
        </Room>

        <Room id="build" vh={380} label="What I build">
          <h2 className="sr-only">What I build</h2>
          <ul className="stack col">
            {make.map((m, i) => (
              <li key={m} className={at.build === i ? 'on' : ''}>
                <p className="big text-[clamp(3rem,6.2vw,6rem)]"><Big>{m}</Big></p>
              </li>
            ))}
          </ul>
        </Room>

        <Room id="work" vh={350} label="Work">
          <h2 className="sr-only">Work</h2>
          <ul className="stack col">
            {projects.map((p, i) => (
              <li key={p.id} className={at.work === i ? 'on' : ''}>
                <img className="shot mb-6 hidden w-full rounded-2xl" src={`${import.meta.env.BASE_URL}work/${p.shots[0]}.webp`} alt="" loading="lazy" />
                <h3 className="big text-[clamp(2.4rem,4.3vw,4.2rem)]"><Big>{p.name}</Big></h3>
                <p className="fade mt-3 max-w-[24rem] text-lg leading-snug font-medium sm:text-xl">{p.line}</p>
                <p className="fade mt-6">
                  {p.href ? <a className="pill" href={p.href} target="_blank" rel="noreferrer" onFocus={() => at.work !== i && goTo('work', i)}>{p.host} <Arrow out /></a> : <span className="inline-flex min-h-11 items-center text-lg font-bold">{p.note}</span>}
                </p>
              </li>
            ))}
          </ul>
          {project.href && mode === 'ready' && at.room === 2 && <a className="onboard" href={project.href} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true" title={`Open ${project.host}`} />}
        </Room>

        <Room id="mind" vh={200} label="AI">
          <div className="col">
            <h2 className="big text-[clamp(2.2rem,4.2vw,4.2rem)]">AI that checks first.</h2>
            <p className="mt-3 max-w-[25rem] text-pretty text-lg leading-snug font-medium">My job now: RAG and agents. Ask this one. If it doesn’t know, it says so.</p>
            <Ask onHits={hits} goTo={goTo} />
          </div>
        </Room>

        <Room id="exp" vh={170} label="Experience">
          <div className="col">
            <h2 className="big text-[clamp(2.2rem,4.2vw,4.2rem)]">Experience</h2>
            <ul className="jobs mt-6">
              {jobs.map(([a, b, c]) => (
                <li key={a} className="job">
                  <h3>{a} <span>{b}</span></h3>
                  <p>{c}</p>
                </li>
              ))}
            </ul>
            {person.resume && <a className="pill mt-6" href={person.resume} target="_blank" rel="noreferrer">Résumé <Arrow out /></a>}
          </div>
        </Room>

        <Room id="end" vh={180} label="Contact">
          <div className="col">
            <h2 className="big text-[clamp(2.7rem,6vw,5.75rem)]">Let’s talk.</h2>
            <a className="mail" href={`mailto:${person.email}`}>{person.email}</a>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
              <button type="button" className="pill" onClick={copy}><span aria-live="polite">{copied ? 'Copied' : 'Copy email'}</span></button>
              <a className="link" href={person.github} target="_blank" rel="noreferrer">GitHub</a>
              <a className="link" href={person.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
            </div>
          </div>
        </Room>
      </main>
      <div ref={tip} className="tip" role="status" />
    </div>
  )
}
