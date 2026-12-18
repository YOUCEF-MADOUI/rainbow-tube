/* Dessin et animation des tubes sur un canvas. Ne connaît aucune règle : il montre ce qu'on lui demande.
   L'image n'est redessinée que pendant une animation (aucune consommation au repos). */
class Plateau {
  constructor(canvas, auClic) {
    this.cv = canvas; this.g = canvas.getContext('2d');
    this.tubes = []; this.anims = new Set(); this.raf = 0;
    canvas.addEventListener('pointerdown', e => {
      const r = canvas.getBoundingClientRect(), i = this.trouver(e.clientX - r.left, e.clientY - r.top);
      if (i >= 0) auClic(i);
    });
    new ResizeObserver(() => this.disposer()).observe(canvas);
  }
  charger(board, palette) {
    this.stop();
    this.cap = board.cap; this.palette = palette;
    this.tubes = board.tubes.map(c => ({ c, dy: 0, dx: 0, s: 1, halo: 0, pris: false, bouchon: Moteur.complete(c, this.cap) ? 1 : 0 }));
    this.disposer();
  }
  /** Interrompt toute animation et recale l'affichage sur le modèle. */
  synchro(board) {
    this.stop();
    this.tubes.forEach((t, i) => Object.assign(t, { c: board.tubes[i], dy: 0, dx: 0, s: 1, halo: 0, pris: false, verse: null, recoit: null,
      bouchon: Moteur.complete(board.tubes[i], this.cap) ? 1 : 0 }));
    this.dessiner();
  }
  stop() { this.anims.clear(); cancelAnimationFrame(this.raf); this.raf = 0; }

  disposer() {
    // Le canvas déborde vers le haut (sous l'en-tête) : la fiole qui verse peut y passer sans être coupée.
    // Les fioles, elles, sont placées sous ce débord.
    const W = this.cv.clientWidth, H0 = this.cv.clientHeight, n = this.tubes.length, D = Math.max(0, -(this.cv.offsetTop || 0));
    const H = H0 - D;
    if (!W || H <= 0 || !n) return;
    const d = Math.min(devicePixelRatio || 1, 3);
    this.cv.width = W * d; this.cv.height = H0 * d; this.g.setTransform(d, 0, 0, d, 0, 0);
    this.W = W; this.H = H0; this.d = d;
    // Marges en largeurs de tube : au-dessus la fiole levée, le bouchon et le rebond ; au-dessous l'étagère.
    const ratio = Math.min(3.6, 1.15 + this.cap * .37), HAUT = .42, ENTRE = .6, BAS = .2;
    // On garde le nombre de rangées qui donne les plus grands tubes.
    let best = null;
    for (let r = 1; r <= 4; r++) {
      const p = Math.ceil(n / r);
      const w = Math.min((W - 8) / (p + (p - 1) * .45 + .25), (H - 8) / (r * ratio + (r - 1) * ENTRE + HAUT + BAS), W * .19);
      if (!best || w > best.w * 1.04) best = { r, p, w };
    }
    const { r, p, w } = best, h = w * ratio;
    const ex = p > 1 ? Math.min(w * 1.65, (W - 8 - w * 1.25) / (p - 1)) : 0;
    const libre = (H - 8 - r * h - (HAUT + BAS) * w) / w;      // place restante, en largeurs de tube
    const ey = h + w * (r > 1 ? Math.min(1, libre / (r - 1)) : 0);
    Object.assign(this, { w, h, rangees: r, parRangee: p });
    const y0 = D + (H - (r - 1) * ey - h - (HAUT + BAS) * w) / 2 + HAUT * w;
    this.tubes.forEach((t, i) => {
      const l = Math.floor(i / p), m = Math.min(p, n - l * p);
      t.x = W / 2 + (i - l * p - (m - 1) / 2) * ex;
      t.y = y0 + l * ey + h; // bas du tube
      t.rangee = l;
    });
    this.dessiner();
  }
  trouver(x, y) {
    let best = -1, dist = 1e9;
    this.tubes.forEach((t, i) => {
      const dx = Math.abs(x - t.x), dy = Math.abs(y - (t.y - this.h / 2));
      if (dx < this.w * .75 && dy < this.h / 2 + this.w * .3 && dx + dy < dist) { dist = dx + dy; best = i; }
    });
    return best;
  }

  // ---------------------------------------------------------------- animations
  animer(duree, pas) {
    return new Promise(fin => {
      this.anims.add({ t0: 0, duree, pas, fin });
      if (!this.raf) this.raf = requestAnimationFrame(t => this.image(t));
    });
  }
  image(t) {
    this.raf = 0;
    for (const a of [...this.anims]) {
      a.t0 = a.t0 || t;
      const k = Math.min(1, (t - a.t0) / a.duree);
      a.pas(k);
      if (k >= 1) { this.anims.delete(a); a.fin(); }
    }
    this.dessiner();
    if (this.anims.size && !this.raf) this.raf = requestAnimationFrame(x => this.image(x));
  }
  choisir(i, oui) {
    const t = this.tubes[i], y = t.dy, h = t.halo, cible = oui ? -this.w * .24 : 0;
    const sel = t.sel = {};
    return this.animer(130, k => {
      if (t.sel !== sel || t.verse) return;
      k = 1 - (1 - k) ** 3; t.dy = y + (cible - y) * k; t.halo = h + ((oui ? 1 : 0) - h) * k;
    });
  }
  secouer(i) { const t = this.tubes[i]; return this.animer(260, k => { t.dx = Math.sin(k * 15) * this.w * .1 * (1 - k); }); }
  rebond(i, delai = 0) {
    const t = this.tubes[i], total = 300 + delai;
    return this.animer(total, k => { t.s = 1 + Math.sin(Math.max(0, (k * total - delai) / 300) * Math.PI) * .09; });
  }

  /** Ajoute une fiole vide (fiole en plus) et refait la disposition. */
  ajouter() {
    this.tubes.push({ c: '', dy: 0, dx: 0, s: 1, halo: 0, pris: false, bouchon: 0 });
    this.disposer();
    return this.rebond(this.tubes.length - 1);
  }
  /** Le bouchon tombe dans une fiole terminée. */
  boucher(i) {
    const t = this.tubes[i];
    return this.animer(420, k => { t.bouchon = k < .6 ? (k / .6) ** 2 : 1 + Math.sin((k - .6) / .4 * Math.PI) * .12 * (1 - k); });
  }

  async verser(from, to, n) {
    const a = this.tubes[from], b = this.tubes[to], ch = a.c[a.c.length - 1];
    a.pris = b.pris = true; a.sel = null;
    const avant = a.c.length, plein = b.c.length + n === this.cap;
    const cote = b.x < this.W / 2 ? -1 : 1;        // bec à gauche => le corps du tube reste à droite, donc à l'écran
    const doux = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
    const halo0 = a.halo;
    const v = a.verse = { k: 0, vol: avant, cote, b, dy0: a.dy, flux: false, ch };
    await this.animer(230, k => { v.k = doux(k); a.halo = halo0 * (1 - k); });
    b.recoit = { ch, n: 0 };
    v.flux = true;
    await this.animer(130 + 110 * n, k => { v.vol = avant - n * k; b.recoit.n = n * k; });
    v.flux = false;
    a.c = a.c.slice(0, avant - n); b.c += ch.repeat(n); b.recoit = null;
    v.dy0 = 0; b.pris = false;
    const retour = this.animer(230, k => { v.k = 1 - doux(k); if (k >= 1) { a.verse = null; a.dy = 0; a.halo = 0; a.pris = false; } });
    return { retour, plein };
  }

  // ---------------------------------------------------------------- dessin
  couleur(ch) { return this.palette[Moteur.colorOf(ch) % this.palette.length]; }

  dessiner() {
    if (!this.w) return;
    this.g.clearRect(0, 0, this.W, this.H);
    this.etageres();
    for (const t of this.tubes) if (!t.verse) this.tube(t);
    for (const t of this.tubes) if (t.verse) this.tube(t);   // le tube qui verse passe devant
  }
  /** Une planche de verre sous chaque rangée de fioles. */
  etageres() {
    const g = this.g, w = this.w, rangs = new Map();
    for (const t of this.tubes) {
      const r = rangs.get(t.rangee) || { a: 1e9, b: -1e9, y: t.y };
      r.a = Math.min(r.a, t.x); r.b = Math.max(r.b, t.x); rangs.set(t.rangee, r);
    }
    for (const r of rangs.values()) {
      const x = r.a - w * .85, l = r.b - r.a + w * 1.7, y = r.y + w * .09, e = Math.max(3, w * .1);
      g.fillStyle = 'rgba(150,170,255,.10)'; this.arrondi(x, y, l, e, e / 2); g.fill();
      g.fillStyle = 'rgba(210,222,255,.22)'; g.fillRect(x + e / 2, y, l - e, Math.max(1, e * .2));
    }
  }
  arrondi(x, y, l, h, r) {
    const g = this.g; g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath();
  }
  contour(w, h) {
    const g = this.g, r = w / 2;
    g.beginPath(); g.moveTo(-r, -h); g.lineTo(-r, -r); g.arc(0, -r, r, Math.PI, 0, true); g.lineTo(r, -h);
  }
  tube(t) {
    const g = this.g, w = this.w, h = this.h, u = h * .9 / this.cap, v = t.verse;
    let x = t.x + t.dx, y = t.y + t.dy, angle = 0;
    if (v) {
      // Inclinaison telle que la surface du liquide affleure le bord.
      const vol = Math.max(.02, v.vol) * u, demi = w / 2;
      const tan = vol >= h / 2 ? (h - vol) / demi : h * h / (2 * vol * w);
      const incl = Math.min(Math.atan(tan), 1.48);
      angle = v.cote * incl * v.k;
      // Le bec vient se placer au-dessus de la cible.
      const s = Math.sin(v.cote * incl), c = Math.cos(incl), bx = v.cote * demi;
      const bec = v.b.y - h - w * .18;
      const cx = v.b.x - (bx * c + h * s), cy = bec - (bx * s - h * c);
      x = t.x + (cx - t.x) * v.k; y = t.y + v.dy0 + (cy - t.y - v.dy0) * v.k;
      if (v.flux) {
        const bas = v.b.y - (v.b.c.length + v.b.recoit.n) * u + 2, l = w * .13;
        const fil = g.createLinearGradient(v.b.x - l / 2, 0, v.b.x + l / 2, 0);
        fil.addColorStop(0, this.couleur(v.ch)); fil.addColorStop(.35, '#ffffff99'); fil.addColorStop(.5, this.couleur(v.ch));
        g.fillStyle = this.couleur(v.ch); g.fillRect(v.b.x - l / 2, bec, l, bas - bec);
        g.fillStyle = fil; g.globalAlpha = .5; g.fillRect(v.b.x - l / 2, bec, l, bas - bec); g.globalAlpha = 1;
      }
    }
    g.save();
    g.translate(x, y); g.rotate(angle); g.scale(t.s, t.s);

    // Halo de la fiole choisie.
    if (t.halo > .01) {
      g.save(); g.shadowColor = `rgba(95,216,255,${.75 * t.halo})`; g.shadowBlur = w * .6 * this.d;
      this.contour(w, h); g.lineWidth = Math.max(2, w * .08); g.strokeStyle = `rgba(95,216,255,${t.halo})`; g.stroke(); g.restore();
    }
    // Verre : un peu plus clair sur les bords, comme un cylindre.
    const verre = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    verre.addColorStop(0, 'rgba(255,255,255,.13)'); verre.addColorStop(.45, 'rgba(255,255,255,.03)'); verre.addColorStop(1, 'rgba(255,255,255,.10)');
    this.contour(w, h); g.fillStyle = verre; g.fill();

    g.save();
    this.contour(w, h); g.closePath(); g.clip();
    const tan = Math.tan(angle), total = v ? v.vol : t.c.length, couches = [];
    for (let i = 0; i < t.c.length && i < total; i++) couches.push([t.c[i], Math.min(i + 1, total)]);
    if (t.recoit && t.recoit.n > 0) couches.push([t.recoit.ch, t.c.length + t.recoit.n]);
    for (let i = couches.length - 1; i >= 0; i--) {
      if (i < couches.length - 1 && couches[i + 1][0] === couches[i][0]) continue;
      this.liquide(couches[i][1] * u, tan, this.couleur(couches[i][0]), i === couches.length - 1);
    }
    // Mode daltonien : un symbole par couleur, au milieu de chaque couche (pas pendant le versement).
    if (this.symboles && !v) for (let i = 0; i < t.c.length; i++) this.symbole(Moteur.colorOf(t.c[i]), -(i + .5) * u, Math.min(u * .62, w * .5));
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-w * .32, -h + w * .1, w * .1, h - w * .55);   // reflets
    g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(w * .24, -h + w * .2, w * .05, h - w * .8);
    g.restore();

    // Paroi et col évasé.
    const ep = Math.max(2, w * .06);
    this.contour(w, h);
    g.lineWidth = ep; g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = t.halo > .5 ? '#5FD8FF' : 'rgba(214,224,250,.85)'; g.stroke();
    g.beginPath(); g.moveTo(-w * .58, -h); g.lineTo(w * .58, -h);
    g.lineWidth = ep * 1.5; g.stroke();
    if (t.bouchon > 0) this.bouchon(w, h, t.bouchon);
    g.restore();
  }
  /** Dessine le symbole n° k (0 à 11), centré en (0, y), de taille d. Formes simples, faciles à distinguer. */
  symbole(k, y, d) {
    const g = this.g, r = d / 2;
    g.save(); g.translate(0, y);
    g.beginPath();
    const poly = pts => pts.forEach(([a, b], j) => j ? g.lineTo(a * r, b * r) : g.moveTo(a * r, b * r));
    switch (k % 12) {
      case 0: g.arc(0, 0, r * .8, 0, 7); break;                                       // rond
      case 1: g.rect(-r * .7, -r * .7, r * 1.4, r * 1.4); break;                     // carré
      case 2: poly([[0, -.9], [.85, .7], [-.85, .7]]); break;                         // triangle
      case 3: poly([[0, -1], [.8, 0], [0, 1], [-.8, 0]]); break;                      // losange
      case 4: poly([[-.3, -.9], [.3, -.9], [.3, -.3], [.9, -.3], [.9, .3], [.3, .3], [.3, .9], [-.3, .9], [-.3, .3], [-.9, .3], [-.9, -.3], [-.3, -.3]]); break; // croix +
      case 5: poly([[0, -1], [.24, -.33], [.95, -.31], [.38, .12], [.59, .81], [0, .4], [-.59, .81], [-.38, .12], [-.95, -.31], [-.24, -.33]]); break; // étoile
      case 6: g.arc(0, 0, r * .85, 0, 7); g.arc(0, 0, r * .42, 0, 7, true); break;  // anneau
      case 7: poly([[0, .9], [.85, -.7], [-.85, -.7]]); break;                        // triangle inversé
      case 8: poly([[.9, 0], [.45, .78], [-.45, .78], [-.9, 0], [-.45, -.78], [.45, -.78]]); break; // hexagone
      case 9: g.rect(-r * .9, -r * .55, r * 1.8, r * .4); g.rect(-r * .9, r * .15, r * 1.8, r * .4); break; // deux barres
      case 10: poly([[0, -1], [.3, -.3], [1, 0], [.3, .3], [0, 1], [-.3, .3], [-1, 0], [-.3, -.3]]); break; // étoile à 4 branches
      default: g.arc(-r * .45, 0, r * .38, 0, 7); g.moveTo(r * .83, 0); g.arc(r * .45, 0, r * .38, 0, 7); // deux points
    }
    g.closePath();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1, d * .12); g.strokeStyle = 'rgba(10,12,35,.55)';
    g.stroke(); g.fill('evenodd');
    g.restore();
  }
  /** Bouchon de liège ; k = 0 (au-dessus, invisible) à 1 (enfoncé). */
  bouchon(w, h, k) {
    const g = this.g, l = w * .78, haut = w * .5, y = -h - w * .3 - (1 - k) * w * 1.1;
    g.save(); g.globalAlpha = Math.min(1, k * 2.5);
    const liege = g.createLinearGradient(-l / 2, 0, l / 2, 0);
    liege.addColorStop(0, '#9C6A3C'); liege.addColorStop(.35, '#D7A46C'); liege.addColorStop(1, '#8A5A31');
    this.arrondi(-l / 2, y, l, haut, w * .1); g.fillStyle = liege; g.fill();
    g.fillStyle = 'rgba(70,40,15,.35)';
    g.fillRect(-l / 2, y + haut * .38, l, Math.max(1, w * .04)); g.fillRect(-l / 2, y + haut * .68, l, Math.max(1, w * .04));
    g.fillStyle = 'rgba(255,235,200,.35)'; g.fillRect(-l * .32, y + w * .06, l * .5, Math.max(1, w * .05));
    g.restore();
  }
  /** Remplit le tube jusqu'à un volume donné, surface horizontale à l'écran quel que soit l'angle. */
  liquide(vol, tan, couleur, dessus) {
    const g = this.g, w = this.w, h = this.h, N = 14;
    const borne = y => Math.max(0, Math.min(h, y));
    let c = vol;
    if (Math.abs(tan) > .001) {
      let bas = -h * 12, haut = h * 12;
      for (let i = 0; i < 26; i++) {
        c = (bas + haut) / 2; let s = 0;
        for (let j = 0; j < N; j++) s += borne(c + ((j + .5) / N - .5) * w * tan);
        if (s / N < vol) bas = c; else haut = c;
      }
    }
    const surface = [];
    for (let j = 0; j <= 40; j++) { const X = (j / 40 - .5) * w; surface.push([X, -borne(c + X * tan)]); }
    g.beginPath(); g.moveTo(-w / 2, 1);
    for (const [X, Y] of surface) g.lineTo(X, Y);
    g.lineTo(w / 2, 1); g.closePath(); g.fillStyle = couleur; g.fill();
    // Volume : bords plus sombres, comme un liquide vu à travers un cylindre.
    const ombre = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    ombre.addColorStop(0, 'rgba(0,0,20,.30)'); ombre.addColorStop(.3, 'rgba(0,0,20,0)');
    ombre.addColorStop(.7, 'rgba(0,0,20,0)'); ombre.addColorStop(1, 'rgba(0,0,20,.34)');
    g.fillStyle = ombre; g.fill();
    // Ligne de surface : claire au sommet, sombre entre deux couleurs pour bien les séparer.
    g.beginPath(); surface.forEach(([X, Y], j) => j ? g.lineTo(X, Y) : g.moveTo(X, Y));
    g.lineWidth = dessus ? Math.max(1.5, w * .06) : Math.max(1, w * .035);
    g.strokeStyle = dessus ? 'rgba(255,255,255,.45)' : 'rgba(10,12,35,.45)'; g.stroke();
  }
}
