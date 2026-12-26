// Two rails, sleepers and posts, laid under the ball's path.
import * as THREE from 'three'
import { at, tangent, mark, AT } from './path.js'

const UP = new THREE.Vector3(0, 1, 0)
const DROP = 0.5
const GAUGE = 0.36

class Rail extends THREE.Curve {
  constructor(a, b, side) {
    super()
    Object.assign(this, { a, b, side })
  }
  getPoint(t, o = new THREE.Vector3()) {
    const s = this.a + (this.b - this.a) * t
    const tan = tangent(s, new THREE.Vector3())
    const lat = tan.clone().cross(UP).normalize()
    const nrm = lat.clone().cross(tan).normalize()
    return at(s, o).addScaledVector(lat, this.side * GAUGE).addScaledVector(nrm, -DROP)
  }
  getPointAt(t, o) {
    return this.getPoint(t, o)
  }
  getTangentAt(t, o) {
    return tangent(this.a + (this.b - this.a) * t, o || new THREE.Vector3())
  }
}

export function makeTrack(mat) {
  const g = new THREE.Group()
  const spans = [[0, mark.liftOff], [mark.moneyIn - 1.2, mark.endIn - 0.6]]
  const ties = []
  const posts = []
  const p = new THREE.Vector3()
  const t = new THREE.Vector3()
  for (const [a, b] of spans) {
    // cut into chunks so off-screen track is skipped
    const chunks = Math.ceil((b - a) / 60)
    for (let c = 0; c < chunks; c++) {
      const s0 = a + ((b - a) * c) / chunks
      const s1 = a + ((b - a) * (c + 1)) / chunks
      for (const side of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.TubeGeometry(new Rail(s0, s1, side), Math.round((s1 - s0) * 3.4), 0.075, 10), mat)
        m.castShadow = m.receiveShadow = true
        g.add(m)
      }
    }
    for (let s = a + 0.4; s < b; s += 1.25) ties.push(s)
    for (let s = a + 3; s < b; s += 6.2) posts.push(s)
  }
  const M = new THREE.Matrix4()
  const x = new THREE.Vector3()
  const y = new THREE.Vector3()
  // instanced, in stretches of track, so whatever is out of view is skipped
  const lay = (geo, list, place) => {
    for (let a = 0; a < list.length; ) {
      let b = a
      while (b < list.length && list[b] - list[a] < 45) b++
      const m = new THREE.InstancedMesh(geo, mat, b - a)
      for (let i = a; i < b; i++) m.setMatrixAt(i - a, place(list[i]))
      m.castShadow = true
      m.computeBoundingSphere()
      g.add(m)
      a = b
    }
  }
  lay(new THREE.CapsuleGeometry(0.045, GAUGE * 2, 3, 8).rotateZ(Math.PI / 2), ties, (s) => {
    at(s, p)
    tangent(s, t)
    x.copy(t).cross(UP).normalize()
    y.copy(x).cross(t).normalize()
    return M.makeBasis(x, y, t.clone().negate()).setPosition(p.addScaledVector(y, -DROP - 0.07))
  })
  const ok = posts.filter((s) => {
    at(s, p)
    const overName = p.z < 0 && p.z > -5 && p.x > -16 && p.x < 14.5 && p.y > 3
    const funnel = Math.hypot(p.x - AT.end.x, p.z - AT.end.z) < 7.4
    return p.y > 0.7 && !overName && !funnel
  })
  lay(new THREE.CylinderGeometry(0.055, 0.055, 1, 14), ok, (s) => {
    at(s, p)
    const h = Math.max(p.y - DROP - 0.1, 0.05)
    return M.makeScale(1, h, 1).setPosition(p.x, h / 2, p.z)
  })
  lay(new THREE.CylinderGeometry(0.17, 0.2, 0.07, 20), ok, (s) => M.makeTranslation(at(s, p).x, 0.035, p.z))
  return g
}
