'use strict';

const http = require('http');
const { createStore, loadBackend, post } = require('./gas-mock');

function start(port) {
  const store = createStore();
  const ctx = loadBackend(store);
  ctx.skapaForstaAdmin();
  const adminKod = store.logs.filter((l) => /^\d{6}$/.test(l)).pop();
  store.logs = [];
  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://127.0.0.1');
      const params = {};
      url.searchParams.forEach((v, k) => { params[k] = v; });
      const svar = ctx.doGet({ parameter: params });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(svar.getContent());
      return;
    }
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let data = {};
      try { data = JSON.parse(body || '{}'); } catch (e) { data = {}; }
      const svar = post(ctx, data);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(svar));
    });
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve({ server, store, ctx, adminKod, port }));
  });
}

if (require.main === module) {
  start(Number(process.env.PORT || 8787)).then((s) => {
    process.stdout.write('mock-ready\n');
    process.stdin.on('data', () => {});
    s.server.on('close', () => process.exit(0));
  });
}

module.exports = { start };
