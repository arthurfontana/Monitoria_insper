// Servidor local: arquivos de public/ + funções de api/ (como na Vercel).
//   node scripts/dev.mjs                → usa um Upstash simulado em memória
//   MONITORIA_KV_REST_API_URL=... MONITORIA_KV_REST_API_TOKEN=... MONITORIA_KEY_PREFIX=mon:test: node scripts/dev.mjs
//                                       → usa o banco real, com chaves mon:test:* (regra 5 do guia)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startFakeUpstash } from './fake-upstash.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

export async function startDev({ port = 0, fake = !(process.env.MONITORIA_KV_REST_API_URL || process.env.STORAGE_KV_REST_API_URL || process.env.KV_REST_API_URL), seed } = {}) {
  let upstash = null;
  if (fake) {
    upstash = await startFakeUpstash({ seed });
    process.env.MONITORIA_KV_REST_API_URL = upstash.url;
    process.env.MONITORIA_KV_REST_API_TOKEN = upstash.token;
    process.env.MONITORIA_KV_REST_API_READ_ONLY_TOKEN = upstash.roToken;
  }
  const handlers = {
    '/api/respostas': (await import(pathToFileURL(path.join(ROOT, 'api/respostas.js')))).default,
    '/api/resumo': (await import(pathToFileURL(path.join(ROOT, 'api/resumo.js')))).default,
  };
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const h = handlers[u.pathname];
    if (h) { // imita os helpers da Vercel (req.query, req.body, res.status().json())
      let body = ''; for await (const d of req) body += d;
      req.query = Object.fromEntries(u.searchParams);
      try { req.body = body ? JSON.parse(body) : undefined; } catch { req.body = body; }
      res.status = (c) => { res.statusCode = c; return res; };
      res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
      return h(req, res);
    }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(PUB, p);
    if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
    res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream');
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, upstash, close: () => { server.close(); upstash?.close(); } };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const s = await startDev({ port: Number(process.env.PORT || 8080) });
  console.log(`Monitoria em ${s.url}  (${s.upstash ? 'banco SIMULADO em memória' : 'banco real'})`);
}
