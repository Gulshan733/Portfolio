// Camera keyframes on the scroll timeline. m = how much further back a tall phone screen needs to stand.
// side = push the scene right on wide screens to leave room for words; lift = push it up on tall ones.
import * as THREE from 'three'
import { steps, smooth, BOARD_GAP, BOARDS, TALL } from './path.js'

const K = (T, pos, look, side = 0, lift = 0, m = 1.4) => ({ T, pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look), side, lift, m })
const X = BOARD_GAP * (BOARDS - 1)
const keys = [
  K(0, [-4.5, TALL ? 9 : 5.6, 35.5], [0, TALL ? 6.6 : 3.1, 0], 0, TALL ? 0.11 : 0.08, 2.75),
  K(0.45, [3, TALL ? 10 : 6.6, 30.5], [1.6, TALL ? 6.4 : 3.3, 0], 0, 0.08, 2.6),
  K(0.8, [15.5, 7.4, 20.5], [8.5, 2.8, 0], 0, 0.06, 1.7),
  K(0.9, [17, 15.5, -4], [4, 3, -34], 0.05, 0.1, 1.2),
  K(1, [4.6, 5, -20], [0, 5.2, -45], 0.19, 0.12, 1.25),
  K(1.4, [-0.5, 5.6, -19.4], [0, 5, -45], 0.185, 0.12, 1.4),
  K(1.8, [-6, 6.2, -21], [0, 5, -45], 0.19, 0.12, 1.25),
  K(1.9, [-12, 15, -50], [0, 6, -86], 0.1, 0.1, 1.2),
  K(2, [1.4, 4.7, -72.4], [0, 4.7, -95], 0.145, 0.14, 2.25),
  K(2.8, [X + 1.4, 4.7, -72.4], [X, 4.7, -95], 0.145, 0.14, 2.25),
  K(2.9, [46, 18, -99], [29, 4, -138], 0.1, 0.1, 1.2),
  K(3, [21, 9, -123.6], [24, 6.2, -150], 0.2, 0.25, 2.05),
  K(3.8, [31, 7.4, -124.4], [24, 6.2, -150], 0.2, 0.25, 2.05),
  K(3.9, [35, 16, -160], [31, 6, -198], 0.1, 0.1, 1.2),
  K(4, [27, 10.6, -177.6], [32, 4.7, -205], 0.19, 0.2, 2),
  K(4.8, [41, 6.4, -179], [32, 4.6, -205], 0.19, 0.2, 2),
  K(4.9, [49, 14, -211], [46, 4, -246], 0.1, 0.1, 1.2),
  K(5, [43.5, 14, -219.6], [46, 3.3, -250], 0.195, 0.18, 1.75),
  K(5.8, [48.5, 17.4, -221.6], [46, 3.1, -250], 0.195, 0.18, 1.75),
]
// Velocity at each key: zero where a shot is held, matched to its neighbours at the fly-over points
const slope = (i, k, ax) => (Math.abs((keys[i].T % 1) - 0.9) > 0.01 ? 0 : (keys[i + 1][k][ax] - keys[i - 1][k][ax]) / (keys[i + 1].T - keys[i - 1].T))
const hermite = (p0, v0, p1, v1, f, h) => {
  const f2 = f * f
  const f3 = f2 * f
  return (2 * f3 - 3 * f2 + 1) * p0 + (f3 - 2 * f2 + f) * h * v0 + (3 * f2 - 2 * f3) * p1 + (f3 - f2) * h * v1
}
export function shotAt(T, out) {
  let i = 0
  while (i < keys.length - 2 && T > keys[i + 1].T) i++
  const b = keys[i]
  const c = keys[i + 1]
  const h = c.T - b.T
  const f = Math.min(Math.max((T - b.T) / h, 0), 1)
  const g = smooth(f)
  if (T >= 2 && T <= 2.8) {
    // between boards the camera swings out a little, like a dolly taking a corner
    const v = steps((T - 2) / 0.8, BOARDS)
    const swing = Math.sin(Math.PI * (v % 1))
    out.pos.copy(b.pos).setX(b.pos.x + v * BOARD_GAP)
    out.pos.z += swing * 4
    out.pos.y += swing * 1.2
    out.look.copy(b.look).setX(v * BOARD_GAP + swing * 1.5)
  } else {
    for (const k of ['pos', 'look']) for (const ax of ['x', 'y', 'z']) out[k][ax] = hermite(b[k][ax], slope(i, k, ax), c[k][ax], slope(i + 1, k, ax), f, h)
  }
  out.side = b.side + (c.side - b.side) * g
  out.lift = b.lift + (c.lift - b.lift) * g
  out.m = b.m + (c.m - b.m) * g
  return out
}
