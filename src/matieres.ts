import { MaterialPluginBase, type PBRMaterial, ShaderLanguage } from "@babylonjs/core";

/** In bind space the hide pattern, seams and pores stay on the moving model. */
class Habit extends MaterialPluginBase {
  constructor(
    m: PBRMaterial,
    private peau: boolean,
    private type = m.name,
  ) {
    super(m, "Habit", 170, {}, true, true);
    // Material.clone would deserialize the base plugin, which only accepts GLSL.
    // Recreate our own shader below, keeping the original mesh type.
    this.doNotSerialize = true;
  }
  copier(m: PBRMaterial) {
    return new Habit(m, this.peau, this.type);
  }
  isCompatible() {
    return true;
  }
  getCustomCode(stage: string, lang?: ShaderLanguage): Record<string, string> | null {
    const gpu = lang === ShaderLanguage.WGSL;
    const sortie = gpu ? "varying patron: vec3f;" : "varying vec3 patron;";
    if (stage === "vertex")
      return {
        CUSTOM_VERTEX_DEFINITIONS: sortie,
        CUSTOM_VERTEX_UPDATE_POSITION: (gpu ? "vertexOutputs.patron" : "patron") + "=positionUpdated;",
      };
    if (stage !== "fragment") return null;
    // All motifs stay in the local coordinates of the animated mesh.
    const extra:Record<string,string> = {
      bras: `
      float tissu = 1.0-smoothstep(.04,.19,surfaceAlbedo.r+surfaceAlbedo.g);
      float fil = sin((coupe.z-coupe.x*.4)*75.0);
      float trame = sin((coupe.y+coupe.x*.76)*68.0);
      float carre = .18+.36*smoothstep(-.1,.1,fil)+.36*smoothstep(-.1,.1,trame);
      float liseron = .32*(1.0-smoothstep(.03,.16,abs(fil+.57)));
      vec3 laine = vec3(.38,.035,.012)*(carre+.12*fibre)+vec3(.029,.039,.037)+vec3(.32,.23,.14)*liseron;
      surfaceAlbedo=mix(surfaceAlbedo*vec3(1.09,.98,.89),laine,tissu);
      normalW=normalize(normalW+vec3(fibre-.5,.0,trame*.19)*.037);
      `,
      "bucheron body": `
      float veste = smoothstep(.02,.13,coupe.y)*(1.0-smoothstep(.65,.73,coupe.y));
      float ecossais = .32+.33*step(.0,sin(coupe.y*69.0))+.35*step(.0,sin((coupe.x+coupe.z*.28)*70.0));
      surfaceAlbedo=mix(surfaceAlbedo,vec3(.47,.032,.016)*ecossais*(.6+surfaceAlbedo.g),veste*.91);
      `,
      "lanceur body": `
      float bretelle = 1.0-smoothstep(.018,.035,abs(abs(coupe.x)-.133));
      float bleu = max(bretelle,1.0-smoothstep(.42,.44,coupe.y))*(1.0-smoothstep(.22,.26,abs(coupe.x)));
      surfaceAlbedo=mix(surfaceAlbedo,vec3(.042,.095,.15)*(.78+surfaceAlbedo.g+fibre*.15),bleu*.9);
      `,
      "chamois pelage": `
      float duvet = sin(coupe.x*462.0+sin(coupe.y*39.0)+coupe.z*98.0);
      surfaceAlbedo=surfaceAlbedo*(1.0+.12*proche*duvet);
      `,
      "vivre munster": `
      float tranche = smoothstep(.72,.76,abs(coupe.x));
      vec3 pate = vec3(.97,.76,.46)*(.80+.23*fibre);
      surfaceAlbedo=mix(surfaceAlbedo*vec3(1.1,.93,.8),pate,tranche*.96);
      `,
      "vivre lard": `
      float strate = sin(26.0*coupe.y+1.3*sin(coupe.x*4.2)+.32*sin(coupe.z*13.0)+fibre*.34);
      surfaceAlbedo=mix(surfaceAlbedo,vec3(.88,.68,.5),smoothstep(.26,.65,strate)*.49);
      `,
    };
    const code = `
      vec3 coupe = patron;
      float fibre = fract(sin(dot(floor(coupe*1140.0),vec3(19.2,73.9,17.1)))*4531.4);
      float proche = 1.0-smoothstep(1.3,4.0,length(vEyePosition.xyz-vPositionW));
      surfaceAlbedo=surfaceAlbedo*(1.0+proche*(fibre-.5)*.11);
      ${extra[this.type] || ""}
      ${
        this.peau
          ? ""
          : `
      float devant = smoothstep(-.04,.09,coupe.z);
      float centre = abs(coupe.x);
      float plastron = .052+.082*smoothstep(.35,.68,coupe.y);
      float bord = max(centre-.233,devant*plastron-centre);
      float haut = smoothstep(.008,.025,coupe.y)*(1.0-smoothstep(.699,.741,coupe.y));
      float gilet = haut*(1.0-smoothstep(-.006,.002,bord));
      float chemise = haut*(1.0-smoothstep(.49,.545,centre));
      float poil = sin(coupe.x*40.+sin(coupe.y*15.0)*2.)+sin(25.*coupe.y+7.*coupe.z)+.24*sin(143.*coupe.x+91.*coupe.y);
      float tache = smoothstep(1.24,1.46,poil+.1*fibre);
      float couture = 1.0-smoothstep(.001,.0035,abs(bord+.008));
      vec3 cuir = mix(vec3(.32,.107,.033),vec3(.69,.57,.42),tache);
      float creux = clamp(.38+dot(surfaceAlbedo,vec3(2.4,2.1,1.5)),.39,1.08);
      vec3 veste = mix(vec3(.66,.612,.50),cuir*(1.0-.52*couture),gilet);
      surfaceAlbedo=mix(surfaceAlbedo,veste*creux*(1.0+.19*proche*(fibre-.5)),chemise*.94);
      `
      }
    `;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: sortie,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: gpu
        ? code
            .replace("= patron;", "= fragmentInputs.patron;")
            .replace("vEyePosition.xyz", "scene.vEyePosition.xyz")
            .replace("vPositionW", "fragmentInputs.vPositionW")
            .replace(/(vec3|float) (\w+) =/g, "let $2 =")
            .replace(/vec3\(/g, "vec3f(")
        : code,
    };
  }
}
export function habiller(m: PBRMaterial) {
  if (m.name === "marcaire body") new Habit(m, false);
  if (m.name.endsWith(" head") || /^(bras|vivre munster|vivre lard|bucheron body|lanceur body|chamois pelage)$/.test(m.name)) new Habit(m, true);
  if (m.name === "vivre munster") { m.roughness = .36; m.specularIntensity = .94; }
}

/** Preserve the shader for the original outfit, including on numbered tints. */
export function clonerTeinte(source:PBRMaterial, nom:string) {
  const teinte=source.clone(nom)!;
  const habit=source.pluginManager?.getPlugin("Habit");
  if (habit instanceof Habit) habit.copier(teinte);
  return teinte;
}
