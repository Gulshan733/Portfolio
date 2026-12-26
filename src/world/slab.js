// One object, five products. A rounded slab whose outline is recomputed as it changes shape.
import * as THREE from 'three'
import { makeScreens } from './screens.js'

export const FORMS = [
  { w: 4.35, h: 9.1, r: 0.86, d: 0.62, bezel: 0.13 }, // iPhone
  { w: 4.5, h: 9.2, r: 0.42, d: 0.55, bezel: 0.12 }, // Android
  { w: 11.6, h: 7.3, r: 0.34, d: 0.34, bezel: 0.16 }, // website
  { w: 12.4, h: 7.25, r: 0.36, d: 0.5, bezel: 0.18 }, // ERP
  { w: 7.8, h: 7.8, r: 3.9, d: 1.9, bezel: 0.34 }, // agent
]
const N = 128 // points round the outline
const M = 9 // steps across the edge

export class Slab {
  constructor() {
    this.group = new THREE.Group()
    const g = (this.geo = new THREE.BufferGeometry())
    const count = N * (M + 1) + 2 * (N + 1)
    this.pos = new Float32Array(count * 3)
    this.nor = new Float32Array(count * 3)
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage))
    const idx = []
    for (let j = 0; j < M; j++)
      for (let i = 0; i < N; i++) {
        const a = j * N + i
        const b = j * N + ((i + 1) % N)
        idx.push(a, a + N, b, b, a + N, b + N)
      }
    const cap = (o, flip) => {
      for (let i = 0; i < N; i++) {
        const a = o + 1 + i
        const b = o + 1 + ((i + 1) % N)
        flip ? idx.push(o, b, a) : idx.push(o, a, b)
      }
    }
    this.front = N * (M + 1)
    this.back = this.front + N + 1
    cap(this.front, false)
    cap(this.back, true)
    g.setIndex(idx)
    this.mat = new THREE.MeshPhysicalMaterial({ roughness: 0.22, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 })
    this.body = new THREE.Mesh(g, this.mat)
    this.body.castShadow = true
    this.body.receiveShadow = true
    this.body.frustumCulled = false

    const sg = (this.sgeo = new THREE.BufferGeometry())
    this.spos = new Float32Array((N + 1) * 3)
    this.suv = new Float32Array((N + 1) * 2)
    sg.setAttribute('position', new THREE.BufferAttribute(this.spos, 3).setUsage(THREE.DynamicDrawUsage))
    sg.setAttribute('uv', new THREE.BufferAttribute(this.suv, 2).setUsage(THREE.DynamicDrawUsage))
    const si = []
    for (let i = 0; i < N; i++) si.push(0, 1 + i, 1 + ((i + 1) % N))
    sg.setIndex(si)
    this.tex = makeScreens()
    this.u = { a: { value: this.tex[0] }, b: { value: this.tex[0] }, f: { value: 0 }, orb: { value: 0 }, time: { value: 0 } }
    this.screen = new THREE.Mesh(
      sg,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: `varying vec2 vU; varying vec3 vN; varying vec3 vV;
          void main(){ vU=uv; vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; vN=normalMatrix*vec3(0.,0.,1.); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `varying vec2 vU; varying vec3 vN; varying vec3 vV;
          uniform sampler2D a; uniform sampler2D b; uniform float f; uniform float orb; uniform float time;
          vec3 voice(vec2 p){
            float r=length(p); float t=time; vec3 c=vec3(.004,.004,.012);
            for(int i=0;i<4;i++){ float k=float(i); float an=atan(p.y,p.x);
              float w=.52+.09*k*.35+.055*sin(an*(3.+k)+t*(1.1+.35*k)+k*1.7)*(.6+.4*sin(t*2.1+k))+.03*sin(an*7.-t*1.6+k*2.);
              float l=.014/(abs(r-w)+.006);
              vec3 h=mix(vec3(1.,.23,.04),mix(vec3(.10,.22,1.),vec3(1.,.5,.75),k/3.),smoothstep(-.3,.9,sin(an+k*1.6+t*.4)));
              c+=h*l*.42*smoothstep(1.,.75,r); }
            c+=vec3(1.,.32,.08)*.05*exp(-r*r*7.)*(.7+.3*sin(t*2.4));
            return c; }
          void main(){
            float e=smoothstep(.35,.65,f);
            vec3 c=mix(texture2D(a,vU,-.6).rgb, texture2D(b,vU,-.6).rgb, e);
            c=mix(c, voice(vU*2.-1.), orb);
            vec3 v=normalize(vV); float fr=pow(1.-max(dot(normalize(vN),v),0.),4.);
            float sheen=smoothstep(.0,.5,vU.x*.55+vU.y*.8-.72)*.05;
            c+=vec3(fr*.35+sheen);
            gl_FragColor=vec4(c*1.12,1.);
            #include <colorspace_fragment>
            #include <dithering_fragment>
          }`,
      }),
    )
    this.screen.frustumCulled = false
    this.group.add(this.body, this.screen)
    this.last = -1
    this.set(0)
  }
  outline(w, h, r, i, out) {
    const q = Math.floor((i / N) * 4)
    const a = (i / N) * Math.PI * 2
    // each quarter of the outline sweeps one corner; first and last sample of a corner bound the straight sides
    const f = ((i / N) * 4 - q) / (1 - 4 / N)
    const th = (q + Math.min(f, 1)) * (Math.PI / 2)
    const cx = (q === 0 || q === 3 ? 1 : -1) * (w / 2 - r)
    const cy = (q < 2 ? 1 : -1) * (h / 2 - r)
    out[0] = cx + Math.cos(th) * r
    out[1] = cy + Math.sin(th) * r
    out[2] = Math.cos(th)
    out[3] = Math.sin(th)
    return a
  }
  /** Shape i becoming shape n, f from 0 to 1 */
  set(i, n = i, f = 0) {
    this.u.a.value = this.tex[i]
    this.u.b.value = this.tex[n]
    this.u.f.value = f
    const orb = (k) => (k === 4 ? 1 : 0)
    this.u.orb.value = orb(i) + (orb(n) - orb(i)) * THREE.MathUtils.smoothstep(f, 0.4, 0.7)
    const key = i * 100 + n * 10 + f
    if (key === this.last) return
    this.last = key
    const A = FORMS[i]
    const B = FORMS[n]
    const L = (k) => A[k] + (B[k] - A[k]) * f
    // squeeze a little mid-change, so it reads as one material being reshaped
    const sq = 1 - 0.14 * Math.sin(Math.PI * f)
    const w = L('w') * sq
    const h = L('h') * sq
    this.w = L('w')
    this.h = L('h')
    const d0 = (this.d = L('d'))
    const d = d0 * (1 + 0.9 * Math.sin(Math.PI * f))
    const r = Math.min(L('r') * (1 + 0.8 * Math.sin(Math.PI * f)), w / 2, h / 2)
    const e = Math.min(d / 2, 0.3 + (d > 1 ? 0.6 : 0)) // edge rounding
    const o = [0, 0, 0, 0]
    const { pos, nor } = this
    for (let k = 0; k < N; k++) {
      this.outline(w, h, r, k, o)
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI
        const inset = e * (1 - Math.sin(a))
        const z = Math.cos(a) * e + (j <= M / 2 ? 1 : -1) * (d / 2 - e)
        const p = (j * N + k) * 3
        pos[p] = o[0] - o[2] * inset
        pos[p + 1] = o[1] - o[3] * inset
        pos[p + 2] = z
        nor[p] = o[2] * Math.sin(a)
        nor[p + 1] = o[3] * Math.sin(a)
        nor[p + 2] = Math.cos(a)
      }
      for (const [off, z] of [[this.front, d / 2], [this.back, -d / 2]]) {
        const p = (off + 1 + k) * 3
        pos[p] = o[0] - o[2] * e
        pos[p + 1] = o[1] - o[3] * e
        pos[p + 2] = z
        nor[p + 2] = Math.sign(z)
      }
      const b = e * 0.35 + L('bezel')
      const s = (k + 1) * 3
      this.spos[s] = o[0] - o[2] * Math.max(b, e)
      this.spos[s + 1] = o[1] - o[3] * Math.max(b, e)
      this.spos[s + 2] = d / 2 + 0.012
      this.suv[(k + 1) * 2] = this.spos[s] / (w - 2 * Math.max(b, e)) + 0.5
      this.suv[(k + 1) * 2 + 1] = this.spos[s + 1] / (h - 2 * Math.max(b, e)) + 0.5
    }
    pos[this.front * 3 + 2] = d / 2
    nor[this.front * 3 + 2] = 1
    pos[this.back * 3 + 2] = -d / 2
    nor[this.back * 3 + 2] = -1
    this.spos[2] = d / 2 + 0.012
    this.suv[0] = this.suv[1] = 0.5
    for (const k of ['position', 'normal']) this.geo.attributes[k].needsUpdate = true
    this.sgeo.attributes.position.needsUpdate = true
    this.sgeo.attributes.uv.needsUpdate = true
  }
}
