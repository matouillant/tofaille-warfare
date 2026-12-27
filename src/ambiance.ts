import {
  type Camera,
  Color3,
  Color4,
  DynamicTexture,
  Material,
  Matrix,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Quaternion,
  type Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";

type Random = (a: number, b: number) => number;
/** Beams between the trunks, seen against the dark of the forest. For computers only. */
export function rais(scene: Scene, rng: Random, soleil: Vector3, lieux: [number, number][], sol: (x: number, z: number) => number) {
  const t = new DynamicTexture("Rai", { width: 64, height: 128 }, scene, true),
    c = t.getContext() as CanvasRenderingContext2D,
    image = c.createImageData(64, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 64; i++) {
      const u = (i + 0.5) / 32 - 1,
        v = (j + 0.5) / 128,
        // Soft on every side, and streaked lengthwise.
        a = (1 - u * u) ** 2.4 * Math.sin(Math.PI * v) ** 1.6 * (0.82 + 0.18 * Math.sin(u * 9 + Math.sin(u * 17)));
      image.data.set([255 * a, 244 * a, 214 * a, 255], (j * 64 + i) * 4);
    }
  c.putImageData(image, 0, 0);
  t.update();
  const m = new StandardMaterial("Rais", scene);
  m.emissiveTexture = t;
  t.level = 0.15;
  m.diffuseColor = m.specularColor = Color3.Black();
  m.disableLighting = true;
  m.backFaceCulling = false;
  m.alphaMode = 1; // added to what is behind
  m.alpha = 0.999;
  m.transparencyMode = Material.MATERIAL_ALPHABLEND;
  m.disableDepthWrite = true;
  m.fogEnabled = false;
  const p = MeshBuilder.CreatePlane("Rais", { width: 1, height: 1 }, scene),
    haut = soleil.scale(-1).normalize(),
    bout = Vector3.Cross(haut, Vector3.Up()).normalize(),
    face = Vector3.Cross(bout, haut);
  p.material = m;
  p.isPickable = false;
  const l: Matrix[] = [];
  for (const [x, z] of lieux) {
    if (l.length > 90) break;
    const q = rng(0, 6.28),
      large = rng(2.2, 5),
      long = rng(13, 20),
      cx = x + Math.cos(q) * rng(1.5, 3.2),
      cz = z + Math.sin(q) * rng(1.5, 3.2),
      centre = new Vector3(cx, sol(cx, cz), cz).add(haut.scale(long * 0.44));
    // Two crossed sheets: a beam has no wrong side.
    for (const k of [0.4, -0.9]) {
      const a = bout.scale(Math.cos(k)).add(face.scale(Math.sin(k))),
        r = Quaternion.FromRotationMatrix(Matrix.FromXYZAxesToRef(a, haut, Vector3.Cross(a, haut), new Matrix()));
      l.push(Matrix.Compose(new Vector3(large, long, 1), r, centre));
    }
  }
  if (!l.length) return p.dispose();
  p.thinInstanceAdd(l);
  p.freezeWorldMatrix();
}
/** Pollen and midges in the light, around the player. */
export function pollen(scene: Scene, cam: Camera) {
  const t = new DynamicTexture("Pollen", 32, scene, true),
    c = t.getContext() as CanvasRenderingContext2D,
    g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,248,220,.5)");
  g.addColorStop(1, "rgba(255,240,200,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 32, 32);
  t.hasAlpha = true;
  t.update();
  const s = new ParticleSystem("Pollen", 170, scene);
  s.particleTexture = t;
  s.emitter = cam.position;
  s.minEmitBox = new Vector3(-9, -1.2, -9);
  s.maxEmitBox = new Vector3(9, 2.6, 9);
  s.color1 = new Color4(1, 0.95, 0.75, 0.5);
  s.color2 = new Color4(1, 1, 0.9, 0.32);
  s.colorDead = new Color4(1, 0.95, 0.8, 0);
  s.minSize = 0.008;
  s.maxSize = 0.024;
  s.minLifeTime = 4;
  s.maxLifeTime = 9;
  s.emitRate = 26;
  s.minEmitPower = 0.05;
  s.maxEmitPower = 0.2;
  s.direction1 = new Vector3(-0.4, -0.2, -0.3);
  s.direction2 = new Vector3(1, 0.5, 0.7);
  s.gravity = new Vector3(0.012, 0.004, 0.008);
  s.preWarmCycles = 120;
  s.preWarmStepOffset = 4;
  s.updateSpeed = 1 / 60;
  s.start();
  return s;
}

/** Patches of morning mist. One draw, beyond the fighting distance. */
export function nappes(scene:Scene,cam:Camera,sol:(x:number,z:number)=>number,humidite:number){
  const t=new DynamicTexture("Brume des combes",{width:128,height:64},scene,true);
  const c=t.getContext() as CanvasRenderingContext2D;
  const pixels=c.createImageData(128,64);
  for(let y=0;y<64;y++)for(let x=0;x<128;x++){
    const u=x/63.5-1,v=y/31.5-1;
    const onde=Math.sin(u*19+v*7)*.09+Math.sin(v*4-u*13)*.11;
    const a=Math.max(0,1-u*u-(v+onde*.42)**2)**2;
    pixels.data.set([226,235,241,Math.round(a*(.81+onde)*255)],(128*y+x)*4);
  }
  c.putImageData(pixels,0,0);t.update();t.hasAlpha=true;
  const m=new StandardMaterial("Voiles de brume",scene);
  m.emissiveTexture=t;m.opacityTexture=t;m.disableLighting=true;m.disableDepthWrite=true;
  m.specularColor=Color3.Black();m.backFaceCulling=false;m.fogEnabled=false;
  m.alpha=humidite;
  const p=MeshBuilder.CreatePlane("Combes",{size:1},scene);
  p.isPickable=false;p.material=m;
  const points:Matrix[]=[];
  for(let i=0;i<18;i++){
    const a=i*2.39996,r=49+(i*17)%47,x=Math.sin(a)*r,z=Math.cos(a)*r;
    points.push(Matrix.Compose(new Vector3(34+i%3*8,6+i%4,1),Quaternion.RotationYawPitchRoll(a,0,0),new Vector3(x,sol(x,z)+2,z)));
  }
  p.thinInstanceAdd(points);
  scene.onBeforeRenderObservable.add(()=>{
    p.position.x=Math.sin(performance.now()*.00012)*2.5;
    // Leave the vicinity clear even at the edge of a large map.
    m.alpha=humidite*Math.max(0,Math.min(1,(40-Math.hypot(cam.position.x,cam.position.z))/16));
  });
}
