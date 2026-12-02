import {
  ACESFilmicToneMapping, AmbientLight, Color, DirectionalLight, HemisphereLight,
  Mesh, OrthographicCamera, PlaneGeometry, Raycaster, Scene, ShaderMaterial,
  Vector2, Vector3, WebGLRenderer,
} from "three";
import { createBotany } from "./botany";

export type View = "tree" | "roots";

const transparentShadow = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { opacity: { value: .22 }, shade: { value: new Color("#333925") } },
  vertexShader: `varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float opacity;
    uniform vec3 shade;
    varying vec2 vUv;
    void main() {
      vec2 delta = (vUv - .5) * 2.0;
      float radius = dot(delta, delta);
      gl_FragColor = vec4(shade, exp(-radius * 5.0) * (1.0 - smoothstep(.4, 1.0, radius)) * opacity);
      #include <colorspace_fragment>
    }`,
});

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function createLivingScene(dense: boolean) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("webgl2", {
    alpha: true, antialias: dense, depth: true, powerPreference: "low-power",
  });
  if (!context) return null;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: dense });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;

  const scene = new Scene();
  const camera = new OrthographicCamera(-5, 5, 5, -5, .1, 60);
  const model = createBotany(dense);
  const key = new DirectionalLight("#ffe6b9", 2.4);
  key.position.set(-4, 8, 6);
  const sky = new HemisphereLight("#f7f8de", "#8b956c", 1.36);
  const fill = new DirectionalLight("#dae6c7", 1.3);
  fill.position.set(4, 5, -5);
  const ambient = new AmbientLight("#d7dfc7", .2);
  const shadow = new Mesh(new PlaneGeometry(12, 5), transparentShadow.clone());
  shadow.rotation.x = -Math.PI / 2 + .21;
  shadow.position.set(0, -2.45, .25);
  scene.add(model.group, sky, key, fill, ambient, shadow);

  const gold = new Color("#e9a34a");

  let view: View = "tree";
  let previous = -1;
  let changedAt = -Infinity;
  let width = 1;
  let height = 1;
  let x = 0;
  let depth = 0;
  const pick = new Raycaster();
  const point = new Vector2();
  const projected = new Vector3();

  return {
    canvas,
    resize(w: number, h: number) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dense ? 1.5 : 1.25));
      renderer.setSize(width, height, false);
    },
    render(next: View, time: number, selected: number, scroll: number, pointer: number) {
      view = next;
      const roots = view === "roots";
      if (roots && selected !== previous) {
        previous = selected;
        changedAt = time;
      }
      const aspect = width / height;
      x += (pointer - x) * .095;
      depth += (scroll - depth) * .1;
      const treeSpan = 11.48 - depth * .77;
      const span = roots ? Math.max(3.9, 10.05 / aspect) : Math.max(treeSpan, treeSpan / aspect);
      camera.left = -span * aspect / 2;
      camera.right = -camera.left;
      camera.top = span / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      if (roots) {
        camera.position.set(.08, 4.75, 10.1);
        camera.lookAt(.08, -.66, .72);
      } else {
        camera.position.set(x * .45, 3.18 + depth * .15, 14.4);
        camera.lookAt(.05, 2.65 - depth * 1.23, .14);
      }

      model.upper.visible = !roots;
      shadow.visible = !roots;
      key.intensity = roots ? 1.52 : 2.25 + Math.sin(time * .41) * .15;
      key.position.x = -4.4 + Math.sin(time * .32) * .45;
      fill.intensity = roots ? 1.16 : 1.42;
      sky.intensity = roots ? .99 : 1.28;
      model.wind.value = time;
      model.primary.forEach((root, index) => {
        root.material.emissive.copy(gold);
        root.material.emissiveIntensity = roots && index === selected ? .12 : 0;
      });
      const elapsed = (time - changedAt) / 1.3;
      const pulsing = roots && elapsed >= 0 && elapsed < 1;
      model.rootGlow.value = 0;
      if (pulsing) {
        model.roots[selected].curve.getPointAt(1 - elapsed * .93, model.rootLight.value);
        model.rootGlow.value = Math.pow(Math.sin(Math.PI * elapsed), .65) * .43;
      }
      renderer.render(scene, camera);
      return pulsing;
    },
    pickRoot(clientX: number, clientY: number) {
      if (view !== "roots") return null;
      const bounds = canvas.getBoundingClientRect();
      point.set((clientX - bounds.left) / width * 2 - 1, 1 - (clientY - bounds.top) / height * 2);
      pick.setFromCamera(point, camera);
      const hit = pick.intersectObjects(model.primary, false)[0];
      if (hit && hit.point.y < -.37) return model.primary.indexOf(hit.object as typeof model.primary[number]);

      // Thin tips still have a comfortable target in screen pixels.
      let best: number | null = null;
      let distance = 21;
      model.roots.forEach((root, index) => {
        for (let sample = 6; sample <= 17; sample++) {
          root.curve.getPointAt(sample / 17, projected).project(camera);
          const d = Math.hypot((projected.x - point.x) * width / 2, (projected.y - point.y) * height / 2);
          if (d < distance) {
            best = index;
            distance = d;
          }
        }
      });
      return best;
    },
    rootTips() {
      return model.roots.map(root => {
        root.curve.getPointAt(.93, projected).project(camera);
        return [clamp((projected.x + 1) * 50, 0, 100), clamp((1 - projected.y) * 50, 0, 100)] as const;
      });
    },
    dispose() {
      const materials = new Set();
      scene.traverse(object => {
        if (!(object instanceof Mesh)) return;
        object.geometry.dispose();
        if (materials.has(object.material)) return;
        materials.add(object.material);
        object.material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
