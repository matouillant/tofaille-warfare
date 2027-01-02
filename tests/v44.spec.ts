import { test, expect } from "@playwright/test";
import { secondes } from "../src/mesures";
test("Benchmark · la moyenne ne masque ni une seconde lente ni un gel",()=>{
  const seconde=(fps:number)=>Array(fps).fill(1000/fps);
  expect(secondes([...seconde(60),...seconde(39),...seconde(40),20],40))
    .toEqual({minimum:39,creux:1,duree:3});
  expect(secondes([2050,...seconde(50)],40)).toEqual({minimum:0,creux:2,duree:3});
  expect(secondes([100,300],40)).toEqual({minimum:null,creux:0,duree:0});
});

test("Combat solo sur PC · protection contre les impacts simultanés et inventaire stable", async ({page})=>{
  await page.goto("/?carte=cour");
  await expect(page.locator("body")).toHaveAttribute("data-monde","pret",{timeout:90000});
  const result=await page.evaluate(()=>{
    const g=(window as any).__game;
    g.engine.stopRenderLoop();
    document.getElementById("start")!.click();
    g.vague([]);
    g.newWave();
    g.file.length=0;
    g.damagePlayer(25); g.damagePlayer(25);
    const avant=g.hp;
    for(let i=0;i<8;i++)g.pas(.05);
    g.damagePlayer(10);
    const apres=g.hp;
    g.ramasser(4);g.selectWeapon(4);
    const slot=document.querySelectorAll(".slot")[4],munitions=g.ammo[4];
    g.fire();
    return [avant,apres,slot===document.querySelectorAll(".slot")[4],munitions-g.ammo[4],
      document.getElementById("ammoCount")!.textContent===String(g.ammo[4])];
  });
  expect(result).toEqual([62,52,true,1,true]);
});
