/* Pembuat file cetak. Mode:
   lengkap   : satu PDF, tiga lapisan (spot putih, CMYK, spot CutContour)
   putih     : hanya area tinta putih, hitam K100
   warna     : hanya warna logo, CMYK
   potong    : hanya garis potong, spot CutContour
   dua       : tiap lembar dua halaman, gambar (spot putih + CMYK) lalu garis potong
   pratinjau : contoh hasil di atas warna jus, bukan untuk dicetak */
(function (root) {
  const MM = 72 / 25.4, N = v => String(Math.round(v * 1e4) / 1e4), enc = new TextEncoder();
  async function kempis(b) { const s = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate')); return new Uint8Array(await new Response(s).arrayBuffer()); }
  const JUS = { 'sunny-glow': '0 0.45 0.95 0', 'breezy-fit': '0.55 0.1 0.9 0', 'bloomy-hydrate': '0 0.62 0.4 0' };
  function sudut(w, h, r) {
    const k = r * .5522847498, a = (...v) => v.map(N).join(' ');
    return `${a(r, 0)} m ${a(w - r, 0)} l ${a(w - r + k, 0, w, r - k, w, r)} c ${a(w, h - r)} l ${a(w, h - r + k, w - r + k, h, w - r, h)} c ${a(r, h)} l ${a(r - k, h, 0, h - r + k, 0, h - r)} c ${a(0, r)} l ${a(0, r - k, r - k, 0, r, 0)} c h S`;
  }
  /* lembar: [[{u:'50ml', v:'sunny-glow', x, y, r, w, h}]] dalam mm, y dari atas */
  async function buatPDF(D, lembar, W, H, judul, mode = 'lengkap', spot = 'White') {
    const penuh = mode === 'lengkap', spotPutih = penuh || mode === 'dua', lihat = mode === 'pratinjau', g0 = spotPutih ? '/G0 gs ' : '', namaSpot = spot.replace(/[^\w-]/g, c => '#' + c.charCodeAt(0).toString(16).padStart(2, '0'));
    const halaman = { putih: [[0]], warna: [[1]], potong: [[2]], dua: [[0, 1], [2]] }[mode] || [[0, 1, 2]], cPutih = spotPutih ? '/White cs 1 scn' : lihat ? '0 0 0 0 k' : '0 0 0 1 k';
    const obj = [null], tambah = o => (obj.push(o), obj.length - 1);
    const aliran = async (kamus, isi) => { const z = await kempis(enc.encode(isi)); return { kamus: `${kamus} /Filter /FlateDecode /Length ${z.length}`, z }; };
    const kat = tambah(''), hal = tambah('');
    const putih = spotPutih && tambah(`[/Separation /${namaSpot} /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 0 0 0.35] /N 1 >>]`);
    const potong = !['putih', 'warna', 'pratinjau'].includes(mode) && tambah('[/Separation /CutContour /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [0 1 0 0] /N 1 >>]');
    const gs = spotPutih && tambah('<< /Type /ExtGState /OP true /op true /OPM 1 >>');
    const lap = (penuh ? [spot, 'CMYK', 'CutContour'] : []).map(n => tambah(`<< /Type /OCG /Name (${n}) >>`));
    const resGS = gs ? ` /ExtGState << /G0 ${gs} 0 R >>` : '', resW = `<<${putih ? ` /ColorSpace << /White ${putih} 0 R >>` : ''}${resGS} >>`, resK = `<<${potong ? ` /ColorSpace << /CutContour ${potong} 0 R >>` : ''}${resGS} >>`;
    const form = {}, bentuk = async (k, u, isi) => form[k] ??= tambah(await aliran(`/Type /XObject /Subtype /Form /BBox [-1 -1 ${N(D[u].w * MM + 1)} ${N(D[u].h * MM + 1)}] /Resources ${k[0] === 'K' ? resK : k[0] === 'W' ? resW : `<<${resGS} >>`}`, isi));
    const kids = [];
    for (const L of lembar) for (const pakaiLapis of halaman) {
      const bagian = ['', '', ''], pakai = new Set();
      for (const p of L) {
        const d = D[p.u], kW = `W_${p.u}_${p.v}`.replace(/-/g, ''), kC = `C_${p.u}`, kK = `K_${p.u}`;
        if (pakaiLapis.includes(0)) await bentuk(kW, p.u, `${g0}${cPutih}\n${d.alas}\n${d.putih[p.v]}`);
        if (pakaiLapis.includes(1)) await bentuk(kC, p.u, `${g0}0.78 0.05 0.2 0 k\n${d.biru}`);
        if (pakaiLapis.includes(2)) await bentuk(kK, p.u, `${g0}${lihat ? '0 0 0 0 K' : '/CutContour CS 1 SCN'} 0.25 w\n${sudut(d.w * MM, d.h * MM, 4 * MM)}`);
        if (lihat) await bentuk(`J_${p.u}_${p.v}`.replace(/-/g, ''), p.u, `${JUS[p.v]} k\n${sudut(d.w * MM, d.h * MM, 4 * MM).replace(/S$/, 'f')}`);
        const x = p.x * MM, y = (H - p.y - p.h) * MM, cm = p.r ? `0 1 -1 0 ${N(x + p.w * MM)} ${N(y)}` : `1 0 0 1 ${N(x)} ${N(y)}`;
        [lihat ? [`J_${p.u}_${p.v}`.replace(/-/g, ''), kW] : [kW], [kC], [kK]].forEach((ks, i) => { if (pakaiLapis.includes(i)) for (const k of ks) bagian[i] += `q ${cm} cm /${k} Do Q\n`, pakai.add(k); });
      }
      const isi = tambah(await aliran('', bagian.map((b, i) => penuh ? `/OC /L${i} BDC\n/G0 gs\n${b}EMC\n` : b).join('')));
      const kotak = `[0 0 ${N(W * MM)} ${N(H * MM)}]`;
      kids.push(tambah(`<< /Type /Page /Parent ${hal} 0 R /MediaBox ${kotak} /TrimBox ${kotak} /Contents ${isi} 0 R /Resources <<${resGS}${penuh ? ` /Properties << ${lap.map((o, i) => `/L${i} ${o} 0 R`).join(' ')} >>` : ''} /XObject << ${[...pakai].map(k => `/${k} ${form[k]} 0 R`).join(' ')} >> >> >>`));
    }
    const semua = lap.map(o => `${o} 0 R`).join(' ');
    obj[kat] = `<< /Type /Catalog /Pages ${hal} 0 R /ViewerPreferences << /PrintScaling /None >>${penuh ? ` /OCProperties << /OCGs [${semua}] /D << /ON [${semua}] /Order [${semua}] >> >>` : ''} >>`;
    obj[hal] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`;
    const info = tambah(`<< /Title (${judul}) /Creator (Jushiji) >>`);
    const potongan = [], pos = []; let n = 0; const tulis = b => { if (typeof b === 'string') b = enc.encode(b); potongan.push(b); n += b.length; };
    tulis(penuh ? '%PDF-1.6\n' : '%PDF-1.4\n'); tulis(new Uint8Array([37, 226, 227, 207, 211, 10]));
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
  // ZIP tanpa kompresi, isi PDF sudah terkompresi
  const TB = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; });
  root.crc32 = b => { let c = -1; for (const x of b) c = TB[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };
  async function buatZIP(berkas) {
    const isi = [], pusat = []; let pos = 0;
    const t = new Date(), jam = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, tgl = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate();
    for (const [nama, blob] of berkas) {
      const b = new Uint8Array(await blob.arrayBuffer()), n = enc.encode(nama), c = crc32(b);
      const h = new DataView(new ArrayBuffer(30)); [[0, 0x04034b50, 4], [4, 20, 2], [6, 2048, 2], [8, 0, 2], [10, jam, 2], [12, tgl, 2], [14, c, 4], [18, b.length, 4], [22, b.length, 4], [26, n.length, 2], [28, 0, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
      const p = new DataView(new ArrayBuffer(46)); p.setUint32(0, 0x02014b50, true); p.setUint16(4, 20, true); new Uint8Array(p.buffer).set(new Uint8Array(h.buffer, 4, 26), 6); p.setUint32(42, pos, true);
      isi.push(h.buffer, n, b); pusat.push(p.buffer, n); pos += 30 + n.length + b.length;
    }
    const pj = pusat.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, berkas.length, true); e.setUint16(10, berkas.length, true); e.setUint32(12, pj, true); e.setUint32(16, pos, true);
    return new Blob([...isi, ...pusat, e.buffer], { type: 'application/zip' });
  }
  root.buatPDF = buatPDF; root.buatZIP = buatZIP;
})(globalThis);
