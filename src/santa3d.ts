import {
  WebGLRenderer, Scene as ThreeScene, OrthographicCamera, HemisphereLight, DirectionalLight, AnimationMixer, Plane, Vector3, Box3,
  SRGBColorSpace, Color, Group, Mesh, MeshStandardMaterial, type Object3D, type Texture
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import glb from '../assets/santa.glb';

/** Papá Noel del modelo 3D (GLB de Meshy con el saludo «Big_Wave_Hello»): se dibuja en un WebGL fuera de pantalla y el resultado se pinta en el lienzo del trineo. */
export const S3 = {
  ppu: 300,                       // px de render por unidad del modelo
  x0: -0.95, x1: 0.95,            // ventana de render (unidades del modelo)
  y0: 0.3, y1: 2.5,
  cut: 0.55,                      // altura (unidades) a la que se corta el cuerpo (queda oculto tras el casco del trineo)
  yaw: 0.5,                       // giro hacia la derecha (rad): mira algo en el sentido de la marcha
  k: 70,                          // unidades locales del trineo por unidad del modelo
  ox: 0, oy: 0,
  px: 8, py: -35,                 // posición del cinturón en coordenadas locales del trineo (dentro del casco)
  still: 1.9                      // instante del saludo que se muestra con movimiento reducido
};

export class Santa3D {
  readonly canvas = document.createElement('canvas');
  ready = false;
  private r!: WebGLRenderer;
  private sc = new ThreeScene();
  private cam = new OrthographicCamera(S3.x0, S3.x1, S3.y1, S3.y0, 0.1, 20);
  private mixer!: AnimationMixer;
  private root = new Group();
  private dur = 1;
  private loading?: Promise<void>;

  get w(): number { return this.canvas.width; }
  get h(): number { return this.canvas.height; }

  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.loading = new Promise<void>((resolve, reject) => {
      this.canvas.width = Math.round((S3.x1 - S3.x0) * S3.ppu); this.canvas.height = Math.round((S3.y1 - S3.y0) * S3.ppu);
      try { this.r = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { reject(e); return; }
      this.r.setPixelRatio(1); this.r.setSize(this.canvas.width, this.canvas.height, false); this.r.outputColorSpace = SRGBColorSpace; this.r.setClearColor(new Color(0x000000), 0);
      this.r.localClippingEnabled = true;
      const clip = new Plane(new Vector3(0, 1, 0), -S3.cut);       // conserva y ≥ cut
      // luz «avatar»: llave cálida arriba a la izquierda, relleno azul cielo, rebote cálido del suelo y contraluz azul
      this.sc.add(new HemisphereLight(0xcfe0ff, 0xffd6b0, 1.25));
      const key = new DirectionalLight(0xfff0dc, 2.3); key.position.set(-2.2, 3.4, 2.6); this.sc.add(key);
      const rim = new DirectionalLight(0x8fb4ff, 1.5); rim.position.set(2.6, 2.2, -2.4); this.sc.add(rim);
      const fill = new DirectionalLight(0xffc9a0, 0.5); fill.position.set(2, 0.4, 2.5); this.sc.add(fill);
      this.cam.position.set(0, 0, 6); this.cam.lookAt(0, 0, 0);
      const buf = glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer;
      new GLTFLoader().parse(buf, '', (gltf) => {
        const model = gltf.scene as Object3D;
        model.traverse((o) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          m.frustumCulled = false;
          const mat = m.material as MeshStandardMaterial;
          mat.clippingPlanes = [clip]; mat.clipShadows = false;
          mat.metalness = 0; (mat as { metalnessMap: Texture | null }).metalnessMap = null; mat.roughness = 0.78;   // nada metálico: tela, piel y pelo
          if (mat.map) mat.map.anisotropy = 4;
          mat.needsUpdate = true;
        });
        this.root.add(model); this.root.rotation.y = S3.yaw; this.sc.add(this.root);
        const clipA = gltf.animations[0];
        if (clipA) { this.mixer = new AnimationMixer(model); this.mixer.clipAction(clipA).play(); this.dur = clipA.duration; }
        void new Box3();
        this.ready = true; resolve();
      }, reject);
    });
    return this.loading;
  }

  /** Dibuja el fotograma del instante `t` (s) del saludo, en bucle. */
  render(t: number): void {
    if (!this.ready) return;
    if (this.mixer) this.mixer.setTime(((t % this.dur) + this.dur) % this.dur);
    this.r.render(this.sc, this.cam);
  }
}
