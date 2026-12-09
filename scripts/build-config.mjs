// Gera public/config.js a partir das variáveis de ambiente (rodado pela Vercel no build).
// Aceita os nomes mais comuns, para reaproveitar as variáveis de outro projeto:
//   SUPABASE_URL | NEXT_PUBLIC_SUPABASE_URL | VITE_SUPABASE_URL
//   SUPABASE_ANON_KEY | SUPABASE_PUBLISHABLE_KEY | NEXT_PUBLIC_SUPABASE_ANON_KEY | VITE_SUPABASE_ANON_KEY
//   MONITORIA_TURMA (opcional; padrão "principal")
// A chave anon/publishable é pública por definição (vai para o navegador);
// a segurança vem das regras RLS em supabase/schema.sql. NUNCA use a service_role aqui.
import { writeFileSync } from 'node:fs';

const pick = (...names) => names.map((n) => process.env[n]).find((v) => v && v.trim())?.trim() || '';

const url = pick('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'VITE_SUPABASE_URL');
const key = pick('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY');
const turma = pick('MONITORIA_TURMA');

if (/service_role/.test(key) || key.startsWith('sb_secret_')) {
  console.error('ERRO: a chave informada é secreta (service_role/secret). Use a chave anon/publishable.');
  process.exit(1);
}

const cfg = { supabaseUrl: url, supabaseAnonKey: key, ...(turma ? { turma } : {}) };
writeFileSync('public/config.js', `window.MONITORIA_CONFIG = ${JSON.stringify(cfg, null, 1)};\n`);
console.log(url && key
  ? `config.js gerado para ${new URL(url).host}`
  : 'AVISO: SUPABASE_URL/SUPABASE_ANON_KEY ausentes — o site vai funcionar em modo local (sem banco).');
