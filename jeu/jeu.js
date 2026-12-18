/* Écrans, progression et déroulement d'une partie. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const natif = window.Android || null;       // pont facultatif fourni par l'application Android
  const VERSION = '1.1.0', CLE = 'rainbow-tubes', PAR_PAGE = 30, MAX_ANNULER = 50;
  const niveaux = NIVEAUX.flatMap(p => p.levels.map(l => ({ ...l, palette: p.palette })));
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  // ------------------------------------------------------------ sauvegarde
  const vierge = () => ({ version: 2, lastPlayedLevel: 0, unlockedLevels: 1, best: {}, etoiles: {}, defi: null, serie: 0, serieMax: 0, totalMoves: 0, totalUndos: 0, totalHints: 0,
    musicEnabled: true, soundEnabled: true, vibrationEnabled: true, symboles: false });
  let data = vierge();
  try {
    const lu = JSON.parse((natif ? natif.lire() : localStorage.getItem(CLE)) || 'null');
    if (lu && typeof lu === 'object') data = { ...data, ...lu };
  } catch (e) { console.warn('Sauvegarde illisible, on repart de zéro', e); }
  data.unlockedLevels = Math.max(1, Math.min(niveaux.length, data.unlockedLevels | 0));
  data.lastPlayedLevel = Math.max(0, Math.min(data.unlockedLevels - 1, data.lastPlayedLevel | 0));
  function sauver() {
    const s = JSON.stringify(data);
    try { if (natif) natif.ecrire(s); else localStorage.setItem(CLE, s); } catch (e) { console.warn('Sauvegarde impossible', e); }
  }
  function vibrer(ms) {
    if (!data.vibrationEnabled) return;
    if (natif) natif.vibrer(ms); else if (navigator.vibrate) navigator.vibrate(ms);
  }
  const nbFinis = () => Object.keys(data.best).length;
  // Un niveau fini avant l'arrivée des étoiles en compte une (comme dans la liste des niveaux).
  const nbEtoiles = () => Object.keys(data.best).reduce((a, i) => a + (data.etoiles[i] || 1), 0);
  /** 3 étoiles en atteignant l'objectif, 2 un peu au-dessus, 1 sinon. Avec une aide (indice ou fiole en plus) : 2 au plus. */
  const etoilesPour = (n, par, aide) => Math.min(aide ? 2 : 3, n <= par ? 3 : n <= Math.ceil(par * 1.25) + 2 ? 2 : 1);
  /** Jours de suite où le défi a été réussi ; la série tient encore si le dernier défi réussi date d'hier. */
  const serieActuelle = () => data.defi && (data.defi.jour === Defi.jour() || data.defi.jour === Defi.jour(-1)) ? data.serie : 0;
  const dessinEtoiles = n => [0, 1, 2].map(k => `<i class="${k < n ? 'on' : ''}">★</i>`).join('');

  // ------------------------------------------------------------ navigation
  let ecran = 'menu', page = 0;
  function montrer(id) {
    for (const e of ['menu', 'niveaux', 'partie']) $(e).hidden = e !== id;
    $('victoire').hidden = true; ecran = id;
    Pub.banniere(id === 'partie');
    if (id === 'menu') {
      $('b-jouer').textContent = nbFinis() ? 'Continuer' : 'Jouer';
      $('progres').textContent = `Niveau ${data.lastPlayedLevel + 1} sur ${niveaux.length}, ${pluriel(nbEtoiles(), 'étoile')} sur ${niveaux.length * 3}`;
      const fait = data.defi && data.defi.jour === Defi.jour(), serie = serieActuelle();
      $('b-defi').classList.toggle('fait', !!fait);
      $('defi-etat').textContent = fait ? `Réussi, ${'★'.repeat(data.defi.etoiles)}${serie > 1 ? `, ${serie} jours de suite` : ''}`
        : serie ? `${pluriel(serie, 'jour')} de suite, continue !` : 'Un nouveau niveau chaque jour';
    }
    if (id === 'niveaux') { page = Math.floor(data.lastPlayedLevel / PAR_PAGE); grille(); }
  }
  function grille() {
    const pages = Math.ceil(niveaux.length / PAR_PAGE);
    $('grille').replaceChildren(...niveaux.slice(page * PAR_PAGE, (page + 1) * PAR_PAGE).map((_, k) => {
      const i = page * PAR_PAGE + k, b = document.createElement('button'), ouvert = i < data.unlockedLevels;
      b.disabled = !ouvert;
      if (ouvert) b.textContent = i + 1;
      else { b.innerHTML = '<svg><use href="#i-cadenas"/></svg>'; b.setAttribute('aria-label', `Niveau ${i + 1} verrouillé`); }
      if (data.best[i]) {
        b.className = 'fait';
        const s = document.createElement('small'); s.innerHTML = dessinEtoiles(data.etoiles[i] || 1);
        s.setAttribute('aria-label', pluriel(data.etoiles[i] || 1, 'étoile')); b.append(s);
      }
      if (i === data.lastPlayedLevel) b.classList.add('encours');
      b.onclick = () => { Son.jouer('clic'); lancer(i); };
      return b;
    }));
    $('page').textContent = `${page + 1} / ${pages}`;
    $('b-prec').disabled = page === 0; $('b-suiv').disabled = page >= pages - 1;
  }

  // ------------------------------------------------------------ partie
  let index = 0, courant = null, defi = null, board, coups, historique, choisi, fini, solution, partie = 0, bonus = false, aide = false;
  const vue = new Plateau($('plateau'), toucher);
  vue.symboles = data.symboles;

  function message(txt, alerte) { $('message').textContent = txt || ''; $('message').classList.toggle('alerte', !!alerte); }
  function rafraichir() {
    $('t-coups').textContent = `${pluriel(coups, 'coup')}, objectif ${courant.par}`;
    $('b-annuler').disabled = !historique.length || fini;
    $('b-indice').disabled = fini || calcul;
    $('b-fiole').disabled = fini || bonus;
  }
  /** Lance le niveau i, ou le défi du jour si on donne aussi le défi (i est alors ignoré). */
  function lancer(i, d = null) {
    partie++;
    defi = d; courant = d || niveaux[i];
    if (!d) index = i;
    board = Moteur.fromLevel(courant);
    coups = 0; historique = []; choisi = -1; fini = false; solution = null; bonus = false; aide = false;
    $('b-fiole').hidden = !Pub.recompenseDisponible();
    if (!d) { data.lastPlayedLevel = i; sauver(); }
    montrer('partie');
    $('t-niveau').textContent = d ? `Défi du ${Defi.enClair(d.jour)}` : `Niveau ${i + 1}`;
    vue.charger(board, courant.palette);
    message(d ? '' : i === 0 ? 'Touche un tube, puis celui où verser.' : i === 1 ? 'On ne verse que sur la même couleur, ou dans un tube vide.' : '');
    rafraichir();
    Son.jouer('debut');
  }
  function deselect() { if (choisi >= 0) vue.choisir(choisi, false); choisi = -1; }
  function select(i) { choisi = i; vue.choisir(i, true); Son.jouer('choix'); vibrer(12); }

  // Une fiole terminée est bouchée : on ne peut plus la prendre (ce ne serait jamais utile).
  const bouchee = i => Moteur.complete(board.tubes[i], board.cap);
  function toucher(i) {
    if (fini || vue.tubes[i].pris) return;
    if (choisi < 0) {
      if (bouchee(i)) { vue.secouer(i); Son.jouer('bouche'); vibrer(20); }
      else if (board.tubes[i]) select(i); else refuser(i);
    } else if (choisi === i) { deselect(); Son.jouer('clic'); }
    else {
      const n = Moteur.pourAmount(board, choisi, i);
      if (n) verser(choisi, i, n);
      else if (board.tubes[i] && !bouchee(i)) { deselect(); select(i); }
      else refuser(i);
    }
  }
  function refuser(i) { vue.secouer(i); Son.jouer('refus'); vibrer(60); }

  async function verser(from, to, n) {
    const id = partie;
    choisi = -1;
    historique.push(Moteur.apply(board, from, to, n)); if (historique.length > MAX_ANNULER) historique.shift();
    coups++; data.totalMoves++;
    // L'indice suit la même solution tant que le joueur la respecte, pour ne jamais tourner en rond.
    if (solution && solution[0] && solution[0].from === from && solution[0].to === to) solution.shift(); else solution = null;
    if (Moteur.solved(board)) fini = true;
    message(''); rafraichir(); sauver();
    Son.jouer('verse', { n, avant: board.tubes[to].length - n, cap: board.cap }); vibrer(25);

    const r = await vue.verser(from, to, n);
    if (id !== partie) return;
    if (r.plein && Moteur.uniform(board.tubes[to])) { vue.boucher(to); Son.jouer('bouchon'); vibrer(18); }
    if (fini) { await r.retour; if (id === partie) gagner(id); }
    else if (Moteur.stuck(board)) { message('Plus aucun coup utile. Annule ou recommence.', true); Son.jouer('bloque'); vibrer(60); }
  }
  async function gagner(id) {
    const par = courant.par, etoiles = etoilesPour(coups, par, aide);
    let ancien, record, dernier = true;
    if (defi) {
      // Défi du jour : un seul résultat par jour (le meilleur), et une série de jours réussis d'affilée.
      const avant = data.defi && data.defi.jour === defi.jour ? data.defi : null;
      ancien = avant && avant.coups; record = !avant || coups < avant.coups;
      if (!avant) { data.serie = serieActuelle() + 1; data.serieMax = Math.max(data.serieMax, data.serie); }
      data.defi = { jour: defi.jour, coups: record ? coups : avant.coups, etoiles: Math.max(etoiles, avant ? avant.etoiles : 0) };
    } else {
      ancien = data.best[index]; record = !ancien || coups < ancien;
      if (record) data.best[index] = coups;
      data.etoiles[index] = Math.max(data.etoiles[index] || 0, etoiles);
      Pub.niveauGagne();
      dernier = index + 1 >= niveaux.length;
      if (!dernier) { data.unlockedLevels = Math.max(data.unlockedLevels, index + 2); data.lastPlayedLevel = index + 1; }
    }
    sauver();
    Son.jouer('victoire'); vibrer(45);
    await new Promise(f => setTimeout(f, 380));       // laisse tomber le dernier bouchon
    if (id !== partie) return;
    await Promise.all(vue.tubes.map((_, i) => vue.rebond(i, i * 45)));
    if (id !== partie) return;
    $('v-titre').textContent = defi ? (ancien && record ? 'Nouveau record !' : 'Défi réussi !')
      : dernier && nbFinis() === niveaux.length ? 'Jeu terminé !' : ancien && record ? 'Nouveau record !' : 'Bravo !';
    $('v-niveau').textContent = defi ? `Défi du ${Defi.enClair(defi.jour)}${data.serie > 1 ? `, ${data.serie} jours de suite` : ''}` : `Niveau ${index + 1} terminé`;
    $('v-coups').textContent = pluriel(coups, 'coup');
    $('v-record').textContent = ancien ? `Record : ${pluriel(defi ? data.defi.coups : data.best[index], 'coup')}` : defi ? 'Reviens demain pour un nouveau défi.' : '';
    $('v-conseil').textContent = etoiles === 3 ? '' : aide && coups <= par ? 'Sans indice ni fiole en plus, ce serait 3 étoiles.'
      : `3 étoiles en ${pluriel(par, 'coup')} ou moins.`;
    const v = $('v-etoiles'); v.innerHTML = dessinEtoiles(0); v.setAttribute('aria-label', pluriel(etoiles, 'étoile'));
    $('b-suivant').hidden = dernier;      // toujours caché pour un défi
    $('victoire').hidden = false;
    confettis();
    // Les étoiles s'allument une à une.
    for (let k = 0; k < etoiles; k++) {
      await new Promise(f => setTimeout(f, k ? 260 : 320));
      if (id !== partie || $('victoire').hidden) return;
      v.children[k].className = 'on'; Son.jouer('etoile', k); vibrer(15);
    }
  }
  function annuler() {
    if (!historique.length || fini) return;
    partie++;                                   // invalide la suite d'une animation en cours
    Moteur.revert(board, historique.pop());
    coups--; data.totalUndos++; choisi = -1; solution = null;
    vue.synchro(board); message(''); rafraichir(); sauver();
    Son.jouer('annuler'); vibrer(12);
  }
  let calcul = false;
  async function indice() {
    if (fini || calcul || vue.tubes.some(t => t.pris)) return;
    deselect();
    if (!solution || !solution.length) {
      // Le calcul se fait par petites tranches : l'écran ne se fige jamais, même sur un téléphone lent.
      const id0 = partie, nb0 = coups, b0 = board;
      calcul = true; $('b-indice').disabled = true;
      const patience = setTimeout(() => message('Je cherche…'), 250);
      const r = await Moteur.solveAsync(board, 120000);
      clearTimeout(patience); calcul = false; rafraichir();
      if (id0 !== partie || nb0 !== coups || b0 !== board) return;     // le joueur a joué entre-temps
      message('');
      if (r.status === 'unsolvable') { message('Cette position est sans issue. Annule quelques coups.', true); Son.jouer('refus'); return; }
      solution = r.status === 'solved' ? r.moves : Moteur.usefulMoves(board).slice(0, 1);
    }
    const m = solution[0]; if (!m) return;
    const id = partie, nb = coups;
    data.totalHints++; aide = true; sauver(); Son.jouer('indice');
    message('Verse le premier tube dans le second.');
    for (const i of [m.from, m.to]) {
      await vue.choisir(i, true); await new Promise(f => setTimeout(f, 330));
      if (id !== partie || nb !== coups) return;
      if (choisi !== i) vue.choisir(i, false);
    }
  }

  /** Une fiole vide en plus, une fois par niveau, contre une vidéo regardée jusqu'au bout. */
  async function fioleEnPlus() {
    if (fini || bonus || vue.tubes.some(t => t.pris)) return;
    deselect();
    const b = board;
    $('b-fiole').disabled = true;
    const ok = await Pub.recompense();
    if (b !== board || fini) return;                      // le joueur a changé de niveau pendant la vidéo
    if (!ok) { message('Pas de fiole cette fois : vidéo non terminée ou indisponible.', true); rafraichir(); return; }
    partie++;                                             // invalide un indice en cours d'affichage
    bonus = aide = true; solution = null;
    board.tubes.push(''); vue.ajouter();
    message('Une fiole vide est arrivée sur l\'étagère.'); Son.jouer('fiole'); vibrer(20); rafraichir();
  }

  // ------------------------------------------------------------ confettis
  function confettis() {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const c = $('confettis'), g = c.getContext('2d'), W = c.width = c.clientWidth, H = c.height = c.clientHeight, pal = courant.palette;
    const p = Array.from({ length: 90 }, (_, i) => ({ x: W / 2, y: H * .35, vx: (Math.random() - .5) * W * 1.5, vy: -Math.random() * H * .9, r: Math.random() * 6, c: pal[i % 8], t: 5 + Math.random() * 6 }));
    let t0 = 0, avant = 0;
    requestAnimationFrame(function pas(t) {
      t0 = t0 || t; const dt = Math.min(.04, (t - (avant || t)) / 1000); avant = t;
      g.clearRect(0, 0, W, H);
      if (t - t0 > 2600 || $('victoire').hidden) return;
      g.globalAlpha = Math.min(1, (2600 - (t - t0)) / 600);
      for (const q of p) {
        q.vy += H * 1.3 * dt; q.vx *= 1 - dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += dt * 6;
        g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = q.c; g.fillRect(-q.t / 2, -q.t / 4, q.t, q.t / 2); g.restore();
      }
      requestAnimationFrame(pas);
    });
  }

  // ------------------------------------------------------------ réglages
  let confirmer = false;
  function reglages() {
    confirmer = false; $('b-effacer').textContent = 'Effacer ma progression';
    document.querySelectorAll('[data-reglage]').forEach(b => b.setAttribute('aria-checked', data[b.dataset.reglage]));
    $('stats').innerHTML = [['Niveaux terminés', nbFinis()], ['Étoiles', `${nbEtoiles()} sur ${niveaux.length * 3}`], ['Meilleure série de défis', pluriel(data.serieMax, 'jour')], ['Coups joués', data.totalMoves], ['Annulations', data.totalUndos], ['Indices', data.totalHints], ['Version', VERSION]]
      .map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('');
    $('reglages').hidden = false;
  }
  document.querySelectorAll('[data-reglage]').forEach(b => b.onclick = () => {
    const k = b.dataset.reglage; data[k] = !data[k]; b.setAttribute('aria-checked', data[k]); sauver();
    Son.regler(data.musicEnabled, data.soundEnabled); Son.jouer('clic');
    if (k === 'vibrationEnabled') vibrer(25);
    if (k === 'symboles') { vue.symboles = data.symboles; vue.dessiner(); }
  });
  $('b-effacer').onclick = () => {
    if (!confirmer) { confirmer = true; $('b-effacer').textContent = 'Toucher encore pour tout effacer'; return; }
    const { musicEnabled, soundEnabled, vibrationEnabled, symboles } = data;
    data = { ...vierge(), musicEnabled, soundEnabled, vibrationEnabled, symboles };
    partie++; sauver(); $('reglages').hidden = true; montrer('menu');
  };

  // ------------------------------------------------------------ boutons
  const clic = (id, f) => { $(id).onclick = () => { Son.jouer('clic'); f(); }; };
  const menu = () => { partie++; montrer('menu'); };
  clic('b-jouer', () => lancer(data.lastPlayedLevel));
  clic('b-niveaux', () => montrer('niveaux'));
  clic('b-reglages', reglages); clic('b-reglages2', reglages);
  clic('b-fermer', () => { $('reglages').hidden = true; });
  $('b-prec').onclick = () => { Son.jouer('page'); page--; grille(); };
  $('b-suiv').onclick = () => { Son.jouer('page'); page++; grille(); };
  $('b-recommencer').onclick = () => { Son.jouer('recommencer'); lancer(index, defi); };
  clic('b-rejouer', () => lancer(index, defi));
  // Défi du jour : préparé à l'ouverture du jeu (quelques millisecondes), puis à chaque changement de jour.
  let defiPret = null;
  const preparerDefi = () => {
    const j = Defi.jour();
    if (!defiPret || defiPret.jour !== j) defiPret = Defi.du(j).then(n => n && { ...n, jour: j });
    return defiPret;
  };
  clic('b-defi', async () => {
    const d = await preparerDefi();
    if (d && ecran === 'menu') lancer(0, d); else if (!d) $('defi-etat').textContent = 'Défi indisponible aujourd\'hui';
  });
  // Seul moment où une publicité plein écran peut passer : entre deux niveaux, jamais pendant une partie.
  let attente = false;
  clic('b-suivant', async () => {
    if (attente) return;
    attente = true; $('victoire').hidden = true;
    try { await Pub.entreNiveaux(index + 1); } finally { attente = false; }
    lancer(index + 1);
  });
  $('b-annuler').onclick = annuler; $('b-indice').onclick = indice;
  $('b-fiole').onclick = () => { Son.jouer('clic'); fioleEnPlus(); };
  document.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => { Son.jouer('clic'); menu(); });

  /** Touche retour d'Android. Renvoie false quand l'application peut se fermer. */
  window.retour = () => {
    if (!$('reglages').hidden) { $('reglages').hidden = true; return true; }
    if (ecran !== 'menu') { menu(); return true; }
    return false;
  };
  addEventListener('keydown', e => { if (e.key === 'Escape') window.retour(); });

  $('arc').innerHTML = [...'ARC-EN-'].map((l, i) => `<span style="color:${['#FF6570', '#FF9A5C', '#FFC23C', '#46D18A', '#22C7CA', '#3DA9FC', '#B583FF'][i]}">${l}</span>`).join('');
  Son.regler(data.musicEnabled, data.soundEnabled);
  montrer('menu');
  preparerDefi();
})();
