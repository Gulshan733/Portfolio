import '@fontsource-variable/familjen-grotesk'
import './style.css'
import { Player } from './player.js'
import { TRACKS } from './groove.js'
import { Metro } from './map.js'
import { notes } from './notes.js'
import logos from './logos.json'

const $ = (s) => document.getElementById(s)
const FACE = '"Familjen Grotesk Variable", sans-serif'
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const body = document.body
const root = document.documentElement
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b)
const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x))
const LAST = 4
const player = new Player()
let world = null

/* ---------- five stops, a short scroll apart ---------- */
let s = 0 // where we are, smoothed
let goal = 0 // where the scroll bar says we should be
let glide = null
let lastMove = 0
let way = 1
let touching = false
const leg = () => ($('run').offsetHeight - innerHeight) / LAST
const goto = (n, time = 0.95) => {
  n = clamp(n, 0, LAST)
  if (still) return scrollTo(0, n * leg())
  glide = { from: scrollY, to: n * leg(), t: 0, time: time * (1 + 0.18 * Math.max(0, Math.abs(n - goal) - 1)) }
}
const stopGlide = () => { glide = null; film = null; body.classList.remove('film') }
addEventListener('scroll', () => {
  const g = clamp(scrollY / leg(), 0, LAST)
  if (glide) return (goal = g)
  if (Math.abs(g - goal) > 0.0005) way = g > goal ? 1 : -1
  goal = g
  lastMove = performance.now()
}, { passive: true })
addEventListener('wheel', stopGlide, { passive: true })
addEventListener('touchstart', () => { touching = true; stopGlide() }, { passive: true })
for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { touching = false; lastMove = performance.now() }, { passive: true })
function travel(dt) {
  if (glide) {
    glide.t += dt / glide.time
    const k = clamp(glide.t)
    scrollTo(0, glide.from + (glide.to - glide.from) * (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2))
    goal = clamp(scrollY / leg(), 0, LAST)
    if (k >= 1) glide = null
  } else if (!touching && !still && performance.now() - lastMove > 130) {
    // nobody should be left standing between two stops
    const a = Math.floor(goal + 0.001)
    const f = goal - a
    if (f > 0.012 && f < 0.988) goto(way > 0 ? (f > 0.08 ? a + 1 : a) : f < 0.92 ? a : a + 1, 0.8)
  }
  s += (goal - s) * (still ? 1 : 1 - Math.exp(-dt * 9))
  if (Math.abs(goal - s) < 0.0006) s = goal
}
const links = [...document.querySelectorAll('[data-stop]')]
links.forEach((a) => (a.onclick = (e) => { e.preventDefault(); stopGlide(); goto(+a.dataset.stop) }))

/* ---------- play it for me ---------- */
let film = null
const HOLD = [0, 15.5, 8.5, 9, 0]
$('start').onclick = () => {
  world?.press('start')
  player.p = 0
  goto(1, 1.5)
  film = { at: 1, t: 0 }
  body.classList.add('film')
}
function roll(dt) {
  if (!film || glide) return
  film.t += dt
  if (film.t < HOLD[film.at]) return
  if (film.at >= LAST) return stopGlide()
  film.at++
  film.t = 0
  goto(film.at, 1.7)
}

/* ---------- words follow the needle ---------- */
const articles = [...document.querySelectorAll('.captions article')]
const list = $('tracks')
let shown = -1
articles.forEach((a, i) => {
  const li = document.createElement('li')
  const b = document.createElement('button')
  b.textContent = a.querySelector('h2').textContent
  b.onclick = () => { stopGlide(); player.go(i) }
  li.append(b)
  list.append(li)
})
function say() {
  const t = player.track
  if (t === shown) return
  shown = t
  articles.forEach((a, i) => a.classList.toggle('on', i === t))
  ;[...list.children].forEach((li, i) => li.firstChild.toggleAttribute('aria-current', i === t))
  const href = articles[t].dataset.href
  href ? ($('card').href = href) : $('card').removeAttribute('href')
  $('record').setAttribute('aria-valuenow', t + 1)
  $('record').setAttribute('aria-valuetext', articles[t].querySelector('h2').textContent)
}
$('next').onclick = () => { stopGlide(); world?.press('next'); player.go(player.track + 1) }
let sound = null
$('sound').onclick = async () => {
  world?.press('sound')
  sound ||= new (await import('./sound.js')).Sound()
  const on = await sound.toggle()
  $('sound').setAttribute('aria-pressed', on)
  $('sound').lastElementChild.textContent = on ? 'Sound on' : 'Sound off'
}
/* hands on the record */
const rec = $('record')
let hand = null
const angle = (e) => {
  const b = rec.getBoundingClientRect()
  return Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2))
}
rec.addEventListener('pointerdown', (e) => {
  if (Math.round(s) === 0) return goto(1)
  stopGlide()
  if (e.pointerType === 'mouse') rec.setPointerCapture(e.pointerId)
  hand = { a: angle(e), t: performance.now() }
  player.cue = null
  player.held = true
})
rec.addEventListener('pointermove', (e) => {
  if (!hand) return
  const a = angle(e)
  let d = a - hand.a
  if (d > Math.PI) d -= 2 * Math.PI
  if (d < -Math.PI) d += 2 * Math.PI
  d /= 2 * Math.PI
  const now = performance.now()
  player.vel += (d / (Math.max(now - hand.t, 4) / 1000) - player.vel) * 0.35
  hand.a = a
  hand.t = now
  player.push(d)
})
const letGo = () => {
  if (!hand) return
  if (performance.now() - hand.t > 90) player.vel = 0
  hand = null
  player.held = false
}
rec.addEventListener('pointerup', letGo)
rec.addEventListener('pointercancel', letGo)

/* ---------- the stack ---------- */
const FLOORS = [
  ['Cloud', [['aws', 'AWS'], ['azure', 'Azure'], ['kubernetes', 'Kubernetes']], 'Awake at 3 a.m.'],
  ['Data', [['postgres', 'PostgreSQL'], ['kafka', 'Kafka'], ['redis', 'Redis']], 'Written down. Twice.'],
  ['AI', [['langchain', 'LangChain'], ['openai', 'OpenAI'], ['mcp', 'MCP']], 'An agent checks it’s really you.'],
  ['Services', [['java', 'Java'], ['spring', 'Spring Boot'], ['python', 'Python']], 'Java checks the rules.'],
  ['Screen', [['react', 'React'], ['typescript', 'TypeScript'], ['tailwind', 'Tailwind']], '₹500 for chai.'],
]
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${logos[k]}"/></svg>`
const floors = FLOORS.map(([name, tech]) => {
  const li = document.createElement('li')
  li.innerHTML = `<b>${name}</b><span>${tech.map(([k, n]) => `<i>${icon(k)}<em>${n}</em></i>`).join('')}</span>`
  $('floors').prepend(li)
  return li
})
const ties = FLOORS.map(() => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); $('ties').append(l); return l })
const news = (i) => {
  floors.forEach((f, k) => f.classList.toggle('on', k === i))
  $('news').textContent = i < 0 ? 'Paid. Enjoy the chai.' : FLOORS[i][2]
}
let quiet = 0
$('send').onclick = () => { stopGlide(); quiet = 0; world?.pay() }
function stack(dt) {
  const on = clamp(1 - Math.abs(s - 2) / 0.5)
  $('stack').style.opacity = ease(on * 1.4)
  $('stack').classList.toggle('live', on > 0.02)
  $('stack').inert = on < 0.5
  if (!on || !world) return
  if (Math.abs(s - 2) < 0.03) { if (!world.fall && (quiet += dt) > (quiet > 90 ? 99 : 0.7)) { world.pay(); quiet = -6 } } else quiet = 0
  const c = world.corners()
  const tall = world.tallScreen
  const x = Math.min(Math.max(...c.map((p) => p[0])) + (tall ? 16 : 54), innerWidth - Math.max(...floors.map((f) => f.offsetWidth)) - 14)
  const least = tall ? 50 : 64
  const ys = c.map((p) => p[1])
  const step = Math.max(least, (ys[0] - ys[4]) / 4)
  const mid = clamp((ys[0] + ys[4]) / 2, innerHeight * 0.13 + 2 * step + 26, innerHeight * 0.95 - 2 * step)
  floors.forEach((li, i) => {
    const y = mid + (2 - i) * step
    li.style.transform = `translate(${x}px,${y}px) translateY(-50%)`
    ties[i].setAttribute('points', `${c[i][0] - 2},${ys[i]} ${x - (tall ? 5 : 12)},${y}`)
  })
}
/* turn it in your hands */
let grab = null
$('grab').addEventListener('pointerdown', (e) => { stopGlide(); grab = [e.clientX, e.clientY, world.spun.ga, world.spun.gb]; $('grab').setPointerCapture(e.pointerId) })
$('grab').addEventListener('pointermove', (e) => {
  if (!grab) return
  world.spun.ga = clamp(grab[2] - (e.clientX - grab[0]) / 260, -2.2, 2.2)
  if (e.pointerType === 'mouse') world.spun.gb = clamp(grab[3] - (e.clientY - grab[1]) / 260, -1.06, 0.24)
})
for (const n of ['pointerup', 'pointercancel']) $('grab').addEventListener(n, () => { if (grab) (grab = null), setTimeout(() => { if (!grab) world.spun.ga = world.spun.gb = 0 }, 2600) })

/* ---------- the night ---------- */
const metro = new Metro($('metro'), $('dest'), $('count'), still)
function night(dt) {
  const v = s < 3 ? ease((s - 2.42) / 0.4) : 1 - ease((s - 3.04) / 0.3)
  $('map').style.opacity = ease(v * 2)
  $('map').classList.toggle('live', v > 0.02)
  $('map').inert = v < 0.5
  body.classList.toggle('dark', s > 2.36 && s < 3.6)
  if (v <= 0) return
  metro.reveal(s < 3 ? clamp((s - 2.45) / 0.5) : 1)
  metro.tick(dt)
}

/* ---------- your turn ---------- */
const pad = $('pad')
let pen = false
pad.addEventListener('pointerdown', (e) => { if (!world) return; stopGlide(); pen = true; pad.setPointerCapture(e.pointerId); world.touch(e.clientX, e.clientY, true) })
pad.addEventListener('pointermove', (e) => { if (pen) for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) world.touch(q.clientX, q.clientY) })
for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { if (pen) world.rest4(); pen = false; body.classList.toggle('drawn', !!world?.strokes.some((q) => !q.ghost)) })
$('wipe').onclick = () => { world.press('wipe'); world.wipe(); body.classList.remove('drawn') }
$('keep').onclick = async () => {
  world.press('keep')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(await world.photo())
  a.download = 'my-turn.png'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

/* ---------- everything else ---------- */
notes($('open-notes'), $('notes'))
$('open-notes').addEventListener('click', stopGlide)
addEventListener('keydown', (e) => {
  if (!$('notes').hidden || e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.key
  const at = Math.round(goal)
  const on = e.target.closest?.('button,a,[role=button]')
  if (['ArrowDown', 'PageDown'].includes(k) || (k === ' ' && !on && !e.shiftKey)) (e.preventDefault(), stopGlide(), goto(at + 1))
  else if (['ArrowUp', 'PageUp'].includes(k) || (k === ' ' && !on)) (e.preventDefault(), stopGlide(), goto(at - 1))
  else if (k === 'Home') (e.preventDefault(), stopGlide(), goto(0))
  else if (k === 'End') (e.preventDefault(), stopGlide(), goto(LAST))
  else if (at === 1 && ['ArrowRight', 'ArrowLeft'].includes(k)) (e.preventDefault(), stopGlide(), player.go(player.track + (k === 'ArrowRight' ? 1 : -1)))
})
// tabbing into a stop takes you there
document.addEventListener('focusin', (e) => {
  if (!e.target.matches?.(':focus-visible')) return
  const n = ['.cover', '.deck', '.stack', '.night', '.turn'].findIndex((c) => e.target.closest(c))
  $('table').scrollTop = $('stage').scrollTop = 0
  if (n >= 0 && n !== Math.round(goal)) (stopGlide(), goto(n))
})
const lay = () => { metro.lay(innerWidth < innerHeight); world?.lay() }
addEventListener('resize', () => { metro.lay(innerWidth < innerHeight); if (!glide) scrollTo(0, Math.round(s) * leg()) })

/* ---------- time ---------- */
let was = -1
function tick(dt) {
  travel(dt)
  roll(dt)
  const near = Math.round(s)
  if (near !== was) {
    was = near
    links.forEach((a) => a.toggleAttribute('aria-current', +a.dataset.stop === near))
    body.dataset.at = near
  }
  if (world) world.s = s
  player.on = s > 0.5 && s < 1.6
  if (s < 1.98) { player.step(dt); say() } 
  sound?.follow(s < 1.7 ? player : { vel: 0, up: 1 })
  stack(dt)
  night(dt)
}
async function boot() {
  history.scrollRestoration = 'manual'
  scrollTo(0, 0)
  say()
  metro.lay(innerWidth < innerHeight)
  await Promise.race([Promise.all([document.fonts.load(`700 40px ${FACE}`), document.fonts.load(`500 40px ${FACE}`)]), new Promise((f) => setTimeout(f, 2500))])
  try {
    const { World } = await import('./world.js')
    world = new World($('room'), { player, still, face: FACE })
    world.onfloor = news
    await world.ready()
    body.classList.remove('loading')
    const jump = [...links].find((a) => a.getAttribute('href') === location.hash)
    if (jump) { scrollTo(0, +jump.dataset.stop * leg()); s = goal = +jump.dataset.stop }
    let last = 0
    let n = 0
    const loop = (ms) => {
      requestAnimationFrame(loop)
      if (++n % world.every) return
      const gap = ms - last
      const dt = Math.min(Math.max(gap / 1000, 0), 0.05)
      last = ms
      if ($('notes').classList.contains('open')) return
      tick(dt)
      world.draw(dt)
      world.pace(gap)
    }
    if (import.meta.env.MODE === 'test' || import.meta.env.DEV) window.__t = { world, player, metro, tick, goto, lay, at(v) { s = goal = v; scrollTo(0, v * leg()); glide = null; lastMove = 1e12 }, get s() { return s }, get film() { return film } }
    if (!new URLSearchParams(location.search).has('hold')) requestAnimationFrame(loop)
  } catch (err) {
    // no 3D here: the facts page says everything
    console.warn('No 3D:', err)
    body.classList.add('flat')
    $('open-notes').click()
  }
}
boot()
