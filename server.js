const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(path.join(__dirname, 'kutuphane.db'));
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
const yazarId = ad => {
  db.prepare('INSERT OR IGNORE INTO yazar(ad) VALUES(?)').run(ad);
  return db.prepare('SELECT id FROM yazar WHERE ad=?').get(ad).id;
};
http.createServer((req, res) => {
  const send = (code, data) => { res.writeHead(code, {'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(data)); };
  if (req.url === '/') { res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(__dirname, 'index.html'))); }
  const m = req.url.match(/^\/api\/kitap(?:\/(\d+))?$/);
  if (!m) return send(404, {hata:'Bulunamadı'});
  const id = m[1] && Number(m[1]);
  let body = '';
  req.setEncoding('utf8');
  req.on('data', c => body += c);
  req.on('end', () => {
    try {
      if (req.method === 'GET') return send(200, db.prepare('SELECT k.id,k.ad,y.ad AS yazar,k.stok FROM kitap k JOIN yazar y ON y.id=k.yazar_id ORDER BY k.ad').all());
      if (req.method === 'DELETE' && id) { db.prepare('DELETE FROM kitap WHERE id=?').run(id); return send(200, {}); }
      if (req.method === 'POST' || (req.method === 'PUT' && id)) {
        const k = JSON.parse(body), ad = String(k.ad||'').trim(), yazar = String(k.yazar||'').trim(), stok = Number(k.stok);
        if (!ad || !yazar || !Number.isInteger(stok) || stok < 0) return send(400, {hata:'Kitap adı, yazar ve geçerli stok girin.'});
        if (id) db.prepare('UPDATE kitap SET ad=?,yazar_id=?,stok=? WHERE id=?').run(ad, yazarId(yazar), stok, id);
        else db.prepare('INSERT INTO kitap(ad,yazar_id,stok) VALUES(?,?,?)').run(ad, yazarId(yazar), stok);
        return send(200, {});
      }
      send(405, {hata:'Desteklenmeyen işlem'});
    } catch (e) { send(400, {hata:'İşlem yapılamadı: ' + e.message}); }
  });
}).listen(3000, '127.0.0.1', () => console.log('http://localhost:3000'));
