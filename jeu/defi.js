/* Défi du jour : un niveau nouveau chaque jour, le même pour tous les joueurs ce jour-là.
   Il est tiré au hasard à partir de la date, puis le solveur vérifie qu'il a une solution et en déduit l'objectif. */
const Defi = (() => {
  'use strict';
  const PALETTE = ['#FF4F5B', '#3DA9FC', '#FFC23C', '#46D18A', '#A96BFA', '#FF8340', '#22C7CA', '#F566B4', '#8C97A8', '#9BCC3D', '#6B59CC', '#D9A66E'];

  /** Générateur pseudo-aléatoire reproductible (mulberry32). */
  function hasard(graine) {
    return () => {
      graine = graine + 0x6D2B79F5 | 0;
      let t = Math.imul(graine ^ graine >>> 15, 1 | graine);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function melanger(liste, r) {
    for (let i = liste.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [liste[i], liste[j]] = [liste[j], liste[i]]; }
    return liste;
  }
  /** Date locale au format AAAA-MM-JJ, éventuellement décalée de quelques jours. */
  function jour(decalage = 0) {
    const d = new Date(); d.setDate(d.getDate() + decalage);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  /** « 18 décembre » à partir de AAAA-MM-JJ. */
  function enClair(j) {
    const [a, m, d] = j.split('-').map(Number);
    return new Date(a, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  }

  /** Construit le défi d'un jour. Asynchrone : la vérification par le solveur ne fige pas l'écran. */
  async function du(j) {
    const graine = [...j].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
    for (let essai = 0; essai < 40; essai++) {
      const r = hasard(graine + essai * 7919);
      const couleurs = 7 + Math.floor(r() * 3);          // 7 à 9 couleurs, fioles de 4, deux fioles vides
      const couches = [];
      for (let c = 0; c < couleurs; c++) for (let k = 0; k < 4; k++) couches.push(c);
      melanger(couches, r);
      const tubes = [];
      for (let t = 0; t < couleurs; t++) tubes.push(couches.slice(t * 4, t * 4 + 4).join(','));
      tubes.push('', '');
      const niveau = { capacity: 4, tubes, palette: melanger(PALETTE.slice(), r) };
      const b = Moteur.fromLevel(niveau);
      if (b.tubes.some(t => t && Moteur.run(t) >= 3)) continue;          // pas de fiole presque finie au départ
      // Objectif : la plus courte de quelques solutions trouvées par le solveur.
      let par = Infinity;
      for (let k = 0; k < 12; k++) {
        const s = await Moteur.solveAsync(b, 150000, 10, k ? 60 : 0, r);
        if (s.status === 'solved') par = Math.min(par, s.moves.length);
        else if (!k) break;                                              // pas de solution : on tire un autre niveau
      }
      if (par < Infinity) return { ...niveau, par };
    }
    return null;
  }

  return { jour, enClair, du };
})();
