import * as THREE from 'three'
/** A strip of paper standing on its edge along a line. tall(s) gives its height at each point. */
export function strip(line, thick = 0.05, tall = () => 1) {
  const n = line.length
  const pos = [], nor = [], idx = [], at = []
  const ring = []
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, n - 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    ring.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l])
  }
  // left wall, top, right wall: separate vertices so each face keeps its own normal
  const col = (f) => {
    const o = pos.length / 3
    for (let i = 0; i < n; i++) f(i)
    for (let i = 0; i < n - 1; i++) { const p = o + i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3) }
  }
  const put = (i, side, z, N) => { const [x, y] = line[i], [u, v] = ring[i]; pos.push(x + u * side, y + v * side, z); nor.push(...N); at.push(i / (n - 1), z > 0 ? 1 : 0) }
  const h = thick / 2
  col((i) => { const [u, v] = ring[i]; put(i, h, 0, [u, v, 0]); put(i, h, tall(i / n), [u, v, 0]) })
  col((i) => { put(i, h, tall(i / n), [0, 0, 1]); put(i, -h, tall(i / n), [0, 0, 1]) })
  col((i) => { const [u, v] = ring[i]; put(i, -h, tall(i / n), [-u, -v, 0]); put(i, -h, 0, [-u, -v, 0]) })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2))
  g.setIndex(idx)
  return g
}
