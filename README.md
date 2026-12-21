# Tofaille Warfare — La bataille des Vosges

FPS 3D solo humoristique. Défends la ferme-auberge à coups de pommes de terre, tofailles, saucisson, munster, brimbelles et lard fumigène. Prototype V0.1.

## Jouer

[Ouvrir le jeu dans le navigateur](https://matouillant.github.io/tofaille-warfare/)

- PC : ZQSD / WASD ou flèches, souris pour viser, clic gauche pour lancer. Molette ou 1–6 pour changer d’objet. Maj : sprint ; espace : saut ; Ctrl : accroupissement ; Échap : pause.
- Mobile : joystick, zone de visée tactile, boutons sprint/saut/lancer et inventaire.

## Code source et build

- [Projet TypeScript complet et assets CC0](Tofaille-Warfare-V0.1-source.zip)
- [Build Vite prêt à héberger](Tofaille-Warfare-V0.1-site.zip)

Décompresser les sources, puis exécuter avec Node.js 24 : `npm ci`, `npm run dev`. Les assets sont inclus. `npm run build` produit le dossier dist ; `npm run preview` permet de le tester. Le workflow Pages publie le ZIP du build sur main.

## Technique et licences

Babylon.js, TypeScript, Vite, WebGPU lorsque disponible, WebGL 2 en secours, Havok et modèles/textures Poly Haven sous [CC0](https://polyhaven.com/license). Les références précises sont documentées dans le README de l’archive source.

Les tests automatisés Chromium en mode WebGL/Havok passent sur les scénarios PC et mobile émulé. Ce prototype utilise des décors semi-réalistes, des personnages procéduraux et une IA simplifiée ; pas de multijoueur ni de photogrammétrie des personnages.
