import {
  AmbientLight, DirectionalLight, Group, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { Device } from "./workflows";

export function createDeviceScene(device: Exclude<Device, "detail">) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!context) return null;

  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 1000);
  camera.position.z = 500;
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));

  const deviceGroup = new Group();
  const light = new DirectionalLight("#fff3da", 2.4);
  light.position.set(-420, 480, 550);
  const fill = new DirectionalLight("#d4e6e3", 1.2);
  fill.position.set(460, -180, 340);
  scene.add(deviceGroup, light, fill, new AmbientLight("#f0efde", .72));

  const shell = new MeshStandardMaterial({ color: "#333e3b", metalness: .58, roughness: .32 });
  const metal = new MeshStandardMaterial({ color: "#737e77", metalness: .55, roughness: .29 });
  const glass = new MeshStandardMaterial({ color: "#101b1c", metalness: .08, roughness: .44 });

  function box(width: number, height: number, depth: number, radius: number, x: number, y: number, z: number, material: MeshStandardMaterial) {
    const piece = new Mesh(new RoundedBoxGeometry(width, height, depth, 3, radius), material);
    piece.position.set(x, y, z);
    deviceGroup.add(piece);
  }

  function clearGeometry() {
    for (const piece of deviceGroup.children) if (piece instanceof Mesh) piece.geometry.dispose();
    deviceGroup.clear();
  }

  return {
    canvas,
    render(width: number, height: number, screenWidth: number, screenHeight: number, left: number, top: number) {
      if (!width || !height || !screenWidth || !screenHeight) return;
      clearGeometry();
      renderer.setSize(width, height, false);
      camera.right = width / 2;
      camera.left = -camera.right;
      camera.top = height / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();

      const x = left + screenWidth / 2 - width / 2;
      const y = height / 2 - top - screenHeight / 2;
      const bottom = y - screenHeight / 2;
      const phone = device === "phone";
      const bezel = phone ? 16 : 22;
      box(screenWidth + bezel, screenHeight + bezel, phone ? 22 : 16, phone ? 11 : 7, x, y, -4, shell);
      box(screenWidth + bezel - 4, screenHeight + bezel - 4, 8, 4, x, y, 4, glass);

      if (device === "laptop") {
        const extension = Math.min(72, (width - screenWidth) * .72);
        box(screenWidth + extension, 12, 14, 5, x, bottom - 12, 3, metal);
        box(screenWidth * .15, 4, 6, 2, x, bottom - 9, 10, shell);
      }
      if (device === "monitor") {
        box(34, 53, 14, 6, x, bottom - 31, -12, shell);
        box(screenWidth * .29, 12, 20, 5, x, bottom - 56, -12, metal);
      }
      renderer.render(scene, camera);
    },
    dispose() {
      clearGeometry();
      [shell, metal, glass].forEach(material => material.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
