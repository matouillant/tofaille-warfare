import {
  Mesh,
  MeshBuilder,
  Vector3,
  VertexData,
  Scene,
  TransformNode,
  StandardMaterial,
  Color3,
  Texture,
} from "@babylonjs/core";

type Section = [number, number, number, number, number];
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);

// Sections describe each ellipse by centre, half-width and depth.
// Interpolate along the spine and limbs, then colour the coat in anatomical space.
export function buildChamois(scene: Scene, root: TransformNode) {
  function mat(name: string, hex: string) {
    let m = scene.getMaterialByName(name) as StandardMaterial;
    if (!m) {
      m = new StandardMaterial(name, scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor.set(0.034, 0.031, 0.024);
      m.backFaceCulling = false;
      m.twoSidedLighting = true;
    }
    return m;
  }
  const hair = mat("Pelage alpin", "#ffffff"),
    keratin = mat("Corne striée", "#231f1a"),
    eye = mat("Œil du chamois", "#130e09");
  eye.specularColor.set(0.59, 0.48, 0.41);
  if (!hair.diffuseTexture) {
    const t = new Texture(
      import.meta.env.BASE_URL + "assets/poly_wool_herringbone_diff.jpg",
      scene,
    );
    t.uScale = 2;
    t.vScale = 2;
    hair.diffuseTexture = t;
  }
  function loft(
    name: string,
    rows: Section[],
    upright: boolean,
    paint: (x: number, y: number, z: number) => number[],
    parent: TransformNode = root,
    n = 24,
  ) {
    const positions: number[] = [],
      indices: number[] = [],
      normals: number[] = [],
      colors: number[] = [],
      uvs: number[] = [];
    const steps = (rows.length - 1) * 3;
    for (let i = 0; i <= steps; i++) {
      const a = Math.min(rows.length - 2, Math.floor(i / 3)),
        f = i / 3 - a;
      const [cx, cy, cz, rx, ry] = rows[a].map((p, k) => {
        const q = rows[a + 1][k],
          l = rows[Math.max(0, a - 1)][k],
          r = rows[Math.min(rows.length - 1, a + 2)][k];
        return (
          p +
          0.5 *
            f *
            (q -
              l +
              f * (2 * l - 5 * p + 4 * q - r + f * (3 * p - 3 * q + r - l)))
        );
      });
      for (let j = 0; j <= n; j++) {
        const angle = (j * 2 * Math.PI) / n;
        const x = cx + Math.sin(angle) * Math.max(0.0005, rx),
          d = Math.cos(angle) * Math.max(0.0005, ry);
        const y = cy + (upright ? 0 : d),
          z = cz + (upright ? d : 0);
        positions.push(x, y, z);
        uvs.push(j / n, i / steps);
        const shade = 0.96 + 0.06 * Math.sin(138 * x + 104 * z + 93 * y);
        colors.push(...paint(x, y, z).map((c) => c * shade), 1);
        const k = i * (n + 1) + j;
        if (j < n && i < steps) {
          if (upright)
            indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
          else indices.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
        }
      }
    }
    VertexData.ComputeNormals(positions, indices, normals);
    const m = new Mesh(name, scene),
      data = new VertexData();
    Object.assign(data, { positions, indices, normals, colors, uvs });
    data.applyToMesh(m);
    m.parent = parent;
    m.material = hair;
    m.receiveShadows = true;
    return m;
  }
  const dark = [0.17, 0.126, 0.094],
    pale = [1.49, 1.31, 1.08],
    brown = [0.85, 0.54, 0.27];
  const mix = (a: number[], b: number[], k: number) =>
    a.map((c, i) => c + (b[i] - c) * Math.max(0, Math.min(1, k)));
  loft(
    "Échine",
    [
      [0, 0.786, -0.555, 0.012, 0.02],
      [0, 0.749, -0.508, 0.108, 0.174],
      [0, 0.742, -0.39, 0.171, 0.229],
      [0, 0.729, -0.27, 0.172, 0.222],
      [0, 0.72, -0.09, 0.204, 0.243],
      [0, 0.715, 0.123, 0.216, 0.269],
      [0, 0.745, 0.253, 0.198, 0.264],
      [0, 0.787, 0.376, 0.158, 0.23],
      [0, 0.79, 0.465, 0.081, 0.152],
      [0, 0.805, 0.492, 0.008, 0.015],
    ],
    false,
    (x, y, z) => {
      const spine = 1 - 13 * Math.abs(x) + (y - 0.95) * 5;
      const tawny = mix(brown, dark, Math.max(spine, (0.634 - y) * 10));
      return mix(tawny, pale, Math.max((-0.42 - z) * 13, (0.51 - y) * 14));
    },
  );
  loft(
    "Encolure",
    [
      [0, 0.714, 0.275, 0.08, 0.137],
      [0, 0.86, 0.302, 0.172, 0.203],
      [0, 1.01, 0.359, 0.127, 0.168],
      [0, 1.145, 0.416, 0.092, 0.114],
      [0, 1.232, 0.451, 0.084, 0.093],
      [0, 1.28, 0.462, 0.026, 0.033],
    ],
    true,
    (x, y, z) => mix(brown, dark, 0.24 + (0.44 - z) * 3.2),
  );
  loft(
    "Chanfrein",
    [
      [0, 1.23, 0.374, 0.019, 0.04],
      [0, 1.242, 0.422, 0.086, 0.099],
      [0, 1.231, 0.491, 0.119, 0.138],
      [0, 1.221, 0.564, 0.113, 0.124],
      [0, 1.195, 0.632, 0.087, 0.103],
      [0, 1.151, 0.702, 0.069, 0.077],
      [0, 1.118, 0.773, 0.059, 0.055],
      [0, 1.118, 0.804, 0.039, 0.037],
      [0, 1.119, 0.815, 0.003, 0.006],
    ],
    false,
    (x, y, z) => {
      const mask = Math.abs(y - (1.254 - 0.61 * (z - 0.57)));
      return mix(
        pale,
        dark,
        Math.max(
          (z - 0.747) * 43,
          Math.min((0.053 - mask) * 108, (Math.abs(x) - 0.024) * 56),
        ),
      );
    },
  );
  const legs: Mesh[] = [];
  for (const sign of [-1, 1]) {
    const at = (
      name: string,
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      depth: number,
      material: StandardMaterial,
      parent: TransformNode = root,
    ) => {
      const m = MeshBuilder.CreateSphere(
        name,
        { diameterX: width, diameterY: height, diameterZ: depth, segments: 10 },
        scene,
      );
      m.position.set(sign * x, y, z);
      m.material = material;
      m.parent = parent;
      return m;
    };
    at("Œil", 0.108, 1.252, 0.569, 0.032, 0.024, 0.044, eye);
    at("Narine", 0.043, 1.132, 0.793, 0.019, 0.017, 0.031, eye);
    loft(
      "Pavillon",
      [
        [0.079 * sign, 1.287, 0.45, 0.024, 0.018],
        [0.129 * sign, 1.356, 0.422, 0.049, 0.026],
        [0.169 * sign, 1.401, 0.41, 0.035, 0.017],
        [0.199 * sign, 1.452, 0.39, 0.001, 0.002],
      ],
      true,
      (x, y, z) => mix(dark, pale, (z - 0.407) * 24),
      root,
      14,
    );
    const curve = Vector3.CatmullRom;
    const knots = [
      v(0.063 * sign, 1.303, 0.515),
      v(0.076 * sign, 1.43, 0.523),
      v(0.088 * sign, 1.56, 0.536),
      v(0.094 * sign, 1.628, 0.512),
      v(0.098 * sign, 1.638, 0.461),
      v(0.099 * sign, 1.608, 0.421),
      v(0.1 * sign, 1.553, 0.407),
    ];
    const path: Vector3[] = [];
    for (let k = 0; k < knots.length - 1; k++)
      for (let j = 0; j < 9; j++)
        path.push(
          curve(
            knots[Math.max(0, k - 1)],
            knots[k],
            knots[k + 1],
            knots[Math.min(knots.length - 1, k + 2)],
            j / 9,
          ),
        );
    const horn = MeshBuilder.CreateTube(
      "Crochet",
      {
        path,
        tessellation: 14,
        radiusFunction: (i) =>
          0.001 + 0.032 * ((54 - i) / 54) ** 0.81 * (i % 2 ? 0.94 : 1.04),
        cap: 3,
      },
      scene,
    );
    horn.parent = root;
    horn.material = keratin;
    for (const direction of [-1, 1]) {
      const front = direction > 0,
        ankle = front ? 0.014 : -0.04;
      const leg = loft(
        "Jambe",
        [
          [0, -0.655, ankle, 0.023, 0.023],
          [0, -0.606, ankle - 0.018, 0.029, 0.031],
          [0, -0.554, ankle - 0.024, 0.022, 0.021],
          [0, -0.392, front ? 0.01 : -0.104, 0.03, 0.027],
          [0, -0.345, front ? 0.021 : -0.116, 0.038, 0.045],
          [0, -0.272, front ? 0.012 : -0.087, 0.041, 0.046],
          [0, -0.17, front ? -0.026 : 0.012, 0.058, 0.081],
          [0, -0.094, front ? -0.016 : 0.035, 0.075, 0.117],
          [0, 0.025, 0, 0.088, 0.126],
          [0, 0.109, 0, 0.059, 0.079],
          [0, 0.159, 0, 0.002, 0.003],
        ],
        true,
        (x, y) => mix(dark, brown, (y + 0.25) * 3.35),
        root,
        16,
      );
      leg.position.set(sign * 0.125, 0.694, front ? 0.314 : -0.352);
      for (const toe of [-1, 1])
        at(
          "Onglon",
          toe * 0.016,
          -0.663,
          ankle + 0.027,
          0.033,
          0.062,
          0.1,
          keratin,
          leg,
        ).rotation.x = 0.12;
      legs.push(leg);
    }
  }
  loft(
    "Queue",
    [
      [0, 0.808, -0.487, 0.052, 0.045],
      [0, 0.86, -0.533, 0.045, 0.04],
      [0, 0.95, -0.57, 0.026, 0.026],
      [0, 0.985, -0.585, 0.002, 0.002],
    ],
    true,
    () => dark,
    root,
    14,
  );
  return legs;
}
