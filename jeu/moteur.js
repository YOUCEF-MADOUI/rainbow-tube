/* Règles du jeu, solveur et indices. Aucune dépendance, aucun affichage.
   Un plateau = { cap, tubes } ; un tube = une chaîne, 1 caractère par couche, du fond vers le haut. */
(function (root) {
  'use strict';
  const code = c => String.fromCharCode(97 + c);
  const colorOf = ch => ch.charCodeAt(0) - 97;

  function fromLevel(level) {
    return {
      cap: level.capacity || 4,
      tubes: level.tubes.map(t => t ? t.split(',').map(n => code(+n)).join('') : '')
    };
  }
  const clone = b => ({ cap: b.cap, tubes: b.tubes.slice() });

  /** Longueur du bloc de même couleur au sommet. */
  function run(t) {
    let n = 0;
    for (let i = t.length - 1; i >= 0 && t[i] === t[t.length - 1]; i--) n++;
    return n;
  }
  const uniform = t => t.length > 0 && run(t) === t.length;
  const complete = (t, cap) => t.length === cap && uniform(t);

  /** Nombre de couches transférables (0 = coup interdit). */
  function pourAmount(b, from, to) {
    if (from === to) return 0;
    const s = b.tubes[from], d = b.tubes[to];
    if (!s || d.length >= b.cap) return 0;
    if (d && d[d.length - 1] !== s[s.length - 1]) return 0;
    return Math.min(run(s), b.cap - d.length);
  }
  function apply(b, from, to, n) {
    const s = b.tubes[from];
    b.tubes[to] += s.slice(s.length - n);
    b.tubes[from] = s.slice(0, s.length - n);
    return { from, to, n };
  }
  const revert = (b, m) => apply(b, m.to, m.from, m.n);
  const solved = b => b.tubes.every(t => !t || complete(t, b.cap));

  /** Coups utiles : on écarte ceux qui ne font que déplacer une couleur seule vers un tube vide. */
  function usefulMoves(b) {
    const out = [];
    for (let a = 0; a < b.tubes.length; a++) {
      const s = b.tubes[a];
      if (!s || complete(s, b.cap)) continue;
      let emptySeen = false;
      for (let t = 0; t < b.tubes.length; t++) {
        const d = b.tubes[t];
        if (!d && (emptySeen || uniform(s))) continue;
        const n = pourAmount(b, a, t);
        if (!n) continue;
        if (!d) emptySeen = true;
        let score = n * 10;
        if (d) score += 40;
        if (d.length + n === b.cap && uniform(d)) score += 120;
        if (s.length === n) score += 80;
        out.push({ from: a, to: t, n, score });
      }
    }
    return out.sort((x, y) => y.score - x.score);
  }
  const stuck = b => !solved(b) && usefulMoves(b).length === 0;

  /** Recherche en profondeur bornée. Renvoie { status: 'solved'|'unsolvable'|'limit', moves }. */
  function solve(start, limit) {
    const b = clone(start);
    if (solved(b)) return { status: 'solved', moves: [] };
    const key = () => b.tubes.slice().sort().join('|');
    const seen = new Set([key()]);
    const stack = [{ moves: usefulMoves(b), i: 0 }];
    const path = [];
    let explored = 0;
    while (stack.length) {
      const f = stack[stack.length - 1];
      if (f.i >= f.moves.length) {
        stack.pop();
        if (path.length) revert(b, path.pop());
        continue;
      }
      const m = f.moves[f.i++];
      apply(b, m.from, m.to, m.n);
      if (solved(b)) return { status: 'solved', moves: path.concat(m), explored };
      if (++explored >= limit) return { status: 'limit', moves: [], explored };
      const k = key();
      if (seen.has(k)) { revert(b, m); continue; }
      seen.add(k);
      path.push(m);
      stack.push({ moves: usefulMoves(b), i: 0 });
    }
    return { status: 'unsolvable', moves: [], explored };
  }

  const api = { fromLevel, clone, run, uniform, complete, pourAmount, apply, revert, solved, usefulMoves, stuck, solve, colorOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Moteur = api;
})(this);
