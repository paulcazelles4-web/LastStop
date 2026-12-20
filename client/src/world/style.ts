import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Art-direction palette for one zone / mood. See docs/ART_STYLE.md. */
export interface Mood {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  sun: string;
  sunDir: [number, number, number];
  sunIntensity: number;
  fill: string; // complementary rim/fill
  ambientSky: string;
  ambientGround: string;
  fog: string;
  fogDensity: number;
  accent: string;
}

/** Gridlock at dusk: magenta/orange sky, teal fill. Road-96-style golden hour. */
export const GRIDLOCK_DUSK: Mood = {
  skyTop: '#3b2a7a',
  skyMid: '#c2478f',
  skyHorizon: '#ff9a5c',
  sun: '#ffb468',
  sunDir: [-0.55, 0.32, -0.7],
  sunIntensity: 3.4,
  fill: '#46c8d8',
  ambientSky: '#b46ec8',
  ambientGround: '#2e6f86',
  fog: '#e58a78',
  fogDensity: 0.011,
  accent: '#ff4f8b',
};

/** Large gradient sky dome with a soft sun glow. */
export function createSky(mood: Mood): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(mood.skyTop) },
      mid: { value: new THREE.Color(mood.skyMid) },
      hor: { value: new THREE.Color(mood.skyHorizon) },
      sun: { value: new THREE.Color(mood.sun) },
      sunDir: { value: new THREE.Vector3(...mood.sunDir).normalize() },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sun; uniform vec3 sunDir;
      void main(){
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.28, h));
        c = mix(c, top, smoothstep(0.22, 0.85, h));
        float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        c += sun * (pow(s, 6.0) * 0.45 + pow(s, 90.0) * 1.2);
        // soft stylised cloud bands
        float band = smoothstep(0.55, 0.9, sin(vDir.x*6.0 + h*18.0) * 0.5 + 0.5) * smoothstep(0.05, 0.35, h) * (1.0 - smoothstep(0.35, 0.6, h));
        c = mix(c, hor * 1.1, band * 0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
  sky.name = 'sky';
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

export interface Rig {
  sun: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
}

/** Golden-hour lighting: warm sun, complementary fill, tinted ambient, coloured fog. */
export function applyMood(scene: THREE.Scene, mood: Mood): Rig {
  scene.fog = new THREE.FogExp2(new THREE.Color(mood.fog), mood.fogDensity);
  scene.background = new THREE.Color(mood.skyHorizon);
  const hemi = new THREE.HemisphereLight(new THREE.Color(mood.ambientSky), new THREE.Color(mood.ambientGround), 1.1);
  const sun = new THREE.DirectionalLight(new THREE.Color(mood.sun), mood.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  const d = new THREE.Vector3(...mood.sunDir).normalize();
  sun.userData.dir = d;
  sun.position.copy(d).multiplyScalar(80);
  const fill = new THREE.DirectionalLight(new THREE.Color(mood.fill), 0.9);
  fill.position.copy(d).multiplyScalar(-60).setY(25);
  scene.add(hemi, sun, sun.target, fill);
  return { sun, fill, hemi };
}

/** Keep the shadow frustum centred on the player so shadows stay sharp. */
export function followSun(rig: Rig, target: THREE.Vector3): void {
  const d = rig.sun.userData.dir as THREE.Vector3;
  rig.sun.target.position.copy(target);
  rig.sun.position.copy(target).addScaledVector(d, 80);
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    vignette: { value: 0.42 },
    saturation: { value: 1.22 },
    warm: { value: new THREE.Color('#ffd9b0') },
    cool: { value: new THREE.Color('#7a5cc8') },
    time: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float vignette; uniform float saturation; uniform vec3 warm; uniform vec3 cool; varying vec2 vUv;
    void main(){
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = t.rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, saturation);
      // split tone: warm highlights, violet shadows
      c = mix(c * mix(cool, vec3(1.0), 0.78), c * warm * 1.12, smoothstep(0.1, 0.8, l));
      float v = smoothstep(0.95, 0.25, distance(vUv, vec2(0.5)) * (1.0 + vignette));
      c *= mix(1.0 - vignette, 1.0, v);
      gl_FragColor = vec4(c, t.a);
    }`,
};

export interface Post {
  composer: EffectComposer;
  grade: ShaderPass;
  setSize(w: number, h: number): void;
  render(dt: number): void;
}

/** Bloom + colour grade + vignette: the Road-96-style finishing pass. */
export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Post {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.6, 0.93));
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  return {
    composer,
    grade,
    setSize(w, h) {
      composer.setSize(w, h);
    },
    render(dt) {
      grade.uniforms['time']!.value += dt;
      composer.render(dt);
    },
  };
}
