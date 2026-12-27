import { MaterialPluginBase, type PBRMaterial, ShaderLanguage } from "@babylonjs/core";

/** In bind space the hide pattern, seams and pores stay on the moving model. */
class Habit extends MaterialPluginBase {
  constructor(
    m: PBRMaterial,
    private peau: boolean,
  ) {
    super(m, "Habit", 170, {}, true, true);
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
    const code = `
      vec3 coupe = patron;
      float fibre = fract(sin(dot(floor(coupe*1140.0),vec3(19.2,73.9,17.1)))*4531.4);
      float proche = 1.0-smoothstep(1.3,4.0,length(vEyePosition.xyz-vPositionW));
      surfaceAlbedo=surfaceAlbedo*(1.0+proche*(fibre-.5)*.11);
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
  if (m.name.endsWith(" head") || m.name === "bras") new Habit(m, true);
}
