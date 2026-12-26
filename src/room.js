// Everything standing on the table.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { U, LIGHT, LAMPS, VERT, material, matte } from './light.js'
import { strip } from './strip.js'
import { write, smoothLine } from './line.js'
import { Groove, TOTAL, TURNS, TRACKS } from './groove.js'

const solid = (m) => (m.layers.enable(1), (m.frustumCulled = false), m) // layer 1 = throws a shadow
const PLATES = new THREE.Matrix3().set(LAMPS[0].x, LAMPS[1].x, LAMPS[2].x, LAMPS[0].y, LAMPS[1].y, LAMPS[2].y, LAMPS[0].z, LAMPS[1].z, LAMPS[2].z).invert()

export const table = () => {
  // paper has a tooth; without it white looks like nothing at all
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(`float g=ign(floor(gl_FragCoord.xy/px))-.5; o=paper(vec3(0.,0.,1.),seenBy(vP),vP)*(1.+g*.014);`, {}, { head: 'uniform float px;' }))
  m.scale.setScalar(400)
  return m
}

/* The name. One strip of paper, standing up. It comes in from off the table and leaves to become the groove. */
const word = write('gulshan')
const word2 = write('lulla', word.x + 0.75)
export const NAME_W = word2.x
export const FIRST_W = word.x
export class Name {
  constructor() {
    this.mesh = solid(new THREE.Mesh(new THREE.BufferGeometry(), material('o=paper(n,seenBy(vP+vec3(n.xy*.055,n.z*.03)),vP);')))
  }
  /** box = where the name sits on the table, disc = [x, y, radius] of the record */
  lay({ x, y, w, two }, [cx, cy, R], left, right) {
    const k = w / (two ? FIRST_W : NAME_W)
    const at = ([a, b]) => [x + a * k, y + b * k]
    // on a narrow table the line leaves on the left and comes back in lower down, like the next line of a page
    const low = ([a, b]) => at(two ? [a - word.x + 1.75, b - 4.15] : [a, b])
    const back = two ? [[word.x + 0.12, 0.12], [word.x + 0.24, -0.5], [word.x - 1.5, -0.98], [5, -1.3], [2, -1.62], [-0.9, -1.95], [-2.4, -2.4], [-2.9, -3.3], [-2.2, -4.0], [-0.9, -4.3], [0.8, -4.22], [2.1, -4.12]].map(at) : []
    const end = low([NAME_W, 0.14])
    const top = cy + R // it comes down the right edge, turns, and lands on the rim
    const pts = [
      [left - 3, y - 0.9 * k], [left, y - 0.35 * k], at([-0.9, 0]),
      ...word.points.map(at), ...back, ...word2.points.map(low),
      [(end[0] + right) / 2, end[1] + 0.02 * k],
      [right - R * 0.05, end[1] - 0.55 * k], [right, (end[1] + top) / 2], [right - R * 0.05, top + R * 0.36],
      [right - R * 0.34, top + R * 0.17], [cx + R * 0.72, top + R * 0.115], [cx + R * 0.4, top + R * 0.055],
      [cx + R * 0.1, top + R * 0.004], [cx - R * 0.16, top - R * 0.012],
    ]
    const line = smoothLine(pts, 0.026 * k, 0.075 * k)
    // the strip gets shorter as it nears the record, until it is only a groove
    this.mesh.geometry.dispose()
    this.mesh.geometry = strip(line, 0.055 * k, (t) => 0.8 * k * (1 - 0.72 * THREE.MathUtils.smoothstep(t, 0.86, 1)))
  }
}

/* The record. Its groove is the pictures: see groove.js */
const RIM = 0.985
export const OUT = 0.95 // first groove
export const IN = 0.43 // last groove
export const radiusAt = (p) => OUT - ((OUT - IN) * Math.min(Math.max(p, 0), TOTAL)) / TOTAL
export class Record {
  constructor() {
    this.group = new THREE.Group() // position, flip
    this.disc = new THREE.Group() // spin
    this.group.add(this.disc)
    const g = (this.groove = new Groove())
    this.label = document.createElement('canvas')
    {
      const label = new THREE.CanvasTexture(this.label)
      label.anisotropy = 8
      label.generateMipmaps = true
      const m = new THREE.Mesh(
        new THREE.CircleGeometry(1, 220),
        new THREE.ShaderMaterial({
          defines: { TAPS: 12 },
          uniforms: { ...U, sig: { value: g.tex }, label: { value: label }, arm: { value: 0.35 } },
          vertexShader: `varying vec3 vP; varying vec3 vN; varying vec2 vL; varying vec3 vTx; varying vec3 vTy;
            void main(){ vL=position.xy; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; mat3 m=mat3(modelMatrix); vN=normalize(m*normal); vTx=normalize(m[0]); vTy=normalize(m[1]); gl_Position=projectionMatrix*viewMatrix*w; }`,
          fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec2 vL; varying vec3 vTx; varying vec3 vTy; ${LIGHT}
            uniform sampler2D sig; uniform sampler2D label; uniform float arm;
            const float TOTAL=${TOTAL.toFixed(3)}; const float TURNS=${TURNS.toFixed(3)}; const float ROWS=${g.rows.toFixed(1)};
            void main(){
              float R=length(vL); vec3 n=normalize(vN); vec3 seen3=seenBy(vP+n*.02); vec3 o;
              vec2 e=vL/max(R,1e-4); vec3 rad=normalize(vTx*e.x+vTy*e.y); vec3 tan3=normalize(-vTx*e.y+vTy*e.x);
              vec3 V=normalize(cameraPosition-vP);
              if(R<.345){
                o=paper(n,seen3,vP)*pow(texture2D(label,vL/.69+.5).rgb,vec3(2.2)); o*=smoothstep(.024,.027,R);
              } else {
                float pitch=(${OUT.toFixed(3)}-${IN.toFixed(3)})/TOTAL;
                float f=fract(atan(vL.y,vL.x)/6.28318-arm/6.28318);
                float t=(${OUT.toFixed(3)}-R)/pitch; float k=floor(t-f+.5); float turn=k+f;
                float inside=step(-.02,turn)*step(turn,TOTAL+.02);
                float gap=smoothstep(TURNS-.75,TURNS-.55,mod(turn,TURNS))+1.-smoothstep(.1,.22,mod(turn,TURNS)); gap=clamp(gap,0.,1.);
                float s=texture2D(sig,vec2(fract(turn),(floor(turn)+.5)/ROWS)).r-.5;
                float d=t-turn-s*.95*(1.-gap);
                float px=fwidth(R)/pitch; float fine=1.-smoothstep(.22,.75,px);
                // walls of the groove lean in and out, so half of it catches each lamp
                float wall=(smoothstep(.0,.1,abs(d))*(1.-smoothstep(.2,.36,abs(d))))*sign(d)*fine*inside*(1.-gap*.75);
                float dark=mix(.72+abs(s)*.8,1.,gap);
                vec3 c=vec3(0.);
                for(int i=0;i<3;i++){ vec3 h=normalize(lampDir(i,vP)+V); float a=dot(tan3,h); float b=dot(rad,h)-wall*.34;
                  float streak=exp(-a*a*260.)*(.62+.6*exp(-b*b*14.))+exp(-a*a*30.)*.085; float hard=exp(-(a*a+dot(rad,h)*dot(rad,h))*900.)*.5;
                  c+=lamp[i]*seen3[i]*(streak*dark*(.62+.75*abs(wall)*fine+.18*(1.-fine))+hard); }
                float edge=smoothstep(${RIM.toFixed(3)},.998,R);
                o=vec3(.0065)+c*.78*(1.-edge*.6);
                o+=vec3(.03)*edge;
              }
              gl_FragColor=vec4(show(o),1.);
            }`,
        }),
      )
      m.userData.label = label
      this.face = m
    }
    const th = 0.022
    this.face.position.z = th
    const rim = solid(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, th * 2, 200, 1, true).rotateX(Math.PI / 2), material('o=vec3(.012)+paper(n,seenBy(vP+n*.02),vP)*.03;')))
    const lid = solid(new THREE.Mesh(new THREE.CircleGeometry(1, 160), matte(1, { side: THREE.DoubleSide })))
    lid.layers.set(1) // only its shadow matters
    const pin = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.12, 24).rotateX(Math.PI / 2).translate(0, 0, 0.04), matte(0.9)))
    this.pin = pin
    this.disc.add(this.face, rim, lid)
  }
  title(face, lines) {
    const c = this.label
    const S = (c.width = c.height = 1024)
    const x = c.getContext('2d')
    x.fillStyle = '#fff'
    x.fillRect(0, 0, S, S)
    x.fillStyle = '#0c0c0c'
    x.textAlign = 'center'
    x.font = `700 150px ${face}`
    x.fillText(lines[0], S / 2, 330)
    x.font = `600 54px ${face}`
    lines.slice(1).forEach((l, k) => x.fillText(l, S / 2, 730 + k * 66))
    x.font = `600 44px ${face}`
    x.fillText('78', 165, 528)
    x.fillText('rpm', 855, 528)
    this.face.userData.label.needsUpdate = true
  }
}

/* The arm. Black and white, thin, and long enough to throw three good shadows. */
export class Arm {
  constructor() {
    this.group = new THREE.Group()
    this.tilt = new THREE.Group()
    const white = matte(1)
    const black = material('vec3 v=seenBy(vP+n*.02); vec3 V=normalize(cameraPosition-vP); vec3 c=vec3(.01); for(int i=0;i<3;i++){ vec3 h=normalize(lampDir(i,vP)+V); c+=lamp[i]*v[i]*pow(max(dot(n,h),0.),90.)*.5; } o=c+paper(n,v,vP)*.02;')
    const steel = material('vec3 v=seenBy(vP+n*.02); vec3 V=normalize(cameraPosition-vP); vec3 c=paper(n,v,vP)*.42; for(int i=0;i<3;i++){ vec3 h=normalize(lampDir(i,vP)+V); c+=lamp[i]*v[i]*pow(max(dot(n,h),0.),40.)*1.1; } o=c;')
    this.white = white
    this.base = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.3, 72).rotateX(Math.PI / 2).translate(0, 0, 0.15), white))
    const cap = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 48).rotateX(Math.PI / 2).translate(0, 0, 0.36), black))
    this.tube = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 1, 20).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), steel))
    this.back = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.4, 20).rotateZ(-Math.PI / 2).translate(-0.2, 0, 0), steel))
    const weight = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.2, 48).rotateZ(-Math.PI / 2).translate(-0.37, 0, 0), black))
    this.head = new THREE.Group()
    const shell = solid(new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.105, 0.05, 4, 0.018).translate(0.075, 0, 0), black))
    const cart = solid(new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.07, 0.08, 3, 0.012).translate(0.1, 0, -0.055), white))
    const lift = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 10).rotateX(0.3).translate(0.13, -0.11, 0.012), steel))
    this.head.add(shell, cart, lift)
    this.head.rotation.z = 0.34
    this.tilt.add(this.tube, this.back, weight, this.head)
    this.tilt.position.z = 0.36
    this.group.add(this.base, cap, this.tilt)
  }
  /** len = arm length in record radii */
  reach(len) {
    this.tube.scale.x = len - 0.05
    this.head.position.x = len - 0.05
    this.len = len
  }
  set(angle, up) {
    this.tilt.rotation.set(0, 0, 0)
    this.tilt.rotateZ(angle)
    this.tilt.rotateY(Math.asin((0.36 - 0.16) / this.len) * (1 - up) - 0.09 * up)
  }
}

/* A sheet of paper that a picture gets played onto. Each pass takes one lamp's light away, and that is all a colour print is. */
export class Card {
  constructor() {
    this.group = new THREE.Group()
    this.u = { pic: { value: null }, q: { value: 0 }, plates: { value: PLATES } }
    const g = new THREE.BoxGeometry(1, 1, 0.012, 24, 16, 1)
    this.mesh = solid(
      new THREE.Mesh(
        g,
        material(
          `vec3 v=seenBy(vP+n*.02);
           if(n.z>.5){ vec2 t=(vU-.5)*vec2(1.06,1.096)+.5; float inside=step(0.,t.x)*step(t.x,1.)*step(0.,t.y)*step(t.y,1.);
             vec3 rgb=texture2D(pic,t).rgb; rgb=mix(rgb/12.92,pow((rgb+.055)/1.055,vec3(2.4)),step(.04045,rgb));
             vec3 s=clamp(plates*rgb,0.,1.1);
             vec3 on=clamp((vec3(q,q-1.,q-2.)-t.x)*160.,0.,1.); vec3 plate=mix(vec3(1.),s,on*inside);
             vec3 c=vec3(0.); for(int i=0;i<3;i++){ vec3 l=lampDir(i,vP); c+=lamp[i]*v[i]*plate[i]*min(max(dot(n,l),0.)/max(l.z,.3),1.1); }
             float pass=min(floor(q),2.); float head=exp(-abs(t.x-(q-pass))*420.)*step(.002,q)*step(q,2.998)*inside;
             o=c*.93+vec3(.004); o*=1.-head*.75; }
           else o=paper(n,v,vP);`,
          this.u,
          { head: 'uniform sampler2D pic; uniform float q; uniform mat3 plates;' },
        ),
      ),
    )
    this.group.add(this.mesh)
  }
}
export const peg = () => solid(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 64).rotateX(Math.PI / 2).translate(0, 0, 0.5), matte(1)))

const PAPER = 'o=paper(n,seenBy(vP+vec3(n.xy*.055,n.z*.03)),vP);'
/* Any line at all, standing up. Used for the wire that runs on from the record, and for whatever visitors draw. */
export class Ink {
  constructor(shared) {
    this.mesh = solid(new THREE.Mesh(new THREE.BufferGeometry(), shared || material(PAPER)))
  }
  draw(pts, k, tall = () => 1, step = 0.03) {
    this.mesh.geometry.dispose()
    this.mesh.geometry = strip(smoothLine(pts, step * k, 0.075 * k), 0.055 * k, (t) => 0.8 * k * tall(t))
  }
}
export const inkMaterial = () => material(PAPER)
const your = write('your')
const turn = write('turn', your.x + 0.7)
export const TURN = { w: turn.x, line: [...your.points, ...turn.points], cross: [[your.x + 0.7 + 0.42, 1.22], [your.x + 0.7 + 0.95, 1.27], [your.x + 0.7 + 1.42, 1.3]] }
/* The coin that falls through the stack */
export const coin = () => solid(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 64).rotateX(Math.PI / 2), material('vec3 v=seenBy(vP+n*.02); vec3 V=normalize(cameraPosition-vP); vec3 c=vec3(.012)*air; for(int i=0;i<3;i++){ vec3 h=normalize(lampDir(i,vP)+V); c+=lamp[i]*v[i]*pow(max(dot(n,h),0.),60.)*.35; } o=c;')))
