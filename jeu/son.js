/* Tous les sons sont synthétisés : aucun fichier audio à embarquer.
   Thème : du verre et du liquide. On tape sur une fiole, le liquide glougloute (plus aigu à mesure que la fiole
   se remplit, comme une vraie bouteille), un bouchon de liège claque quand une fiole est finie. */
const Son = (() => {
  'use strict';
  let ctx, sfx, zik, echo, bruit, minuteur, pas = 0, prochain = 0, voix = 0;
  const reglage = { musique: true, sons: true }, MAX_VOIX = 40;

  function ouvrir() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return false;
      ctx = new C();
      // Un écho discret donne de l'espace (une pièce, pas un studio).
      echo = ctx.createDelay(1); echo.delayTime.value = .23;
      const retour = ctx.createGain(); retour.gain.value = .28;
      const filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 2400;
      const humide = ctx.createGain(); humide.gain.value = .22;
      echo.connect(filtre).connect(retour).connect(echo); filtre.connect(humide).connect(ctx.destination);
      sfx = ctx.createGain(); sfx.gain.value = .5; sfx.connect(ctx.destination); sfx.connect(echo);
      zik = ctx.createGain(); zik.gain.value = .16; zik.connect(ctx.destination); zik.connect(echo);
      // Une seconde de bruit blanc, réutilisée pour le liquide, le liège et les souffles.
      bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return true;
  }
  /** Une note : enveloppe rapide, se libère seule. Les sons secondaires sont abandonnés s'il y a trop de voix. */
  function note(sortie, f, t, duree, vol, type = 'sine', fFin, secondaire) {
    if (secondaire && voix > MAX_VOIX) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (fFin) o.frequency.exponentialRampToValueAtTime(fFin, t + duree);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.015, duree / 4));
    g.gain.exponentialRampToValueAtTime(.0001, t + duree);
    o.connect(g).connect(sortie); o.start(t); o.stop(t + duree + .02);
    voix++; o.onended = () => { voix--; o.disconnect(); g.disconnect(); };
  }
  /** Bruit filtré (souffle, éclaboussure, liège). */
  function souffle(t, duree, vol, type, f, fFin, q = 1) {
    if (voix > MAX_VOIX) return;
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = bruit; s.loop = true;
    b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
    if (fFin) b.frequency.exponentialRampToValueAtTime(fFin, t + duree);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, duree / 3));
    g.gain.exponentialRampToValueAtTime(.0001, t + duree);
    s.connect(b).connect(g).connect(sfx); s.start(t, Math.random() * .5); s.stop(t + duree + .02);
    voix++; s.onended = () => { voix--; s.disconnect(); b.disconnect(); g.disconnect(); };
  }
  /** Tintement de verre : deux partiels non harmoniques, comme un verre qu'on effleure. */
  function verre(t, f, vol, duree = .35) {
    note(sfx, f, t, duree, vol); note(sfx, f * 2.76, t, duree * .55, vol * .35, 'sine', 0, true);
  }
  /** Bulle : son qui monte très vite, base du glouglou. */
  const bulle = (t, f, vol) => note(sfx, f, t, .06, vol, 'sine', f * 2.2, true);

  const bruitages = {
    clic: t => note(sfx, 620, t, .05, .2, 'triangle'),
    page: t => souffle(t, .12, .16, 'bandpass', 2800, 1400, 1.2),
    choix: t => verre(t, 1320, .22),
    refus: t => { note(sfx, 200, t, .09, .3, 'triangle'); note(sfx, 160, t + .08, .13, .3, 'triangle'); },
    // Toucher une fiole bouchée : un « toc » mat sur le liège.
    bouche: t => { note(sfx, 330, t, .07, .3, 'sine', 180); souffle(t, .05, .12, 'bandpass', 900); },
    // Glouglou : quelques bulles, de plus en plus aiguës à mesure que la fiole se remplit.
    verse: (t, a = {}) => {
      const n = a.n || 1, cap = a.cap || 4, avant = a.avant || 0, debut = t + .2, duree = .13 + .11 * n;
      souffle(debut, duree + .08, .09, 'bandpass', 500 + 900 * avant / cap, 500 + 900 * (avant + n) / cap, 2.5);
      const nb = 3 + n * 3;
      for (let i = 0; i < nb; i++) {
        const k = i / nb, plein = (avant + n * k) / cap;
        bulle(debut + k * duree + Math.random() * .02, 260 + plein * 420 + Math.random() * 90, .16 + Math.random() * .08);
      }
    },
    // Bouchon qui s'enfonce : claquement du liège, puis la fiole qui tinte.
    bouchon: t => {
      souffle(t + .22, .05, .4, 'bandpass', 1800, 700, 1.5);
      note(sfx, 520, t + .22, .09, .38, 'sine', 210);
      verre(t + .27, 1568, .13, .5);
    },
    // Une étoile qui s'allume : trois notes de plus en plus aiguës.
    etoile: (t, k = 0) => { verre(t, [1319, 1568, 2093][k] || 2093, .2, .7); note(sfx, [659, 784, 1047][k] || 1047, t, .4, .12, 'triangle'); },
    // Fiole en plus : elle glisse sur l'étagère et tinte.
    fiole: t => { souffle(t, .25, .12, 'bandpass', 700, 2200, 1.3); verre(t + .22, 1175, .18, .6); },
    indice: t => [1175, 1568, 2093].forEach((f, i) => verre(t + i * .07, f, .12, .4)),
    annuler: t => { souffle(t, .2, .14, 'bandpass', 1600, 500, 1.4); note(sfx, 700, t, .16, .12, 'sine', 420); },
    recommencer: t => { souffle(t, .3, .14, 'bandpass', 500, 1800, 1.2); [523, 659].forEach((f, i) => note(sfx, f, t + .12 + i * .06, .14, .12, 'triangle')); },
    debut: t => { verre(t + .05, 1047, .1, .5); verre(t + .17, 1568, .08, .6); },
    bloque: t => [392, 330, 262].forEach((f, i) => note(sfx, f, t + i * .14, .3, .22, 'triangle')),
    victoire: t => {
      [523, 659, 784, 1047, 1319].forEach((f, i) => note(sfx, f, t + i * .1, .5, .28, 'triangle'));
      for (let i = 0; i < 9; i++) verre(t + .45 + i * .06 + Math.random() * .03, 1800 + Math.random() * 1600, .05, .4);
    }
  };

  // Boucle douce : quatre accords, arpège légèrement varié à chaque tour.
  const accords = [[131, 262, 330, 392, 494], [110, 220, 262, 330, 392], [87, 175, 262, 349, 440], [98, 196, 294, 392, 440]];
  function musique() {
    if (!ctx || ctx.state !== 'running') return;
    if (prochain < ctx.currentTime) prochain = ctx.currentTime + .05;
    while (prochain < ctx.currentTime + .6) {
      const a = accords[(pas >> 3) % 4], k = pas % 8;
      if (k === 0) note(zik, a[0], prochain, 2.8, .7);
      if (k !== 7) note(zik, a[1 + (k * 3 + (pas >> 5)) % 4] * (k === 4 ? 2 : 1), prochain, .9, .3, 'triangle');
      if (k === 2 && (pas >> 3) % 2) note(zik, a[4] * 2, prochain + .18, 1.4, .12);   // petite lueur aiguë, un tour sur deux
      prochain += .36; pas++;
    }
  }
  function appliquer() {
    clearInterval(minuteur);
    if (ctx) zik.gain.setTargetAtTime(reglage.musique ? .16 : 0, ctx.currentTime, .1);
    if (reglage.musique && ctx && !document.hidden) minuteur = setInterval(musique, 200);
  }
  // Les navigateurs n'autorisent le son qu'après un premier geste.
  addEventListener('pointerup', () => { const neuf = !ctx; if (ouvrir() && neuf) appliquer(); }, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
    appliquer();
  });
  return {
    regler(m, s) { reglage.musique = m; reglage.sons = s; appliquer(); },
    jouer(nom, arg) {
      if (!reglage.sons || !ctx || !bruitages[nom]) return;
      ouvrir(); bruitages[nom](ctx.currentTime + .005, arg);
    }
  };
})();
