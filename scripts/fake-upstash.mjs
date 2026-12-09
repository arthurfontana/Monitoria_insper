// Upstash Redis REST simulado em memória (só para desenvolvimento/testes).
// Implementa apenas os comandos que a Monitoria usa e registra tudo o que foi enviado.
import http from 'node:http';

export function startFakeUpstash({ token = 'dev-token', roToken = 'dev-ro-token', seed = {} } = {}) {
  const LEITURA = new Set(['HGETALL', 'HMGET', 'HLEN']);
  const db = new Map(Object.entries(seed).map(([key, v]) => [key, structuredClone(v)]));
  const log = [];
  const run = (c) => {
    const [name, key, ...a] = c; log.push(c);
    const h = () => { if (!db.has(key)) db.set(key, { type: 'hash', v: {} }); return db.get(key).v; };
    const l = () => { if (!db.has(key)) db.set(key, { type: 'list', v: [] }); return db.get(key).v; };
    switch (String(name).toUpperCase()) {
      case 'HGETALL': { const o = db.get(key)?.v || {}; return Object.entries(o).flat(); }
      case 'HMGET': { const o = db.get(key)?.v || {}; return a.map((f) => (f in o ? o[f] : null)); }
      case 'HSET': { const o = h(); let n = 0; for (let i = 0; i < a.length; i += 2) { if (!(a[i] in o)) n++; o[a[i]] = a[i + 1]; } return n; }
      case 'HLEN': return Object.keys(db.get(key)?.v || {}).length;
      case 'LPUSH': { const L = l(); L.unshift(...a.slice().reverse()); return L.length; }
      case 'LTRIM': { const L = l(); const s = +a[0], e = +a[1]; db.get(key).v = L.slice(s, e + 1); return 'OK'; }
      default: throw new Error(`ERR comando não suportado no simulador: ${name}`);
    }
  };
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      res.setHeader('content-type', 'application/json');
      const auth = req.headers.authorization;
      if (auth !== `Bearer ${token}` && auth !== `Bearer ${roToken}`) { res.statusCode = 401; return res.end('{"error":"Unauthorized"}'); }
      try {
        const cmds = JSON.parse(body);
        const lista = req.url.startsWith('/multi-exec') ? cmds : [cmds];
        if (auth === `Bearer ${roToken}` && lista.some((c) => !LEITURA.has(String(c[0]).toUpperCase()))) {
          res.statusCode = 403; return res.end('{"error":"NOPERM token somente leitura"}');
        }
        if (req.url.startsWith('/multi-exec')) {
          const out = cmds.map((c) => { try { return { result: run(c) }; } catch (e) { return { error: e.message }; } });
          return res.end(JSON.stringify(out));
        }
        return res.end(JSON.stringify({ result: run(cmds) }));
      } catch (e) { res.statusCode = 400; return res.end(JSON.stringify({ error: e.message })); }
    });
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${server.address().port}`, token, roToken, db, log, close: () => server.close(),
  })));
}
