// The full stack. Five clear sheets, each printed with one ink. From above they are one app; from the side, everything it stands on.
import * as THREE from 'three'
import { U, LIGHT } from './light.js'

const W = 900
const H = 1440
export const ASPECT = W / H
const M = 34 // clear margin, so a blurred projection fades to nothing
const INK = { c: '#19cdf0', m: '#ff58b4', y: '#ffdc2e', k: '#111' }

const sheet = (body, rim, draw) => (face) => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.fillStyle = '#fff'
  x.fillRect(0, 0, W, H)
  x.beginPath()
  x.roundRect(M, M, W - 2 * M, H - 2 * M, 104)
  x.fillStyle = body
  x.fill()
  x.lineWidth = 7
  x.strokeStyle = rim
  x.stroke()
  x.lineCap = x.lineJoin = 'round'
  draw(x, face)
  return c
}
const box = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r) }
const disc = (x, a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }
const drum = (x, a, b, rx, h) => { const ry = rx * 0.26; x.beginPath(); x.ellipse(a, b, rx, ry, 0, Math.PI, 0); x.lineTo(a + rx, b + h); x.ellipse(a, b + h, rx, ry, 0, 0, Math.PI); x.closePath(); x.fill() }

// bottom to top
export const SHEETS = [
  // Cloud: dots of vapour, which is also how newspapers print grey
  sheet('#fafafa', '#b9b9b9', (x) => {
    const puffs = [[250, 1010, 150], [420, 900, 190], [610, 980, 170], [700, 1080, 110], [180, 1090, 100], [430, 1080, 190], [330, 420, 110], [470, 350, 150], [610, 430, 120], [470, 460, 130]]
    x.fillStyle = '#a9a9ad'
    const g = 25
    for (let j = 0; j < H / g; j++) for (let i = 0; i < W / g; i++) {
      const a = i * g + (j % 2) * g * 0.5
      const b = j * g
      let v = 0
      for (const [p, q, r] of puffs) v = Math.max(v, 1 - Math.hypot(a - p, b - q) / r)
      if (v > 0 && a > M + 20 && a < W - M - 20) disc(x, a, b, Math.min(10.5, 3 + v * 14))
    }
  }),
  // Data: drums and rows
  sheet('#fffdf2', '#e5cf6a', (x) => {
    x.fillStyle = INK.y
    drum(x, 545, 215, 165, 235)
    ;[835, 955, 1075].forEach((b, i) => { box(x, 90, b, [720, 560, 640][i], 92, 46); x.fill() })
    drum(x, 700, 660, 62, 60)
    x.globalCompositeOperation = 'source-over'
    x.strokeStyle = '#fffdf2'
    x.lineWidth = 9
    ;[290, 365].forEach((b) => { x.beginPath(); x.ellipse(545, b, 165, 43, 0, 0, Math.PI); x.stroke() })
  }),
  // AI: a net, with one very big idea in the middle
  sheet('#fff7fb', '#f0a3cd', (x) => {
    const hub = [430, 345]
    const pts = [[150, 200], [745, 175], [778, 420], [170, 520], [136, 881], [136, 1001], [136, 1121], [760, 1121], [450, 700]]
    x.strokeStyle = INK.m
    x.lineWidth = 7
    pts.forEach((p, i) => { x.beginPath(); x.moveTo(...hub); x.lineTo(...p); x.moveTo(...p); x.lineTo(...pts[(i + 3) % pts.length]); x.stroke() })
    x.fillStyle = INK.m
    disc(x, ...hub, 176)
    pts.forEach((p, i) => disc(x, ...p, i > 3 && i < 7 ? 33 : 20))
  }),
  // Services: boxes and the pipes between them
  sheet('#f3fcfe', '#86d3e4', (x) => {
    x.fillStyle = x.strokeStyle = INK.c
    x.lineWidth = 16
    x.beginPath(); x.moveTo(330, 480); x.lineTo(330, 570); x.moveTo(200, 770); x.lineTo(200, 810); x.lineTo(712, 810); x.lineTo(712, 1215); x.moveTo(660, 270); x.lineTo(780, 270); x.lineTo(780, 600); x.stroke()
    box(x, 205, 175, 262, 305, 46); x.fill()
    box(x, 90, 560, 720, 205, 46); x.fill()
    ;[858, 978, 1098].forEach((b) => { box(x, 655, b, 116, 46, 23); x.fill() })
    box(x, 108, 1228, 720, 128, 64); x.fill()
  }),
  // Screen: the only sheet anybody ever thanks
  sheet('#fcfcfc', '#8d8d8d', (x, face) => {
    x.strokeStyle = x.fillStyle = INK.k
    x.lineWidth = 11
    box(x, M + 16, M + 16, W - 2 * M - 32, H - 2 * M - 32, 88); x.stroke()
    box(x, 352, 78, 196, 36, 18); x.fill()
    disc(x, 372, 318, 17); disc(x, 492, 318, 17)
    x.beginPath(); x.arc(432, 352, 74, 0.35, Math.PI - 0.35); x.stroke()
    x.textAlign = 'left'
    x.font = `700 176px ${face}`
    x.fillText('₹500', 128, 722)
    x.font = `600 46px ${face}`
    ;['Chai', 'Rent', 'More chai'].forEach((t, i) => x.fillText(t, 200, 896 + i * 120))
    box(x, 90, 1210, 720, 128, 64); x.fill()
    x.fillStyle = '#fff'
    x.textAlign = 'center'
    x.font = `700 60px ${face}`
    x.fillText('Pay', 450, 1295)
  }),
]

const VERT = 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }'
const MULTIPLY = { blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, transparent: true, depthWrite: false }

export class Films {
  constructor() {
    this.group = new THREE.Group()
    this.z = [0, 0, 0, 0, 0]
    this.uz = { value: [0, 0, 0, 0, 0] }
    this.size = { value: new THREE.Vector4() } // centre, width, height
    this.maps = SHEETS.map(() => ({ value: null }))
    this.rings = SHEETS.map(() => ({ value: -1 }))
    this.sheets = this.maps.map((map, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          ...MULTIPLY,
          side: THREE.DoubleSide,
          uniforms: { map, ring: this.rings[i] },
          vertexShader: VERT,
          fragmentShader: `varying vec2 vU; varying vec3 vP; uniform sampler2D map; uniform float ring;
            void main(){ vec3 c=texture2D(map,vU).rgb; float d=distance(vU*vec2(${ASPECT},1.),vec2(${ASPECT}*.5,.5)); float w=.012+ring*.02;
              if(ring>=0.) c*=1.-(1.-smoothstep(0.,w,abs(d-ring*.62)))*(1.-ring)*.85*step(.0,vU.x);
              gl_FragColor=vec4(c,1.); }`,
        }),
      )
      m.renderOrder = 10 + i
      this.group.add(m)
      return m
    })
    // what the lamps throw through the sheets onto the table: each lamp from its own side, so each colour lands somewhere else
    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        ...MULTIPLY,
        uniforms: { at: U.at, size: this.size, z: this.uz, m0: this.maps[0], m1: this.maps[1], m2: this.maps[2], m3: this.maps[3], m4: this.maps[4] },
        vertexShader: VERT,
        fragmentShader: `varying vec2 vU; varying vec3 vP; uniform vec3 at[3]; uniform vec4 size; uniform float z[5];
          uniform sampler2D m0; uniform sampler2D m1; uniform sampler2D m2; uniform sampler2D m3; uniform sampler2D m4;
          float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
          vec3 through(sampler2D m, vec3 l, float h, float f){
            vec2 p=l.xy+(vP.xy-l.xy)*(l.z-h)/l.z; vec2 u=(p-size.xy)/size.zw+.5; vec2 far=abs(u-.5)-.5; float r=.034*h; if(max(far.x*size.z,far.y*size.w)>r) return vec3(1.); float lod=max(0.,log2(r*${W.toFixed(1)}/size.z*.8)); vec3 s=vec3(0.);
            for(int i=0;i<4;i++){ float a=f+float(i)*1.5708; vec2 q=u+vec2(cos(a),sin(a))*r*(.45+.18*float(i))/size.zw; s+=textureLod(m,clamp(q,0.,1.),lod).rgb; } return s*.25; }
          void main(){ float f=ign(gl_FragCoord.xy)*6.2832; vec3 c=vec3(1.);
            for(int i=0;i<3;i++){ vec3 l=at[i]; vec3 t=through(m0,l,z[0],f)*through(m1,l,z[1],f)*through(m2,l,z[2],f)*through(m3,l,z[3],f)*through(m4,l,z[4],f); c[i]=t[i]; }
            vec2 e=abs(vU-.5)*2.; c=mix(vec3(1.),c,.66*(1.-smoothstep(.55,1.,e.x))*(1.-smoothstep(.55,1.,e.y))); gl_FragColor=vec4(c,1.); }`,
      }),
    )
    this.floor.renderOrder = 5
    this.floor.frustumCulled = false
    this.group.add(this.floor)
  }
  print(face) {
    SHEETS.forEach((draw, i) => {
      const t = new THREE.CanvasTexture(draw(face))
      t.anisotropy = 16
      t.minFilter = THREE.LinearMipmapLinearFilter
      this.maps[i].value = t
    })
  }
  lay(x, y, w) {
    const h = w / ASPECT
    this.size.value.set(x, y, w, h)
    this.sheets.forEach((s) => (s.position.set(x, y, 0), s.scale.set(w, h, 1)))
    this.floor.position.set(x, y, 0.006)
    this.floor.scale.set(w * 7, h * 5, 1)
  }
  spread(gap) {
    this.sheets.forEach((s, i) => (s.position.z = this.uz.value[i] = 0.03 + i * (0.004 + gap)))
  }
}
