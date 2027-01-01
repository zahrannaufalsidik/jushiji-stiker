/* PNG transparan resolusi tinggi. Digambar per potongan supaya hemat memori dan jalan juga di HP.
   mode 'desain' : hasil akhir, latar transparan
   mode 'putih'  : area tinta putih ditandai hitam, latar transparan */
(function (root) {
  const MM = 72 / 25.4, enc = new TextEncoder(), cache = {};
  const jalur = t => cache[t.length + t.slice(0, 80)] ??= new Path2D(t.replace(/ f(?=\n|$)/g, '').replace(/((?:-?[\d.]+ )+)([mlc])/g, (_, a, b) => b.toUpperCase() + a).replace(/h/g, 'Z'));
  function chunk(nama, isi) {
    const o = new Uint8Array(12 + isi.length), v = new DataView(o.buffer); v.setUint32(0, isi.length); o.set(enc.encode(nama), 4); o.set(isi, 8);
    v.setUint32(8 + isi.length, crc32(o.subarray(4, 8 + isi.length))); return o;
  }
  async function buatPNG(D, L, W, H, dpi, mode) {
    const s = dpi / 25.4, w = Math.round(W * s), h = Math.round(H * s), T = 256, c = document.createElement('canvas'); c.width = w; c.height = T;
    const g = c.getContext('2d', { willReadFrequently: true }), cs = new CompressionStream('deflate'), tulis = cs.writable.getWriter(), baca = cs.readable.getReader();
    const hd = new Uint8Array(13), hv = new DataView(hd.buffer); hv.setUint32(0, w); hv.setUint32(4, h); hd[8] = 8; hd[9] = 6;
    const ph = new Uint8Array(9), pv = new DataView(ph.buffer); pv.setUint32(0, Math.round(dpi / .0254)); pv.setUint32(4, Math.round(dpi / .0254)); ph[8] = 1;
    const out = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('pHYs', ph)];
    const kumpul = (async () => { for (;;) { const { done, value } = await baca.read(); if (done) return; out.push(chunk('IDAT', value)); } })();
    const baris = w * 4; let atas = new Uint8Array(baris);
    for (let y0 = 0; y0 < h; y0 += T) {
      const t = Math.min(T, h - y0); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, T);
      for (const p of L) {
        if ((p.y + p.h) * s < y0 || p.y * s > y0 + t) continue;
        const d = D[p.u], hitam = mode === 'putih';
        g.setTransform(s, 0, 0, s, 0, -y0); p.r ? g.transform(0, -1, 1, 0, p.x, p.y + p.h) : g.translate(p.x, p.y); g.transform(1 / MM, 0, 0, -1 / MM, 0, d.h);
        g.fillStyle = hitam ? '#000' : '#fff'; g.fill(jalur(d.alas)); g.fill(jalur(d.putih[p.v]));
        if (!hitam) { g.fillStyle = '#00a3b4'; g.fill(jalur(d.biru)); }
      }
      const px = g.getImageData(0, 0, w, t).data, o = new Uint8Array((baris + 1) * t);
      for (let y = 0; y < t; y++) { const a = y * baris, b = y * (baris + 1); o[b] = 2; for (let i = 0; i < baris; i++) o[b + 1 + i] = px[a + i] - (y ? px[a - baris + i] : atas[i]); }
      atas = px.slice((t - 1) * baris, t * baris); await tulis.write(o);
    }
    await tulis.close(); await kumpul; out.push(chunk('IEND', new Uint8Array(0)));
    return new Blob(out, { type: 'image/png' });
  }
  root.buatPNG = buatPNG;
})(globalThis);
