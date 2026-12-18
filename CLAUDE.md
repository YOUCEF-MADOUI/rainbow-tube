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
| Emplacements des publicités (AdMob, désactivés pour l'instant) | `jeu/pub.js` |
| Défi du jour (niveau tiré de la date, le même pour tous) | `jeu/defi.js` |
| Police Nunito intégrée (licence libre SIL OFL) | `jeu/polices/` |
| Icône 512 x 512 pour la fiche Google Play | `play/icone-512.png` |
| Icône | `jeu/icone.svg`, `android/app/src/main/res/` |
| Application Android (WebView qui affiche `jeu/`) | `android/` |
| Vérification des 150 niveaux | `outils/test-niveaux.js` |
| Calcul de l'objectif de coups (`par`) de chaque niveau, pour les étoiles (environ 8 minutes) | `outils/calcul-objectifs.js` |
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
- Android : compileSdk 36, targetSdk 36, minSdk 26, Java 17, plugin Android 8.9.3, Gradle 8.11.1.
  Seule autorisation : `VIBRATE`. Pas d'accès à Internet.
- Le dossier `android/` n'a pas de script `gradlew` : compiler avec Android Studio (ouvrir `android/`,
  puis Build > Build APK), ou avec un Gradle 8.9 installé.

## Vérifier après une modification

- Niveaux : `node outils/test-niveaux.js` doit afficher 150 niveaux, 0 erreur, tous faisables.
  Après avoir modifié ou ajouté des niveaux, relancer d'abord `node outils/calcul-objectifs.js`.
- Jeu : lancer `node outils/serveur.js` puis ouvrir http://localhost:8123 au format téléphone
  (par exemple 375 x 812), ou double-cliquer sur `jeu/index.html`.
- Publicités : ouvrir http://localhost:8123/?pub=test pour voir la bannière et la pub plein écran d'essai.
  Une version de test Android (APK debug) est aussi en mode essai : fausses pubs et bouton « + Fiole » visibles.
- Compiler sans ouvrir Android Studio : dans `android/`, avec `JAVA_HOME` = un Java 21 (sur MSI :
  `C:/Users/MSI/.jdks/jbr-21.0.13.1` ; le `jbr` d'Android Studio est en Java 25, trop récent pour Gradle),
  lancer `gradle assembleDebug` (Gradle 8.11.1 est dans `~/.gradle/wrapper/dists/gradle-8.11.1-all`).
- Installer sur le téléphone (débogage sans fil, téléphone sur le Wi-Fi principal en 192.168.1.x) :
  `adb connect ADRESSE:PORT` puis `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`.

## Ce qui est fait

- Les 150 niveaux de la version Unity, tous vérifiés faisables. Une couleur presque invisible sur le fond sombre
  (`#45021b`) a été remplacée par du rose (`#F8A5C8`).
- Ajouté ou corrigé par rapport à Unity : musique et sons, confettis, liquide qui s'incline en versant, vibrations
  (l'autorisation manquait), conseils aux niveaux 1 et 2, indices qui suivent une solution et préviennent si la partie
  est sans issue, double confirmation avant d'effacer la progression, « Nouveau record » seulement si c'est vraiment
  un record, nouvelle icône, textes en français.
- Indices gratuits et illimités.
- Décembre 2026, étoiles : chaque niveau a un objectif de coups (`par`, dans `jeu/niveaux.js`). 3 étoiles en
  l'atteignant, 2 jusqu'à 25 % (+2 coups) au-dessus, 1 sinon ; 2 au plus si on a pris un indice ou une fiole en
  plus. Étoiles affichées à la victoire, dans la liste des niveaux, au menu et dans les réglages.
- Décembre 2026, bouton « + Fiole » : une fiole vide en plus, une fois par niveau, contre une vidéo récompensée
  regardée jusqu'au bout. Caché tant que les pubs ne sont pas actives (sauf en mode essai).
- Décembre 2026, graphisme : vraies fioles en verre (reflets, col évasé, liquide ombré, ligne entre deux couleurs),
  étagère sous chaque rangée, bouchon de liège qui tombe sur une fiole terminée (elle ne peut plus être prise),
  ambiance « apothicaire la nuit » (lumière en haut, bouton principal ambre). Les fioles ne sont plus coupées en
  haut quand on les lève, et tiennent sur tous les écrans de 320 x 568 à 1920 x 1080 (vérifié pour les 150 niveaux).
- Décembre 2026, sons : tintement de verre, glouglou qui monte dans les aigus quand la fiole se remplit, bouchon,
  annuler, recommencer, début de niveau, page, partie bloquée, victoire scintillante, léger écho. Nombre de sons
  simultanés limité.
- Décembre 2026, emplacements de publicité (rien ne s'affiche encore) : bannière en bas de l'écran de jeu, pub plein
  écran seulement entre deux niveaux (pas avant le niveau 10, au plus une fois tous les 3 niveaux et toutes les
  3 minutes), pub récompensée prête mais pas utilisée. Réglages en haut de `jeu/pub.js`.
- Décembre 2026, suite : indice calculé par petites tranches (le jeu ne se fige plus sur les gros niveaux, message
  « Je cherche… »), option « Symboles sur les couleurs » dans les réglages (mode daltonien, 12 formes), la fiole qui
  verse passe sous l'en-tête au lieu d'être coupée, police Nunito intégrée, nouvelle icône (trois fioles sur une
  étagère), défi du jour (7 à 9 couleurs, objectif calculé, série de jours réussis d'affilée), passage à Android 36.
- Testé dans un navigateur au format téléphone : menu, liste des niveaux, parties gagnées, annulation, indices,
  sauvegarde, touche retour.

## Ce qui reste à faire

1. ~~Tester sur un vrai téléphone~~ : fait le 18/12/2026 sur un Honor (Android 15), tout fonctionne. L'ancienne
   version Unity a été désinstallée de ce téléphone.
2. Tester les étoiles et le bouton « + Fiole » sur le téléphone (installés le 18/12/2026, pas encore essayés).
3. **Vérifier la marque** « Arc-en-Fiole » sur les sites de l'INPI et de l'EUIPO. Sur Google Play, le nom est libre
   (vérifié le 17/12/2026).
4. **Préparer la publication sur Google Play** :
   - créer la clé de signature (Android Studio : Build > Generate Signed App Bundle). La garder en lieu sûr,
     elle sert pour toutes les mises à jour ;
   - préparer la fiche : description, captures d'écran, icône 512 x 512, image de présentation 1024 x 500,
     règles de confidentialité (le jeu ne collecte aucune donnée) ;
   - avec un compte développeur personnel récent, Google demande un test fermé (environ 12 testeurs pendant
     14 jours) avant la publication pour tout le monde : à vérifier dans la Play Console.

## Brancher AdMob (pas encore fait)

1. Créer un compte AdMob, l'application et les blocs d'annonces (bannière, interstitiel, éventuellement récompensé).
2. Android : ajouter la bibliothèque `com.google.android.gms:play-services-ads` et l'autorisation `INTERNET`, mettre
   l'identifiant de l'application AdMob dans `AndroidManifest.xml`, demander le consentement (bibliothèque UMP,
   obligatoire en Europe).
3. `MainActivity.java` : placer la bannière SOUS la WebView (un LinearLayout vertical), et ajouter au pont
   `pubBanniere(boolean)`, `pubInterstitielle()` et `pubRecompense()`. Quand une pub plein écran se ferme ou ne se
   charge pas, appeler `web.evaluateJavascript("pubFermee(true)", null)` (false pour une récompensée non regardée).
4. Mettre `active: true` dans `jeu/pub.js`.
5. Play Console : déclarer « Contient des annonces » et mettre à jour la section Sécurité des données.
   Utiliser les identifiants de test d'AdMob pendant les essais (cliquer sur ses propres pubs est interdit).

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
