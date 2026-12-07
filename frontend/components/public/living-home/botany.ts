import {
  BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, DoubleSide, Vector3,
} from "three";

type Point = [x: number, y: number, z: number];

const trunk: Point[] = [
  [0, -.36, 0], [-.12, .31, 0], [-.27, 1.05, -.03], [-.24, 1.85, 0],
  [.02, 2.65, -.1], [.25, 3.35, -.22], [.4, 4.21, -.28], [.18, 5.2, -.48],
];

const boughs: { path: Point[]; radius: number; spread: number }[] = [
  { path: [[-.26, 1.35, .03], [-.78, 2.05, .18], [-1.82, 2.49, .27], [-2.78, 2.7, .22], [-3.85, 3.18, .08]], radius: .215, spread: .84 },
  { path: [[-.23, 1.93, -.02], [-.95, 2.56, -.52], [-1.52, 3.12, -.74], [-2.55, 3.81, -.99], [-3.46, 4.05, -1.13]], radius: .18, spread: .91 },
  { path: [[-.05, 2.65, -.2], [-.73, 3.27, -.48], [-1.05, 4.25, -.51], [-1.96, 4.9, -.57], [-2.57, 5.3, -.9]], radius: .154, spread: .91 },
  { path: [[.13, 3.1, -.13], [-.11, 3.98, .1], [-.53, 4.82, .15], [-.64, 5.66, .04], [-1.22, 6.2, -.16]], radius: .124, spread: .86 },
  { path: [[.27, 3.36, -.24], [.58, 4.35, -.47], [.78, 5.26, -.82], [.69, 6.17, -.87], [.64, 6.53, -.85]], radius: .11, spread: .8 },
  { path: [[.24, 3.23, -.2], [.98, 3.86, -.06], [1.64, 4.77, -.19], [2.37, 5.32, -.18], [3.08, 5.53, -.24]], radius: .148, spread: .82 },
  { path: [[-.03, 2.43, -.02], [.76, 2.84, .08], [1.62, 3.03, .44], [2.73, 3.46, .64], [3.78, 3.7, .57]], radius: .192, spread: .9 },
  { path: [[-.25, 1.8, -.09], [.32, 2.4, -.55], [1.21, 2.66, -1.03], [2.04, 3.06, -1.37], [3.02, 3.08, -1.62]], radius: .15, spread: .8 },
  { path: [[-.24, 1.98, .04], [-.2, 2.63, .67], [-.86, 3.04, 1.41], [-1.72, 3.41, 1.67], [-2.24, 3.66, 1.71]], radius: .113, spread: .72 },
  { path: [[.08, 2.74, .13], [.23, 3.32, .67], [.58, 3.77, 1.13], [1.1, 4.14, 1.5], [1.46, 4.44, 1.58]], radius: .105, spread: .72 },
  { path: [[.07, 2.85, -.21], [.07, 3.44, -.99], [-.22, 4.05, -1.68], [-.53, 4.65, -2.03], [-.93, 4.89, -2.11]], radius: .109, spread: .88 },
];

const rootPaths: Point[][] = [
  [[-.2, .09, 0], [-.73, -.32, .13], [-1.48, -.63, .25], [-2.27, -.58, -.04], [-3.11, -.87, .07], [-4.33, -1.23, .47]],
  [[-.18, .08, .1], [-.43, -.41, .55], [-.73, -.8, 1.04], [-1.31, -1.04, 1.75], [-1.57, -1.57, 2.14], [-2.21, -1.79, 2.91]],
  [[0, .04, .13], [.19, -.45, .45], [.45, -.78, .95], [.32, -1.13, 1.75], [.49, -1.47, 2.63], [.22, -1.91, 3.5]],
  [[.13, .1, .08], [.56, -.26, .45], [1.01, -.68, .61], [1.77, -.93, .98], [2.17, -1.27, 1.53], [2.85, -1.59, 2.02]],
  [[.15, .13, -.07], [.65, -.22, -.41], [1.47, -.34, -.68], [2.3, -.72, -.78], [3.14, -.97, -.68], [4.41, -1.15, -.52]],
];

const buriedRoots: Point[][] = [
  [[-.17, .13, -.19], [-.58, -.43, -.67], [-1.18, -.81, -1.15], [-1.95, -.96, -1.61], [-2.76, -1.23, -1.96]],
  [[.12, .1, -.22], [.27, -.35, -.91], [.59, -.72, -1.37], [.83, -1.02, -2.04], [1.37, -1.24, -2.53]],
];

function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function curve(points: Point[]) {
  return new CatmullRomCurve3(points.map(point => new Vector3(...point)));
}

function buffers() {
  return { positions: [] as number[], indices: [] as number[], colors: [] as number[] };
}

type Buffers = ReturnType<typeof buffers>;

function finish({ positions, indices, colors }: Buffers) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const barkColor = new Color("#795739");
const barkShadow = new Color("#5b4330");

// Parallel-transport frames keep the ridges continuous as the wood twists.
function wood(
  data: Buffers, path: CatmullRomCurve3, radius: number, length: number, sides: number, flare = 0,
) {
  const start = data.positions.length / 3;
  const frames = path.computeFrenetFrames(length, false);
  const offset = new Vector3();
  const tint = new Color();
  for (let i = 0; i <= length; i++) {
    const t = i / length;
    const center = path.getPointAt(t);
    const taper = Math.pow(1 - t, .85) + .016;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const ridge = Math.sin(a * 5 + t * 4) * .105 + Math.cos(a * 3 - t * 5) * .07;
      const width = radius * taper * (1 + ridge + flare * Math.pow(1 - t, 8) * (1 + Math.sin(a * 5) * .52));
      offset.copy(center).addScaledVector(frames.normals[i], Math.cos(a) * width)
        .addScaledVector(frames.binormals[i], Math.sin(a) * width);
      data.positions.push(offset.x, offset.y, offset.z);
      tint.copy(barkColor).lerp(barkShadow, .32 + Math.sin(a * 9 + t * 13) * .22 + Math.sin(i * 1.82 + j * 11.2) * .13);
      data.colors.push(tint.r, tint.g, tint.b);
      if (i === length) continue;
      const first = start + i * sides + j;
      const next = start + i * sides + (j + 1) % sides;
      data.indices.push(first, next, first + sides, next, next + sides, first + sides);
    }
  }
}

function fineRoots(data: Buffers, parent: CatmullRomCurve3, direction: number, random: () => number, dense: boolean) {
  for (let index = 0; index < (dense ? 13 : 9); index++) {
    const t = .2 + index * .72 / (dense ? 13 : 9) + random() * .04;
    const origin = parent.getPointAt(t);
    const tangent = parent.getTangentAt(t);
    const normal = new Vector3(tangent.z, 0, -tangent.x).normalize().multiplyScalar((index % 2 ? -1 : 1) * direction);
    const length = (.19 + Math.pow(random(), 1.42) * 1.13) * (1.13 - t * .48);
    const bend = origin.clone().addScaledVector(tangent, length * .42).addScaledVector(normal, length * .26);
    bend.y -= .08 + random() * .25;
    const end = bend.clone().addScaledVector(tangent, length * .43).addScaledVector(normal, length * .61);
    end.y -= .05 + random() * .22;
    const branch = new CatmullRomCurve3([origin, bend, end]);
    wood(data, branch, (.026 + random() * .039) * (1 - t * .6), 10, 7);
    for (let twig = 0; twig < 2; twig++) {
      const node = branch.getPointAt(.43 + twig * .24);
      const fork = node.clone().addScaledVector(tangent, .19 + random() * .35).addScaledVector(normal, .14);
      fork.y -= .12 + random() * .27;
      wood(data, new CatmullRomCurve3([node, node.clone().lerp(fork, .55).add(new Vector3(.04, -.03, 0)), fork]), .014 - twig * .004, 5, 5);
    }
  }
}

function roots(random: () => number, dense: boolean) {
  const supporting = buffers();
  for (const points of buriedRoots) {
    const path = curve(points);
    wood(supporting, path, .16, 30, 12, .26);
    fineRoots(supporting, path, 1, random, dense);
  }
  const primary = rootPaths.map((points, index) => {
    const root = buffers();
    const path = curve(points);
    const radius = [.24, .23, .23, .21, .22][index];
    wood(root, path, radius, 43, 16, .26);
    fineRoots(root, path, index % 2 ? -1 : 1, random, dense);
    return { curve: path, geometry: finish(root) };
  });
  return { primary, supporting: finish(supporting) };
}

const palette = ["#304520", "#48602a", "#627334", "#798645", "#8d9851", "#526836"].map(color => new Color(color));
const up = new Vector3(0, 1, 0);

function leafCloud(data: Buffers, center: Vector3, width: number, count: number, random: () => number) {
  const tint = new Color();
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const latitude = random() * 2 - 1;
    const radial = Math.cbrt(random());
    const ring = Math.sqrt(1 - latitude * latitude) * radial;
    const point = new Vector3(center.x + Math.cos(angle) * ring * width, center.y + latitude * radial * width * .52, center.z + Math.sin(angle) * ring * width * .78);
    const azimuth = random() * Math.PI * 2;
    const stem = new Vector3(Math.cos(azimuth), (random() - .45) * 1.6, Math.sin(azimuth)).normalize();
    const edge = new Vector3().crossVectors(stem, up).normalize().addScaledVector(up, (random() - .5) * 2.1).normalize();
    const normal = new Vector3().crossVectors(edge, stem).normalize();
    const size = .074 + random() * .136;
    const shape = [[-.63, 0], [-.38, -.23], [.12, -.28], [.61, 0], [.21, .29], [-.24, .26], [.02, 0]];
    const first = data.positions.length / 3;
    const leafTint = palette[Math.floor(random() * palette.length)];
    for (const [along, across] of shape) {
      const vertex = point.clone().addScaledVector(stem, along * size).addScaledVector(edge, across * size);
      if (along === .02) vertex.addScaledVector(normal, .115 * size);
      data.positions.push(vertex.x, vertex.y, vertex.z);
      tint.copy(leafTint).multiplyScalar(across < 0 ? .81 : across === 0 ? .97 : 1.1);
      data.colors.push(tint.r, tint.g, tint.b);
    }
    for (let j = 0; j < 6; j++) data.indices.push(first + 6, first + j, first + (j + 1) % 6);
  }
}

function crown(dense: boolean) {
  const random = randomStream(8172);
  const branches = buffers();
  const leaves = buffers();
  for (const bough of boughs) {
    const main = curve(bough.path);
    wood(branches, main, bough.radius, 30, 12);
    const terminal = main.getPointAt(1);
    leafCloud(leaves, terminal, bough.spread, dense ? 245 : 142, random);
    for (let index = 0; index < 7; index++) {
      const t = .26 + index * .103 + random() * .04;
      const origin = main.getPointAt(t);
      const tangent = main.getTangentAt(t);
      const side = new Vector3().crossVectors(tangent, up).normalize().multiplyScalar(index % 2 ? 1 : -1);
      const lift = (.37 + random() * .7) * (1.16 - t * .4);
      const elbow = origin.clone().addScaledVector(tangent, .36).addScaledVector(side, .23).addScaledVector(up, lift * .32);
      const end = elbow.clone().addScaledVector(tangent, .24 + random() * .34).addScaledVector(side, .16 + random() * .56).addScaledVector(up, lift);
      const limb = new CatmullRomCurve3([origin, elbow, end]);
      wood(branches, limb, bough.radius * (1 - t) * .51 + .014, 11, 8);
      if (index > 1) leafCloud(leaves, end, bough.spread * (.56 + random() * .34), dense ? 132 : 70, random);
      for (let index = 0; index < 2; index++) {
        const start = limb.getPointAt(.51 + index * .25);
        const tip = start.clone().addScaledVector(tangent, .34).addScaledVector(side, (index ? 1 : -1) * (.29 + random() * .33)).addScaledVector(up, .13 + random() * .34);
        wood(branches, new CatmullRomCurve3([start, start.clone().lerp(tip, .48).addScaledVector(up, -.05), tip]), .014, 6, 6);
        if (t > .36) leafCloud(leaves, tip, bough.spread * (.39 + random() * .32), dense ? 54 : 31, random);
      }
    }
  }
  return { branches: finish(branches), leaves: finish(leaves) };
}

export function createBotany(dense: boolean) {
  const bark = new MeshStandardMaterial({ vertexColors: true, roughness: .94 });
  const rootLight = { value: new Vector3() };
  const rootGlow = { value: 0 };
  const veinColor = new Color("#f0b657");
  function grain(material: MeshStandardMaterial, isRoot = false) {
    material.customProgramCacheKey = () => isRoot ? "root-grain" : "wood-grain";
    material.onBeforeCompile = shader => {
      shader.vertexShader = `varying vec3 vBark;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvBark = position;");
      shader.fragmentShader = `varying vec3 vBark;\n${shader.fragmentShader}`.replace("#include <color_fragment>", `
        #include <color_fragment>
        float twist = vBark.y * 2.6 + sin(vBark.z * 8.0 + vBark.y * 1.5) * 1.3;
        float grain = sin(vBark.x * 95.0 + vBark.z * 71.0 + twist) * .05
          + sin(vBark.x * 47.0 - vBark.z * 37.0 + twist * 1.4) * .065
          + sin(vBark.x * 162.0 + vBark.z * 129.0 - vBark.y * 5.0) * .025;
        diffuseColor.rgb *= 1.0 + grain;
      `);
      if (isRoot) {
        shader.uniforms.rootLight = rootLight;
        shader.uniforms.rootGlow = rootGlow;
        shader.uniforms.veinColor = { value: veinColor };
        shader.fragmentShader = `uniform vec3 rootLight;\nuniform float rootGlow;\nuniform vec3 veinColor;\n${shader.fragmentShader}`.replace("#include <emissivemap_fragment>", `
          #include <emissivemap_fragment>
          float lightDistance = distance(vBark, rootLight);
          float travel = exp(-lightDistance * lightDistance * 9.0) * rootGlow;
          totalEmissiveRadiance *= .92 + grain * 1.6;
          totalEmissiveRadiance += veinColor * travel * min(1.0, length(emissive) * 12.0);
        `);
      }
    };
  }
  grain(bark);
  const leafMaterial = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .83 });
  const wind = { value: 0 };
  leafMaterial.onBeforeCompile = shader => {
    shader.uniforms.windTime = wind;
    shader.vertexShader = `uniform float windTime;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      float phase = windTime * 1.1 + position.x * 1.55 + position.z * 1.8;
      float gust = sin(phase) * .62 + sin(phase * 1.9 + position.y) * .26;
      transformed.x += gust * .035;
      transformed.y += cos(phase) * .022;
      transformed.z += gust * .047;
    `);
  };
  const trunkGeometry = buffers();
  wood(trunkGeometry, curve(trunk), .46, 52, 25, .48);
  const crownGeometry = crown(dense);
  const rootGeometry = roots(randomStream(827), dense);
  const upper = new Group();
  upper.add(new Mesh(crownGeometry.branches, bark), new Mesh(crownGeometry.leaves, leafMaterial));
  const trunkMesh = new Mesh(finish(trunkGeometry), bark);
  const primary = rootGeometry.primary.map(root => {
    const material = bark.clone();
    grain(material, true);
    return new Mesh(root.geometry, material);
  });
  const group = new Group();
  group.add(upper, trunkMesh, new Mesh(rootGeometry.supporting, bark), ...primary);
  return { group, upper, primary, roots: rootGeometry.primary, wind, rootLight, rootGlow };
}
