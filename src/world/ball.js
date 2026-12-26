// The request: a chrome ball that mirrors the room it is in, live.
import * as THREE from 'three'
import { R } from './path.js'

export class Ball {
  constructor(size) {
    this.face = 0
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    this.cam = new THREE.CubeCamera(0.4, 420, this.rt)
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { env: { value: null }, tint: { value: new THREE.Color('#fff') } }]),
      fog: true,
      vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vO;
        #include <fog_pars_vertex>
        void main(){ vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
          vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec3 vW; varying vec3 vN; varying vec3 vO; uniform samplerCube env; uniform vec3 tint;
        #include <common>
        #include <fog_pars_fragment>
        float box(vec3 r, vec3 d, vec3 s, vec2 h){ float c=dot(r,d); if(c<.02) return 0.; vec3 p=r/c; vec3 u=normalize(cross(d,s)); vec3 v=cross(u,d);
          vec2 q=abs(vec2(dot(p,u),dot(p,v)))-h; return smoothstep(.05,-.02,max(q.x,q.y)); }
        void main(){
          vec3 n=normalize(vN); vec3 v=normalize(cameraPosition-vW); vec3 r=reflect(-v,n);
          // two engraved rings, so you can see it roll
          float g=min(abs(vO.y), abs(vO.x*.8+vO.z*.6)); float ring=smoothstep(.020,.012,g);
          vec3 c=textureCube(env, vec3(-r.x,r.yz)).rgb; c/=max(1.-max(c.r,max(c.g,c.b)),.05); c*=mix(vec3(1.),tint,.25);
          c=pow(max(c,0.),vec3(1.18))*1.12;
          c*=1.-.86*smoothstep(-.08,.02,r.y)*smoothstep(.42,.12,r.y); // black flag on the horizon, as in a product shot
          c+=vec3(3.2)*box(r,normalize(vec3(.35,.86,.36)),vec3(0.,0.,1.),vec2(.42,.2));
          c+=vec3(1.5)*box(r,normalize(vec3(-.9,.35,.25)),vec3(0.,1.,0.),vec2(.12,.6));
          float f=pow(1.-max(dot(n,v),0.),5.);
          c=c*(.84+.3*f); c*=mix(1.,.16,ring);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
          #include <dithering_fragment>
        }`,
    })
    this.mat.uniforms.env.value = this.rt.texture
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), this.mat)
    this.mesh.castShadow = true
    this.q = new THREE.Quaternion()
    this.axis = new THREE.Vector3()
  }
  roll(dir, dist) {
    this.axis.set(0, 1, 0).cross(dir).normalize()
    if (this.axis.lengthSq() < 0.5) return
    this.q.setFromAxisAngle(this.axis, dist / R)
    this.mesh.quaternion.premultiply(this.q)
  }
  /** All six sides at once, or just the next one: the ball is small and turning, nobody sees a side that is five frames old. */
  reflect(renderer, scene, all) {
    this.mesh.visible = false
    this.cam.position.copy(this.mesh.position)
    const auto = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    if (all || !this.primed) {
      this.cam.update(renderer, scene)
      this.primed = true
    } else {
      this.cam.updateMatrixWorld()
      const i = (this.face = (this.face + 1) % 6)
      this.rt.texture.mipmapsAutoUpdate = i === 5
      renderer.setRenderTarget(this.rt, i)
      renderer.render(scene, this.cam.children[i])
      renderer.setRenderTarget(null)
      this.rt.texture.mipmapsAutoUpdate = true
    }
    renderer.shadowMap.autoUpdate = auto
    this.mesh.visible = true
  }
}
