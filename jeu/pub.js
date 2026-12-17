/* Emplacements des publicités (AdMob). Rien ne s'affiche tant que REGLAGES.active est faux.
   Pour voir les emplacements dans un navigateur : ouvrir index.html?pub=test

   Côté Android, il faudra fournir dans window.Android (voir CLAUDE.md) :
     pubBanniere(boolean)   montre ou cache la bannière, placée SOUS le jeu (la page rétrécit d'autant)
     pubInterstitielle()    montre une pub plein écran, puis appelle window.pubFermee() quand elle est fermée
                            ou si elle n'a pas pu se charger
     pubRecompense()        pub récompensée, puis window.pubFermee(true si elle a été regardée jusqu'au bout) */
const Pub = (() => {
  'use strict';
  const REGLAGES = {
    active: false,          // passer à true quand AdMob sera branché dans l'application Android
    banniere: true,         // bannière en bas de l'écran de jeu, jamais sur le plateau
    interstitielle: true,   // pub plein écran, seulement entre deux niveaux
    premierNiveau: 10,      // aucune pub plein écran avant d'avoir fini ce niveau : le joueur découvre le jeu
    tousLesNiveaux: 3,      // au plus une pub plein écran tous les 3 niveaux gagnés
    delaiMinimum: 180       // et au moins 3 minutes (en secondes) entre deux pubs plein écran
  };
  const natif = window.Android || null;
  // Mode essai : index.html?pub=test dans un navigateur, ou une version de test (debug) de l'application Android.
  const test = /[?&]pub=test\b/.test(location.search) || !!(natif && typeof natif.modeEssai === 'function' && natif.modeEssai());
  const actif = test || (REGLAGES.active && !!natif && typeof natif.pubBanniere === 'function');
  let gagnes = 0, derniere = -Infinity, visible = false, enCours = null;

  // Le jeu natif appelle cette fonction quand une pub plein écran se ferme.
  window.pubFermee = ok => { const f = enCours; enCours = null; if (f) f(ok !== false); };

  function attendreFermeture(lancer) {
    return new Promise(fin => {
      const garde = setTimeout(() => window.pubFermee(false), 45000);   // au cas où Android ne répond jamais
      enCours = ok => { clearTimeout(garde); fin(ok); };
      lancer();
    });
  }

  /** Imitation d'une pub plein écran, pour le mode essai. */
  function fausse(titre, passable) {
    const voile = document.getElementById('pub-plein'), b = document.getElementById('pub-fermer'), passer = document.getElementById('pub-passer');
    passer.hidden = !passable;
    document.getElementById('pub-titre').textContent = titre;
    voile.hidden = false; b.disabled = true;
    let reste = 3; b.textContent = `Fermer dans ${reste}`;
    const t = setInterval(() => {
      if (--reste > 0) { b.textContent = `Fermer dans ${reste}`; return; }
      clearInterval(t); b.disabled = false; b.textContent = 'Fermer';
    }, 1000);
    return attendreFermeture(() => {
      b.onclick = () => { clearInterval(t); voile.hidden = true; window.pubFermee(true); };
      passer.onclick = () => { clearInterval(t); voile.hidden = true; window.pubFermee(false); };
    });
  }

  return {
    /** Montre la bannière sur l'écran de jeu, la cache ailleurs. */
    banniere(oui) {
      if (!actif || !REGLAGES.banniere || visible === !!oui) return;
      visible = !!oui;
      if (test) document.getElementById('pub-banniere').hidden = !visible;
      else natif.pubBanniere(visible);
    },
    niveauGagne() { gagnes++; },
    /** Vrai si une pub récompensée peut être proposée (AdMob branché, ou mode essai). */
    recompenseDisponible() { return actif; },
    /** Entre deux niveaux : montre parfois une pub plein écran. Se termine quand elle est fermée. */
    entreNiveaux(niveauFini) {
      if (!actif || !REGLAGES.interstitielle || niveauFini < REGLAGES.premierNiveau || gagnes < REGLAGES.tousLesNiveaux
        || (performance.now() - derniere) / 1000 < REGLAGES.delaiMinimum) return Promise.resolve();
      gagnes = 0; derniere = performance.now();
      return test ? fausse('Publicité plein écran') : attendreFermeture(() => natif.pubInterstitielle());
    },
    /** Pub récompensée (bouton « + Fiole »). Renvoie true si elle a été regardée jusqu'au bout. */
    recompense() {
      if (!actif) return Promise.resolve(false);
      return test ? fausse('Vidéo récompensée', true) : attendreFermeture(() => natif.pubRecompense());
    }
  };
})();
