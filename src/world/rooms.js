// The seven rooms. Each returns { group, update(ctx) }. All geometry is made here, nothing is loaded but five screenshots.
import * as THREE from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import letters from '../data/letters.json'
import space from '../data/space.json'
import { facts } from '../data/facts.js'
import { projects } from '../data/projects.js'
import { AT, BOARD_GAP, funnelY, FUNNEL, smooth, steps, SHAPES, BOARDS, TALL } from './path.js'
import { Slab } from './slab.js'
import { T_ } from './themes.js'

const M = new THREE.Matrix4()
const V = new THREE.Vector3()
// Soft dark pool where something heavy meets the floor
let poolTex = null
const pool = (w, d, a = 0.5, square = false) => {
  if (!poolTex) {
    poolTex = [0, 1].map((sq) => {
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const x = c.getContext('2d')
      if (sq) {
        x.filter = 'blur(11px)'
        x.fillStyle = '#000'
        x.fillRect(26, 26, 76, 76)
      } else {
        const g = x.createRadialGradient(64, 64, 8, 64, 64, 64)
        g.addColorStop(0, 'rgba(0,0,0,1)')
        g.addColorStop(0.55, 'rgba(0,0,0,.55)')
        g.addColorStop(1, 'rgba(0,0,0,0)')
        x.fillStyle = g
        x.fillRect(0, 0, 128, 128)
      }
      return new THREE.CanvasTexture(c)
    })
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolTex[square ? 1 : 0], transparent: true, opacity: a, depthWrite: false }))
  m.position.y = 0.012
  return m
}
const lacquer = (o) => new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.06, ...o })
const cast = (m) => ((m.castShadow = m.receiveShadow = true), m)
const rnd = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/* 1. The name, as architecture */
export function open(low) {
  const group = new THREE.Group()
  const font = new Font(letters)
  const mat = lacquer({ color: T_.open.body })
  const cap = letters.cap / letters.resolution
  const keys = []
  const row = (word, capH, y, z, width, depth) => {
    const size = capH / cap
    const track = 0.018 * size
    const w = [...word].reduce((s, ch) => s + (letters.glyphs[ch].ha / letters.resolution) * size + track, 0)
    const k = width / w
    let x = -width / 2
    for (const ch of word) {
      const geo = new TextGeometry(ch, { font, size: size, depth, curveSegments: low ? 10 : 20, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.06, bevelSegments: low ? 3 : 6 })
      geo.scale(k, 1, 1)
      const m = cast(new THREE.Mesh(geo, mat))
      m.position.set(x, y, z)
      geo.computeBoundingBox()
      const bb = geo.boundingBox
      m.userData = { y, v: 0, down: 0, mid: x + (bb.min.x + bb.max.x) / 2, half: (bb.max.x - bb.min.x) / 2, capH, n: keys.length }
      keys.push(m)
      group.add(m)
      x += ((letters.glyphs[ch].ha / letters.resolution) * size + track) * k
    }
  }
  const plinth = TALL ? 6.95 : 3.72
  const step = cast(new THREE.Mesh(new RoundedBoxGeometry(28.4, plinth, 4.2, 4, 0.1), lacquer({ color: '#7d1803', roughness: 0.4 })))
  step.position.set(0, plinth / 2, -3.1)
  group.add(step)
  row('GULSHAN', TALL ? 6.75 : 3.5, plinth + 0.06, -3.9, 26.8, 1.9)
  row('LULLA', TALL ? 6.4 : 3.2, 0.05, 0.6, 18.2, 1.7)
  keys.slice(7).forEach((m) => (m.position.x -= 4.3))
  const p1 = pool(33, 9.5, 0.42, true)
  p1.position.z = -3.1
  const p2 = pool(23, 5.4, 0.5, true)
  p2.position.set(-4.3, 0.014, 1.5)
  group.add(p1, p2)
  // The sun: rises behind the name on arrival, sets as the ball leaves
  const size = TALL ? 9.4 : 9.3
  const sunY = TALL ? 13.2 : 6.9
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 6, size * 6),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec2 v; void main(){ v=(uv-.5)*6.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; void main(){ float r=length(v); float e=fwidth(r);
          float disc=1.-smoothstep(1.-e,1.+e,r);
          vec3 c=mix(vec3(1.,.13,.02),vec3(1.,.6,.13),smoothstep(-1.05,.8,v.y))*1.15;
          float halo=pow(max(1.-r/3.,0.),2.6)*.55;
          gl_FragColor=vec4(mix(vec3(1.,.3,.05),c,disc),max(disc,halo));
          #include <dithering_fragment>
        }`,
    }),
  )
  sun.position.set(TALL ? 0 : 1.6, sunY, -17)
  group.add(sun)
  // a ring of small steel balls that never stops, round the second row
  const n = 13
  const steel = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.12, color: '#fff' })
  const minis = cast(new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 24, 16), steel, n))
  minis.frustumCulled = false
  const loop = new THREE.CatmullRomCurve3(
    [[-14.6, 1.6], [-13.4, 3.9], [-9, 4.1], [-2, 3.8], [4.2, 4.1], [6, 2], [4.6, -0.2], [-4, -0.35], [-12.6, -0.35]].map(([x, z]) => new THREE.Vector3(x, 0.33, z)),
    true,
  )
  const groove = cast(new THREE.Mesh(new THREE.TubeGeometry(loop, 260, 0.06, 6, true), steel))
  groove.position.y = -0.3
  group.add(minis, groove)
  return {
    group,
    keys,
    mats: [mat],
    update({ t, dt, ball, intro, still, T }) {
      const up = still ? 1 : 1 - Math.pow(1 - Math.min(1, Math.max(0, (intro - 0.15) / 2.4)), 3)
      sun.position.y = sunY - (1 - up) * 21 - smooth((T - 0.42) / 0.42) * 24
      sun.visible = T < 0.86
      for (let i = 0; i < n; i++) {
        loop.getPointAt((((t * 0.035 + i / n) % 1) + 1) % 1, V)
        minis.setMatrixAt(i, M.makeTranslation(V.x, V.y, V.z))
      }
      minis.instanceMatrix.needsUpdate = true
      for (const k of keys) {
        const d = k.userData
        // the top row gives way under the ball, like keys under a finger
        const on = d.n < 7 && ball.y > d.y + d.capH ? smooth(1 - (Math.abs(ball.x - d.mid) - d.half * 0.55) / (d.half * 0.75)) : 0
        const up = still ? 1 : Math.min(1, Math.max(0, (intro - 0.1 - d.n * 0.055) / 0.75))
        const rise = (Math.pow(1 - up, 3) - Math.sin(up * Math.PI) * 0.07) * (d.capH + 0.6)
        const target = -Math.max(d.down * 0.55, on * 0.42) - rise
        if (up < 1) k.position.y = d.y - rise
        d.v += ((target - (k.position.y - d.y)) * 190 - d.v * 13) * Math.min(dt, 0.03)
        k.position.y += d.v * Math.min(dt, 0.03)
        d.down = Math.max(0, d.down - dt * 5)
      }
    },
  }
}

/* 3. One slab, any product */
export function build() {
  const group = new THREE.Group()
  const slab = new Slab()
  group.position.copy(AT.build)
  group.add(slab.group)
  const steel = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.24, color: '#dfe3e8' })
  // phone hardware: side keys and a camera block, seen when it spins
  const keysG = new THREE.Group()
  for (const [x, y, h] of [[1, 1.5, 1.15], [-1, 2.2, 0.75], [-1, 1.2, 0.75], [-1, 3.1, 0.34]]) {
    const b = cast(new THREE.Mesh(new RoundedBoxGeometry(0.1, h, 0.2, 3, 0.045), slab.mat))
    b.position.y = y
    b.userData.s = x
    keysG.add(b)
  }
  const cams = new THREE.Group()
  const bump = cast(new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.9, 0.2, 5, 0.09), slab.mat))
  cams.add(bump)
  const lens = new THREE.MeshPhysicalMaterial({ color: '#05060a', roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 })
  for (const [x, y] of [[-0.42, 0.42], [-0.42, -0.42], [0.42, 0]]) {
    const ring = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.16, 40).rotateX(Math.PI / 2), steel))
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.31, 32, 16).scale(1, 1, 0.3), lens)
    ring.position.set(x, y, -0.13)
    glass.position.set(x, y, -0.19)
    cams.add(ring, glass)
  }
  slab.group.add(keysG, cams)
  // a stand that rises when the slab becomes a desktop screen
  const stand = new THREE.Group()
  const neck = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1, 32), steel))
  const plate = cast(new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 0.14, 72), steel))
  plate.position.y = 0.07
  stand.add(neck, plate)
  const shade = pool(13, 6, 0.4)
  group.add(stand, shade)
  return {
    group,
    slab,
    update({ t, T, still, tall }) {
      const v = steps((T - 1) / 0.8, SHAPES)
      const a = Math.min(Math.floor(v), SHAPES - 1)
      const b = Math.min(a + 1, SHAPES - 1)
      const f = v - a
      slab.set(a, b, f)
      slab.u.time.value = t
      const mix = (list) => list[a] + (list[b] - list[a]) * f
      const phone = smooth(mix([1, 1, 0, 0, 0]) * 1.6 - 0.6)
      const desk = smooth(mix([0, 0, 1, 1, 0]) * 1.6 - 0.6)
      const { w, h, d } = slab
      keysG.visible = cams.visible = phone > 0.02
      keysG.children.forEach((k) => {
        k.position.x = k.userData.s * (w / 2 + 0.03 * phone - 0.06 * (1 - phone))
        k.scale.y = Math.max(phone, 0.01)
      })
      cams.position.set(w / 2 - 1.35, h / 2 - 1.35, -d / 2 - 0.06)
      cams.scale.setScalar(Math.max(phone, 0.01))
      const enter = still ? 1 : smooth((T - 0.86) / 0.14)
      slab.group.rotation.set(Math.sin(t * 0.5) * 0.02, (a + smooth(f)) * Math.PI * 2 + (still ? 0 : Math.sin(t * 0.37) * 0.06) - 0.1 - (1 - enter) * 1.3, 0)
      const k = tall ? Math.min(1, 7.7 / w) : 1
      slab.group.scale.setScalar(k)
      const y = 5.3 + (still ? 0 : Math.sin(t * 0.8) * 0.12 * (1 - desk))
      slab.group.position.y = y
      stand.visible = desk > 0.02
      const nh = Math.max(0.01, (y - (h / 2) * k + 0.4) * desk)
      neck.scale.y = nh
      neck.position.set(0, nh / 2, -0.05)
      plate.scale.set(desk, 1, desk)
      shade.material.opacity = 0.3 + 0.2 * desk
      shade.scale.set(0.5 + (w / 12) * 0.6 * k, 1, 1)
    },
  }
}

/* 5. Fifty pipes that rise to meet the ball */
export function money() {
  const group = new THREE.Group()
  group.position.copy(AT.money)
  const n = 50
  const body = lacquer({ color: T_.money.body, roughness: 0.28 })
  const brass = new THREE.MeshStandardMaterial({ color: '#ffc04d', metalness: 1, roughness: 0.18 })
  const pipe = cast(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.265, 0.265, 1, 36), body, n))
  const cap = cast(new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 28, 18), brass, n))
  const foot = cast(new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.5, 0.5, 96), body))
  foot.position.y = 0.25
  const band = cast(new THREE.Mesh(new THREE.TorusGeometry(5.42, 0.07, 12, 120).rotateX(Math.PI / 2), brass))
  band.position.y = 0.5
  pipe.frustumCulled = cap.frustumCulled = false
  group.add(pipe, cap, foot, band, pool(17, 17, 0.6))
  const h = new Float32Array(n).fill(3)
  return {
    group,
    update({ t, dt, ball, still }) {
      const a0 = Math.atan2(ball.z - group.position.z, ball.x - group.position.x)
      const near = Math.max(0, 1 - Math.max(0, Math.hypot(ball.x - group.position.x, ball.z - group.position.z) - 7) / 10)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        let d = Math.abs(((a - a0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
        const wave = 3.5 + Math.sin(a * 3 + (still ? 0 : t * 0.7)) * 0.7 + Math.sin(a * 5 - (still ? 0 : t * 0.5)) * 0.35
        const target = wave + near * 4.6 * Math.exp(-(d * d) / 0.16)
        h[i] += (target - h[i]) * (still ? 1 : 1 - Math.exp(-dt * 7))
        const x = Math.cos(a) * 4.7
        const z = Math.sin(a) * 4.7
        pipe.setMatrixAt(i, M.makeScale(1, h[i], 1).setPosition(x, h[i] / 2 + 0.4, z))
        cap.setMatrixAt(i, M.makeTranslation(x, h[i] + 0.42, z))
      }
      pipe.instanceMatrix.needsUpdate = cap.instanceMatrix.needsUpdate = true
    },
  }
}

/* 4. Everything it knows, placed by meaning */
export function mind() {
  const group = new THREE.Group()
  group.position.copy(AT.mind)
  const n = facts.length
  const pearl = new THREE.MeshPhysicalMaterial({ color: '#dfe2f2', roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.9, iridescenceIOR: 1.35, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420 })
  const nodes = cast(new THREE.InstancedMesh(new THREE.SphereGeometry(0.52, 36, 24), pearl, n))
  nodes.frustumCulled = false
  const pos = space.p.map((p) => new THREE.Vector3(...p))
  const seg = []
  pos.forEach((p, i) =>
    pos
      .map((q, j) => [p.distanceTo(q), j])
      .sort((a, b) => a[0] - b[0])
      .slice(1, 3)
      .forEach(([, j]) => j > i && seg.push(p, pos[j])),
  )
  const web = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seg), new THREE.LineBasicMaterial({ color: '#aab4ff', transparent: true, opacity: 0.5 }))
  const beamMat = new THREE.MeshBasicMaterial({ color: '#ff6a1f' })
  const beams = [0, 1, 2].map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10).translate(0, 0.5, 0), beamMat))
  group.add(nodes, web, ...beams)
  const base = new THREE.Color('#ffffff')
  const hot = new THREE.Color('#ff5a14')
  const c = new THREE.Color()
  const heat = new Float32Array(n)
  let hits = []
  let since = 0
  const Y = new THREE.Vector3(0, 1, 0)
  const from = new THREE.Vector3()
  return {
    group,
    pos,
    ask(list, t) {
      hits = list
      since = t
    },
    update({ t, dt, ball, T, still }) {
      const grow = still ? 1 : smooth((T - 2.84) / 0.2)
      for (let i = 0; i < n; i++) {
        const on = hits.includes(i) && t - since > 0.25 + hits.indexOf(i) * 0.14 ? 1 : 0
        heat[i] += (on - heat[i]) * (1 - Math.exp(-dt * 9))
        const bob = still ? 0 : Math.sin(t * 0.7 + i * 1.7) * 0.16
        const s = grow * (0.72 + rnd(i) * 0.4 + heat[i] * 0.75)
        nodes.setMatrixAt(i, M.makeScale(s, s, s).setPosition(pos[i].x, pos[i].y + bob, pos[i].z))
        nodes.setColorAt(i, c.copy(base).lerp(hot, heat[i]))
      }
      nodes.instanceMatrix.needsUpdate = nodes.instanceColor.needsUpdate = true
      web.material.opacity = 0.5 * grow
      from.copy(ball).sub(group.position)
      beams.forEach((b, k) => {
        const i = hits[k]
        const f = i === undefined ? 0 : smooth((t - since - k * 0.14) / 0.45)
        b.visible = f > 0.01 && T > 2.9 && T < 3.95
        if (!b.visible) return
        V.copy(pos[i]).sub(from)
        const l = V.length()
        b.position.copy(from)
        b.quaternion.setFromUnitVectors(Y, V.normalize())
        b.scale.set(1, l * f, 1)
      })
    },
  }
}

/* 2. The gallery. Each board shows its site, sliding to a second page every few seconds. */
export function work(renderer, onLoad) {
  const group = new THREE.Group()
  group.position.copy(AT.work)
  const load = new THREE.TextureLoader()
  const frame = new RoundedBoxGeometry(11.9, 7.65, 0.5, 5, 0.16)
  const face = new THREE.PlaneGeometry(11.4, 7.125)
  const leg = new THREE.CylinderGeometry(0.11, 0.11, 1.6, 14)
  const boards = projects.map((p, i) => {
    const mat = lacquer({ color: T_[p.id].body })
    const g = new THREE.Group()
    g.position.x = i * BOARD_GAP
    const tex = p.shots.map((s) => {
      const t = load.load(`${import.meta.env.BASE_URL}work/${s}.webp`, () => t.image.decode().catch(() => {}).then(() => onLoad(t)))
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = renderer.capabilities.getMaxAnisotropy()
      return t
    })
    const u = { a: { value: tex[0] }, b: { value: tex[tex.length - 1] }, f: { value: 0 } }
    const s = new THREE.Mesh(
      face,
      new THREE.ShaderMaterial({
        uniforms: u,
        vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 v; uniform sampler2D a; uniform sampler2D b; uniform float f;
          void main(){ float y=v.y-f; vec3 c=y<0. ? texture2D(b,vec2(v.x,y+1.),-.6).rgb : texture2D(a,vec2(v.x,y),-.6).rgb; gl_FragColor=vec4(c*1.12,1.);
            #include <colorspace_fragment>
            #include <dithering_fragment>
          }`,
      }),
    )
    s.position.z = 0.262
    const swing = new THREE.Group()
    swing.add(cast(new THREE.Mesh(frame, mat)), s)
    swing.position.y = 5.3
    const legs = [-3.6, 3.6].map((x) => {
      const l = cast(new THREE.Mesh(leg, mat))
      l.position.set(x, 0.75, 0)
      return l
    })
    const feet = legs.map((l) => {
      const f = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.1, 32), mat))
      f.position.set(l.position.x, 0.05, 0)
      return f
    })
    g.add(swing, ...legs, ...feet, pool(15, 3.4, 0.4))
    group.add(g)
    return { g, swing, u, two: tex.length > 1 }
  })
  return {
    group,
    boards,
    update({ t, T, still, mx, my }) {
      const v = steps((T - 2) / 0.8, BOARDS)
      boards.forEach((o, i) => {
        const up = smooth((1 - Math.abs(i - v)) * 1.5)
        o.swing.rotation.y = -0.1 + Math.sign(i - v) * (1 - up) * -0.7 + (still ? 0 : mx * 0.06)
        o.swing.rotation.x = still ? 0 : my * 0.03
        o.g.position.y = (up - 1) * 10.5
        o.g.visible = up > 0.001
        const c = (t % 9) / 9 // two pages, a few seconds each
        o.u.f.value = o.two && !still ? smooth((c - 0.45) / 0.07) - smooth((c - 0.93) / 0.07) : 0
      })
    },
  }
}

/* 6. The coin funnel */
export function end() {
  const group = new THREE.Group()
  group.position.copy(AT.end)
  const prof = []
  for (let i = 0; i <= 60; i++) {
    const r = FUNNEL.hole * Math.pow(FUNNEL.rim / FUNNEL.hole, i / 60)
    prof.push(new THREE.Vector2(r, funnelY(r)))
  }
  const top = funnelY(FUNNEL.rim)
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI - (i / 14) * Math.PI
    prof.push(new THREE.Vector2(FUNNEL.rim + 0.28 + Math.cos(a) * 0.28, top + Math.sin(a) * 0.28))
  }
  for (let i = 60; i >= 0; i--) {
    const r = FUNNEL.hole * Math.pow(FUNNEL.rim / FUNNEL.hole, i / 60)
    prof.push(new THREE.Vector2(r + 0.32 + 0.24 * (i / 60), Math.max(funnelY(r) - 0.36, 0)))
  }
  const mat = lacquer({ color: T_.end.body, side: THREE.DoubleSide, roughness: 0.2 })
  const bowl = cast(new THREE.Mesh(new THREE.LatheGeometry(prof, 200), mat))
  const base = cast(new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 0.6, 72), mat))
  base.position.y = 0.3
  const hole = new THREE.Mesh(new THREE.CircleGeometry(FUNNEL.hole + 0.03, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000' }))
  hole.position.y = funnelY(FUNNEL.hole) - 0.05
  const steel = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.12, color: '#fff' })
  const n = 11
  const coins = cast(new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 24, 16), steel, n))
  coins.frustumCulled = false
  group.add(bowl, base, hole, coins, pool(16, 16, 0.5))
  return {
    group,
    update({ t }) {
      for (let i = 0; i < n; i++) {
        const f = (t * 0.045 + i / n) % 1
        const r = 6.6 * Math.pow(FUNNEL.hole / 6.6, Math.pow(f, 1.35))
        const a = i * 2.4 - (6 * f + 46 * f * f)
        const s = Math.min(1, f * 12, (1 - f) * 14)
        coins.setMatrixAt(i, M.makeScale(s, s, s).setPosition(Math.cos(a) * (r - 0.12), funnelY(r) + 0.24, Math.sin(a) * (r - 0.12)))
      }
      coins.instanceMatrix.needsUpdate = true
    },
  }
}
