import { type AbstractMesh, Mesh, type Scene, SmartArray, type TransformNode } from "@babylonjs/core";

/**
 * What the engine has to look at in every frame. By default it goes through the whole
 * world; here it is spared models that are only there to be copied, volumes that only the
 * sun sees, and everything that lies on a crate behind the player's back.
 */
export class Candidats {
  private liste = new SmartArray<AbstractMesh>(1024);
  private vieux = true;
  private caches = new Set<TransformNode>();
  constructor(private scene: Scene) {
    scene.onNewMeshAddedObservable.add(() => (this.vieux = true));
    scene.onMeshRemovedObservable.add(() => (this.vieux = true));
    scene.getActiveMeshCandidates = () => {
      if (this.vieux) this.trier();
      return this.liste as ReturnType<Scene["getActiveMeshCandidates"]>;
    };
  }
  /** `lots`: things laid on the ground, each under one node; `vu`: may it be seen from here? */
  suivre(lots: TransformNode[], vu: (n: TransformNode) => boolean) {
    for (const n of lots) {
      const cache = !vu(n);
      if (cache === this.caches.has(n)) continue;
      if (cache) this.caches.add(n);
      else this.caches.delete(n);
      this.vieux = true;
    }
    for (const n of this.caches) if (n.isDisposed()) this.caches.delete(n);
  }
  private trier() {
    this.vieux = false;
    this.liste.reset();
    for (const m of this.scene.meshes) {
      if (m.layerMask === 0 && m.isWorldMatrixFrozen) continue;
      if (!m.isVisible && m instanceof Mesh && m.instances.length) continue;
      if (this.caches.size && this.sous(m)) continue;
      this.liste.push(m);
    }
  }
  private sous(m: AbstractMesh) {
    for (let n = m.parent; n; n = n.parent) if (this.caches.has(n as TransformNode)) return true;
    return false;
  }
}
