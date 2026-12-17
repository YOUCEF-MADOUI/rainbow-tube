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
    this.tubes = board.tubes.map(c => ({ c, dy: 0, dx: 0, s: 1, halo: 0, pris: false }));
    this.disposer();
  }
  /** Interrompt toute animation et recale l'affichage sur le modèle. */
  synchro(board) {
    this.stop();
    this.tubes.forEach((t, i) => Object.assign(t, { c: board.tubes[i], dy: 0, dx: 0, s: 1, halo: 0, pris: false, verse: null, recoit: null }));
    this.dessiner();
  }
  stop() { this.anims.clear(); cancelAnimationFrame(this.raf); this.raf = 0; }

  disposer() {
    const W = this.cv.clientWidth, H = this.cv.clientHeight, n = this.tubes.length;
    if (!W || !H || !n) return;
    const d = Math.min(devicePixelRatio || 1, 3);
    this.cv.width = W * d; this.cv.height = H * d; this.g.setTransform(d, 0, 0, d, 0, 0);
    this.W = W; this.H = H;
    // On garde le nombre de rangées qui donne les plus grands tubes.
    const ratio = Math.min(3.6, 1.15 + this.cap * .37);
    let best = null;
    for (let r = 1; r <= 4; r++) {
      const p = Math.ceil(n / r);
      const w = Math.min((W - 8) / (p + (p - 1) * .32), (H - 24) / (r * ratio + r * .42), W * .155);
      if (!best || w > best.w * 1.04) best = { r, p, w };
    }
    const { r, p, w } = best, h = w * ratio;
    const ex = p > 1 ? Math.min(w * 1.5, (W - 8 - w) / (p - 1)) : 0;
    const ey = Math.min(h + w * .75, r > 1 ? (H - 12 - w * .34 - h) / (r - 1) : 0);
    Object.assign(this, { w, h });
    const y0 = (H - (r - 1) * ey - h) / 2 + w * .12;
    this.tubes.forEach((t, i) => {
      const l = Math.floor(i / p), m = Math.min(p, n - l * p);
      t.x = W / 2 + (i - l * p - (m - 1) / 2) * ex;
      t.y = y0 + l * ey + h; // bas du tube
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
    for (const t of this.tubes) if (!t.verse) this.tube(t);
    for (const t of this.tubes) if (t.verse) this.tube(t);   // le tube qui verse passe devant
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
        g.fillStyle = this.couleur(v.ch);
        g.fillRect(v.b.x - w * .06, bec, w * .12, v.b.y - (v.b.c.length + v.b.recoit.n) * u - bec + 2);
      }
    }
    g.save();
    g.translate(x, y); g.rotate(angle); g.scale(t.s, t.s);

    this.contour(w, h);
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fill();

    g.save();
    this.contour(w, h); g.closePath(); g.clip();
    const tan = Math.tan(angle), total = v ? v.vol : t.c.length, couches = [];
    for (let i = 0; i < t.c.length && i < total; i++) couches.push([t.c[i], Math.min(i + 1, total)]);
    if (t.recoit && t.recoit.n > 0) couches.push([t.recoit.ch, t.c.length + t.recoit.n]);
    for (let i = couches.length - 1; i >= 0; i--) {
      if (i < couches.length - 1 && couches[i + 1][0] === couches[i][0]) continue;
      this.liquide(couches[i][1] * u, tan, this.couleur(couches[i][0]));
    }
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(-w * .3, -h, w * .12, h);   // reflet
    g.restore();

    this.contour(w, h);
    g.lineWidth = Math.max(2, w * .06); g.lineCap = 'round';
    g.strokeStyle = t.halo > .5 ? '#57D5FF' : '#C3CDE6'; g.stroke();
    g.restore();
  }
  /** Remplit le tube jusqu'à un volume donné, surface horizontale à l'écran quel que soit l'angle. */
  liquide(vol, tan, couleur) {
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
    g.beginPath(); g.moveTo(-w / 2, 1);
    for (let j = 0; j <= 40; j++) { const X = (j / 40 - .5) * w; g.lineTo(X, -borne(c + X * tan)); }
    g.lineTo(w / 2, 1); g.closePath(); g.fillStyle = couleur; g.fill();
  }
}
