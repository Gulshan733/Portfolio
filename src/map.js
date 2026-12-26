// The same three lamps, now with the room dark. On white paper they could only make shadows; here they make lines.
// Where two run together their light adds up: red and green give yellow, green and blue give cyan, all three give white.
import logos from './logos.json'

const NS = 'http://www.w3.org/2000/svg'
const el = (n, a = {}, kids = []) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e }
const LIGHTS = ['#ff2f38', '#00d75a', '#3a68ff']
const GLOBE = 'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm0 2c1.4 0 3 2.3 3.700 6H8.300C9 4.300 10.600 2 12 2ZM8.200 2.800C7.300 4.200 6.700 6 6.300 8H2.800a10 10 0 0 1 5.400-5.200Zm7.600 0A10 10 0 0 1 21.200 8h-3.500c-.400-2-1-3.800-1.900-5.200ZM2.200 10h3.900a26 26 0 0 0 0 4H2.200a10 10 0 0 1 0-4Zm5.900 0h7.800a24 24 0 0 1 0 4H8.100a24 24 0 0 1 0-4Zm9.800 0h3.900a10 10 0 0 1 0 4h-3.900a26 26 0 0 0 0-4ZM2.800 16h3.500c.400 2 1 3.800 1.900 5.200A10 10 0 0 1 2.800 16Zm5.500 0h7.400C15 19.700 13.400 22 12 22s-3-2.300-3.700-6Zm9.400 0h3.500a10 10 0 0 1-5.400 5.200c.900-1.400 1.500-3.200 1.900-5.200Z'
const CARDS = 'M2 3h20v7H2V3Zm2 2v3h16V5H4Zm-2 7h9v9H2v-9Zm2 2v5h5v-5H4Zm9-2h9v9h-9v-9Zm2 2v5h5v-5h-5Z'
const BANK = 'M12 1 1 7v3h22V7L12 1Zm0 2.300L18.700 7H5.300L12 3.300ZM4 12v6h3v-6H4Zm6.500 0v6h3v-6h-3Zm6.500 0v6h3v-6h-3ZM1 20v3h22v-3H1Z'
const SPARK = 'M12 0c.900 7 4 11 12 12-8 1-11.100 5-12 12-.900-7-4-11-12-12 8-1 11.100-5 12-12Z'
const NAMES = { github: 'GitHub', docker: 'Docker', kubernetes: 'Kubernetes', aws: 'AWS', azure: 'Azure', typescript: 'TypeScript', node: 'Node.js', react: 'React', tailwind: 'Tailwind', three: 'Three.js', javascript: 'JavaScript', java: 'Java', spring: 'Spring Boot', kafka: 'Kafka', postgres: 'PostgreSQL', mysql: 'MySQL', redis: 'Redis', mongo: 'MongoDB', python: 'Python', fastapi: 'FastAPI', django: 'Django', langchain: 'LangChain', huggingface: 'Hugging Face', openai: 'OpenAI', mcp: 'MCP' }
const ENDS = { web: ['Websites', GLOBE], android: ['Android apps', logos.android], ios: ['iPhone apps', logos.apple], desktop: ['Desktop apps', logos.windows], erp: ['CRM and ERP', CARDS], bank: ['Banking', BANK], ai: ['AI agents', SPARK], auto: ['Automations', logos.n8n] }

const T = [[-500, 350], [470, 350]]
const TOP = [...T, [660, 160]]
const LOW = [...T, [660, 540]]
const WIDE = {
  box: [1440, 640], r: 21, bend: 28, lead: 440,
  at: { github: [78, 350], docker: [166, 350], kubernetes: [256, 350], aws: [344, 350], azure: [430, 350], typescript: [694, 160], node: [786, 160], react: [884, 160], tailwind: [974, 160], three: [1064, 160], java: [600, 350], spring: [694, 350], kafka: [786, 350], postgres: [878, 350], mysql: [966, 350], redis: [1058, 350, -1], mongo: [1140, 350], python: [690, 540], fastapi: [772, 540], django: [852, 540], langchain: [934, 540], huggingface: [1022, 540], openai: [1102, 540], mcp: [1168, 540] },
  ends: { web: [1244, 60], android: [1244, 126], ios: [1244, 192], desktop: [1244, 258], erp: [1244, 325], bank: [1244, 391], ai: [1244, 510], auto: [1244, 576] },
  lines: [
    [[...TOP, [1100, 160], [1200, 60], [1244, 60]], [...TOP, [1132, 160], [1166, 126], [1244, 126]], [...TOP, [1132, 160], [1164, 192], [1244, 192]], [...TOP, [1108, 160], [1206, 258], [1244, 258]]],
    [[...T, [1174, 350], [1199, 325], [1244, 325]], [...T, [1166, 350], [1207, 391], [1244, 391]], [...TOP, [824, 160], [1014, 350], [1174, 350], [1199, 325], [1244, 325]], [...LOW, [878, 540], [1068, 350], [1166, 350], [1207, 391], [1244, 391]]],
    [[...LOW, [1186, 540], [1216, 510], [1244, 510]], [...LOW, [1180, 540], [1216, 576], [1244, 576]]],
  ],
  ways: { web: [0, 0], android: [0, 1], ios: [0, 2], desktop: [0, 3], erp: [1, 2], bank: [1, 0, 1], ai: [2, 0], auto: [2, 1] },
}
WIDE.ways.bank = [1, 1]
const S = [[-120, 40], [366, 40], [366, 114]]
const col = (x) => [...S, [x, 114]]
const TALL = {
  box: [390, 618], r: 14, bend: 18, lead: 100,
  at: { github: [34, 40], docker: [106, 40], kubernetes: [184, 40], aws: [260, 40], azure: [326, 40], typescript: [226, 114], node: [92, 114], react: [28, 190], tailwind: [28, 236], three: [28, 282], javascript: [28, 328], java: [156, 190], spring: [156, 236], kafka: [156, 282], postgres: [156, 328], mysql: [156, 374], mongo: [156, 420], redis: [156, 466], python: [286, 190], fastapi: [286, 236], django: [286, 282], langchain: [286, 328], huggingface: [286, 374], openai: [286, 420], mcp: [286, 466] },
  ends: { web: [28, 430], android: [28, 484], ios: [28, 538], desktop: [28, 592], erp: [156, 538], bank: [156, 592], ai: [286, 538], auto: [286, 592] },
  lines: [[[...col(28), [28, 592]]], [[...col(156), [156, 592]]], [[...col(286), [286, 592]]]],
  ways: { web: [0, 0], android: [0, 0], ios: [0, 0], desktop: [0, 0], erp: [1, 0], bank: [1, 0], ai: [2, 0], auto: [2, 0] },
}

/** Straight runs joined by round corners, the way every metro map since 1933 has done it */
function rails(p, bend) {
  let d = `M${p[0]}`
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]]
    const cut = (q) => { const l = Math.hypot(q[0] - b[0], q[1] - b[1]); const k = Math.min(bend, l / 2) / l; return [b[0] + (q[0] - b[0]) * k, b[1] + (q[1] - b[1]) * k] }
    d += `L${cut(a)}Q${b} ${cut(c)}`
  }
  return d + `L${p.at(-1)}`
}
const near = (path, len, [x, y]) => {
  let best = 1e9
  let at = 0
  for (let s = 0; s <= len; s += 4) { const q = path.getPointAtLength(s); const d = Math.hypot(q.x - x, q.y - y); if (d < best) (best = d), (at = s) }
  return best < 5 ? at : null
}

export class Metro {
  constructor(svg, title, count, still) {
    Object.assign(this, { svg, title, count, still })
    this.order = ['android', 'ai', 'erp', 'web', 'bank', 'ios', 'auto', 'desktop']
    this.next = 0
    this.wait = 0
    this.shown = 0
  }
  lay(tall) {
    if (this.kind === tall) return
    this.kind = tall
    const m = tall ? TALL : WIDE
    const { svg } = this
    svg.replaceChildren()
    svg.setAttribute('viewBox', `0 0 ${m.box.join(' ')}`)
    const wide = tall ? 9 : 13
    const glow = el('g', { class: 'glow' })
    const lines = el('g', { class: 'lines' })
    this.lead = m.lead
    // one path per lamp, however many branches it has: a lamp cannot be brighter than itself
    this.lamps = m.lines.flatMap((set, i) => {
      const d = set.map((p) => rails(p, m.bend)).join('')
      const pair = [el('path', { d, stroke: LIGHTS[i], 'stroke-width': wide * 3.2 }), el('path', { d, stroke: LIGHTS[i], 'stroke-width': wide })]
      glow.append(pair[0])
      lines.append(pair[1])
      return pair
    })
    this.rails = m.lines.flat().map((p) => el('path', { d: rails(p, m.bend) }))
    this.route = el('path', { class: 'route', 'stroke-width': tall ? 3.5 : 5 })
    this.stops = {}
    const dots = el('g', { class: 'stops' })
    for (const [k, [x, y, up]] of Object.entries(m.at)) {
      const s = (m.r * 1.12) / 24
      const g = el('g', { class: 'stop' }, [
        el('circle', { cx: x, cy: y, r: m.r }),
        el('path', { d: logos[k], transform: `translate(${x - 12 * s} ${y - 12 * s}) scale(${s})` }),
        tall && y > 150 ? el('text', { x: x + m.r + 7, y: y + 4.5 }) : el('text', { x, y: up ? y - m.r - 11 : y + m.r + (tall ? 15 : 22), 'text-anchor': 'middle' }),
      ])
      g.lastChild.textContent = NAMES[k]
      dots.append(g)
      this.stops[k] = { g, at: [x, y] }
    }
    this.ends = {}
    for (const [k, [x, y]] of Object.entries(m.ends)) {
      const r = m.r * (tall ? 1.1 : 1)
      const s = (r * 1.05) / 24
      const g = el('g', { class: 'end', role: 'button', tabindex: 0, 'aria-label': `Show the route to ${ENDS[k][0]}` }, [
        el('rect', { x: x - r - 4, y: y - (tall ? 27 : 33), width: tall ? 124 : 196, height: tall ? 54 : 66, fill: 'transparent' }),
        el('circle', { cx: x, cy: y, r }),
        el('path', { d: ENDS[k][1], transform: `translate(${x - 12 * s} ${y - 12 * s}) scale(${s})` }),
        el('text', { x: x + r + (tall ? 6 : 12), y: y + (tall ? 5 : 7) }),
      ])
      g.lastChild.textContent = ENDS[k][0]
      g.onclick = () => this.go(k, true)
      g.onkeydown = (e) => ['Enter', ' '].includes(e.key) && (e.preventDefault(), e.stopPropagation(), this.go(k, true))
      dots.append(g)
      this.ends[k] = { g, at: [x, y] }
    }
    this.train = el('circle', { class: 'train', r: tall ? 7 : 10 })
    svg.append(glow, lines, this.route, dots, this.train)
    this.rails.forEach((p) => (p.len = p.getTotalLength()))
    this.long = Math.max(...this.rails.map((p) => p.len))
    this.plan = {}
    for (const [k, [i, j]] of Object.entries(m.ways)) {
      const before = m.lines.slice(0, i).reduce((s, l) => s + l.length, 0)
      const path = this.rails[before + j]
      const end = near(path, path.len, m.ends[k])
      const on = Object.entries(this.stops).map(([n, s]) => [n, near(path, path.len, s.at)]).filter(([, a]) => a !== null && a < end)
      this.plan[k] = { d: path.getAttribute('d'), end, on }
    }
    this.reveal(this.shown, true)
    if (this.to) this.go(this.to, this.chosen)
  }
  /** r: 0 dark, 1 every line lit */
  reveal(r, force) {
    if (r === this.shown && !force) return
    this.shown = r
    const l = this.long
    const at = this.lead + (l - this.lead) * r
    this.lamps?.forEach((q) => (q.style.strokeDasharray = r >= 1 ? 'none' : `${at} ${l * 2}`))
    this.svg.classList.toggle('lit', r > 0.93)
  }
  go(k, chosen = false) {
    const p = this.plan[k]
    this.to = k
    this.chosen = chosen
    this.wait = 0
    this.run = this.lead
    this.route.setAttribute('d', p.d)
    this.svg.classList.add('riding')
    this.svg.classList.remove('home')
    for (const e in this.ends) this.ends[e].g.classList.toggle('on', e === k), this.ends[e].g.classList.remove('there')
    for (const s in this.stops) this.stops[s].g.classList.remove('on')
    this.title.textContent = ENDS[k][0]
    this.count.textContent = `${p.on.length} stops`
  }
  tick(dt) {
    if (this.shown < 0.93) { this.wait = 0; return }
    const p = this.plan[this.to]
    if (p && this.run < p.end) {
      const v = this.kind ? 420 : 620
      this.run = this.still ? p.end : Math.min(p.end, this.run + dt * v * Math.min(1, 0.25 + (p.end - this.run) / 90))
      for (const [n, a] of p.on) if (this.run >= a - 6) this.stops[n].g.classList.add('on')
      const q = this.route.getPointAtLength(this.run)
      this.train.setAttribute('cx', q.x)
      this.train.setAttribute('cy', q.y)
      this.route.style.strokeDasharray = `${this.run} 9999`
      if (this.run >= p.end) this.ends[this.to].g.classList.add('there'), this.svg.classList.add('home')
      return
    }
    this.wait += dt
    if (this.wait > (!this.to ? 0.9 : this.chosen ? 9 : 2.6) && !this.still) this.go(this.order[this.next++ % this.order.length])
  }
}
