// Sert le jeu (dossier public) et relaie les joueurs d'un meme salon
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const racine = path.join(__dirname, 'public');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.png': 'image/png', '.pck': 'application/octet-stream' };

const serveur = http.createServer((req, res) => {
  let nom = req.url.split('?')[0];
  if (nom === '/') nom = '/index.html';
  const fichier = path.join(racine, path.normalize(nom));
  if (!fichier.startsWith(racine + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(fichier, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Introuvable'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(fichier)] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server: serveur, maxPayload: 2000 });
let prochain = 1;
const envoyer = (salon, msg, sauf) => {
  for (const c of wss.clients)
    if (c !== sauf && c.salon === salon && c.readyState === 1) c.send(JSON.stringify(msg));
};
wss.on('connection', (ws) => {
  ws.id = String(prochain++);
  ws.on('error', () => {});
  ws.on('message', (data) => {
    let d;
    try { d = JSON.parse(data); } catch { return; }
    if (!d || typeof d !== 'object') return;
    if (d.t === 'join') { ws.salon = String(d.salon).slice(0, 60); return; }
    if (!ws.salon) return;
    if (d.t === 'etat') envoyer(ws.salon, { ...d, id: ws.id }, ws);
    if (d.t === 'touche')
      for (const c of wss.clients)
        if (c.id === d.cible && c.salon === ws.salon) c.send(JSON.stringify({ t: 'touche', d: d.d }));
  });
  ws.on('close', () => { if (ws.salon) envoyer(ws.salon, { t: 'parti', id: ws.id }, ws); });
});
const port = process.env.PORT || 8080;
serveur.listen(port, () => console.log('Jeu sur http://localhost:' + port));
