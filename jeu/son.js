/* Tous les sons sont synthétisés : aucun fichier audio à embarquer. */
const Son = (() => {
  'use strict';
  let ctx, sfx, zik, minuteur, pas = 0, prochain = 0;
  const reglage = { musique: true, sons: true };

  function ouvrir() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return false;
      ctx = new C();
      sfx = ctx.createGain(); sfx.gain.value = .5; sfx.connect(ctx.destination);
      zik = ctx.createGain(); zik.gain.value = .16; zik.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return true;
  }
  function note(sortie, f, t, duree, vol, type = 'sine', fFin) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (fFin) o.frequency.exponentialRampToValueAtTime(fFin, t + duree);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, duree / 4));
    g.gain.exponentialRampToValueAtTime(.0001, t + duree);
    o.connect(g).connect(sortie); o.start(t); o.stop(t + duree + .02);
  }
  const bruitages = {
    clic: t => note(sfx, 520, t, .07, .25, 'triangle'),
    choix: t => note(sfx, 440, t, .12, .35, 'sine', 660),
    refus: t => { note(sfx, 190, t, .1, .35, 'triangle'); note(sfx, 150, t + .09, .14, .35, 'triangle'); },
    verse: (t, n) => { for (let i = 0; i < 2 + n * 2; i++) note(sfx, 300 + i * 45 + Math.random() * 70, t + .2 + i * .055, .08, .22, 'sine', 520 + i * 60); },
    plein: t => [659, 988].forEach((f, i) => note(sfx, f, t + i * .08, .28, .28)),
    indice: t => [880, 1175].forEach((f, i) => note(sfx, f, t + i * .1, .25, .22)),
    victoire: t => [523, 659, 784, 1047, 1319].forEach((f, i) => note(sfx, f, t + i * .11, .5, .32, 'triangle'))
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
    jouer(nom, arg) { if (reglage.sons && ctx) { ouvrir(); bruitages[nom](ctx.currentTime + .005, arg); } }
  };
})();
