import { Mesh, MeshBuilder, TransformNode, Vector3, type Scene, type Material } from "@babylonjs/core";
import { matiere } from "./batiments";
import { Vivant } from "./vivants";

export { defis, programme, type Defi } from "./programme";
type Sol = (x:number,z:number)=>number;
type Palette = (nom:string,c:string)=>Material;

/** A single objective with a shared health gauge, marked in blue on the radar. */
export class Refuge {
  vie = 100;
  temps = 0;
  groupe: TransformNode;
  troupeau: Vivant[] = [];
  constructor(scene: Scene, convoi:boolean, mat: Palette, sol:Sol, leger:boolean) {
    const racine = this.groupe = new TransformNode("À protéger",scene);
    const rond = (parent:TransformNode,nom:string,c:string,d:number,h:number,y:number) => {
      const m = MeshBuilder.CreateCylinder(nom,{height:h,diameter:d,tessellation:20},scene);
      m.material = nom==="Fonte" ? matiere("fer",scene,leger) :
        nom==="Tartiflette" ? matiere("pate",scene,leger) : mat(nom,c);
      m.parent = parent;
      m.position.y = y;
      m.isPickable = false;
      m.receiveShadows = true;
      return m;
    };
    if (convoi) {
      for (const sens of [-1,1]) {
        const monture = new TransformNode("Cochon des chaumes",scene);
        const animal = new Vivant("porc",monture,scene);
        const ruban = rond(monture,"Ruban bleu","#2fc1ef",.55,.105,.49);
        ruban.rotation.x = Math.PI/2;
        ruban.position.z = .29;
        this.troupeau.push(animal);
        monture.position.set(.56*sens,sol(.56*sens,-4),-4);
      }
    } else {
      rond(racine,"Fonte","#272827",1.24,.68,.44);
      rond(racine,"Bord de cuivre","#c78245",1.29,.08,.79);
      rond(racine,"Tartiflette","#eabe62",1.15,.06,.82);
      for (let i=0;i<12;i++){
        const patate=rond(racine,i%3?"Gratin":"Lardons",i%3?"#f5da99":"#b55432",.16,.06,.86);
        patate.position.x=Math.cos(i*2.4)*Math.sqrt(i)*.138;
        patate.position.z=Math.sin(i*2.4)*Math.sqrt(i)*.138;
        patate.rotation.z=.25*Math.sin(i);
      }
      for (const s of [-1,1]) {
        const anse = rond(racine,"Fonte","#272827",.11,.38,.65);
        anse.position.x = s*.66;
        anse.rotation.x = Math.PI/2;
      }
    }
    // Bake static pieces per material. The pot uses five draws instead of seventeen.
    if (!convoi) {
      const lots=new Map<Material,Mesh[]>();
      for(const m of racine.getChildMeshes()) if(m instanceof Mesh && m.material) {
        const lot=lots.get(m.material) ?? [];
        lot.push(m);
        lots.set(m.material,lot);
      }
      for(const lot of lots.values()) if(lot.length>1) Mesh.MergeMeshes(lot,true)!.parent=racine;
    }
    const cercle=MeshBuilder.CreateTorus("Protection",{diameter:2.6,thickness:.058,tessellation:32},scene);
    cercle.material=mat("Balise","#49deff");
    cercle.position.y=.095;
    cercle.parent=racine;
    this.avancer(0,sol);
  }
  avancer(dt:number,sol:Sol) {
    this.temps+=dt;
    const t=this.temps*.54, z=this.troupeau.length ? -1.35-1.6*Math.cos(t) : -2;
    this.groupe.position.set(0,sol(0,z),z);
    for(const animal of this.troupeau) {
      const p=animal.root.position;
      p.z=z+.27*Math.sin(t*2+p.x);
      p.y=sol(p.x,p.z);
      animal.root.rotation.y=Math.atan2(.06,Math.sin(t));
      animal.animer(dt,sol);
    }
  }
  finir(){
    this.groupe.dispose();
    for(const animal of this.troupeau){animal.dispose();animal.root.dispose()}
  }
}

/** A clear strip on the ground precedes the falling trunk. */
export class Abattage {
  racine:TransformNode;
  pivot:TransformNode;
  temps=0;
  constructor(scene:Scene,mat:Palette,centre:Vector3,angle:number,leger:boolean) {
    const root=this.racine=new TransformNode("Abattage",scene);
    root.position.copyFrom(centre);
    root.rotation.y=angle;
    const pivot=this.pivot=new TransformNode("Pied du sapin",scene);
    pivot.parent=root;
    pivot.position.set(0,.27,-4);
    const tronc=MeshBuilder.CreateCylinder("Sapin",{diameterBottom:.58,diameterTop:.21,height:8,tessellation:10},scene);
    tronc.material=matiere("ecorce",scene,leger);
    tronc.parent=pivot; tronc.position.y=4;
    for(let i=0;i<3;i++){
      const branches=MeshBuilder.CreateCylinder("Ramure",{diameterBottom:2.4-.49*i,diameterTop:0,height:3,tessellation:9},scene);
      branches.material=mat("Épines","#274733");
      branches.parent=pivot; branches.position.y=5+i*1.1;
    }
    for (const x of [-.9,.9]){
      const bande=MeshBuilder.CreateBox("Zone de chute",{width:.09,height:.065,depth:8},scene);
      bande.position.set(x,.12,0); bande.parent=root;
      bande.material=mat("Danger","#ffad47");
    }
  }
  avancer(dt:number,pos:Vector3) {
    const avant=this.temps;
    this.temps+=dt;
    this.pivot.rotation.x=Math.min(1,this.temps/1.65)**2*Math.PI/2;
    if (avant>=1.65 || this.temps<1.65) return false;
    const d=pos.subtract(this.racine.position),a=this.racine.rotation.y;
    return Math.abs(d.x*Math.cos(a)-d.z*Math.sin(a))<.9 &&
           Math.abs(d.x*Math.sin(a)+d.z*Math.cos(a))<4 && d.y<2.1;
  }
}
