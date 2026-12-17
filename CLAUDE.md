# Arc-en-Fiole : notes pour reprendre le travail

Ce fichier est lu automatiquement par Claude au début d'une session ouverte dans ce dossier.
Il résume où en est le projet pour continuer sur n'importe quel PC.

## Le projet

Jeu de tri de couleurs : on verse des liquides d'une fiole à l'autre jusqu'à ce que chaque fiole n'ait qu'une couleur.
150 niveaux. Le jeu s'appelait « Rainbow Tubes » et était fait avec Unity. Il a été refait sans Unity en HTML, CSS
et JavaScript, sans bibliothèque, puis renommé « Arc-en-Fiole », car plusieurs jeux de tri s'appellent déjà
« Rainbow Tubes » sur Google Play. L'application Android pèse 40 Ko au lieu de 69 Mo.

Le propriétaire parle français : répondre en français, avec des mots simples.

## Où est quoi

| Quoi | Où |
|---|---|
| Écrans, progression, sauvegarde, touche retour Android | `jeu/jeu.js`, `jeu/index.html`, `jeu/style.css` |
| Règles, solveur pour les indices, détection de blocage | `jeu/moteur.js` |
| Niveaux et couleurs (couches du fond vers le haut, 0 = première couleur de la palette) | `jeu/niveaux.js` |
| Dessin et animation du versement (canvas) | `jeu/plateau.js` |
| Musique et sons, créés par le code (WebAudio, aucun fichier audio) | `jeu/son.js` |
| Icône | `jeu/icone.svg`, `android/app/src/main/res/` |
| Application Android (WebView qui affiche `jeu/`) | `android/` |
| Vérification des 150 niveaux | `outils/test-niveaux.js` |
| Petit serveur local (port 8123) | `outils/serveur.js` |
| APK de test, signé avec la clé de débogage | `ArcEnFiole-1.1.0-test.apk` |

L'application Android lit directement le dossier `jeu/` (réglé dans `android/app/build.gradle`) :
il n'y a qu'une seule copie du jeu, pour le web et pour Android.

Pont entre le jeu et Android (`MainActivity.java`, objet `window.Android`) : `lire()` et `ecrire(json)` pour la
sauvegarde, `vibrer(ms)`. Sans Android, le jeu utilise `localStorage`. La touche retour appelle `window.retour()`.

## Repères techniques

- Identifiant Android : `com.lvrgames.rainbowtubes`. **Ne pas le changer** : il n'est pas visible par les joueurs,
  et le changer créerait une autre application (progression perdue).
- Clé de sauvegarde : `rainbow-tubes` dans `jeu/jeu.js`. Ne pas la changer non plus, pour la même raison.
- Version : `versionCode 2`, `versionName '1.1.0'` dans `android/app/build.gradle`, et `VERSION` dans `jeu/jeu.js`.
  À augmenter ensemble à chaque nouvelle version publiée.
- Android : compileSdk 35, targetSdk 36, minSdk 26, Java 17, plugin Android 8.7.3, Gradle 8.9.
  Seule autorisation : `VIBRATE`. Pas d'accès à Internet.
- Le dossier `android/` n'a pas de script `gradlew` : compiler avec Android Studio (ouvrir `android/`,
  puis Build > Build APK), ou avec un Gradle 8.9 installé.

## Vérifier après une modification

- Niveaux : `node outils/test-niveaux.js` doit afficher 150 niveaux, 0 erreur, tous faisables.
- Jeu : lancer `node outils/serveur.js` puis ouvrir http://localhost:8123 au format téléphone
  (par exemple 375 x 812), ou double-cliquer sur `jeu/index.html`.

## Ce qui est fait

- Les 150 niveaux de la version Unity, tous vérifiés faisables. Une couleur presque invisible sur le fond sombre
  (`#45021b`) a été remplacée par du rose (`#F8A5C8`).
- Ajouté ou corrigé par rapport à Unity : musique et sons, confettis, liquide qui s'incline en versant, vibrations
  (l'autorisation manquait), conseils aux niveaux 1 et 2, indices qui suivent une solution et préviennent si la partie
  est sans issue, double confirmation avant d'effacer la progression, « Nouveau record » seulement si c'est vraiment
  un record, nouvelle icône, textes en français.
- Indices gratuits et illimités, pas de publicité (dans Unity, la publicité n'était qu'un emplacement vide).
- Testé dans un navigateur au format téléphone : menu, liste des niveaux, parties gagnées, annulation, indices,
  sauvegarde, touche retour.

## Ce qui reste à faire

1. **Tester l'APK sur un vrai téléphone** (jamais fait) : son, vibrations, touche retour, affichage sous l'encoche.
   L'ancienne version Unity doit être désinstallée avant, car sa signature est différente.
2. **Écouter la musique et les sons** pour vérifier qu'ils sont agréables (jamais écoutés).
3. **Vérifier la marque** « Arc-en-Fiole » sur les sites de l'INPI et de l'EUIPO. Sur Google Play, le nom est libre
   (vérifié le 17/12/2026).
4. **Préparer la publication sur Google Play** :
   - créer la clé de signature (Android Studio : Build > Generate Signed App Bundle). La garder en lieu sûr,
     elle sert pour toutes les mises à jour ;
   - préparer la fiche : description, captures d'écran, icône 512 x 512, image de présentation 1024 x 500,
     règles de confidentialité (le jeu ne collecte aucune donnée) ;
   - avec un compte développeur personnel récent, Google demande un test fermé (environ 12 testeurs pendant
     14 jours) avant la publication pour tout le monde : à vérifier dans la Play Console.

## Règles importantes

- **Ne jamais envoyer sur GitHub** la clé de signature (`*.jks`, `*.keystore`) ni `android/signature.properties`.
  Ils sont déjà exclus par `.gitignore`. Le dépôt est **public**.
- Ne pas mettre l'adresse e-mail personnelle du propriétaire dans le code ni dans les commits.
- Ne rien supprimer sans demander d'abord.

## Travailler à plusieurs PC

Le code est sur https://github.com/YOUCEF-MADOUI/rainbow-tube (branche `main`).
Le propriétaire travaille sur deux PC : NITRO5 (dossier `D:\sauvegarde rainbow tubes\RainbowTubes-Sans-Unity`)
et MSI (dossier `C:\Users\MSI\rainbow-tube`).

- En commençant : `git pull`
- En finissant : `git add -A; git commit -m "Ce qui a changé"; git push`

L'ancien projet Unity reste seulement sur le PC NITRO5 (`D:\sauvegarde rainbow tubes\Rainbow Tubes`), allégé de
ses caches, et n'est pas sur GitHub. Les deux anciens APK Unity sont dans `D:\sauvegarde rainbow tubes\Anciens APK Unity`.
