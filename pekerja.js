importScripts('susun.js?v=5');
onmessage = e => { let r; try { r = susun(e.data.opsi); } catch (x) { r = { galat: 'rusak', pesan: String(x) }; } postMessage({ id: e.data.id, r }); };
