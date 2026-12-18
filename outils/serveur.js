// Petit serveur local pour essayer le jeu : node outils/serveur.js puis http://localhost:8123
const http = require('http'), fs = require('fs'), path = require('path');
const base = path.join(__dirname, '../jeu');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
http.createServer((q, r) => {
  const f = path.join(base, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!f.startsWith(base + path.sep)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': types[path.extname(f)] || 'text/plain', 'Cache-Control': 'no-store' }); r.end(d); });
}).listen(8123, '127.0.0.1', () => console.log('http://localhost:8123'));
