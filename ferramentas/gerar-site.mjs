// Gera em site/ as páginas públicas prontas, a partir de dados/ (o que está no painel). É o que o Cloudflare publica.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { abrirBase } from '../servidor/base.mjs'; import { paginas } from '../servidor/paginas.mjs';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DADOS = process.env.PRUMO_DADOS || path.join(RAIZ, 'dados'), SITE = path.join(RAIZ, 'site'), LIMITE = 25 * 1024 * 1024;
if (!fs.existsSync(path.join(DADOS, 'prumo.sqlite'))) { console.error('Abra primeiro o Portfólio neste computador: ainda não há dados.'); process.exit(1); }
const b = abrirBase(DADOS), url = (process.env.PRUMO_URL || '').replace(/\/$/, ''), pag = paginas(b, () => url, { fixo: true });
const por = (nome, texto) => { const f = path.join(SITE, nome); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, texto); }, copiar = (de, nome) => { const f = path.join(SITE, nome); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(de, f); };
fs.rmSync(SITE, { recursive: true, force: true });
const publicados = b.todos("select id,slug,tipo from produtos where estado='publicado'"), rotas = ['/', ...publicados.map(p => '/solucao/' + p.slug), '/termos', '/privacidade', '/licenciamento'], imagens = new Set();
for (const r of rotas) { const h = pag.ver(r); for (const m of h.matchAll(/\/imagem\/([\w.-]+)/g)) imagens.add(m[1]); por(r === '/' ? 'index.html' : r.slice(1) + '.html', h); }
por('404.html', pag.erro(404, 'Esta página não existe.')); por('robots.txt', 'User-agent: *\nAllow: /\n'); if (url) por('sitemap.xml', pag.mapa());
for (const i of imagens) copiar(path.join(DADOS, 'imagens', i), 'imagem/' + i);
const PRIVADO = new Set(['painel.js', 'conta.js', 'comum.js', 'icones.js']);
fs.cpSync(path.join(RAIZ, 'publico'), path.join(SITE, 'estatico'), { recursive: true, filter: f => !PRIVADO.has(path.basename(f)) });
// Só ferramentas gratuitas: um ficheiro pago nunca entra aqui.
for (const p of publicados.filter(p => p.tipo === 'gratuito')) for (const k of ['windows', 'android']) {
  const v = b.um('select id,nome,ficheiro,tamanho from versoes where produto=? and plataforma=? and publicada=1 order by criado desc,id desc', p.id, k); if (!v) continue;
  if (v.tamanho > LIMITE) throw new Error(`${v.nome} passa de 25 MB, o limite do Cloudflare.`); copiar(path.join(DADOS, 'ficheiros', v.ficheiro), `ficheiros/${v.id}/${v.nome}`);
}
por('_headers', `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
/ficheiros/*
  Content-Disposition: attachment
/imagem/*
  Cache-Control: public, max-age=31536000, immutable
/estatico/letra/*
  Cache-Control: public, max-age=31536000
`);
b.fechar(); console.log(`site/ pronto: ${rotas.length} páginas, ${imagens.size} imagens.`);
