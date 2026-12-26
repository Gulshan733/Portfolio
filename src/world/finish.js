// The last step of every frame: glow on real highlights, tone curve, soft corners, fine grain (which also hides banding).
import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }'
const pass = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader, uniforms, depthTest: false, depthWrite: false }))
const target = (o) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o })

export class Finish {
  constructor(low) {
    this.main = target({ depthBuffer: true, samples: low ? 2 : 4 })
    this.a = [target(), target()]
    this.b = [target(), target()]
    this.pick = pass(
      `varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.);
        for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*px; vec3 k=texture2D(t,v+o).rgb; k=min(k/max(1.-max(k.r,max(k.g,k.b)),.05),vec3(6.)); float l=max(k.r,max(k.g,k.b)); c+=k*smoothstep(1.7,4.,l); }
        gl_FragColor=vec4(c*.25,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() } },
    )
    this.blur = pass(
      `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.2270270;
        c+=(texture2D(t,v+d*1.3846).rgb+texture2D(t,v-d*1.3846).rgb)*.3162162; c+=(texture2D(t,v+d*3.2308).rgb+texture2D(t,v-d*3.2308).rgb)*.0702703; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    )
    this.last = pass(
      `varying vec2 v; uniform sampler2D t; uniform sampler2D g; uniform sampler2D h; uniform float time; uniform float asp; uniform vec2 px;
        float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        vec3 neutral(vec3 c){ float s=.8-.04; float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c;
          float d=1.-s; float np=1.-d*d/(p+d-s); c*=np/p; float q=1.-1./(.15*(p-np)+1.); return mix(c,vec3(np),q); }
        // contrast-adaptive sharpening on the squeezed light, then open it up again
        vec3 crisp(){ vec3 c=(texture2D(t,v).rgb); vec3 a=(texture2D(t,v+vec2(px.x,0.)).rgb),b=(texture2D(t,v-vec2(px.x,0.)).rgb),d=(texture2D(t,v+vec2(0.,px.y)).rgb),e=(texture2D(t,v-vec2(0.,px.y)).rgb);
          vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
          vec3 k=sqrt(clamp(min(lo,1.-hi)/max(hi,vec3(1e-4)),0.,1.));
          vec3 s=clamp(c+(c-(a+b+d+e)*.25)*(.35+.65*k),lo*.94,min(hi*1.05,vec3(.98))); return s/max(1.-max(s.r,max(s.g,s.b)),.02); }
        void main(){ vec3 c=crisp()+texture2D(g,v).rgb*.16+texture2D(h,v).rgb*.12;
          vec2 q=(v-.5)*vec2(min(asp,1.5),1.); c*=1.-.3*smoothstep(.42,1.05,length(q));
          c=neutral(c);
          c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));
          c+=(n(gl_FragCoord.xy+fract(time)*61.)-.5)*.007; gl_FragColor=vec4(c,1.); }`,
      { t: { value: this.main.texture }, g: { value: this.a[0].texture }, h: { value: this.b[0].texture }, time: { value: 0 }, asp: { value: 1.6 }, px: { value: new THREE.Vector2() } },
    )
  }
  size(w, h, samples) {
    if (this.main.samples !== samples) {
      this.main.samples = samples
      this.main.dispose()
    }
    this.main.setSize(w, h)
    this.last.material.uniforms.px.value.set(1 / w, 1 / h)
    this.last.material.uniforms.asp.value = w / h
    for (const [set, k] of [[this.a, 4], [this.b, 12]]) for (const r of set) r.setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)))
  }
  soften(r, set, src) {
    const { t, d } = this.blur.material.uniforms
    for (let i = 0; i < 4; i++) {
      t.value = i ? set[i % 2].texture : src
      const k = i < 2 ? 1 : 2
      d.value.set(i % 2 ? 0 : k / set[0].width, i % 2 ? k / set[0].height : 0)
      r.setRenderTarget(set[i % 2 ? 0 : 1])
      this.blur.render(r)
    }
  }
  render(r, time) {
    const p = this.pick.material.uniforms
    p.t.value = this.main.texture
    p.px.value.set(1 / this.main.width, 1 / this.main.height)
    r.setRenderTarget(this.a[0])
    this.pick.render(r)
    this.soften(r, this.a, this.a[0].texture)
    this.soften(r, this.b, this.a[0].texture)
    this.last.material.uniforms.time.value = time
    r.setRenderTarget(null)
    this.last.render(r)
  }
}
