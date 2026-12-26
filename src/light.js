// One white room. Three lights: red, green, blue. Together they are white; anything standing up takes one of them away.
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Slightly impure on purpose, like real lamps: their shadows come out as process cyan, hot pink and warm yellow, not screen primaries.
export const LAMPS = [
  new THREE.Vector3(0.95, 0.19, 0.07),
  new THREE.Vector3(0.05, 0.655, 0.21),
  new THREE.Vector3(0.0, 0.155, 0.72),
]
export const ZMAX = 12

/** Uniforms every material shares. at[i] = where lamp i hangs above the table. */
export const U = {
  at: { value: [new THREE.Vector3(-4, 4, 13), new THREE.Vector3(-3, 5, 13), new THREE.Vector3(-5, 5, 13)] },
  lamp: { value: LAMPS.map((l) => l.clone()) }, // what each lamp gives right now: see dim()
  air: { value: 1 }, // the little light that is simply around
  sh0: { value: null }, sh1: { value: null }, sh2: { value: null },
  area: { value: new THREE.Vector4(0, 0, 10, 10) }, // centre and half size of the lit part of the table
  wide: { value: 0.16 }, // apparent size of the lamps: how soft a shadow gets with distance
  over: { value: null }, // coarse map: the tallest thing anywhere near a spot. Nothing there means no need to look harder.
  px: { value: 1 },
  time: { value: 0 },
}

/** Turn the lamps down one by one: r, g, b from 0 to 1 */
export const dim = (p) => {
  LAMPS.forEach((l, i) => U.lamp.value[i].copy(l).multiplyScalar(p[i]))
  U.air.value = (p[0] + p[1] + p[2]) / 3
}
export const LIGHT = /* glsl */ `
  uniform vec3 at[3]; uniform vec3 lamp[3]; uniform sampler2D sh0; uniform sampler2D sh1; uniform sampler2D sh2; uniform vec4 area; uniform float wide; uniform float air; uniform sampler2D over;
  const float ZMAX = ${ZMAX.toFixed(1)};
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  // Where the lamp puts point p's shadow on the table
  vec2 thrown(vec3 p, vec3 l){ return p.xy+(p.xy-l.xy)*p.z/(l.z-p.z); }
  // Height of whatever stands between this spot of table and the lamp
  float tall(sampler2D m, vec2 q){ return (1.-texture2D(m,(q-area.xy)/area.zw*.5+.5).r)*ZMAX; }
  float seen(sampler2D m, vec3 p, vec3 l, float phi, vec3 who){
    vec2 q=thrown(p,l); float z=p.z+.012;
    if(dot(texture2D(over,(q-area.xy)/area.zw*.5+.5).rgb,who)*ZMAX<=z) return 1.;
    float r=wide*min(ZMAX-p.z,5.); float n=0.,h=0.;
    for(int i=0;i<12;i++){ float a=float(i)*2.39996+phi; float d=sqrt(float(i)/11.)*r; float t=tall(m,q+vec2(cos(a),sin(a))*d); if(t>z){ n+=1.; h+=t; } }
    if(n<.5) return 1.; if(n>11.5) return 0.;
    r=clamp(wide*(h/n-p.z),.012,2.5); float s=0.;
    for(int i=0;i<TAPS;i++){ float a=float(i)*2.39996+phi+1.; float d=sqrt((float(i)+.15)/float(TAPS))*r; s+=step(tall(m,q+vec2(cos(a),sin(a))*d),z); }
    return s/float(TAPS);
  }
  vec3 lampDir(int i, vec3 p){ return normalize(at[i]-p); }
  vec3 seenBy(vec3 p){ float f=ign(gl_FragCoord.xy)*6.2832; return vec3(seen(sh0,p,at[0],f,vec3(1,0,0)),seen(sh1,p,at[1],f,vec3(0,1,0)),seen(sh2,p,at[2],f,vec3(0,0,1))); }
  // white paper under the three lamps; k keeps a level table exactly white
  vec3 paper(vec3 n, vec3 v, vec3 p){
    vec3 c=vec3(0.); for(int i=0;i<3;i++){ vec3 l=lampDir(i,p); c+=lamp[i]*v[i]*min(max(dot(n,l),0.)/max(l.z,.3),1.15); }
    return c*.885+vec3(.036,.038,.044)*(.6+.4*n.z)*air;
  }
  vec3 show(vec3 c){ c=max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
`
export const VERT = /* glsl */ `
  varying vec3 vP; varying vec3 vN; varying vec2 vU;
  void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`

let taps = 18
export const setTaps = (n) => (taps = n)
export function material(body, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    defines: { TAPS: taps },
    uniforms: { ...U, ...uniforms },
    vertexShader: extra.vertexShader || VERT,
    fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec2 vU;\n${LIGHT}\n${extra.head || ''}\nvoid main(){ vec3 n=normalize(gl_FrontFacing?vN:-vN); vec3 o; ${body}\n gl_FragColor=vec4(show(o),1.); }`,
    side: extra.side ?? THREE.FrontSide,
  })
}
export const matte = (tone = 1, extra) => material(`o=paper(n,seenBy(vP+n*.02),vP)*tone;`, { tone: { value: tone } }, { head: 'uniform float tone;', ...extra })

/** Three pictures of the table, one from each lamp, storing the height of the tallest thing in the way. */
export class Lamps {
  constructor(size = 2048) {
    this.rt = [0, 1, 2].map(() => {
      const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType)
      return new THREE.WebGLRenderTarget(size, size, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    })
    U.sh0.value = this.rt[0].depthTexture
    U.sh1.value = this.rt[1].depthTexture
    U.sh2.value = this.rt[2].depthTexture
    this.o = { value: new THREE.Vector3() }
    this.mat = new THREE.ShaderMaterial({
      uniforms: { o: this.o, area: U.area },
      side: THREE.DoubleSide,
      vertexShader: `uniform vec3 o; uniform vec4 area; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.z=min(w.z,o.z-.5); vec2 q=w.xy+(w.xy-o.xy)*w.z/(o.z-w.z); gl_Position=vec4((q-area.xy)/area.zw,1.-2.*w.z/${ZMAX.toFixed(1)},1.); }`,
      fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }',
    })
    this.cam = new THREE.Camera()
    const small = () => new THREE.WebGLRenderTarget(128, 128, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
    this.a = small()
    this.b = small()
    const flat = 'void main(){ gl_Position=vec4(position.xy,0.,1.); }'
    const k = size / 128
    this.shrink = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { sh0: U.sh0, sh1: U.sh1, sh2: U.sh2 },
      vertexShader: flat,
      fragmentShader: `uniform sampler2D sh0; uniform sampler2D sh1; uniform sampler2D sh2; void main(){ ivec2 o=ivec2(gl_FragCoord.xy)*${k}; vec3 m=vec3(1.);
        for(int y=0;y<${k};y+=2) for(int x=0;x<${k};x+=2){ ivec2 q=o+ivec2(x,y); m=min(m,vec3(texelFetch(sh0,q,0).r,texelFetch(sh1,q,0).r,texelFetch(sh2,q,0).r)); } gl_FragColor=vec4(1.-m,1.); }`,
    }))
    this.spread = new FullScreenQuad(new THREE.ShaderMaterial({
      uniforms: { t: { value: this.a.texture }, area: U.area, wide: U.wide },
      vertexShader: flat,
      fragmentShader: `uniform sampler2D t; uniform vec4 area; uniform float wide; void main(){ ivec2 r=min(ivec2(ceil(wide*5.*64./area.zw))+1,ivec2(8)); ivec2 o=ivec2(gl_FragCoord.xy); vec3 m=vec3(0.);
        for(int y=-r.y;y<=r.y;y++) for(int x=-r.x;x<=r.x;x++) m=max(m,texelFetch(t,clamp(o+ivec2(x,y),ivec2(0),ivec2(127)),0).rgb); gl_FragColor=vec4(m,1.); }`,
    }))
    U.over.value = this.b.texture
  }
  render(r, scene) {
    const over = scene.overrideMaterial
    scene.overrideMaterial = this.mat
    this.cam.layers.set(1)
    for (let i = 0; i < 3; i++) {
      this.o.value.copy(U.at.value[i])
      this.mat.uniformsNeedUpdate = true
      r.setRenderTarget(this.rt[i])
      r.clear()
      r.render(scene, this.cam)
    }
    scene.overrideMaterial = over
    r.setRenderTarget(this.a)
    this.shrink.render(r)
    r.setRenderTarget(this.b)
    this.spread.render(r)
    r.setRenderTarget(null)
  }
}
