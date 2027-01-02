import { Color3, DynamicTexture, Matrix, Mesh, MeshBuilder, PBRMaterial, Quaternion, Scene, Vector3, VertexBuffer } from "@babylonjs/core";
import { matiere } from "./batiments";
import { mill, meadow, terrain } from "./maps";

type Rand = (a:number,b:number) => number;
const V = (x:number,y:number,z:number) => new Vector3(x,y,z);

/** Batch the coloured pieces into one draw. Keep the shading on the vertices. */
export function sculpture(scene:Scene, name:string) {
  const pieces:Mesh[] = [];
  function piece(rgb:string, x:number,y:number,z:number, w:number,h:number,d:number, pitch=0, roll=0, cylinder=false) {
    const m = cylinder ? MeshBuilder.CreateCylinder(name,{height:h,diameter:w,tessellation:12},scene)
      : MeshBuilder.CreateSphere(name,{diameterX:w,diameterY:h,diameterZ:d,segments:6},scene);
    const c=Color3.FromHexString(rgb).toLinearSpace(), a=[];
    const p=m.getVerticesData("position")!;
    for(let i=0;i<p.length;i+=3) {
      const k=.82+.29*p[i+1]/h+.065*Math.sin(i*107);
      a.push(c.r*k,c.g*k,c.b*k,1);
    }
    m.setVerticesData(VertexBuffer.ColorKind,a);
    m.position.set(x,y,z);
    m.rotation.set(pitch,0,roll);
    pieces.push(m);
  }
  function finir() {
    const m=Mesh.MergeMeshes(pieces,true,true)!;
    m.name=name;
    const mat=new PBRMaterial(name,scene);
    mat.metallic=0;
    mat.roughness=.86;
    m.material=mat;
    m.receiveShadows=true;
    m.isPickable=false;
    return m;
  }
  return {piece,finir};
}

function poulailler(scene:Scene) {
  const {piece,finir}=sculpture(scene,"Poule rousse");
  piece("#bc632e",0,.215,0,.235,.215,.34,-.16);
  piece("#db924d",0,.328,.11,.14,.24,.14,.35);
  piece("#dc9653",0,.44,.144,.105,.108,.115);
  piece("#e4a241",0,.428,.21,.044,.024,.065);
  piece("#b72212",0,.399,.184,.04,.05,.024);
  for(let i=0;i<4;i++) piece("#c42a18",0,.49,.108+i*.02,.021,.05-i*.005,.027);
  for(const s of [-1,1]) {
    piece("#171614",s*.047,.454,.164,.015,.015,.015);
    piece("#994426",s*.09,.24,-.03,.075,.14,.264,.18);
    piece("#c68d34",s*.047,.085,0,.018,.17,.018,-.08,0,true);
    piece("#ca8932",s*.047,.009,.021,.032,.016,.088);
    for(let i=0;i<4;i++) piece(i%2?"#342721":"#352e28",s*(.011+.012*i),.3-i*.014,-.167,.036,.055,.207,.81-i*.1);
  }
  const m=finir();
  const hens=[m,m.createInstance(m.name),m.createInstance(m.name)];
  scene.onBeforeRenderObservable.add(()=>{
    const t=performance.now()*.001;
    hens.forEach((p,i)=>{
      const a=i*2.09+t*.4, b=t*4+i;
      p.position.set(-5.3+Math.sin(a)*1.5,.008+.01*Math.abs(Math.sin(b)),3.6+Math.cos(a));
      p.rotation.set(.74*Math.pow(Math.max(0,Math.sin(b*.53)),8),a+Math.PI/2,.055*Math.sin(b));
    });
  });
}
/** A single straw material for every bale. Baked fibre, end grain and binding cord. */
function meules(scene:Scene,r:Rand) {
  const texture=new DynamicTexture("Paille",512,scene,true), c=texture.getContext() as CanvasRenderingContext2D;
  c.fillStyle="#977139";c.fillRect(0,0,512,512);
  for(let i=0;i<30000;i++) {
    const x=r(-24,512), y=r(-4,512);
    c.strokeStyle=["#ffdf84a0","#42260780","#cf9e55c0","#ffdbacc0"][i%4];
    c.beginPath();c.moveTo(x,y);c.lineTo(x+r(3,34),y+r(-5,5));c.stroke();
  }
  c.fillStyle="#634017";for(const y of [83,427])c.fillRect(0,y,512,6);
  texture.update();
  const m=MeshBuilder.CreateCylinder("Bottes de foin",{diameter:1.55,height:1.8,tessellation:32},scene);
  const mat=new PBRMaterial("Foin",scene);
  mat.albedoTexture=texture;mat.roughness=1;mat.metallic=0;m.material=mat;
  m.receiveShadows=true;m.isPickable=false;
  m.thinInstanceAdd([[-8,10,.1],[-9.7,10.2,-.12],[-8.9,10.1,.04],[8,12,.85]].map(([x,z,a],i)=>
    Matrix.Compose(Vector3.One(),Quaternion.RotationYawPitchRoll(a,Math.PI/2,0),V(x,i===2?2.03:.75,z))));
}
export function paysage(scene:Scene, r:Rand, leger:boolean) {
  if(meadow) {meules(scene,r);poulailler(scene)}
  if(mill) {
    const m=MeshBuilder.CreateCylinder("Chablis",{height:4.5,diameterBottom:.49,diameterTop:.32,tessellation:14},scene);
    m.material=matiere("ecorce",scene,leger);m.receiveShadows=true;m.isPickable=false;
    m.thinInstanceAdd([[-6,9,.06],[15,9,-.08],[-18,-1,.12]].map(([x,z,a])=>
      Matrix.Compose(Vector3.One(),Quaternion.RotationYawPitchRoll(a,0,1.58),V(x,terrain(x,z)+.13,z))));
  }
}
