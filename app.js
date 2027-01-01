const $ = s => document.querySelector(s), MM = 72 / 25.4, NS = 'http://www.w3.org/2000/svg';
const UKURAN = [['50ml', '50 ml'], ['150ml', '150 ml'], ['250ml', '250 ml'], ['1liter', '1 liter']];
const VARIAN = [['sunny-glow', 'Sunny Glow', '#f59a1b'], ['breezy-fit', 'Breezy Fit', '#7db249'], ['bloomy-hydrate', 'Bloomy Hydrate', '#f47c7c']];
const KERTAS = [['A3+ (325 x 485 mm)', 325, 485, 'A3plus', 12.5, 17.5], ['A3+ (320 x 480 mm)', 320, 480, 'A3plus', 10, 15], ['A3 (297 x 420 mm)', 297, 420, 'A3'], ['A4 (210 x 297 mm)', 210, 297, 'A4'], ['A2 (420 x 594 mm)', 420, 594, 'A2'], ['B2 (500 x 707 mm)', 500, 707, 'B2'], ['Ukuran sendiri', 0, 0, '']];
const angka = (v, d = 0) => v.toLocaleString('id-ID', { maximumFractionDigits: d });

// ---------- isian ----------
$('#jumlah').innerHTML = `<thead><tr><th></th>${UKURAN.map(u => `<th scope="col">${u[1]}</th>`).join('')}</tr></thead><tbody>${VARIAN.map(v => `<tr><th scope="row"><div class="nama"><span class="titik" style="background:${v[2]}"></span>${v[1]}</div></th>${UKURAN.map(u => `<td><input type="number" min="0" max="9999" step="1" inputmode="numeric" value="2" data-u="${u[0]}" data-v="${v[0]}" aria-label="${v[1]} ${u[1]}"></td>`).join('')}</tr>`).join('')}</tbody>`;
$('#kertas').innerHTML = KERTAS.map((k, i) => `<option value="${i}">${k[0]}</option>`).join('');
const kolom = [...document.querySelectorAll('#jumlah input')], lain = ['kertas', 'kw', 'kh', 'mx', 'my', 'jarak', 'isi', 'putar', 'spot'].map(i => $('#' + i));
const KUNCI = 'jushiji-stiker-2';
try { const s = JSON.parse(localStorage.getItem(KUNCI)); if (s) { kolom.forEach((k, i) => k.value = s.q[i] ?? 0); lain.forEach((k, i) => { if (s.o[i] != null) k.type === 'checkbox' ? k.checked = s.o[i] : k.value = s.o[i]; }); } } catch { }
if (!$('#kertas').value) $('#kertas').value = 0;
const simpan = () => { try { localStorage.setItem(KUNCI, JSON.stringify({ q: kolom.map(k => k.value), o: lain.map(k => k.type === 'checkbox' ? k.checked : k.value) })); } catch { } };

// ---------- simbol pratinjau ----------
const jalur = t => t.replace(/ f(?=\n|$)/g, '').replace(/((?:-?[\d.]+ )+)([mlc])/g, (_, a, b) => b.toUpperCase() + a).replace(/h/g, 'Z');
const simbol = UKURAN.map(([u]) => { const d = DESAIN[u], t = `matrix(${1 / MM} 0 0 ${-1 / MM} 0 ${d.h})`;
  return `<g id="d-${u}"><path transform="${t}" fill="#fff" d="${jalur(d.alas)}"/><path transform="${t}" fill="#00a3b4" d="${jalur(d.biru)}"/></g>` + VARIAN.map(([v, , w]) => `<g id="d-${u}-${v}"><rect width="${d.w}" height="${d.h}" rx="4" fill="${w}"/><use href="#d-${u}"/><path transform="${t}" fill="#fff" d="${jalur(d.putih[v])}"/></g>`).join(''); }).join('');
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${simbol}</defs></svg>`);

// ---------- hitung ----------
let pekerja, id = 0, hasil = null, hal = 0, tunda;
function jalankan(opsi, cb) {
  const n = ++id; if (pekerja) pekerja.terminate();
  pekerja = new Worker('pekerja.js?v=2');
  pekerja.onmessage = e => { if (e.data.id === n && n === id) cb(e.data.r); };
  pekerja.onerror = () => { if (n === id) cb({ galat: 'rusak' }); };
  pekerja.postMessage({ id: n, opsi });
}
function berhenti(teks, salah) { id++; if (pekerja) pekerja.terminate(); hasil = null; $('#kanvas').innerHTML = ''; $('#kanvas').className = ''; $('#rinci').innerHTML = ''; $('#halaman').hidden = true; $('#unduh').disabled = true; $('#status').textContent = teks; $('#status').className = salah ? 'salah' : ''; }
function hitung() {
  const k = KERTAS[$('#kertas').value]; $('#khusus').hidden = !!k[1]; simpan();
  const cek = [$('#spot'), ...kolom, $('#mx'), $('#my'), $('#jarak'), ...(k[1] ? [] : [$('#kw'), $('#kh')])].find(x => !x.checkValidity() || (!kolom.includes(x) && x.value.trim() === ''));
  if (cek === $('#spot')) return berhenti('Nama warna tinta putih: pakai huruf, angka, spasi, _ atau -.', true);
  if (cek) return berhenti(`${cek.getAttribute('aria-label') || cek.parentNode.firstChild.textContent}: isi angka ${cek.min} sampai ${cek.max}.`, true);
  const W = k[1] || +$('#kw').value, H = k[2] || +$('#kh').value, mx = +$('#mx').value, my = +$('#my').value, jarak = +$('#jarak').value;
  $('#area').textContent = `Area cetak ${angka(W - 2 * mx, 1)} x ${angka(H - 2 * my, 1)} mm.`;
  const minta = {}; kolom.forEach(x => (minta[x.dataset.u] ??= {})[x.dataset.v] = +x.value || 0);
  const butuh = UKURAN.map(([u]) => VARIAN.reduce((s, [v]) => s + minta[u][v], 0));
  if (!butuh.some(Boolean)) return berhenti('Isi jumlah minimal satu stiker.');
  $('#status').textContent = 'Mencari susunan terpadat…'; $('#status').className = ''; $('#unduh').disabled = true; $('#kanvas').className = 'sibuk';
  jalankan({ ukuran: UKURAN.map(([u]) => ({ w: DESAIN[u].w, h: DESAIN[u].h })), butuh, W, H, mx, my, jarak, putar: $('#putar').checked, isi: $('#isi').checked }, r => {
    if (r.galat === 'takmuat') return berhenti(`Stiker ${r.takMuat.map(i => UKURAN[i][1]).join(' dan ')} tidak muat di kertas ini.`, true);
    if (r.galat === 'terlalubanyak') return berhenti('Lebih dari 500 lembar. Kurangi jumlahnya atau pakai kertas lebih besar.', true);
    if (r.galat) return berhenti('Susunan gagal dihitung. Muat ulang halaman ini.', true);
    // bagikan varian: penuhi pesanan dulu, tambahan dibagi rata
    const dapat = {}, antre = {}, giliran = {};
    UKURAN.forEach(([u]) => { dapat[u] = {}; antre[u] = VARIAN.flatMap(([v]) => Array(minta[u][v]).fill(v)); giliran[u] = VARIAN.map(v => v[0]).filter(v => minta[u][v]); });
    const lembar = r.lembar.map(L => L.map(p => { const u = UKURAN[p.i][0]; let v = antre[u].shift(); if (!v) { v = giliran[u].shift(); giliran[u].push(v); } dapat[u][v] = (dapat[u][v] || 0) + 1; return { u, v, x: p.x, y: p.y, w: p.w, h: p.h, r: p.r }; }));
    hasil = { lembar, W, H, mx, my, jarak, dapat, spot: $('#spot').value.trim(), nama: k[3] || `${W}x${H}mm` }; hal = 0;
    const total = lembar.reduce((s, L) => s + L.length, 0);
    $('#status').textContent = `${angka(lembar.length)} lembar, ${angka(total)} stiker, ruang terisi ${angka(r.terpakai * 100)}%`;
    $('#unduh').disabled = false; $('#kanvas').className = ''; gambar(); rinci(minta, dapat);
  });
}
function gambar() {
  const { lembar, W, H, mx, my } = hasil;
  $('#kanvas').innerHTML = `<svg xmlns="${NS}" viewBox="0 0 ${W} ${H}" style="width:min(100%,${(74 * W / H).toFixed(2)}vh)" role="img" aria-label="Pratinjau lembar ${hal + 1}"><rect x="${mx}" y="${my}" width="${W - 2 * mx}" height="${H - 2 * my}" fill="none" stroke="#b9cdd0" stroke-width=".4" stroke-dasharray="2 2"/>${lembar[hal].map(p => `<use href="#d-${p.u}-${p.v}" transform="${p.r ? `matrix(0 -1 1 0 ${p.x} ${p.y + p.h})` : `translate(${p.x} ${p.y})`}"/>`).join('')}</svg>`;
  $('#halaman').hidden = lembar.length < 2; $('#no').textContent = `Lembar ${hal + 1} dari ${lembar.length}`; $('#mundur').disabled = !hal; $('#maju').disabled = hal === lembar.length - 1;
}
function rinci(minta, dapat) {
  $('#rinci').innerHTML = `<table><thead><tr><th scope="col">Hasil cetak</th>${UKURAN.map(u => `<th scope="col">${u[1]}</th>`).join('')}</tr></thead><tbody>${VARIAN.map(([v, n, w]) => `<tr><th scope="row"><div class="nama"><span class="titik" style="background:${w}"></span>${n}</div></th>${UKURAN.map(([u]) => { const d = dapat[u][v] || 0, x = d - minta[u][v]; return `<td>${d ? angka(d) : '–'}${x ? ` <em>(+${angka(x)})</em>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
}
function catatan(h) {
  const isi = UKURAN.flatMap(([u, n]) => VARIAN.filter(([v]) => h.dapat[u][v]).map(([v, m]) => `- ${m} ${n} (${DESAIN[u].w} x ${DESAIN[u].h} mm): ${h.dapat[u][v]} pcs`));
  return ['CATATAN CETAK STIKER JUSHIJI', '', `Kertas  : ${h.W} x ${h.H} mm, ${h.lembar.length} lembar, satu halaman PDF = satu lembar (kecuali file 5)`, 'Bahan   : stiker bening (transparan), tahan air dan tahan dingin', 'Skala   : 100%, jangan "fit to page"', 'Cetak   : di permukaan atas, tidak dicerminkan', 'Urutan  : tinta putih dulu, lalu warna CMYK di atasnya', 'Potong  : kiss cut mengikuti garis potong, sudut bulat radius 4 mm', `Area cetak ${angka(h.W - 2 * h.mx, 1)} x ${angka(h.H - 2 * h.my, 1)} mm (tepi kiri-kanan ${angka(h.mx, 1)} mm, atas-bawah ${angka(h.my, 1)} mm), jarak antar stiker ${angka(h.jarak, 1)} mm`, '',
    'ISI PAKET', '1-lengkap-berlapis.pdf', `   Satu file dengan tiga lapisan: tinta putih (spot "${h.spot}"), warna CMYK, garis potong (spot "CutContour").`, '   Tinta putih tampil ABU-ABU di layar supaya terlihat. Hasil cetaknya harus PUTIH.',
    '2-tinta-putih-K100.pdf', '   Hanya area tinta putih, ditandai hitam K100. Semua yang hitam dicetak PUTIH solid.', '3-warna-logo-CMYK.pdf', '   Hanya warna logo, C78 M5 Y20 K0.', '4-garis-potong.pdf', '   Hanya jalur pisau, vektor. JANGAN DICETAK.', '5-dua-halaman-gambar-lalu-potong.pdf', `   Halaman ganjil gambar (tinta putih spot "${h.spot}" dan CMYK), halaman genap garis potong di posisi yang sama.`, 'contoh-hasil-JANGAN-DICETAK.pdf', '   Gambaran hasil setelah ditempel di kemasan berisi jus.', '',
    'Pakai SALAH SATU: file 1, atau file 2 + 3 + 4, atau file 5.', 'Ukuran halaman dan posisinya sama persis.', 'Semua teks sudah menjadi kurva. Latar stiker bening sampai tepi, jadi tidak ada gambar di area bleed.', '',
    'JUMLAH', ...isi, '', 'MOHON DICEK', '- Apakah nama spot color tinta putih sudah sesuai mesin.', '- Apakah tepi kosong cukup untuk tanda posisi mesin potong.', '- Garis halus logo di stiker 50, 150, dan 250 ml: sebagian tebalnya sekitar 0,1 mm atau kurang.', '- Cetak satu lembar uji dulu sebelum cetak banyak.', ''].join('\r\n');
}
const ubah = () => { clearTimeout(tunda); tunda = setTimeout(hitung, 350); };
$('#kertas').addEventListener('input', () => { const k = KERTAS[$('#kertas').value]; if (k[1]) { $('#mx').value = k[4] ?? 10; $('#my').value = k[5] ?? 10; } });
$('#form').addEventListener('input', e => { if (e.target.id !== 'nSama') ubah(); });
$('#form').addEventListener('submit', e => { e.preventDefault(); hitung(); });
kolom.forEach(k => k.addEventListener('focus', () => k.select()));
$('#samakan').onclick = () => { const n = $('#nSama'); if (n.reportValidity()) { kolom.forEach(k => k.value = +n.value || 0); hitung(); } };
$('#kosong').onclick = () => { kolom.forEach(k => k.value = 0); hitung(); };
$('#mundur').onclick = () => { hal--; gambar(); }; $('#maju').onclick = () => { hal++; gambar(); };
$('#unduh').onclick = async () => {
  const b = $('#unduh'), h = hasil; b.disabled = true; b.textContent = 'Menyiapkan…';
  try {
    const nama = `stiker-jushiji-${h.nama}-${h.lembar.length}-lembar`, berkas = [];
    for (const [f, mode] of [['1-lengkap-berlapis', 'lengkap'], ['2-tinta-putih-K100', 'putih'], ['3-warna-logo-CMYK', 'warna'], ['4-garis-potong', 'potong'], ['5-dua-halaman-gambar-lalu-potong', 'dua'], ['contoh-hasil-JANGAN-DICETAK', 'pratinjau']]) berkas.push([`${nama}/${f}.pdf`, await buatPDF(DESAIN, h.lembar, h.W, h.H, `${nama} ${mode}`, mode, h.spot)]);
    berkas.push([`${nama}/BACA-DULU-catatan-percetakan.txt`, new Blob([catatan(h)], { type: 'text/plain' })]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(await buatZIP(berkas)); a.download = nama + '.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  catch (e) { console.error(e); $('#status').textContent = 'Paket cetak gagal dibuat. Coba perbarui browser kamu.'; $('#status').className = 'salah'; }
  b.textContent = 'Unduh paket cetak'; b.disabled = !hasil;
};
hitung();
