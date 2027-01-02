import { expect, test } from "@playwright/test";
import { NullEngine, Scene, PBRMaterial, ShaderLanguage } from "@babylonjs/core";
import { clonerTeinte, habiller } from "../src/matieres";

for (const gpu of [true,false]) test("Variantes de costumes · "+(gpu?"WGSL":"GLSL"),()=>{
  const engine=new NullEngine(),scene=new Scene(engine);
  // Exercise Babylon's real PBR clone/serialization path even on a runner without a GPU.
  Object.defineProperty(engine,"isWebGPU",{value:gpu});
  const langue=gpu ? ShaderLanguage.WGSL : ShaderLanguage.GLSL;
  try {
    for(const nom of ["lanceur body","bucheron body","chamois pelage","marcaire body"]){
      const base = new PBRMaterial(nom,scene);
      habiller(base);
      const source=base.pluginManager!.getPlugin("Habit")!;
      for(let i=1;i<=3;i++){
        const m=clonerTeinte(base,nom+i),habit=m.pluginManager!.getPlugin("Habit")!;
        expect(m.shaderLanguage).toBe(langue);
        expect(habit).toBeDefined();
        expect(habit).not.toBe(source);
        expect(habit.isCompatible(langue)).toBe(true);
        expect(habit.getCustomCode("fragment",langue)).toEqual(source.getCustomCode("fragment",langue));
      }
    }
  } finally { scene.dispose();engine.dispose(); }
});
