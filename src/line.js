// The name, written by hand as one unbroken line. Points, not a font: each letter is a few places the pen passes through.
const LOOP = [[0.4, 0.6], [0.78, 1.25], [0.94, 1.86], [0.76, 2.2], [0.5, 1.98], [0.38, 1.3], [0.34, 0.62], [0.44, 0.14], [0.72, 0.0], [1.0, 0.16]]
const BOWL = [[0.1, 0.22], [0.26, 0.7], [0.62, 1.02], [1.02, 0.93], [0.66, 1.04], [0.27, 0.74], [0.18, 0.34], [0.42, 0.0], [0.82, 0.2], [1.08, 0.98]]
const glyph = {
  g: { p: [...BOWL, [1.1, 0.3], [1.06, -0.55], [0.84, -1.12], [0.48, -1.06], [0.5, -0.58], [0.92, -0.12], [1.34, 0.22]], w: 1.5 },
  u: { p: [[0.28, 0.56], [0.42, 1.0], [0.42, 0.5], [0.54, 0.08], [0.88, 0.02], [1.16, 0.36], [1.32, 1.0], [1.32, 0.46], [1.46, 0.05], [1.78, 0.14]], w: 1.8 },
  l: { p: LOOP, w: 1.04 },
  s: { p: [[0.34, 0.5], [0.66, 1.16], [0.7, 0.78], [0.92, 0.36], [0.74, 0.02], [0.36, 0.08], [0.72, -0.02], [1.14, 0.14]], w: 1.18 },
  h: { p: [[0.4, 0.6], [0.78, 1.25], [0.92, 1.86], [0.74, 2.2], [0.5, 1.98], [0.38, 1.3], [0.34, 0.0], [0.44, 0.58], [0.78, 1.0], [1.08, 0.82], [1.1, 0.36], [1.24, 0.04], [1.54, 0.14]], w: 1.58 },
  a: { p: [...BOWL, [1.08, 0.42], [1.22, 0.04], [1.52, 0.14]], w: 1.56 },
  n: { p: [[0.24, 0.6], [0.4, 1.0], [0.42, 0.5], [0.4, 0.0], [0.52, 0.6], [0.88, 1.0], [1.18, 0.82], [1.2, 0.36], [1.34, 0.04], [1.64, 0.14]], w: 1.68 },
}
Object.assign(glyph, {
  y: { p: [[0.28, 0.56], [0.42, 1.0], [0.42, 0.5], [0.54, 0.08], [0.88, 0.02], [1.16, 0.36], [1.32, 1.0], [1.3, 0.2], [1.24, -0.55], [1.02, -1.12], [0.66, -1.06], [0.68, -0.58], [1.1, -0.12], [1.5, 0.2]], w: 1.62 },
  o: { p: [[0.22, 0.62], [0.56, 1.02], [0.26, 0.74], [0.18, 0.34], [0.44, 0.0], [0.8, 0.22], [0.86, 0.68], [0.6, 1.0], [0.78, 0.86], [1.16, 0.9]], w: 1.12 },
  r: { p: [[0.22, 0.5], [0.4, 1.0], [0.47, 1.16], [0.6, 0.93], [0.96, 0.96], [0.9, 0.5], [0.98, 0.06], [1.26, 0.14]], w: 1.28 },
  t: { p: [[0.3, 0.5], [0.62, 1.15], [0.72, 1.72], [0.6, 1.2], [0.42, 0.42], [0.54, 0.04], [0.9, 0.14]], w: 1.0 },
})
const SLANT = 0.26
/** Points of a word starting at x; also returns where the pen ends. */
export function write(word, x = 0, y = 0, k = 1) {
  const out = []
  for (const ch of word) {
    const g = glyph[ch]
    for (const [px, py] of g.p) out.push([x + (px + py * SLANT) * k, y + py * k])
    x += g.w * k
  }
  return { points: out, x }
}
/** Centripetal curve through the points, resampled every `step`, then relaxed a little so no joint shows. */
export function smoothLine(pts, step = 0.03, soft = 0.075) {
  const dense = []
  const T = (a, b) => Math.pow(Math.hypot(a[0] - b[0], a[1] - b[1]), 0.5) || 1e-4
  const P = [pts[0].map((v, i) => 2 * v - pts[1][i]), ...pts, pts.at(-1).map((v, i) => 2 * v - pts.at(-2)[i])]
  for (let i = 1; i < P.length - 2; i++) {
    const [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]]
    const t0 = 0, t1 = t0 + T(a, b), t2 = t1 + T(b, c), t3 = t2 + T(c, d)
    for (let j = 0; j < 40; j++) {
      const t = t1 + ((t2 - t1) * j) / 40
      const mix = (p, q, u, v) => [0, 1].map((k) => (p[k] * (v - t) + q[k] * (t - u)) / (v - u))
      const A1 = mix(a, b, t0, t1), A2 = mix(b, c, t1, t2), A3 = mix(c, d, t2, t3)
      dense.push(mix(mix(A1, A2, t0, t2), mix(A2, A3, t1, t3), t1, t2))
    }
  }
  dense.push(pts.at(-1))
  const even = [dense[0]]
  let left = step
  for (let i = 1; i < dense.length; i++) {
    let [x0, y0] = dense[i - 1]
    const [x1, y1] = dense[i]
    let d = Math.hypot(x1 - x0, y1 - y0)
    while (d >= left) {
      x0 += ((x1 - x0) * left) / d
      y0 += ((y1 - y0) * left) / d
      even.push([x0, y0])
      d -= left
      left = step
    }
    left -= d
  }
  const r = Math.ceil((soft / step) * 2.5)
  const w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-(((i - r) * step) ** 2) / (2 * soft * soft)))
  return even.map((p, i) => {
    let x = 0, y = 0, s = 0
    for (let k = -r; k <= r; k++) {
      const q = even[Math.min(Math.max(i + k, 0), even.length - 1)]
      x += q[0] * w[k + r]
      y += q[1] * w[k + r]
      s += w[k + r]
    }
    return [x / s, y / s]
  })
}
