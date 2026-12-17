// Vérifie tous les niveaux : node outils/test-niveaux.js
const path = require('path');
const M = require(path.join(__dirname, '../jeu/moteur.js'));
const packs = require(path.join(__dirname, '../jeu/niveaux.js'));
let n = 0, bad = 0, worst = 0, slow = 0;
const seen = new Map();
for (const p of packs) for (const l of p.levels) {
  n++;
  const b = M.fromLevel(l), count = {}, err = [];
  for (const t of b.tubes) { if (t.length > b.cap) err.push('tube trop plein'); for (const c of t) count[c] = (count[c] || 0) + 1; }
  for (const c in count) if (count[c] % b.cap) err.push(`couleur ${c} : ${count[c]} couches pour des tubes de ${b.cap}`);
  if (Object.keys(count).some(c => M.colorOf(c) >= p.palette.length)) err.push('couleur hors palette');
  if (M.solved(b)) err.push('déjà résolu');
  if (!(l.par > 0)) err.push('objectif de coups manquant (node outils/calcul-objectifs.js)');
  const t0 = process.hrtime.bigint(), r = M.solve(b, 120000), ms = Number(process.hrtime.bigint() - t0) / 1e6;
  if (r.status !== 'solved') err.push(r.status === 'limit' ? 'solution non trouvée (limite)' : 'IMPOSSIBLE');
  else {
    const c = M.clone(b);
    for (const m of r.moves) { if (M.pourAmount(c, m.from, m.to) !== m.n) err.push('coup illégal du solveur'); M.apply(c, m.from, m.to, m.n); }
    if (!M.solved(c)) err.push('solution fausse');
  }
  const k = b.tubes.slice().sort().join('|');
  if (seen.has(k)) err.push('identique au niveau ' + seen.get(k)); else seen.set(k, n);
  worst = Math.max(worst, r.explored || 0); slow = Math.max(slow, ms);
  if (err.length) { bad++; console.log(`Niveau ${n} : ${err.join(', ')}`); }
}
console.log(`${n} niveaux, ${bad} en erreur ; pire recherche ${worst} états, ${slow.toFixed(0)} ms`);
process.exit(bad ? 1 : 0);
