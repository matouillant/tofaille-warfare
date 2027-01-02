import { test, expect } from "@playwright/test";
import { programme } from "../src/programme";

test("Défis déterministes, jamais à l’accueil ni pendant un boss",()=>{
  for (const n of [4,5,6]) for(const carte of ["cretes","ferme","scierie"]){
    expect(programme(carte,1,n)).toBeUndefined();
    for(let i=1;i<=5;i++) expect(programme(carte,n*i,n)).toBeUndefined();
    const cycles=Array.from({length:18},(_,i)=>programme(carte,2+i,n)).filter(Boolean);
    expect(cycles.slice(1,4)).toEqual(["reserve","convoi","fumee"]);
  }
});

for (const carte of ["cour","bief","col"])
  test("Objectifs, retour à la normale et contre-jeu des boss · "+carte, async ({browser})=>{
    test.setTimeout(180000);
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
    const errors:string[]=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(()=>{localStorage.setItem("tofaille.tirAuto","false");localStorage.setItem("tofaille.pleinEcran","false")});
    await page.goto("/?carte="+carte);
    await expect(page.locator("body")).toHaveAttribute("data-monde","pret",{timeout:120000});
    const r=await page.evaluate((carte)=>{
      const g=(window as any).__game, o:any={};
      const pas=(n:number)=>{for(let i=0;i<n;i++){g.hp=100;g.pas(.05)}};
      g.engine.stopRenderLoop();
      document.getElementById("start")!.click();
      const fond=g.scene.fogDensity;
      const suivant=()=>{g.vague([]);g.newWave();g.file.length=0;};
      suivant();
      o.local=g.mission.defi;
      if(carte==="cour"){
        const e=g.convoquer(0,0,-1);
        e.attack=.01;pas(3);
        o.touche=g.mission.refuge.vie<100;
        g.mission.refuge.vie=1;pas(50);
        o.perdu=g.mission.perdu;
      }
      suivant();
      o.stock=g.ammo[0]; g.ammo[0]=0; pas(122);o.depannage=g.ammo[0];
      suivant();
      o.convoi=[g.mission.refuge.troupeau.length,!isFinite(g.ammo[0])];
      const z=g.mission.refuge.groupe.position.z;
      pas(40);
      o.marche=z!==g.mission.refuge.groupe.position.z;
      suivant();
      o.boss=!g.mission.defi;
      const chef=g.convoquer(1,0,3,true);
      chef.cycle=4.18;pas(1);
      o.planche=chef.protection.isEnabled();
      chef.cycle=7.98;pas(1);
      o.breche=!chef.protection.isEnabled() && chef.repos>0;
      suivant();
      o.fumee=g.scene.fogDensity>fond;
      g.reset();
      o.propre=g.scene.fogDensity===fond && !g.mission.refuge && !g.mission.defi;
      g.vague([]);
      if(carte==="bief"){
        const e=g.convoquer(2,0,-4,true);
        e.choc=.01;pas(1);
        o.arbre=!!g.mission.chute && e.repos>0;
        pas(52);
        o.nettoye=!g.mission.chute;
      }
      if(carte==="col"){
        const e=g.convoquer(3,0,1,true);
        e.charge=0;pas(1);
        o.annonce=e.charge>3.75;
      }
      return o;
    },carte);
    expect(r).toMatchObject({local:carte==="cour"?"marmite":carte==="col"?"ruee":"revanche",
      stock:6,depannage:2,convoi:[2,true],marche:true,boss:true,planche:true,breche:true,fumee:true,propre:true});
    if(carte==="cour") expect(r).toMatchObject({touche:true,perdu:true});
    if(carte==="bief") expect(r).toMatchObject({arbre:true,nettoye:true});
    if(carte==="col") expect(r.annonce).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });
