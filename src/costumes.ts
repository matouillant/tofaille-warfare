import { Matrix, Mesh, MeshBuilder, PBRMaterial, Vector3, type Scene } from "@babylonjs/core";
import { sculpture } from "./paysage";
import type { Vivant } from "./vivants";

const patrons = new Map<string,Mesh>();
/** Fit once in bind space. Each accessory then follows the corresponding joint. */
export function costumer(corps:Vivant, scene:Scene, kind:number) {
  const base=corps.root.getChildTransformNodes(true).find(n=>n.name==="Corps")!;
  corps.root.computeWorldMatrix(true);
  for (const n of corps.root.getChildTransformNodes()) n.computeWorldMatrix(true);
  const inverse=Matrix.Invert(base.getWorldMatrix());
  const accrocher=(name:string, os:string, modele:()=>Mesh)=>{
    const bone=corps.os(os);
    if (!bone) return;
    if(!patrons.has(name)){
      const m=modele();
      m.isVisible=false;
      patrons.set(name,m);
    }
    const m=patrons.get(name)!.clone(name,base)!;
    m.isVisible=true;
    m.isPickable=false;
    m.receiveShadows=true;
    m.position.copyFrom(Vector3.TransformCoordinates(bone.getAbsolutePosition(),inverse));
    m.computeWorldMatrix(true);
    m.setParent(bone);
    corps.meshes.push(m);
  };
  if(kind===2) {
    accrocher("Barbe du bûcheron","Bip01 Head",()=>{
      const {piece,finir}=sculpture(scene,"Barbe");
      for(let i=-6;i<=6;i++){
        const a=i*.2;
        piece(i%2?"#643e25":"#54321e",.083*Math.sin(a),-.02+.05*a*a,.021+.094*Math.cos(a),.038,.133,.037,-.14,-a*.2);
      }
      return finir();
    });
  }
  if(kind===11) {
    accrocher("Chignon","Bip01 Head",()=>{
      const {piece,finir}=sculpture(scene,"Coiffure");
      piece("#c1b6a8",0,.092,-.008,.209,.173,.213);
      piece("#aea697",0,.104,-.106,.13,.12,.128);
      for(const s of [-1,1]) piece("#d8caba",s*.084,.05,.007,.049,.119,.13);
      return finir();
    });
    accrocher("Rouleau à pâtisserie","Bip01 R Hand",()=>{
      const {piece,finir}=sculpture(scene,"Rouleau");
      piece("#ae6838",0,0,.174,.031,.58,0,Math.PI/2,0,true);
      piece("#dfb880",0,0,.174,.094,.344,0,Math.PI/2,0,true);
      return finir();
    });
    accrocher("Tablier","Bip01 Spine1",()=>{
      const plis = Array.from({length:10},(_,i)=>Array.from({length:17},(_,j)=>{
        const u=(j-8)/8,t=i/9;
        return new Vector3(u*(.135+.175*t),.275-t*.88,.24-.12*u*u+.018*Math.sin(14*u)+t*t*.113);
      }));
      const m=MeshBuilder.CreateRibbon("Tablier",{pathArray:plis,sideOrientation:Mesh.DOUBLESIDE},scene);
      const mat=new PBRMaterial("Lin",scene);
      mat.metallic=0;mat.roughness=.92;mat.albedoColor.set(.81,.71,.56);
      m.material=mat;
      return m;
    });
  }
}
