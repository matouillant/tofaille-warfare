import { Mesh, PBRMaterial, Texture, VertexData, type Scene } from "@babylonjs/core";
import { terrain, trail, batie, mill, mountain } from "./maps";
import type { Peuplement } from "./peuplement";

type Tirage = (a: number, b: number) => number;
const TAU = Math.PI * 2;
/** Two reusable meshes, no per-stone nodes. Vertices below ground are darkened. */
export function sousBois(
  scene: Scene,
  foule: Peuplement,
  r: Tirage,
  troncs: [number, number][],
  leger: boolean,
) {
  const modele = (
    nom: string,
    texture: string,
    forme: (p: number[], uv: number[], ix: number[], c: number[]) => void,
    fin: number,
  ) => {
    const m = new Mesh(nom, scene),
      mat = new PBRMaterial(nom, scene);
    mat.albedoTexture = new Texture(import.meta.env.BASE_URL + "assets/" + texture, scene);
    mat.metallic = 0;
    mat.roughness = 0.91;
    mat.backFaceCulling = false;
    mat.twoSidedLighting = true;
    const d = new VertexData(),
      p: number[] = [],
      uv: number[] = [],
      ix: number[] = [],
      c: number[] = [],
      n: number[] = [];
    forme(p, uv, ix, c);
    VertexData.ComputeNormals(p, ix, n);
    d.positions = p;
    d.indices = ix;
    d.normals = n;
    d.colors = c;
    d.uvs = uv;
    d.applyToMesh(m);
    m.material = mat;
    m.receiveShadows = true;
    m.setEnabled(false);
    return foule.espece({ nom, souple: "plantes", maille: 5, etages: [{ jusque: fin, pieces: [m] }] });
  };
  const semer = modele(
    "Gravier du chemin",
    "mossy_rock_diff.jpg",
    (p, uv, ix, c) => {
      // Asymmetrical granite chips. Widen the lower part to bury it on slopes.
      const cote = leger ? 5 : 7;
      for (let i = 0; i < cote; i++) {
        const a = (i * TAU) / cote,
          rad = r(0.77, 1.15),
          x = rad * Math.cos(a),
          z = rad * 0.68 * Math.sin(a);
        const k = i * 2,
          j = (k + 2) % (2 * cote);
        p.push(x, -0.48, z, 0.69 * x + 0.04, r(0.15, 0.43), 0.67 * z);
        uv.push(0.5 + 0.18 * x, 0.5 + 0.18 * z, 0.5 + 0.1 * x, 0.5 + 0.1 * z);
        c.push(0.25, 0.21, 0.18, 1, 0.84, 0.77, 0.71, 1);
        ix.push(k, k + 1, j, j, k + 1, j + 1, k + 1, cote * 2, j + 1);
      }
      p.push(0.12, 0.46, -0.08);
      uv.push(0.5, 0.5);
      c.push(0.94, 0.88, 0.81, 1);
    },
    leger ? 13 : 24,
  );
  for (let i = 0; i < (leger ? 580 : 2200); i++) {
    const z = r(-45, 46),
      x = trail(z) + r(-1.85, 1.85);
    if (batie(x, z) || (mill && Math.abs(z - 4) < 5)) continue;
    const k = (0.012 + r(0, 0.27) ** 2) * (mountain ? 1.26 : 1);
    semer(x, terrain(x, z) - 0.06 * k, z, k, r(0, TAU), k * r(0.58, 1.18));
  }
  // Fallen twigs with small curled leaves. One reusable batch at walking distance.
  const litiere = modele("Litière", "foret/ecorce.webp", (p,uv,ix,c)=>{
    for (let j=0;j<12;j++) {
      const a=r(0,TAU), x=r(-.48,.48), z=r(-.46,.46), k=p.length/3;
      const w=j<3?.009:r(.018,.04), l=j<3?r(.14,.37):w*2;
      for(const [u,v] of [[-1,0],[0,-1],[0,0],[0,1],[1,0]]) {
        p.push(x+u*l*Math.cos(a)-v*w*Math.sin(a),.013+(u===0&&v===0?.016:0),z+u*l*Math.sin(a)+v*w*Math.cos(a));
        uv.push(.5+.4*u,.5+v*.12);
        c.push(j<3?.8:1.6,j<3?.71:1.1,.52,1);
      }
      ix.push(k,k+1,k+2,k,k+2,k+3,k+2,k+1,k+4,k+2,k+4,k+3);
    }
  }, leger ? 9 : 19);
  for (const [x,z] of troncs) if (Math.hypot(x,z)<52) {
    for(let i=0;i<(leger?2:5);i++){
      const u=x+r(-2,2),v=z+r(-2,2);
      if(Math.abs(terrain(u+.5,v)-terrain(u-.5,v))<.08 && Math.abs(terrain(u,v+.5)-terrain(u,v-.5))<.08)
        litiere(u,terrain(u,v),v,r(.6,1.35),r(0,TAU));
    }
  }
  // Root buttresses braided through the moss. Taper to a point below ground.
  const poser = modele(
    "Racines",
    "foret/ecorce.webp",
    (p, uv, ix, c) => {
      for (let bras = 0; bras < (leger ? 3 : 6); bras++) {
        const a = (bras * TAU) / 6 + r(-0.32, 0.32),
          long = r(0.88, 1.85);
        for (let j = 0; j <= 6; j++) {
          const t = j / 6,
            rayon = 0.185 * (1 - t) ** 1.25 + 0.009;
          const x = long * t + 0.065,
            z = 0.11 * Math.sin(5.2 * t + bras),
            y = 0.32 * (1 - t) ** 6 - 0.11 * t + 0.035;
          for (let i = 0; i < 7; i++) {
            const b = (i * TAU) / 6,
              lat = z + Math.cos(b) * rayon,
              h = y + Math.sin(b) * rayon * 1.35;
            const k = p.length / 3,
              ombrage = Math.min(0.91, 0.39 + Math.max(0, h) * 2);
            p.push(x * Math.cos(a) - lat * Math.sin(a), h, x * Math.sin(a) + lat * Math.cos(a));
            uv.push(i / 6, t * 1.6);
            c.push(ombrage * 0.84, ombrage, 0.78 * ombrage, 1);
            if (i && j) ix.push(k - 8, k - 1, k, k - 8, k, k - 7);
          }
        }
      }
    },
    leger ? 12 : 33,
  );
  for (const [x, z] of troncs) {
    const pente =
      Math.abs(terrain(x + 0.75, z) - terrain(x - 0.75, z)) +
      Math.abs(terrain(x, z + 0.75) - terrain(x, z - 0.75));
    if (pente < 0.42) poser(x, terrain(x, z) - 0.05, z, r(0.74, 1.25), r(0, TAU));
  }
}
