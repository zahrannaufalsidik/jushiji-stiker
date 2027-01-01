/* Penyusun stiker: mencari susunan terpadat di lembar kertas.
   Gabungan dua cara, diulang dengan banyak variasi lalu diambil yang terbaik:
   1. pola potong lurus optimal (program dinamis), bagus untuk mengisi lembar penuh
   2. MaxRects, bagus untuk jumlah campuran dan mengisi celah
   Semua ukuran mm. Jarak antar stiker ditambahkan ke sisi kanan dan bawah tiap stiker. */
(function (root) {
  const EPS = 1e-6;
  function acak(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- MaxRects ----------
  function potongBebas(bebas, p) {
    const out = [];
    for (const f of bebas) {
      if (p.x >= f.x + f.w - EPS || p.x + p.w <= f.x + EPS || p.y >= f.y + f.h - EPS || p.y + p.h <= f.y + EPS) { out.push(f); continue; }
      if (p.x > f.x + EPS) out.push({ x: f.x, y: f.y, w: p.x - f.x, h: f.h });
      if (p.x + p.w < f.x + f.w - EPS) out.push({ x: p.x + p.w, y: f.y, w: f.x + f.w - p.x - p.w, h: f.h });
      if (p.y > f.y + EPS) out.push({ x: f.x, y: f.y, w: f.w, h: p.y - f.y });
      if (p.y + p.h < f.y + f.h - EPS) out.push({ x: f.x, y: p.y + p.h, w: f.w, h: f.y + f.h - p.y - p.h });
    }
    return out.filter((a, i) => !out.some((b, j) => i !== j && a.x >= b.x - EPS && a.y >= b.y - EPS && a.x + a.w <= b.x + b.w + EPS && a.y + a.h <= b.y + b.h + EPS && (j < i || a.w < b.w - EPS || a.h < b.h - EPS)));
  }
  const SKOR = [
    (f, w, h) => Math.min(f.w - w, f.h - h),
    (f, w, h) => f.w * f.h - w * h,
    (f, w, h) => (f.y + h) * 1e4 + f.x,
    (f, w, h) => (f.x + w) * 1e4 + f.y,
    (f, w, h) => f.y * 1e4 + Math.min(f.w - w, f.h - h)
  ];
  function maxRects(bebas, tipe, sisa, skor, urut) {
    const hasil = []; sisa = sisa.slice();
    for (;;) {
      let best = null;
      for (const i of urut) {
        if (sisa[i] <= 0) continue;
        for (const [w, h, r] of tipe[i].arah) for (const f of bebas) {
          if (w > f.w + EPS || h > f.h + EPS) continue;
          const s = skor(f, w, h);
          if (!best || s < best.s - EPS) best = { s, i, x: f.x, y: f.y, w, h, r };
        }
        if (best) break;
      }
      if (!best) return { hasil, bebas, sisa };
      sisa[best.i]--; hasil.push(best); bebas = potongBebas(bebas, best);
    }
  }

  // ---------- pola potong lurus (tanpa batas jumlah) ----------
  function titik(maks, dims) {
    const ada = new Set([0]); let baru = [0];
    while (baru.length) { const n = []; for (const a of baru) for (const d of dims) { const v = Math.round((a + d) * 1000) / 1000; if (v <= maks + EPS && !ada.has(v)) { ada.add(v); n.push(v); } } baru = n; if (ada.size > 4000) return null; }
    return [...ada].sort((a, b) => a - b);
  }
  function PolaLurus(W, H, tipe, pakai, bobot) {
    const dx = new Set(), dy = new Set();
    for (const i of pakai) for (const [w, h] of tipe[i].arah) { dx.add(w); dy.add(h); }
    const X = titik(W, dx), Y = titik(H, dy);
    if (!X || !Y || X.length * Y.length * (X.length + Y.length) / 4 > 5e7) return null;
    const nx = X.length, ny = Y.length, F = new Float64Array(nx * ny), C = new Int32Array(nx * ny);
    const turun = (A, v) => { let a = 0, b = A.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (A[m] <= v + EPS) a = m; else b = m - 1; } return a; };
    const selisih = A => A.map((v, i) => { const r = []; for (let k = 1; k < A.length && A[k] <= v / 2 + EPS; k++) r.push(turun(A, v - A[k])); return r; });
    const SX = selisih(X), SY = selisih(Y), butir = [];
    for (const i of pakai) for (const [w, h, r] of tipe[i].arah) butir.push({ i, w, h, r, v: bobot[i] });
    for (let a = 1; a < nx; a++) for (let b = 1; b < ny; b++) {
      let v = 0, c = 0;
      butir.forEach((t, k) => { if (t.w <= X[a] + EPS && t.h <= Y[b] + EPS && t.v > v) { v = t.v; c = k + 1; } });
      const sx = SX[a], sy = SY[b];
      for (let k = 0; k < sx.length; k++) { const q = F[(k + 1) * ny + b] + F[sx[k] * ny + b]; if (q > v + 1e-9) { v = q; c = 1000 + k; } }
      for (let k = 0; k < sy.length; k++) { const q = F[a * ny + k + 1] + F[a * ny + sy[k]]; if (q > v + 1e-9) { v = q; c = -1 - k; } }
      F[a * ny + b] = v; C[a * ny + b] = c;
    }
    return (x0, y0, w, h) => {
      const out = [];
      (function buka(x, y, a, b) {
        const c = C[a * ny + b]; if (!c) return;
        if (c >= 1000) { const k = c - 1000; buka(x, y, k + 1, b); buka(x + X[k + 1], y, SX[a][k], b); }
        else if (c < 0) { const k = -1 - c; buka(x, y, a, k + 1); buka(x, y + Y[k + 1], a, SY[b][k]); }
        else { const t = butir[c - 1]; out.push({ i: t.i, x, y, w: t.w, h: t.h, r: t.r }); }
      })(x0, y0, turun(X, w), turun(Y, h));
      return out;
    };
  }

  // ---------- pemecah utama ----------
  function susun(opsi) {
    const { ukuran, butuh, W, H, margin, jarak, putar, isi } = opsi, waktu = opsi.waktu || 2200, maksLembar = opsi.maksLembar || 500;
    const t0 = Date.now(), lewat = f => Date.now() - t0 > waktu * f, rnd = acak(7);
    const PW = W - 2 * margin + jarak, PH = H - 2 * margin + jarak, n = ukuran.length;
    const tipe = ukuran.map(u => { const w = u.w + jarak, h = u.h + jarak, a = [[w, h, 0]]; if (putar && w !== h) a.push([h, w, 1]); return { luas: u.w * u.h, arah: a.filter(q => q[0] <= PW + EPS && q[1] <= PH + EPS) }; });
    const takMuat = ukuran.map((u, i) => i).filter(i => butuh[i] > 0 && !tipe[i].arah.length);
    if (takMuat.length) return { galat: 'takmuat', takMuat };
    const pilih = ukuran.map((u, i) => i).filter(i => butuh[i] > 0);
    if (!pilih.length) return { lembar: [], terpakai: 0 };
    const penuh = [{ x: 0, y: 0, w: PW, h: PH }], luas = L => L.reduce((s, p) => s + tipe[p.i].luas, 0), hitung = L => { const c = Array(n).fill(0); for (const p of L) c[p.i]++; return c; };
    const kocok = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const besar = pilih.slice().sort((a, b) => tipe[b].luas - tipe[a].luas), TAK = Array(n).fill(0).map((_, i) => pilih.includes(i) ? 1e6 : 0);
    const celah = L => { let b = penuh; for (const p of L) b = potongBebas(b, p); return b; };

    // kumpulan pola: dihitung sekali, dipakai berulang
    const pola = new Map();
    function ambilPola(pakai, varian) {
      const k = pakai.join() + '|' + varian;
      if (!pola.has(k)) pola.set(k, PolaLurus(PW, PH, tipe, pakai, tipe.map(t => t.luas * (varian ? 1 + (rnd() - .5) * .5 : 1))));
      return pola.get(k);
    }
    function terbaikCelah(L, sisa) {  // isi celah dengan stiker yang masih tersisa
      const b = celah(L); let best = L;
      for (const s of SKOR) { const r = maxRects(b, tipe, sisa, s, besar); const q = L.concat(r.hasil); if (luas(q) > luas(best)) best = q; }
      return best;
    }
    function satuLembar(sisa, coba) {
      let best = [], nb = -1; const nilai = L => { const v = luas(L) * (1 + rnd() * .004); if (v > nb) { nb = v; best = L; } };
      const ada = pilih.filter(i => sisa[i] > 0);
      for (const s of SKOR) { nilai(maxRects(penuh, tipe, sisa, s, besar.filter(i => sisa[i] > 0)).hasil); nilai(maxRects(penuh, tipe, sisa, s, kocok(ada)).hasil); }
      const P = [ada]; if (ada.length > 1) { for (const i of ada) P.push([i]); P.push(kocok(ada).slice(0, 1 + (rnd() * ada.length | 0)).sort((a, b) => a - b)); }
      for (const pk of P) for (let v = 0; v < coba; v++) {
        if (lewat(1.2) && best.length) return best;
        const f = ambilPola(pk, v); if (!f) continue;
        const c = Array(n).fill(0), L = [], lebih = []; for (const p of f(0, 0, PW, PH)) if (c[p.i] < sisa[p.i]) { c[p.i]++; L.push(p); } else lebih.push(p);
        nilai(lebih.length || ada.length > pk.length ? terbaikCelah(L, sisa.map((s, i) => s - c[i])) : L);
      }
      return best;
    }
    function satuRun(coba) {
      let sisa = butuh.slice(); const hasil = [];
      while (sisa.some(s => s > 0)) {
        const L = satuLembar(sisa, coba), c = hitung(L);
        let kali = Infinity; c.forEach((v, i) => { if (v) kali = Math.min(kali, Math.floor(sisa[i] / v)); });
        for (let k = 0; k < kali; k++) hasil.push(L);
        if (hasil.length > maksLembar) return null;
        sisa = sisa.map((s, i) => s - c[i] * kali);
      }
      return hasil;
    }
    let best = null, nilaiBest = null;
    const akhir = L => Math.min(Math.max(...L.map(p => p.y + p.h)) * PW, Math.max(...L.map(p => p.x + p.w)) * PH);
    for (let run = 0; run < 400; run++) {
      if (run && lewat(.6)) break;
      const h = satuRun(run < 2 ? 1 : 3); if (!h) return { galat: 'terlalubanyak' };
      const v = [h.length, akhir(h[h.length - 1])];
      if (!best || v[0] < nilaiBest[0] || v[0] === nilaiBest[0] && v[1] < nilaiBest[1]) { best = h; nilaiBest = v; }
      if (v[0] === 1 && !isi && run > 60) break;
    }
    if (isi) {
      best = best.map((L, i) => i === best.length - 1 ? L : terbaikCelah(L, TAK));
      const perlu = hitung(best[best.length - 1]); let t = best[best.length - 1];
      const uji = L => { if (luas(L) > luas(t) || t === best[best.length - 1]) t = L; };
      uji(terbaikCelah(t, TAK));
      const rata = ambilPola(pilih, 0);
      for (let k = 0; k < 400 && !(k && lewat(1)); k++) {
        // a. pola penuh yang kebetulan sudah memuat semua kebutuhan
        if (k < 12) { const f = ambilPola(pilih, k); if (f) { const L = f(0, 0, PW, PH), c = hitung(L); if (perlu.every((v, i) => c[i] >= v)) uji(terbaikCelah(L, TAK)); } }
        // b. kebutuhan dirapatkan ke satu sisi, sisanya diisi pola optimal
        const r = maxRects(penuh, tipe, perlu, SKOR[k % SKOR.length], k < 5 ? besar : kocok(pilih)); if (r.sisa.some(v => v > 0)) continue;
        uji(terbaikCelah(r.hasil, TAK));
        if (rata) {
          const b = Math.max(...r.hasil.map(p => p.y + p.h)), a = Math.max(...r.hasil.map(p => p.x + p.w));
          uji(terbaikCelah(r.hasil.concat(rata(0, b, PW, PH - b)), TAK));
          uji(terbaikCelah(r.hasil.concat(rata(a, 0, PW - a, PH)), TAK));
        }
      }
      best[best.length - 1] = t;
    }
    const lembar = best.map(L => L.map(p => ({ i: p.i, x: p.x + margin, y: p.y + margin, r: p.r, w: p.w - jarak, h: p.h - jarak })).sort((a, b) => a.y - b.y || a.x - b.x));
    return { lembar, terpakai: best.reduce((s, L) => s + luas(L), 0) / (best.length * (W - 2 * margin) * (H - 2 * margin)) };
  }
  root.susun = susun;
  if (typeof module !== 'undefined') module.exports = susun;
})(typeof self !== 'undefined' ? self : globalThis);
