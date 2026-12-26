// A polished floor: it mirrors the room, softer with distance, and takes new paint from wherever the ball is.
import * as THREE from 'three'

export class Floor {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    this.cam = new THREE.PerspectiveCamera()
    this.u = {
      mirror: { value: this.rt.texture },
      mirrorM: { value: new THREE.Matrix4() },
      gloss: { value: 1 },
      paint: { value: new THREE.Color() },
      from: { value: new THREE.Vector3() },
      reach: { value: 0 },
    }
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0 })
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFw; varying vec4 vMi; uniform mat4 mirrorM;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 fw=modelMatrix*vec4(transformed,1.); vFw=fw.xyz; vMi=mirrorM*fw;')
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vFw; varying vec4 vMi; uniform sampler2D mirror; uniform float gloss; uniform vec3 paint; uniform vec3 from; uniform float reach;
          float rimV=0.;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          { vec2 d=vFw.xz-from.xz; float r=length(d); float a=atan(d.y,d.x);
            float w=1.+.07*sin(a*3.+1.3)+.05*sin(a*5.-.7)+.03*sin(a*11.+2.); float e=reach*w-r;
            float aa=fwidth(r)*1.5+.02;
            diffuseColor.rgb=mix(diffuseColor.rgb,paint,smoothstep(-aa,aa,e));
            rimV=smoothstep(.9,0.,abs(e))*step(.02,reach); }`,
        )
        .replace(
          '#include <opaque_fragment>',
          `{ vec3 v=normalize(cameraPosition-vFw); float fr=pow(1.-max(v.y,0.),4.); float dist=length(cameraPosition-vFw);
             vec2 uv=vMi.xy/vMi.w; vec3 m=vec3(0.); float lod=.75+dist*.02;
             for(int i=0;i<5;i++){ float an=float(i)*2.4; float rr=.0016*sqrt(float(i)+.3)*(1.+dist*.03); m+=textureLod(mirror,uv+vec2(cos(an),sin(an)*1.6)*rr,lod).rgb; }
             m/=5.; m/=max(1.-max(m.r,max(m.g,m.b)),.25);
             outgoingLight=mix(outgoingLight,m,gloss*(.13+.62*fr));
             outgoingLight+=rimV*paint*.22; }
           #include <opaque_fragment>`,
        )
    }
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), this.mat)
    this.mesh.receiveShadow = true
    this.mesh.renderOrder = 5 // after the objects: no point lighting floor that something stands in front of
    this.plane = new THREE.Plane()
    this.clip = new THREE.Vector4()
    this.q = new THREE.Vector4()
    this.t = new THREE.Vector3()
    this.dir = new THREE.Vector3()
  }
  size(w, h) {
    this.rt.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)))
  }
  render(renderer, scene, cam) {
    const c = this.cam
    cam.updateMatrixWorld()
    cam.getWorldDirection(this.dir)
    c.position.copy(cam.position)
    c.position.y *= -1
    c.up.set(0, 1, 0).applyQuaternion(cam.quaternion)
    c.up.y *= -1
    this.t.copy(cam.position).add(this.dir)
    this.t.y *= -1
    c.lookAt(this.t)
    c.updateMatrixWorld()
    c.projectionMatrix.copy(cam.projectionMatrix)
    c.projectionMatrix.elements[8] *= -1 // the mirrored view is flipped left to right, so its sideways shift is too
    this.u.mirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    // cut away everything under the floor (Lengyel's oblique near plane)
    this.plane.set(this.dir.set(0, 1, 0), 0.01).applyMatrix4(c.matrixWorldInverse)
    const { normal: n, constant: k } = this.plane
    this.clip.set(n.x, n.y, n.z, k)
    const p = c.projectionMatrix.elements
    const q = this.q.set((Math.sign(this.clip.x) + p[8]) / p[0], (Math.sign(this.clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
    this.clip.multiplyScalar(2 / this.clip.dot(q))
    p[2] = this.clip.x
    p[6] = this.clip.y
    p[10] = this.clip.z + 1
    p[14] = this.clip.w
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    this.mesh.visible = false
    const auto = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.rt)
    renderer.clear()
    renderer.render(scene, c)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = auto
    this.mesh.visible = true
  }
}
