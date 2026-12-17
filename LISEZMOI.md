# Arc-en-Fiole (anciennement Rainbow Tubes)

- `jeu/` : le jeu complet (HTML, CSS, JavaScript). Double-cliquer sur `index.html` pour jouer sur PC.
- `android/` : l'application Android, qui lit directement le dossier `jeu/`.
- `outils/` : vérification des niveaux (`node outils/test-niveaux.js`) et petit serveur local.
- `ArcEnFiole-1.1.0-test.apk` : version à installer sur un téléphone pour essayer.

## Modifier le jeu

| Quoi | Où |
|---|---|
| Niveaux et couleurs | `jeu/niveaux.js` (couches du fond vers le haut, 0 = première couleur) |
| Règles, indices | `jeu/moteur.js` |
| Dessin et animations | `jeu/plateau.js` |
| Écrans et progression | `jeu/jeu.js`, `jeu/index.html`, `jeu/style.css` |
| Musique et sons | `jeu/son.js` |
| Publicités (emplacements, désactivées) | `jeu/pub.js` ; essai : `index.html?pub=test` |

Après une modification des niveaux, lancer `node outils/test-niveaux.js`.

## Recompiler l'application

Ouvrir le dossier `android/` dans Android Studio, puis Build > Build APK.

## Publier sur Google Play

1. Dans Android Studio : Build > Generate Signed App Bundle, puis créer une clé. Garder ce fichier et son mot de passe
   en lieu sûr : il faut la même clé pour toutes les mises à jour.
2. Pour chaque nouvelle version, augmenter `versionCode` et `versionName` dans `android/app/build.gradle`
   (et `VERSION` dans `jeu/jeu.js`).

Pour signer en ligne de commande, créer `android/signature.properties` avec `storeFile`, `storePassword`,
`keyAlias` et `keyPassword`. Ne jamais partager ce fichier.
