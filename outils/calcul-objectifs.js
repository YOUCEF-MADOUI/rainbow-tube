// Calcule l'objectif de coups (« par ») de chaque niveau et l'écrit dans jeu/niveaux.js.
//   node outils/calcul-objectifs.js
// L'objectif est la plus courte solution trouvée en relançant le solveur plusieurs fois avec un ordre de coups
// un peu mélangé. Ce n'est pas forcément le minimum absolu, mais c'est toujours une solution réelle : 3 étoiles
// restent donc toujours possibles.
const fs = require('fs'), path = require('path');
const M = require(path.join(__dirname, '../jeu/moteur.js'));
const fichier = path.join(__dirname, '../jeu/niveaux.js');
const packs = require(fichier);
const ESSAIS = 40, LIMITE = 60000;

/** Même recherche que Moteur.solve, avec un peu de hasard dans l'ordre des coups et une borne de longueur. */
function chercher(start, bruit, borne) {
  const b = M.clone(start);
  const coups = () => M.usefulMoves(b).map(m => ({ ...m, score: m.score + Math.random() * bruit })).sort((x, y) => y.score - x.score);
  const key = () => b.tubes.slice().sort().join('|');
  const seen = new Map([[key(), 0]]);
  const stack = [{ moves: coups(), i: 0 }], path = [];
  let explored = 0, best = null;
  while (stack.length) {
    const f = stack[stack.length - 1];
    if (f.i >= f.moves.length || path.length + 1 >= borne) {
      stack.pop(); if (path.length) M.revert(b, path.pop()); continue;
    }
    const m = f.moves[f.i++];
    M.apply(b, m.from, m.to, m.n);
    if (M.solved(b)) { best = path.concat(m); borne = best.length; M.revert(b, m); if (best) break; continue; }
    if (++explored >= LIMITE) { M.revert(b, m); break; }
    const k = key(), d = path.length + 1;
    if (seen.has(k) && seen.get(k) <= d) { M.revert(b, m); continue; }
    seen.set(k, d);
    path.push(m);
    stack.push({ moves: coups(), i: 0 });
  }
  return best;
}

let n = 0, texte = fs.readFileSync(fichier, 'utf8');
const lignes = texte.split('\n');
let ligne = 0;
for (const p of packs) for (const l of p.levels) {
  n++;
  const b = M.fromLevel(l);
  let meilleur = M.solve(b, 120000).moves.length;
  for (let e = 0; e < ESSAIS; e++) {
    const s = chercher(b, e === 0 ? 0 : 60, meilleur);
    if (s && s.length < meilleur) meilleur = s.length;
  }
  // Retrouve la ligne du niveau (une ligne par niveau, dans l'ordre) et y écrit l'objectif.
  while (!/^\s*\{"capacity"/.test(lignes[ligne])) ligne++;
  lignes[ligne] = lignes[ligne].replace(/,"par":\d+/, '').replace(/\}(,?)\s*$/, `,"par":${meilleur}}$1`);
  ligne++;
  process.stdout.write(`\rNiveau ${n} : objectif ${meilleur} coups   `);
}
fs.writeFileSync(fichier, lignes.join('\n'));
console.log(`\n${n} objectifs écrits dans jeu/niveaux.js`);
