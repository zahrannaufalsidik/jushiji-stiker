/* Pembuat PDF siap cetak. Tiga lapisan: tinta putih (spot White), warna CMYK, garis potong (spot CutContour). */
(function (root) {
  const MM = 72 / 25.4, N = v => String(Math.round(v * 1e4) / 1e4), enc = new TextEncoder();
  async function kempis(b) { const s = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }
  function sudut(w, h, r) {
    const k = r * .5522847498, a = (...v) => v.map(N).join(' ');
    return `${a(r, 0)} m ${a(w - r, 0)} l ${a(w - r + k, 0, w, r - k, w, r)} c ${a(w, h - r)} l ${a(w, h - r + k, w - r + k, h, w - r, h)} c ${a(r, h)} l ${a(r - k, h, 0, h - r + k, 0, h - r)} c ${a(0, r)} l ${a(0, r - k, r - k, 0, r, 0)} c h S`;
  }
  /* lembar: [[{u:'50ml', v:'sunny-glow', x, y, r, w, h}]] dalam mm, y dari atas */
  async function buatPDF(D, lembar, W, H, judul) {
    const obj = [null], tambah = o => (obj.push(o), obj.length - 1);
    const aliran = async (kamus, isi) => { const z = await kempis(enc.encode(isi)); return { kamus: `${kamus} /Filter /FlateDecode /Length ${z.length}`, z }; };
    const kat = tambah(''), hal = tambah('');
    const putih = tambah('[/Separation /White /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 0 0 0.35] /N 1 >>]');
    const potong = tambah('[/Separation /CutContour /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 1 0 0] /N 1 >>]');
    const gs = tambah('<< /Type /ExtGState /OP true /op true /OPM 1 >>');
    const lap = ['Tinta putih', 'Warna CMYK', 'Garis potong'].map(n => tambah(`<< /Type /OCG /Name (${n}) >>`));
    const res = `<< /ColorSpace << /White ${putih} 0 R /CutContour ${potong} 0 R >> /ExtGState << /G0 ${gs} 0 R >> >>`;
    const form = {}, bentuk = async (k, u, isi) => form[k] ??= tambah(await aliran(`/Type /XObject /Subtype /Form /BBox [-1 -1 ${N(D[u].w * MM + 1)} ${N(D[u].h * MM + 1)}] /Resources ${res}`, isi));
    const kids = [];
    for (const L of lembar) {
      const bagian = ['', '', ''], pakai = new Set();
      for (const p of L) {
        const d = D[p.u], kW = `W_${p.u}_${p.v}`.replace(/-/g, ''), kC = `C_${p.u}`, kK = `K_${p.u}`;
        await bentuk(kW, p.u, `/G0 gs /White cs 1 scn\n${d.alas}\n${d.putih[p.v]}`);
        await bentuk(kC, p.u, `/G0 gs 0.78 0.05 0.2 0 k\n${d.biru}`);
        await bentuk(kK, p.u, `/G0 gs /CutContour CS 1 SCN 0.25 w\n${sudut(d.w * MM, d.h * MM, 4 * MM)}`);
        const x = p.x * MM, y = (H - p.y - p.h) * MM, cm = p.r ? `0 1 -1 0 ${N(x + p.w * MM)} ${N(y)}` : `1 0 0 1 ${N(x)} ${N(y)}`;
        [kW, kC, kK].forEach((k, i) => { bagian[i] += `q ${cm} cm /${k} Do Q\n`; pakai.add(k); });
      }
      const isi = tambah(await aliran('', bagian.map((b, i) => `/OC /L${i} BDC\n/G0 gs\n${b}EMC\n`).join('')));
      const kotak = `[0 0 ${N(W * MM)} ${N(H * MM)}]`;
      kids.push(tambah(`<< /Type /Page /Parent ${hal} 0 R /MediaBox ${kotak} /TrimBox ${kotak} /Contents ${isi} 0 R /Resources << /ExtGState << /G0 ${gs} 0 R >> /Properties << ${lap.map((o, i) => `/L${i} ${o} 0 R`).join(' ')} >> /XObject << ${[...pakai].map(k => `/${k} ${form[k]} 0 R`).join(' ')} >> >> >>`));
    }
    const semua = lap.map(o => `${o} 0 R`).join(' ');
    obj[kat] = `<< /Type /Catalog /Pages ${hal} 0 R /ViewerPreferences << /PrintScaling /None >> /OCProperties << /OCGs [${semua}] /D << /ON [${semua}] /Order [${semua}] >> >> >>`;
    obj[hal] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
    const info = tambah(`<< /Title (${judul}) /Creator (Jushiji) >>`);
    const potongan = [], pos = []; let n = 0; const tulis = b => { if (typeof b === 'string') b = enc.encode(b); potongan.push(b); n += b.length; };
    tulis('%PDF-1.6\n'); tulis(new Uint8Array([37, 226, 227, 207, 211, 10]));
    for (let i = 1; i < obj.length; i++) {
      pos[i] = n; const o = obj[i]; tulis(`${i} 0 obj\n`);
      if (typeof o === 'string') tulis(o); else { tulis(`<< ${o.kamus} >>\nstream\n`); tulis(o.z); tulis('\nendstream'); }
      tulis('\nendobj\n');
    }
    const xr = n; tulis(`xref\n0 ${obj.length}\n0000000000 65535 f \n`);
    for (let i = 1; i < obj.length; i++) tulis(String(pos[i]).padStart(10, '0') + ' 00000 n \n');
    tulis(`trailer\n<< /Size ${obj.length} /Root ${kat} 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
    return new Blob(potongan, { type: 'application/pdf' });
  }
  root.buatPDF = buatPDF;
})(globalThis);
