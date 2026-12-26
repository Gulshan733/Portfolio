// Renderer, light, sky, and the frame loop that turns a timeline position into a picture.
import * as THREE from 'three'
import { AT, at, tangent, ballAt, smooth } from './path.js'
import { T_, themeAt } from './themes.js'
import { shotAt } from './camera.js'
import { Floor } from './floor.js'
import { Finish } from './finish.js'
import { Ball } from './ball.js'
import { makeTrack } from './track.js'
import * as rooms from './rooms.js'

// A studio to reflect: dark walls, one big overhead softbox, two tall strips, each fading at its edges like a real light
function studio(renderer) {
  const s = new THREE.Scene()
  s.background = new THREE.Color(0.16, 0.16, 0.17)
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  x.fillStyle = '#000'
  x.fillRect(0, 0, 128, 128)
  x.filter = 'blur(7px)'
  const g0 = x.createLinearGradient(0, 0, 0, 128)
  g0.addColorStop(0, '#fff')
  g0.addColorStop(1, '#b8b8b8')
  x.fillStyle = g0
  x.fillRect(14, 14, 100, 100)
  const soft = new THREE.CanvasTexture(c)
  const panel = (w, h, px, y, z, p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, color: new THREE.Color(p, p, p), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }))
    m.material.defines = { RAW: 1 }
    m.position.set(px, y, z)
    m.lookAt(0, 0, 0)
    s.add(m)
  }
  panel(11, 6, 1, 7, 2, 9)
  panel(2, 11, -8, 2, 3, 8)
  panel(1.5, 10, 8, 3, -2, 7)
  panel(3, 3, 5, 5, 7, 5)
  panel(16, 1.6, 0, 1.2, 9, 2.4)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.3, 0.3) }))
  floor.material.defines = { RAW: 1 }
  floor.position.y = -4
  s.add(floor)
  const g = new THREE.PMREMGenerator(renderer)
  const t = g.fromScene(s, 0.012).texture
  g.dispose()
  return t
}

// Window light: the key light shines through this, so every room gets soft slanted shadows
function gobo() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')
  x.fillStyle = '#5a5a5a'
  x.fillRect(0, 0, 512, 512)
  x.filter = 'blur(9px)'
  x.translate(256, 256)
  x.rotate(-0.32)
  x.fillStyle = '#fff'
  for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) x.fillRect(i * 150 - 62, j * 190 - 82, 124, 164)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// Every material squeezes its light into 0..1 as its last step, and finish.js opens it up again. Edge smoothing then
// averages what the eye will see, not raw light, so a highlight against a dark wall gets a clean edge. RAW opts out.
THREE.ShaderChunk.dithering_fragment += `
#ifndef RAW
  { vec3 lit = max( gl_FragColor.rgb, vec3( 0. ) ); gl_FragColor.rgb = lit / ( 1. + max( lit.r, max( lit.g, lit.b ) ) ); }
#endif`
// Nine shadow samples instead of five: soft edges without the speckle
{
  const k = 'shadowmap_pars_fragment'
  const one = (i) => `texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( ${i}, 9, phi ) * radius, shadowCoord.z ) )`
  THREE.ShaderChunk[k] = THREE.ShaderChunk[k].replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, `shadow = ( ${[...Array(9).keys()].map(one).join(' + ')} ) / 9.0;`)
}

// Picture quality, best first: [resolution against the screen, edge samples, mirror size, rough cost]
const LEVELS = [
  [1.4, 4, 0.5, 1.7],
  [1, 4, 0.5, 1],
  [1, 4, 0.36, 0.92],
  [1, 2, 0.33, 0.84],
  [0.84, 4, 0.33, 0.72],
  [0.7, 2, 0.3, 0.55],
  [0.6, 2, 0, 0.42],
]
const rest = () => new Promise((f) => setTimeout(f))

export class World {
  constructor(canvas, { still = false } = {}) {
    this.still = still
    const low = (this.low = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600)
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }))
    r.toneMapping = THREE.NoToneMapping // done at the very end, in finish.js
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    this.canvas = canvas
    this.level = low ? 2 : 1
    this.refresh = 1 / 60 // seconds between screen refreshes; measured in prepare()
    this.every = 1 // draw on every nth refresh
    this.beats = 0
    this.late = 0
    this.queue = [] // pictures waiting to go to the graphics card
    const s = (this.scene = new THREE.Scene())
    s.fog = new THREE.Fog('#d23c08', 30, 70)
    s.environment = studio(r)
    this.cam = new THREE.PerspectiveCamera(32, 1.6, 0.5, 400)
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(200, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { c: { value: new THREE.Color() } },
        vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec3 p; uniform vec3 c; void main(){ float h=normalize(p).y; gl_FragColor=vec4(c*(1.-.45*smoothstep(.02,.75,h)),1.);
          #include <colorspace_fragment>
          #include <dithering_fragment>
        }`,
      }),
    )
    this.sky.renderOrder = 6
    this.floor = new Floor()
    this.finish = new Finish(low)
    this.hemi = new THREE.HemisphereLight('#ffffff', '#888888', 0.9)
    const k = (this.key = new THREE.SpotLight('#ffffff', 1, 0, 0.62, 0.55, 0))
    k.castShadow = true
    k.shadow.mapSize.setScalar(low ? 1024 : 2048)
    k.shadow.bias = -0.0004
    k.shadow.normalBias = 0.055
    k.shadow.radius = 6
    k.shadow.camera.near = 8
    k.shadow.camera.far = 90
    k.map = gobo()
    const rim = (this.rim = new THREE.DirectionalLight('#ffffff', 1)) // from behind, so edges separate from the room
    s.add(this.sky, this.floor.mesh, this.hemi, k, k.target, rim, rim.target)

    this.metal = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.14 })
    s.add(makeTrack(this.metal))
    this.ball = new Ball(low ? 160 : 256)
    s.add(this.ball.mesh)

    this.rooms = { open: rooms.open(low), build: rooms.build(), work: rooms.work(r, (t) => this.queue.push(t)), mind: rooms.mind(), money: rooms.money(), end: rooms.end() }
    Object.values(this.rooms).forEach((o) => s.add(o.group))
    this.T = 0
    this.target = 0
    this.speed = 0
    this.sBall = null
    this.intro = still ? 9 : 0
    this.shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), side: 0, lift: 0, m: 1 }
    this.mouse = { x: 0, y: 0, sx: 0, sy: 0 }
    this.clock = 0
    this.frame = 0
    this.tmp = new THREE.Vector3()
    this.ray = new THREE.Raycaster()
    this.ndc = new THREE.Vector2(9, 9)
    this.listeners = {}
    this.resize()
  }
  on(k, f) {
    this.listeners[k] = f
  }
  resize() {
    // the canvas's own box, not the window: a scrollbar must not squeeze the picture, and a phone's sliding address bar must not rebuild it
    const w = this.canvas.clientWidth || innerWidth
    const h = this.canvas.clientHeight || innerHeight
    const [res, samples, mirror] = LEVELS[this.level]
    const native = Math.min(devicePixelRatio || 1, this.low ? 2.25 : 2)
    const dpr = res > 1 ? Math.max(native, Math.min(native * res, 2)) : native * res
    const key = [w, h, dpr, samples, mirror].join()
    if (key === this.size) return
    this.size = key
    this.w = w
    this.h = h
    const pw = Math.round(w * dpr)
    const ph = Math.round(h * dpr)
    this.r.setSize(pw, ph, false)
    this.finish.size(pw, ph, samples)
    this.mirror = mirror > 0
    if (mirror) this.floor.size(pw * mirror, ph * mirror)
    this.cam.aspect = w / h
    this.dirty = true
  }
  setLevel(i) {
    this.level = Math.min(Math.max(i, 0), LEVELS.length - 1)
    this.resize()
  }
  /**
   * Before anyone sees anything: build every shader, send every picture to the graphics card and draw every room once,
   * so nothing has to be prepared mid-ride. Then time a few frames and settle on a quality this machine can hold.
   */
  async prepare(measure) {
    const { r, scene, cam, rooms } = this
    if (measure && document.hidden) await new Promise((f) => document.addEventListener('visibilitychange', f, { once: true }))
    if (measure) {
      const gaps = []
      await new Promise((done) => {
        let last = 0
        const step = (ms) => {
          if (last) gaps.push(ms - last)
          last = ms
          gaps.length < 14 ? requestAnimationFrame(step) : done()
        }
        requestAnimationFrame(step)
      })
      this.refresh = Math.min(Math.max(gaps.sort((a, b) => a - b)[6], 3), 34) / 1000
    }
    for (const k in rooms) rooms[k].group.visible = true
    r.setRenderTarget(this.finish.main) // shaders differ between drawing here and drawing straight to the page
    await r.compileAsync(scene, cam)
    r.setRenderTarget(null)
    for (const t of rooms.build.slab.tex) {
      r.initTexture(t)
      await rest()
    }
    const keep = this.target
    const begun = performance.now()
    this.quiet = true
    this.intro = 9
    let now = 1
    const gl = r.getContext()
    const px = new Uint8Array(4)
    const draw = (T) => {
      this.T = this.target = T
      this.sBall = null
      this.dirty = true
      const a = performance.now()
      this.tick((now += 0.016))
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) // waits until the card has really finished
      return performance.now() - a
    }
    for (const T of [0, 0.9, 1.05, 1.25, 1.6, 1.9, 2.1, 2.4, 2.9, 3.3, 3.9, 4.3, 4.9, 5.3]) {
      if (measure && performance.now() - begun > 5000) break // a very slow device: better to open now than to be perfect
      draw(T)
      await rest()
    }
    if (measure && !this.still) {
      let ms = 0
      for (const T of [0.05, 2.25, 4.3]) {
        draw(T)
        ms = Math.max(ms, Math.min(draw(T), draw(T), draw(T)))
        await rest()
      }
      ms /= LEVELS[this.level][3]
      const fit = LEVELS.findIndex((l) => l[3] * ms < 14)
      this.setLevel(fit < 0 ? LEVELS.length - 1 : fit)
      const need = (LEVELS[this.level][3] * ms) / 1000
      this.every = Math.min(Math.max(Math.ceil(need / this.refresh), 1), this.most())
    }
    this.quiet = false
    this.theme = null
    this.now = undefined
    this.sBall = null
    this.speed = this.clock = this.frame = 0
    this.intro = this.still ? 9 : 0
    this.T = this.target = keep
    this.dirty = true
  }
  /** A 144 Hz screen can be fed every second refresh and still look fluid; a 60 Hz one can't. */
  most() {
    return Math.max(1, Math.floor(0.0178 / this.refresh))
  }
  /** Called on every screen refresh. An even beat matters more than a fast one. */
  beat(ms) {
    if (++this.beats % this.every) return
    const now = ms / 1000
    const gap = now - (this.now ?? now)
    this.tick(now)
    if (this.still || this.frame < 40 || gap > 0.25) return
    this.late += ((gap > this.refresh * (this.every + 0.5) ? 1 : 0) - this.late) * 0.03
    this.bad = this.late > 0.3 ? (this.bad || 0) + 1 : 0
    if (this.bad < 20) return
    if (this.every < this.most()) this.every++
    else if (this.level < LEVELS.length - 1 && (Math.abs(this.speed) < 0.02 || this.bad > 240)) this.setLevel(this.level + 1) // change the picture while it is standing still
    else return
    this.late = this.bad = 0
  }
  pointer(x, y) {
    this.mouse.x = (x / this.w) * 2 - 1
    this.mouse.y = (y / this.h) * 2 - 1
    this.ndc.set(this.mouse.x, -this.mouse.y)
  }
  pressLetter() {
    if (this.T > 0.7) return
    this.ray.setFromCamera(this.ndc, this.cam)
    const hit = this.ray.intersectObjects(this.rooms.open.keys, false)[0]
    if (hit && hit.object !== this.lastKey) hit.object.userData.down = 1
    this.lastKey = hit?.object
  }
  apply(T) {
    const [a, b, f] = themeAt(T)
    const s = this.scene
    const { metal, key, hemi, sky, floor, rim } = this
    // paint reaches the floor first, then the air follows
    const air = smooth((f - 0.12) / 0.88)
    s.fog.color.lerpColors(a.fog, b.fog, air)
    sky.material.uniforms.c.value.copy(s.fog.color)
    floor.mat.color.copy(a.floor)
    floor.u.paint.value.copy(b.floor)
    floor.u.reach.value = a === b || f <= 0 ? 0 : f >= 1 ? 1000 : 2 + 75 * f * f
    floor.u.from.value.copy(this.ball.mesh.position)
    metal.color.lerpColors(a.metal, b.metal, f)
    this.ball.mat.uniforms.tint.value.copy(metal.color)
    key.color.lerpColors(a.key, b.key, f)
    hemi.color.copy(s.fog.color).lerp(key.color, 0.72)
    hemi.groundColor.lerpColors(a.floor, b.floor, f)
    const L = a.light + (b.light - a.light) * f
    key.intensity = L * 3.35
    hemi.intensity = L * 0.5
    rim.intensity = L * 0.42
    rim.color.copy(key.color)
    s.environmentIntensity = (a.env + (b.env - a.env) * f) * 0.8
    const inForm = T >= 1 && T < 1.8
    this.rooms.build.slab.mat.color.lerpColors(inForm ? a.body : T < 1 ? T_.ios.body : T_.agent.body, inForm ? b.body : T < 1 ? T_.ios.body : T_.agent.body, inForm ? f : 0)
    const th = f > 0.45 ? b : a
    if (th !== this.theme && !this.quiet) {
      this.theme = th
      this.listeners.ink?.(th.ink, th)
    }
    return [a.near + (b.near - a.near) * f, a.far + (b.far - a.far) * f]
  }
  /** One frame. now in seconds. */
  tick(now) {
    let dt = Math.min(Math.max(now - (this.now ?? now), 0), 0.05)
    this.now = now
    // even out timer noise, so equal frames move things equal distances
    this.even = Math.abs(dt - (this.even ?? dt)) > 0.012 ? dt : this.even === undefined ? dt : this.even + (dt - this.even) * 0.15
    dt = this.even
    const { ball, cam, mouse, shot, still } = this
    if (this.queue.length && (still || Math.abs(this.speed) < 0.02)) {
      this.r.initTexture(this.queue.shift())
      this.dirty = true
    }
    if (still && this.target === this.T && !this.dirty && this.clock > 0.5) return
    this.dirty = false
    this.clock += still ? 0.017 : dt
    this.frame++
    if (still) this.T = this.target
    else {
      // a critically damped spring: wheel clicks and finger flicks become one glide that starts and stops softly
      const w = 10
      const x = this.T - this.target
      const k = (this.speed + w * x) * dt
      const e = Math.exp(-w * dt)
      this.speed = (this.speed - w * k) * e
      this.T = this.target + (x + k) * e
    }
    const T = this.T
    const t = still ? 40 : this.clock
    const tall = this.w / this.h < 1

    // the letters come up first, then the ball rolls in and belongs to the scroll
    this.intro += dt
    let want = ballAt(T)
    const roll = Math.min(1, Math.max(0, (this.intro - 0.7) / 2.1))
    if (roll < 1) want *= 1 - Math.pow(1 - roll, 3)
    if (this.sBall === null) this.sBall = want
    const before = this.sBall
    this.sBall += (want - this.sBall) * (still ? 1 : 1 - Math.exp(-dt * 14))
    at(this.sBall, ball.mesh.position)
    ball.roll(tangent(this.sBall, this.tmp), this.sBall - before)
    if (T > 2.95 && T < 3.9 && !still) ball.mesh.position.y += Math.sin(t * 0.9) * 0.18
    ball.mesh.visible = ball.mesh.position.y > -0.5

    const [near, far] = this.apply(T)

    // camera
    shotAt(Math.min(T, 5.8), shot)
    const aspect = this.w / this.h
    const thin = Math.min(Math.max((1.6 - aspect) / (1.6 - 0.46), 0), 1.15)
    let m = 1 + (shot.m - 1) * thin
    if (T < 0.95 && aspect < 1.6) m = Math.max(m, 1 + (1.6 / aspect - 1) * (shot.m - 1) * 0.57)
    else if (aspect >= 1 && T >= 0.95) m *= 1 + Math.max(0, 1.5 - aspect) * 1.1 // small laptops: stand back so words and object both fit
    const e = 1 - Math.exp(-dt * 3)
    mouse.sx += (mouse.x - mouse.sx) * e
    mouse.sy += (mouse.y - mouse.sy) * e
    if (!tall && this.h < 500 && T < 0.95) m *= 1.18
    const short = tall && T > 1.85 ? Math.min(Math.max(780 / this.h - 1, 0), 0.4) * Math.min(1, (T - 1.85) * 8) : 0 // little phones: words need more of the height
    m *= 1 + short * (T < 3.85 && T > 2.85 ? 1.7 : 0.9)
    cam.position.copy(shot.pos).sub(shot.look).multiplyScalar(m).add(shot.look)
    if (!still) {
      const d = cam.position.distanceTo(shot.look)
      const come = Math.pow(1 - Math.min(1, this.intro / 2.6), 3)
      cam.position.x += mouse.sx * d * 0.04 - come * 12
      cam.position.y += -mouse.sy * d * 0.022 + come * 7
    }
    cam.position.y = Math.max(cam.position.y, 1.2)
    cam.lookAt(shot.look)
    const side = tall ? 0 : shot.side * Math.min(1.12, 1.12 - (aspect - 1.35) * 0.48)
    const lift = tall ? shot.lift + short * 0.2 : T < 0.95 ? shot.lift * (this.h < 500 ? 0.9 : 1) : 0
    cam.setViewOffset(this.w, this.h, -side * this.w, lift * this.h, this.w, this.h)
    this.scene.fog.near = near * m
    this.scene.fog.far = far * m

    // light follows the shot
    this.key.target.position.copy(shot.look).setY(1.5)
    this.key.position.set(shot.look.x + 13, 34, shot.look.z + 19)
    this.rim.target.position.copy(this.key.target.position)
    this.rim.position.set(shot.look.x - 16, 13, shot.look.z - 24)
    this.sky.position.copy(cam.position)
    this.floor.mesh.position.set(cam.position.x, 0, cam.position.z)

    const ctx = { t, dt: still ? 1 : dt, T, tall, still, ball: ball.mesh.position, mx: mouse.sx, my: mouse.sy, intro: this.intro }
    let i = 0
    for (const k in this.rooms) {
      const o = this.rooms[k]
      const c = T - i++
      o.group.visible = c > -0.3 && c < 1.02
      if (o.group.visible) o.update(ctx)
    }

    const gloss = this.floor.u.gloss
    gloss.value = 0 // the ball sees a matt floor: the mirror only makes sense from the camera
    ball.reflect(this.r, this.scene, still)
    gloss.value = this.mirror ? 1 : 0
    if (this.mirror) this.floor.render(this.r, this.scene, cam)
    this.r.setRenderTarget(this.finish.main)
    this.r.clear()
    this.r.render(this.scene, cam)
    this.finish.render(this.r, t)
  }
  where(i) {
    // screen position of fact i in the AI room
    this.tmp.copy(this.rooms.mind.pos[i]).add(AT.mind).project(this.cam)
    return [((this.tmp.x + 1) / 2) * this.w, ((1 - this.tmp.y) / 2) * this.h]
  }
  dispose() {
    this.r.dispose()
  }
}
