import * as THREE from 'three'
import { U, Lamps, setTaps, dim } from './light.js'
import { Films } from './films.js'
import { table, Name, Record, Arm, Card, Ink, inkMaterial, TURN, coin, peg, radiusAt } from './room.js'
import { TURNS, where } from './groove.js'

const FOV = 20
const TAN = Math.tan((FOV / 2) * (Math.PI / 180))
const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b)
const ease = (x) => ((x = clamp(x)), x * x * (3 - 2 * x))
const LAMP = 13 // height of the lamps
const SPREAD = 6.6 // how far apart they hang when the room is in colour
// resolution against the screen, rough cost
const LEVELS = [[1.35, 1.7], [1, 1], [0.82, 0.7], [0.66, 0.48], [0.5, 0.3]]

export class World {
  constructor(canvas, { player, still, face }) {
    Object.assign(this, { canvas, player, still, face })
    this.low = matchMedia('(pointer: coarse)').matches
    setTaps(this.low ? 12 : 18)
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }))
    r.setClearColor('#fafafa')
    r.autoClear = true
    this.black = new THREE.Color('#000')
    this.white = new THREE.Color('#fafafa')
    this.scene = new THREE.Scene()
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 200)
    this.lamps = new Lamps(this.low ? 1536 : 2048)
    this.level = 1
    this.every = 1
    this.refresh = 16.7
    this.late = 0
    this.table = table()
    this.name = new Name()
    this.record = new Record()
    this.arm = new Arm()
    this.cards = [new Card(), new Card()]
    this.front = 0
    this.wire = new Ink()
    this.films = new Films()
    this.coin = coin()
    this.paperStuff = inkMaterial()
    this.words = [new Ink(this.paperStuff), new Ink(this.paperStuff)]
    this.strokes = []
    this.turn = new THREE.Group()
    this.turn.add(...this.words.map((w) => w.mesh))
    this.deckThings = [this.record.group, this.record.pin, this.arm.group]
    this.scene.add(this.table, this.name.mesh, ...this.deckThings, ...this.cards.map((c) => c.group), this.wire.mesh, this.films.group, this.coin, this.turn)
    this.pegs = [...document.querySelectorAll('.peg')].map((el) => {
      const mesh = peg()
      this.scene.add(mesh)
      const id = el.closest('button').id
      return { el, id, stop: id === 'start' ? 0 : id === 'keep' || id === 'wipe' ? 4 : 1, mesh, down: 0 }
    })
    this.t = 0
    this.grow = still ? 1 : 0
    this.mouse = new THREE.Vector2(0.58, 0.3)
    this.eye = this.mouse.clone()
    this.moved = -9
    this.key = ''
    this.s = 0 // which stop: 0 name, 1 record, 2 stack, 3 night, 4 your turn
    this.spun = { a: 0, b: 0, ga: 0, gb: 0 } // how far someone has turned the stack
    this.fall = null
    const look = (e) => { this.mouse.set(e.clientX / innerWidth, e.clientY / innerHeight); this.moved = this.t }
    addEventListener('pointermove', look, { passive: true })
    addEventListener('pointerdown', look, { passive: true })
    addEventListener('resize', () => this.lay())
    this.pics = []
  }
  px(x, y) { return [x / this.S, -y / this.S] }
  /** Where the page's boxes are, measured from the top of the table, in pixels */
  box(el) {
    const t = this.tableEl.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    return { x: b.left - t.left, y: b.top - t.top, w: b.width, h: b.height, cx: b.left - t.left + b.width / 2, cy: b.top - t.top + b.height / 2 }
  }
  lay() {
    this.tableEl ||= document.getElementById('table')
    const w = this.canvas.clientWidth
    const h = this.canvas.clientHeight
    const S = (this.S = Math.max(w, h) / 14.4)
    this.w = w
    this.h = h
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const res = LEVELS[this.level][0]
    const k = res > 1 ? Math.max(dpr, Math.min(dpr * res, 2)) : dpr * res
    const size = [Math.round(w * k), Math.round(h * k)].join()
    if (size !== this.size) {
      this.size = size
      const [pw, ph] = size.split(',').map(Number)
      this.r.setSize(pw, ph, false)
      U.px.value = Math.max(1, Math.round(k))
      this.echo?.dispose()
      this.echo = new THREE.FramebufferTexture(pw, ph)
      this.echo.minFilter = this.echo.magFilter = THREE.LinearFilter
    }
    this.tops = [0, document.querySelector('.deck').offsetTop, 0, 0, document.querySelector('.turn').offsetTop]
    this.tops[2] = this.tops[1] + h * (w < h ? 1.5 : 1.12)
    this.cam.aspect = w / h
    this.cam.updateProjectionMatrix()
    this.cam.position.z = h / S / 2 / TAN
    U.area.value.z = w / S / 2 + 2.6
    U.area.value.w = h / S / 2 + 2.6
    U.wide.value = 0.105

    const rec = this.box(document.getElementById('record'))
    const R = rec.w / 2 / S
    const c = this.px(rec.cx, rec.cy)
    this.R = R
    this.C = c
    this.record.group.scale.setScalar(R)
    this.record.group.position.set(...c, 0.16 * R)
    this.record.pin.scale.setScalar(R)
    this.record.pin.position.set(...c, 0.16 * R)
    const pv = this.box(document.getElementById('pivot'))
    const p = this.px(pv.x, pv.y)
    this.P = p
    this.arm.group.scale.setScalar(R)
    this.arm.group.position.set(...p, 0)
    this.reach = Math.hypot(p[0] - c[0], p[1] - c[1]) / R
    this.arm.reach(this.reach * 0.915)
    const psi = this.needle(0.7).a
    this.record.face.material.uniforms.arm.value = psi

    const n = this.box(document.getElementById('name'))
    const nw = n.w * 0.955
    const two = w < h
    const nx = this.px(n.x + n.w * 0.02, n.y + n.h * (two ? 0.345 : 0.68))
    const nkey = [nx, nw, c, R].join()
    if (nkey !== this.nkey) {
      this.nkey = nkey
      this.name.lay({ x: nx[0], y: nx[1], w: nw / S, two }, [c[0], c[1], R], 0, (w - (two ? 7 : Math.max(14, w * 0.017))) / S)
    }
    /* the stack, and the wire from the record that keeps it running */
    const tall = w < h
    this.tallScreen = tall
    this.fw = Math.min((h / S) * (tall ? 0.21 : 0.44), (w / S) * (tall ? 0.42 : 0.24))
    this.F = this.px(w * (tall ? 0.36 : 0.505), this.tops[2] + h * (tall ? 0.5 : 0.52))
    this.films.lay(...this.F, this.fw)
    const [fx, fy] = this.F
    const wkey = [c, R, fx, fy].join()
    if (wkey !== this.wkey) {
      this.wkey = wkey
      const k = nw / S / 13.95 * (tall ? 0.75 : 1)
      const y0 = c[1] - R
      const y1 = fy + (this.fw / 0.625) * 0.485 // it plugs into the top edge
      const dy = y0 - y1
      this.wire.draw(tall ? [[c[0] + R * 0.1, y0], [c[0], y0 - dy * 0.1], [c[0] * 0.75 + fx * 0.25, y0 - dy * 0.35], [c[0] * 0.2 + fx * 0.8, y0 - dy * 0.7], [fx, y1 + dy * 0.06], [fx, y1]] : [[c[0] + R * 0.5, c[1] - R * 0.866], [c[0] + R * 0.2, y0 + R * 0.01], [c[0] - R * 0.12, y0 - dy * 0.05], [c[0] - R * 0.3, y0 - dy * 0.24], [(c[0] * 1.2 + fx * 0.8) / 2, y0 - dy * 0.5], [fx + this.fw * 0.12, y0 - dy * 0.76], [fx, y1 + dy * 0.08], [fx, y1]], k, (t) => 0.3 + 0.3 * Math.sin(Math.PI * t) - 0.2 * t)
    }
    /* the last stop */
    const pad = this.box(document.getElementById('pad'))
    const tw = Math.min(pad.w * (tall ? 0.8 : 0.54), pad.h * 1.75) / S
    const [tx, ty] = this.px(pad.x + pad.w * (tall ? 0.08 : 0.1), pad.y + pad.h * 0.56)
    const tk = (this.tk = tw / TURN.w)
    const tkey = [tx, ty, tk].join()
    if (tkey !== this.tkey) {
      this.tkey = tkey
      const at = ([a, b]) => [tx + a * tk, ty + b * tk]
      const last = at(TURN.line.at(-1))
      this.words[0].draw([[-3, ty - 0.5 * tk], [-0.2, ty - 0.35 * tk], at([-1, -0.05]), ...TURN.line.map(at), [last[0] + 0.7 * tk, last[1] + 0.25 * tk], [last[0] + 1.5 * tk, last[1] + 0.1 * tk]], tk)
      this.words[1].draw(TURN.cross.map(at), tk)
    }
    const cd = this.box(document.getElementById('card'))
    this.cardAt = { x: cd.cx / S, y: -cd.cy / S, w: cd.w / S, h: cd.h / S }
    for (const g of this.pegs) {
      const b = this.box(g.el)
      g.r = b.w / 2 / S
      g.mesh.position.set(b.cx / S, -b.cy / S, 0)
      g.shown = b.w > 0
    }
    this.leads(rec, w, h)
  }
  /** hairlines from each track's band of groove to its name */
  leads(rec, w, h) {
    const svg = document.getElementById('leads')
    const lis = [...document.getElementById('tracks').children]
    const tall = w < h
    svg.replaceChildren()
    const r = rec.w / 2
    const top = this.tops[1]
    const add = (n, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); svg.append(e) }
    // names keep a finger's distance from each other, even when the bands on the record are closer than that
    const apart = Math.max(TURNS * r * (radiusAt(0) - radiusAt(1)), 31)
    const mid = rec.cy - top - radiusAt((lis.length / 2) * TURNS) * r
    lis.forEach((li, i) => {
      const band = radiusAt((i + 0.5) * TURNS) * r
      const y = rec.cy - top - band
      if (tall) {
        li.style.cssText = ''
        return
      }
      const x0 = rec.cx
      const rim = x0 + Math.sqrt(Math.max(r * r - band * band, 0))
      const x1 = rec.cx + r * 1.16
      const yl = mid + (i - (lis.length - 1) / 2) * apart
      const bend = Math.min(rim + 8, x1 - 14)
      li.style.cssText = `left:${x1 + 10}px;top:${yl}px;--tall:${apart}px`
      add('line', { class: 'in', x1: x0, y1: y, x2: rim, y2: y })
      add('polyline', { points: `${rim},${y} ${Math.max(bend, rim)},${y} ${x1},${yl}` })
      add('circle', { cx: x0, cy: y, r: 2.5 })
    })
  }
  /** Needle at r (record radii): where it is, and how the arm must point */
  needle(r) {
    const { R, C, P } = this
    const d = this.reach
    const L = this.arm.len
    const cos = clamp((d * d + r * r - L * L) / (2 * d * r), -1, 1)
    const a = Math.atan2(P[1] - C[1], P[0] - C[0]) + Math.acos(cos)
    const n = [C[0] + Math.cos(a) * r * R, C[1] + Math.sin(a) * r * R]
    return { a, n, arm: Math.atan2(n[1] - P[1], n[0] - P[0]) }
  }
  press(id) {
    const g = this.pegs.find((p) => p.id === id)
    if (g) g.down = 1
  }
  tex(image) {
    const t = image instanceof HTMLCanvasElement ? new THREE.CanvasTexture(image) : new THREE.Texture(image)
    t.anisotropy = 8
    t.needsUpdate = true
    return t
  }
  async ready() {
    this.lay()
    this.record.title(this.face, ['Side A', 'Four things', 'people can use'])
    this.films.print(this.face)
    const load = ['switchlink', 'biotradx', 'medhly', 'knorbay'].map(async (n, i) => {
      const im = new Image()
      im.src = `${import.meta.env.BASE_URL}work/${n}.webp`
      await im.decode()
      this.record.groove.cut(i, im)
      this.r.initTexture((this.pics[i] = this.tex(im)))
    })
    await Promise.race([Promise.all(load), new Promise((f) => setTimeout(f, 1800))]).catch(() => {})
    this.films.maps.forEach((m) => this.r.initTexture(m.value))
    this.draw(0)
    await this.r.compileAsync(this.scene, this.cam)
    this.draw(0)
    if (!this.still && !new URLSearchParams(location.search).has('hold')) await this.measure()
  }
  async measure() {
    const gaps = []
    await new Promise((done) => { let l = 0; const f = (ms) => { l && gaps.push(ms - l); l = ms; gaps.length < 12 ? requestAnimationFrame(f) : done() }; requestAnimationFrame(f) })
    this.refresh = clamp(gaps.sort((a, b) => a - b)[5], 3, 34)
    const gl = this.r.getContext()
    const px = new Uint8Array(4)
    const go = () => { const a = performance.now(); this.draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a }
    go(); go()
    const ms = Math.min(go(), go(), go())
    const fit = LEVELS.findIndex((l) => l[1] * ms < 13)
    this.level = fit < 0 ? LEVELS.length - 1 : fit
    this.every = clamp(Math.ceil((LEVELS[this.level][1] * ms) / this.refresh), 1, this.most())
    this.lay()
  }
  most() { return Math.max(1, Math.floor(17.8 / this.refresh)) }
  pace(gap) {
    if (this.still || this.t < 1 || gap > 250) return
    this.late += ((gap > this.refresh * (this.every + 0.5) ? 1 : 0) - this.late) * 0.03
    this.bad = this.late > 0.3 ? (this.bad || 0) + 1 : 0
    if (this.bad < 25) return
    this.bad = this.late = 0
    if (this.every < this.most()) this.every++
    else if (this.level < LEVELS.length - 1) { this.level++; this.lay() }
  }
  /** Where the page is, in pixels from the top of the table, for a stop between 0 and 4 */
  down(s) {
    const T = this.tops
    if (s <= 1) return T[1] * ease(s)
    if (s <= 2) return T[1] + (T[2] - T[1]) * ease(s - 1)
    return s < 3.3 ? T[2] : T[4]
  }
  draw(dt) {
    const { player: pl, S, R, s } = this
    this.t += dt
    const t = this.t
    const near = (i, r = 0.98) => Math.abs(s - i) < r
    /* the lamps: together they are white, apart they make the colours, and at night they go out one by one */
    const out = (a) => (s < 3 ? 1 - ease((s - a) / 0.3) : ease((s - 3.32 - (a - 2.12)) / 0.3))
    const power = s > 2 && s < 4 ? [out(2.12), out(2.24), out(2.36)] : [1, 1, 1]
    this.dark = power[0] + power[1] + power[2]
    this.canvas.style.visibility = this.dark < 0.004 ? 'hidden' : ''
    if (this.dark < 0.004) return
    dim(power)
    this.r.setClearColor(this.black.clone().setRGB(...power.map((p) => p * 0.98)))
    this.grow = this.still ? 1 : Math.min(1, this.grow + dt / 1.7)
    this.mix = this.still ? 1 : ease((t - 1.15) / 1.9)
    const idle = this.still ? 0 : ease((t - this.moved - 2.5) / 3)
    const ex = this.mouse.x + (0.5 + 0.34 * Math.sin(t * 0.31) - this.mouse.x) * idle
    const ey = this.mouse.y + (0.36 + 0.24 * Math.sin(t * 0.23 + 1) - this.mouse.y) * idle
    const e = dt ? 1 - Math.exp(-dt * 5) : this.still ? 1 : 0
    this.eye.x += (ex - this.eye.x) * e
    this.eye.y += (ey - this.eye.y) * e
    const top = this.down(s)
    /* camera: straight down, except over the stack, where it leans to show what is underneath */
    const lean = s > 1 && s < 3.3 ? ease((s - 1.42) / 0.58) : 0
    this.lean = lean
    const sp = this.spun
    const k = dt ? 1 - Math.exp(-dt * 7) : 1
    sp.a += (sp.ga - sp.a) * k
    sp.b += (sp.gb - sp.b) * k
    const tilt = lean * clamp(1.06 + sp.b + (this.eye.y - 0.4) * 0.1, 0, 1.3)
    const turn = lean * ((this.tallScreen ? -0.42 : -0.62) + sp.a + (this.eye.x - 0.5) * 0.24)
    const cx = this.w / 2 / S
    const cy = -(this.h / 2 + top) / S
    const gap = this.fw * (this.tallScreen ? 0.47 : 0.33) * ease((s - 1.5) / 0.5) * (s < 3.3 ? 1 : 0)
    this.films.spread(gap)
    const mid = gap * 2 * lean
    const dist = (this.h / S / 2 / TAN) * (1 + 0.03 * lean)
    this.cam.rotation.set(0, 0, 0)
    this.cam.rotateZ(turn)
    this.cam.rotateX(tilt)
    // turn around the stack itself, wherever on the screen it stands
    const [fx, fy] = this.F
    const off = new THREE.Vector3(cx - fx, cy - fy, dist).applyQuaternion(this.cam.quaternion)
    const flat = new THREE.Vector3(cx - fx, cy - fy, dist)
    this.cam.position.copy(lean ? off : flat).add(new THREE.Vector3(fx, fy, mid))
    this.cam.updateMatrixWorld()
    this.tableEl.style.transform = `translate3d(0,${-top}px,0)`
    U.area.value.x = lean > 0.5 ? fx : cx
    U.area.value.y = cy
    const mx = cx + (this.eye.x - 0.5) * (this.w / S) * 0.95
    const my = cy - (this.eye.y - 0.5) * (this.h / S) * 0.95
    const swing = Math.PI / 2 + (this.still ? 0 : Math.sin(t * 0.11) * 0.22)
    const wide = SPREAD * this.mix * (1 - 0.25 * lean)
    U.at.value.forEach((l, i) => l.set(mx - 3.4 + 5.2 * lean + wide * Math.cos(swing + i * 2.0944), my + 4.4 + wide * Math.sin(swing + i * 2.0944), LAMP))
    /* the name */
    const g = 1 - Math.pow(1 - clamp((this.grow - 0.08) / 0.92), 3)
    this.name.mesh.scale.z = Math.max(g, 0.002)
    this.name.mesh.visible = s < 1.9
    /* the record */
    const deck = s < 1.98
    this.deckThings.forEach((o) => (o.visible = deck))
    // it lies down once it has done its job: white paper flat on a white table is gone
    const stand = 1 - ease((s - 1.5) / 0.42)
    this.wire.mesh.visible = s > 0.3 && stand > 0.002
    this.wire.mesh.scale.z = Math.max(stand, 0.001)
    if (deck) {
      this.record.disc.rotation.z = -pl.spin * Math.PI * 2
      this.rest = this.rest ?? 1
      this.rest += ((!pl.on && !pl.held && s < 0.5 ? 1 : 0) - this.rest) * (dt ? 1 - Math.exp(-dt * 4.5) : 1)
      const r = radiusAt(pl.p)
      this.arm.set(this.needle(r + (1.16 - r) * ease(this.rest)).arm, Math.max(pl.up, this.rest))
    }
    this.paper(dt, s)
    /* the stack */
    this.films.group.visible = near(2, 1) && s < 3
    this.payment(dt, gap)
    /* your turn */
    this.turn.visible = s > 3.3
    const up = this.still ? 1 : ease((s - 3.5) / 0.5)
    this.words.forEach((w, i) => (w.mesh.scale.z = Math.max(0.002, i ? up * up : up)))
    this.ghost(dt)
    this.ink(dt)
    /* pegs */
    for (const q of this.pegs) {
      q.down = Math.max(0, q.down - dt * 4)
      const start = q.id === 'start'
      const show = !q.shown ? 0 : start ? g * (1 - ease(s * 1.6)) : q.stop === 1 ? ease((s - 0.45) * 2) * (1 - ease((s - 1.1) * 2)) : (q.on = (q.on ?? 0) + ((this.strokes.some((d) => !d.ghost) ? 1 : 0) - (q.on ?? 0)) * (dt ? 1 - Math.exp(-dt * 9) : 1)) * up
      const press = q.down > 0 ? 0.55 * Math.sin(Math.PI * Math.min(q.down, 1)) : 0
      q.mesh.visible = show > 0.01
      q.mesh.scale.set(q.r * 2, q.r * 2, Math.max(0.01, q.r * (start ? 1.5 : 1.7) * show * (1 - press)))
    }
    this.lamps.render(this.r, this.scene)
    this.r.render(this.scene, this.cam)
  }
  /** Send a coin down through every sheet and back up */
  pay() { this.fall = { t: 0, at: -1 } }
  payment(dt, gap) {
    const f = this.fall
    const c = this.coin
    c.visible = !!f && this.films.group.visible
    this.films.rings.forEach((r) => (r.value = r.value >= 0 ? (r.value + dt * 0.9 > 1 ? -1 : r.value + dt * 0.9) : -1))
    if (!f) return
    f.t += dt
    const STEP = 0.8
    const n = Math.min(Math.floor(f.t / STEP), 5)
    const q = f.t / STEP - n
    const z = this.films.z0 = (i) => this.films.uz.value[i]
    if (n !== f.at) {
      f.at = n
      if (n < 5) this.films.rings[4 - n].value = 0
      this.onfloor?.(n < 5 ? 4 - n : -1)
    }
    const from = n < 5 ? z(4 - n) : 0
    const to = n < 4 ? z(3 - n) : n === 4 ? z(0) : 0
    const drop = ease((q - 0.35) / 0.65)
    const size = this.fw * 0.085
    let h = from + (to - from) * drop * drop
    if (n === 0) h = z(4) + gap * 1.1 * Math.pow(1 - clamp(q * 2.4), 2)
    if (n === 5) h = z(0) + (z(4) + gap * 0.5 - z(0)) * ease(clamp((f.t - 5 * STEP) / 0.7))
    const fade = n === 5 ? 1 - ease((f.t - 5 * STEP - 0.7) / 0.35) : ease(f.t * 5)
    c.position.set(this.F[0], this.F[1], h + 0.02)
    c.scale.setScalar(Math.max(0.001, size * fade))
    if (f.t > 5 * STEP + 1.05) this.fall = null
  }
  /** The five sheets as they appear on the screen: the right-hand corner of each */
  corners() {
    const [fx, fy] = this.F
    const [hw, hh] = [this.fw * 0.46, (this.fw / 0.625) * 0.47]
    const v = new THREE.Vector3()
    return this.films.uz.value.map((z) => {
      let best = [-1e9, 0]
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        v.set(fx + a * hw, fy + b * hh, z).project(this.cam)
        const x = (v.x * 0.5 + 0.5) * this.w
        if (x > best[0]) best = [x, (0.5 - v.y * 0.5) * this.h]
      }
      return best
    })
  }
  /** What visitors draw. pts are screen pixels. */
  touch(x, y, begin) {
    const p = [x / this.S, -(y + this.tops[4]) / this.S]
    if (begin) {
      if (this.strokes[0]?.ghost) this.lift(this.strokes.shift())
      if (this.strokes.length > 11) this.lift(this.strokes.shift())
      const ink = new Ink(this.paperStuff)
      this.turn.add(ink.mesh)
      this.strokes.push({ ink, pts: [p], live: true, fresh: true, t: 0 })
      ink.mesh.visible = false
      return
    }
    const st = this.strokes.at(-1)
    if (!st?.live) return
    const l = st.pts.at(-1)
    if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 0.09) return
    st.pts.push(p)
    st.fresh = true
  }
  /** Show how it is done, once, if nobody dares */
  ghost(dt) {
    const g = (this.demo ||= { t: 0 })
    if (this.still || Math.abs(this.s - 4) > 0.02 || this.strokes.some((q) => !q.ghost)) return (g.t = 0)
    g.t += dt
    const st = this.strokes[0]
    if (!st && g.t > 1.3) {
      this.strokes.push({ ink: new Ink(this.paperStuff), pts: [], live: true, ghost: true, t: 0 })
      this.turn.add(this.strokes[0].ink.mesh)
      this.strokes[0].ink.mesh.visible = false
      g.t = 0
    } else if (st) {
      const pad = this.box(document.getElementById('pad'))
      const r = Math.min(pad.w * 0.1, pad.h * 0.2)
      const o = this.px(pad.x + pad.w * (this.tallScreen ? 0.79 : 0.83), pad.y + pad.h * (this.tallScreen ? 0.86 : 0.5))
      const n = Math.min(Math.floor(g.t * 34), 58)
      while (st.pts.length < n) {
        const a = (st.pts.length / 57) * Math.PI * 2
        st.pts.push([o[0] + (r / this.S) * Math.pow(Math.sin(a), 3), o[1] + (r / this.S / 16) * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))])
        st.fresh = true
      }
      if (n > 57) st.live = false
      st.ink.mesh.scale.z = Math.max(0.002, 1 - ease((g.t - 4.6) / 0.6))
      if (g.t > 5.3) { this.lift(this.strokes.shift()); g.t = -5 }
    }
  }
  rest4() { const st = this.strokes.at(-1); if (st) { st.live = false; if (st.pts.length < 3) this.lift(this.strokes.pop()) } }
  lift(st) { this.turn.remove(st.ink.mesh); st.ink.mesh.geometry.dispose() }
  wipe() { this.strokes.splice(0).forEach((st) => this.lift(st)) }
  ink(dt) {
    for (const st of this.strokes) {
      st.t += dt
      if (st.fresh && st.pts.length > 2) {
        st.fresh = false
        const n = st.pts.length
        const k = Math.max(this.tk, 0.42)
        // the newest bit is still getting to its feet
        st.ink.draw(st.pts, k, (q) => (st.live ? clamp((1 - q) * n * 0.16 + 0.12) : 1), 0.045)
        st.ink.mesh.visible = true
      }
      if (!st.live && !st.done) { st.done = true; st.fresh = true }
    }
  }
  /** A picture of the table to take home */
  photo() {
    this.draw(0)
    return new Promise((f) => this.canvas.toBlob(f, 'image/png'))
  }
  paper(dt, s) {
    const pl = this.player
    const at = this.cardAt
    const [i, q] = where(pl.p)
    const key = 'k' + i
    const show = s > 0.3 && s < 1.7
    if (show && key !== this.key && !pl.cue) {
      this.front = 1 - this.front
      const c = this.cards[this.front]
      c.key = key
      c.n = i
      c.t = 0
      this.key = key
    } else if (!show && this.key) {
      this.key = ''
      this.cards[this.front].gone ??= 0
    }
    this.cards.forEach((c, n) => {
      const front = n === this.front && this.key
      c.t = Math.min((c.t ?? 0) + (this.still ? 9 : dt) / 0.85, 1)
      if (front) c.gone = undefined
      else c.gone = Math.min((c.gone ?? 0) + (this.still ? 9 : dt) / 0.6, 1)
      const alive = c.key && (front || c.gone < 1) && s < 1.98
      c.group.visible = !!alive
      if (!alive) return
      const come = 1 - Math.pow(1 - c.t, 3)
      const go = front ? 0 : c.gone * c.gone
      // slides in from the left edge of the table, gets pushed off the same way
      const odd = c.n % 2 ? 1 : -1
      c.group.position.set(at.x - go * at.w * 1.35 - (1 - come) * at.w * 1.5, at.y, 0.13 + (1 - come) * 0.5 + go * 0.4)
      c.group.rotation.set(0, 0, (1 - come) * 0.2 * odd + go * 0.2 + 0.006 * odd)
      c.mesh.scale.set(at.w, at.h, 1)
      c.u.pic.value = this.pics[c.n] || null
      if (front) c.u.q.value = c.u.pic.value ? q : 0
    })
  }
}
