// The ball's route as one curve, sampled by distance. Rooms sit along it in the order a visitor meets them.
import * as THREE from 'three'

export const AT = {
  build: new THREE.Vector3(0, 0, -45),
  work: new THREE.Vector3(0, 0, -95),
  mind: new THREE.Vector3(24, 6.6, -150),
  money: new THREE.Vector3(32, 0, -205),
  end: new THREE.Vector3(46, 0, -250),
}
export const BOARD_GAP = 16
export const R = 0.55 // ball radius
// Phones get letters twice as tall, so the name still fills the screen. UP lifts the track to match.
export const TALL = typeof innerWidth !== 'undefined' && innerWidth / innerHeight < 1
const UP = TALL ? 6.5 : 0
export const FUNNEL = { a: 6.525, b: 3.675, rim: 7, hole: 0.75 }
export const funnelY = (r) => FUNNEL.a - FUNNEL.b / r
export const smooth = (x) => ((x = Math.min(Math.max(x, 0), 1)), x * x * (3 - 2 * x))

const pts = []
const marks = {}
const add = (x, y, z, name) => {
  if (name) marks[name] = pts.length
  pts.push(new THREE.Vector3(x, y, z))
}
const helix = (cx, cz, r, y0, y1, a0, a1, name0, name1) => {
  const n = Math.ceil(Math.abs(a1 - a0) / 0.35)
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const a = a0 + (a1 - a0) * f
    add(cx + Math.cos(a) * r, y0 + (y1 - y0) * f, cz + Math.sin(a) * r, i === 0 ? name0 : i === n ? name1 : undefined)
  }
}

// 1. Along the top of the name, then down a spiral beside it
add(-24, 10.6 + UP, -3.2)
add(-17, 9.0 + UP, -2.4)
add(-11.5, 8.35 + UP, -2.2, 'openIn')
add(-4, 8.1 + UP, -2.2)
add(4, 7.95 + UP, -2.2)
add(10.5, 7.6 + UP, -1.9)
helix(10.4, 2.6, 3, 6.9 + UP, 1.1, -Math.PI / 2 + 0.5, Math.PI * 2 * 2 - 0.35, undefined, 'openOut')
add(15.5, 1.1, -3)
add(13, 1.1, -14)
add(2, 1.1, -26)
// 2. Past the slab
add(-8, 1.1, -34)
add(-8.6, 1.1, -39.2)
add(-6, 1.1, -41.4, 'buildIn')
add(0, 1.1, -41.8)
add(6, 1.1, -41.4, 'buildOut')
add(10.5, 1.1, -46)
add(10, 1.1, -57)
add(1, 1.1, -68)
add(-9, 1.1, -76)
add(-11, 1.1, -85)
add(-6.4, 1.1, -90)
// 3. Along the project boards
add(0, 1.1, -91, 'work0')
add(24, 1.1, -91)
add(48, 1.1, -91, 'work3')
add(57, 1.1, -95)
add(59, 1.1, -108)
add(51, 1.1, -122)
add(38, 1.1, -129)
add(29, 1.4, -133, 'liftOff')
// 4. Lifts off and hangs in the middle of everything it knows
add(24.6, 3.2, -139)
add(24, 6.6, -149.6, 'mindIn')
add(24, 6.7, -150.6, 'mindOut')
add(21, 9, -166)
add(17, 11.8, -184)
add(17, 12.2, -200)
add(22, 11.2, -211)
// 5. Lands on the pipes and rides them down
helix(32, -205, 6.9, 9.4, 1.3, -Math.PI / 2 - 0.45, -Math.PI / 2 + Math.PI * 4, 'moneyIn', 'moneyOut')
add(37.6, 1.2, -212.6)
add(38.4, 1.2, -218.6)
add(33.8, 1.2, -224)
add(32.6, 1.7, -230)
add(36, 3.7, -233)
add(39.6, 6, -236.4)
// 6. Round the coin funnel and out through the bottom
{
  const c = AT.end
  const n = 90
  add(43.4, 7.05, -241.6)
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const r = 6.5 * Math.pow(FUNNEL.hole / 6.5, Math.pow(f, 1.25))
    const a = 1.2 - Math.PI * 2 * 5.5 * (0.35 * f + 0.65 * f * f)
    const slope = FUNNEL.b / (r * r)
    const l = Math.hypot(1, slope)
    const rr = Math.max(r - (slope / l) * R * 0.9, 0.02)
    add(c.x + Math.cos(a) * rr, funnelY(r) + (1 / l) * R + 0.02, c.z + Math.sin(a) * rr, i === 0 ? 'endIn' : i === n ? 'endOut' : undefined)
  }
  add(c.x, 0.6, c.z)
  add(c.x, -1.6, c.z, 'gone')
}

const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
const N = 9000
const P = new Float32Array((N + 1) * 3)
const S = new Float32Array(N + 1)
{
  const v = new THREE.Vector3()
  for (let i = 0; i <= N; i++) {
    curve.getPoint(i / N, v)
    v.toArray(P, i * 3)
    S[i] = i ? S[i - 1] + Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]) : 0
  }
}
export const LENGTH = S[N]
export const mark = Object.fromEntries(Object.entries(marks).map(([k, i]) => [k, S[Math.round((i / (pts.length - 1)) * N)]]))

export function at(s, out) {
  s = Math.min(Math.max(s, 0), LENGTH)
  let a = 0
  let b = N
  while (b - a > 1) {
    const m = (a + b) >> 1
    if (S[m] > s) b = m
    else a = m
  }
  const f = (s - S[a]) / (S[b] - S[a] || 1)
  return out.set(
    P[a * 3] + (P[b * 3] - P[a * 3]) * f,
    P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * f,
    P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f,
  )
}
const q = new THREE.Vector3()
export function tangent(s, out) {
  at(s + 0.05, out)
  return out.sub(at(s - 0.05, q)).normalize()
}

// Timeline: T = room + 0..0.8 while its words are pinned, 0.8..1 while travelling to the next one
const keys = [
  [0, 'openIn'], [0.8, 'openOut'],
  [1, 'buildIn'], [1.8, 'buildOut'],
  [2, 'work0'], [2.8, 'work3'],
  [3, 'mindIn'], [3.8, 'mindOut'],
  [4, 'moneyIn'], [4.8, 'moneyOut'],
  [5, 'endIn'], [5.66, 'endOut'], [5.74, 'gone'], [6, 'gone'],
]
/** Plateau for each of n steps, with a glide between them. Returns 0..n-1. */
export const steps = (x, n, glide = 0.45) => {
  const v = Math.min(Math.max(x, 0), 0.99999) * n
  const i = Math.floor(v)
  return i >= n - 1 ? n - 1 : i + smooth((v - i - (1 - glide)) / glide)
}
export const SHAPES = 5
export const BOARDS = 4
export function ballAt(T) {
  if (T >= 2 && T <= 2.8) return mark.work0 + (mark.work3 - mark.work0) * (steps((T - 2) / 0.8, BOARDS) / (BOARDS - 1))
  let i = 0
  while (i < keys.length - 2 && T > keys[i + 1][0]) i++
  const [a, m] = keys[i]
  const [b, n] = keys[i + 1]
  const f = Math.min(Math.max((T - a) / (b - a), 0), 1)
  return mark[m] + (mark[n] - mark[m]) * (i % 2 && i < 10 ? smooth(f) : f)
}
