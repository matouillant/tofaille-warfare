import { expect, test } from "@playwright/test";

test("Solo tactile • départ de face, bonus en pause, recettes et remise à zéro", async ({browser})=>{
  test.setTimeout(180000);
  const page=await browser.newPage({viewport:{width:915,height:412},hasTouch:true,isMobile:true,deviceScaleFactor:2.625});
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{ if(m.type()==="error" && /shader|compil|WebGL/i.test(m.text())) errors.push(m.text().slice(-350)); });
  await page.addInitScript(()=>{localStorage.setItem("tofaille.pleinEcran","false");localStorage.setItem("tofaille.tirAuto","false");});
  await page.goto("/?carte=cour");
  await expect(page.locator("body")).toHaveAttribute("data-monde","pret",{timeout:120000});
  await page.evaluate(()=>(window as any).__game.engine.stopRenderLoop());
  await page.locator("#start").tap();
  const debut=await page.evaluate(()=>{
    const g=(window as any).__game;
    for(let i=0;i<99;i++)g.pas(.05);
    const avant=g.enemies;
    g.pas(.1);
    const premier=g.enemyList[0].root.position.clone();
    for(let i=0;i<121;i++)g.pas(.05);
    return [avant,premier.z>g.position.z,Math.abs(premier.x)<2,g.enemies,g.ammo[1]];
  });
  expect(debut).toEqual([0,true,true,1,8]);
  const slot=page.locator(".slot").nth(1);
  await slot.dispatchEvent("pointerdown",{pointerType:"touch",pointerId:72});
  await page.waitForTimeout(510);
  await slot.dispatchEvent("pointerup",{pointerType:"touch",pointerId:72});
  await expect(page.locator("#ficheArme")).toContainText("Poêlée");
  expect(await page.evaluate(()=>(window as any).__game.weapon)).toBe(0);
  await slot.tap();
  expect(await page.evaluate(()=>(window as any).__game.weapon)).toBe(1);
  await page.evaluate(()=>{
    const g=(window as any).__game;
    g.file.length=0;
    for(const e of [...g.enemyList])g.damageEnemy(e,1e4);
    for(let i=0;i<30;i++)g.pas(.05);
  });
  const choix=page.locator("#talents button");
  await expect(choix).toHaveCount(3);
  for (const b of await choix.all()) await expect(b).toBeInViewport({ratio:1});
  await choix.first().tap();
  const r=await page.evaluate(()=>{
    const g=(window as any).__game;
    const out:any={wave:g.wave,actif:g.active,n:g.cuisine.acquis.size};
    g.vague([]);
    const p=(x:number,y:number,z:number)=>g.position.set(x,y,z);
    g.cuisine.acquis.add("munster");
    g.zone(p(0,0,-1),5);
    g.zone(p(0,0,-1),3);
    out.nuage=[g.zones[1].radius,g.zones[1].time];
    g.zone(p(0,0,-1),1);
    g.zone(p(0,0,-1),6);
    const tir=(w:number,y=1.2)=>{
      g.createProjectile(w,p(0,y,-5),p(0,0,1));
      const q=g.shots.at(-1);
      g.advance(q,5/q.vel.length());
    };
    const cible=g.convoquer(0,0,-1),autre=g.convoquer(1,1.5,-1);
    cible.hp=2000;
    const avant=autre.hp;
    tir(4);
    out.propagation=avant-autre.hp;
    const pv=cible.hp;
    tir(7);
    out.precision=pv-cible.hp;
    tir(2,.8);
    out.fusee=g.zones.at(-1).time;
    g.pas(.02);
    out.recettes=g.cuisine.decouvertes.size;
    g.reset();
    out.reset=[g.cuisine.acquis.size,g.cuisine.decouvertes.size,g.hp];
    g.vague([]);
    const mamie=g.convoquer(11,2,-1);
    const blesse=g.convoquer(0,0,-1);
    blesse.hp=10;
    mamie.soin=.01;
    g.pas(.05);
    out.soin=blesse.hp;
    return out;
  });
  expect(r).toEqual({wave:2,actif:true,n:1,nuage:[9,12],propagation:8,precision:263,fusee:0,recettes:5,reset:[0,5,100],soin:34});
  expect(errors).toEqual([]);
  await page.close();
});

test("Les longues parties gardent trois choix et les suppléments repartent à zéro", async () => {
  const { Cuisine, talents } = await import("../src/recettes");
  const c = new Cuisine();
  for (const id of Object.keys(talents) as (keyof typeof talents)[]) {
    expect(new Set(c.choix()).size).toBe(3);
    c.prendre(id);
  }
  expect(c.choix().sort()).toEqual(["bouillon","gratin","grenaille"]);
  c.prendre("gratin");
  c.prendre("gratin");
  expect(c.max).toBe(145);
  c.reset();
  expect(c.max).toBe(100);
  expect(c.acquis.size).toBe(0);
});
