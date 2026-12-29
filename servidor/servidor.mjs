import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
import { abrirBase } from './base.mjs'; import { cifrar, confere, Erro, limitador, resumo, segredo } from './seguranca.mjs'; import { vendas, DIA } from './vendas.mjs'; import { administrar } from './administracao.mjs'; import { paginas } from './paginas.mjs'; import { semear } from './semente.mjs';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PUBLICO = path.join(RAIZ, 'publico');
const TIPOS = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.apk': 'application/vnd.android.package-archive' };
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const texto = (v, max, nome, min = 0) => { const t = String(v ?? '').trim(); if (t.length < min) throw new Erro(400, `Falta preencher: ${nome}.`); if (t.length > max) throw new Erro(400, `${nome}: texto demasiado longo.`); return t; };
const email = v => { const e = texto(v, 160, 'Email', 3).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Erro(400, 'Escreva um email válido.'); return e; };
const senha = v => { const s = String(v ?? ''); if (s.length < 10) throw new Erro(400, 'A palavra-passe precisa de 10 caracteres ou mais.'); if (s.length > 200) throw new Erro(400, 'Palavra-passe demasiado longa.'); return s; };

export async function criarServidor({ pasta, porta = 8770, anfitriao = '127.0.0.1', endereco = '', proxy = false, limites = true, semente = true } = {}) {
  const b = abrirBase(pasta), v = vendas(b), codigoAdmin = segredo(9);
  if (semente && !b.um('select 1 from categorias')) semear(b, pasta, semente === true ? {} : semente);
  const adm = administrar(b, v, pasta), pag = paginas(b, () => endereco), haAdmin = () => !!b.um("select 1 from utilizadores where papel='admin'");
  const porConta = limitador(6, 15 * 60e3), porIp = limitador(40, 15 * 60e3), porRegisto = limitador(10, 60 * 60e3);
  const corpo = (q, max = 2e5) => new Promise((ok, no) => { const p = []; let n = 0; q.on('data', c => { n += c.length; if (n > max) { no(new Erro(413, 'Pedido demasiado grande.')); q.destroy(); } else p.push(c); }); q.on('end', () => { try { const d = JSON.parse(Buffer.concat(p).toString() || '{}'); if (!d || typeof d !== 'object' || Array.isArray(d)) throw 0; ok(d); } catch { no(new Erro(400, 'Pedido inválido.')); } }); q.on('error', no); });
  const quem = q => { const t = /(?:^|;\s*)prumo=([\w-]+)/.exec(q.headers.cookie || '')?.[1]; if (!t) return null; const u = b.um('select u.id,u.nome,u.email,u.telefone,u.papel,s.hash from sessoes s join utilizadores u on u.id=s.utilizador where s.hash=? and s.expira>? and u.activo=1', resumo(t), Date.now()); return u || null; };
  const seguro = q => endereco.startsWith('https:') || (proxy && q.headers['x-forwarded-proto'] === 'https');
  const bolacha = (q, r, t, idade) => r.setHeader('set-cookie', `prumo=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${idade}${seguro(q) ? '; Secure' : ''}`);
  const abrirSessao = (q, r, u) => { const t = segredo(); b.faz('delete from sessoes where expira<?', Date.now()); b.faz('insert into sessoes values(?,?,?)', resumo(t), u, Date.now() + 30 * DIA); bolacha(q, r, t, 30 * 86400); };
  const ip = q => (proxy && String(q.headers['x-forwarded-for'] || '').split(',').pop().trim()) || q.socket.remoteAddress;
  const versoesDe = (u, produto) => b.todos("select v.id,v.plataforma,v.versao,v.notas,v.tamanho,v.criado,v.publicada,v.produto,p.tipo,p.estado from versoes v join produtos p on p.id=v.produto where v.produto=? and v.publicada=1 order by v.criado desc,v.id desc", produto).map(x => ({ id: x.id, plataforma: x.plataforma, versao: x.versao, notas: x.notas, tamanho: x.tamanho, criado: x.criado, pode: v.podeDescarregar(u, x) }));

  const api = {
    async 'POST registar'(q, r) { const d = await corpo(q), i = ip(q); if (limites && porRegisto.cheio(i)) throw new Erro(429, 'Demasiadas contas criadas daqui. Tente mais tarde.'); const n = texto(d.nome, 100, 'Nome', 2), e = email(d.email), s = senha(d.senha); if (b.um('select 1 from utilizadores where email=?', e)) throw new Erro(409, 'Já existe uma conta com este email. Entre, ou peça um código novo à assistência.'); porRegisto.conta(i); const h = await cifrar(s), id = b.faz('insert into utilizadores(nome,email,telefone,senha,criado) values(?,?,?,?,?) on conflict(email) do nothing', n, e, texto(d.telefone, 30, 'Telefone'), h, Date.now()); if (!id.changes) throw new Erro(409, 'Já existe uma conta com este email.'); abrirSessao(q, r, Number(id.lastInsertRowid)); return {}; },
    async 'POST entrar'(q, r) { const d = await corpo(q), e = String(d.email ?? '').trim().toLowerCase().slice(0, 160), i = ip(q); if (limites && (porConta.cheio(e) || porIp.cheio(i))) throw new Erro(429, 'Demasiadas tentativas. Espere 15 minutos.'); const u = b.um('select id,senha,activo,papel from utilizadores where email=?', e), certo = await confere(String(d.senha ?? '').slice(0, 200), u?.senha); if (!certo || !u.activo) { porConta.conta(e); porIp.conta(i); throw new Erro(401, 'Email ou palavra-passe errados.'); } porConta.limpa(e); abrirSessao(q, r, u.id); return { papel: u.papel }; },
    async 'POST sair'(q, r, u) { if (u) b.faz('delete from sessoes where hash=?', u.hash); bolacha(q, r, '', 0); return {}; },
    async 'POST repor'(q, r) { const d = await corpo(q), s = senha(d.senha), h = await cifrar(s), t = b.um('select * from reposicoes where hash=? and expira>?', resumo(d.codigo), Date.now()); if (!t) throw new Erro(400, 'Este código já não serve. Peça outro.'); b.junto(() => { b.faz('update utilizadores set senha=? where id=?', h, t.utilizador); b.faz('delete from reposicoes where utilizador=?', t.utilizador); b.faz('delete from sessoes where utilizador=?', t.utilizador); }); abrirSessao(q, r, t.utilizador); return {}; },
    async 'GET eu'(q, r, u) { return { eu: u && { nome: u.nome, papel: u.papel }, primeira: !haAdmin() }; },
    async 'POST primeira'(q, r) { const d = await corpo(q); if (haAdmin()) throw new Erro(403, 'A administração já existe.'); if (limites && porIp.cheio(ip(q))) throw new Erro(429, 'Demasiadas tentativas. Espere 15 minutos.'); if (resumo(d.codigo) !== resumo(codigoAdmin)) { porIp.conta(ip(q)); throw new Erro(403, 'Código errado. Está na janela onde a Prumo foi aberta.'); } const n = texto(d.nome, 100, 'Nome', 2), e = email(d.email), h = await cifrar(senha(d.senha)); const id = b.junto(() => { if (haAdmin()) throw new Erro(403, 'A administração já existe.'); if (b.um('select 1 from utilizadores where email=?', e)) throw new Erro(409, 'Esse email já tem conta de cliente. Use outro.'); return b.faz("insert into utilizadores(nome,email,senha,papel,criado) values(?,?,?,'admin',?)", n, e, h, Date.now()).lastInsertRowid; }); abrirSessao(q, r, Number(id)); return {}; },
  };
  const minha = {
    async 'GET conta'(q, r, u) {
      const d = b.def(), licencas = b.todos('select l.id,l.codigo,l.nome,l.ambito,l.duracao,l.inicio,l.fim,l.actualizacoes_ate,l.activa,l.produto,p.nome produto_nome,p.slug,p.icone from licencas l join produtos p on p.id=l.produto where l.utilizador=? order by l.inicio desc', u.id).map(l => ({ ...l, valida: v.valida(l) }));
      return { eu: { nome: u.nome, email: u.email, telefone: u.telefone, papel: u.papel }, licencas, versoes: Object.fromEntries([...new Set(licencas.map(l => l.produto))].map(p => [p, versoesDe(u, p)])),
        pedidos: b.todos('select id,descricao,valor,metodo,referencia,estado,criado,confirmado from pedidos where utilizador=? order by criado desc,id desc', u.id),
        gratuitas: b.todos("select id,nome,slug,icone,web from produtos where tipo='gratuito' and estado='publicado' order by ordem,id").map(p => ({ ...p, versoes: versoesDe(u, p.id) })),
        pagamento: { mpesa: d.mpesa || '', emola: d.emola || '', titular: d.titular || '' }, contacto: { whatsapp: d.whatsapp || '', email: d.email || '' } };
    },
    async 'POST conta'(q, r, u) { const d = await corpo(q); b.faz('update utilizadores set nome=?,telefone=? where id=?', texto(d.nome, 100, 'Nome', 2), texto(d.telefone, 30, 'Telefone'), u.id); return {}; },
    async 'POST senha'(q, r, u) { const d = await corpo(q), k = 's' + u.id; if (limites && porConta.cheio(k)) throw new Erro(429, 'Demasiadas tentativas. Espere 15 minutos.'); const h = b.um('select senha from utilizadores where id=?', u.id).senha; if (!await confere(String(d.actual ?? '').slice(0, 200), h)) { porConta.conta(k); throw new Erro(403, 'A palavra-passe actual está errada.'); } const n = await cifrar(senha(d.senha)); b.faz('update utilizadores set senha=? where id=?', n, u.id); b.faz('delete from sessoes where utilizador=? and hash<>?', u.id, u.hash); return {}; },
    async 'POST pedir'(q, r, u) { return v.pedir(u.id, Number((await corpo(q)).oferta)); },
    async 'POST pedido'(q, r, u) { const d = await corpo(q), p = b.um("select id from pedidos where id=? and utilizador=? and estado='pendente'", Number(d.id), u.id); if (!p) throw new Erro(404, 'Pedido não encontrado.'); if (d.cancelar) b.faz("update pedidos set estado='cancelado' where id=?", p.id); else { if (!['M-Pesa', 'e-Mola'].includes(d.metodo)) throw new Erro(400, 'Escolha M-Pesa ou e-Mola.'); b.faz('update pedidos set metodo=?,referencia=? where id=?', d.metodo, texto(d.referencia, 60, 'Referência do pagamento', 4), p.id); } return {}; },
  };

  function enviarFicheiro(q, r, f, cab) {
    const t = fs.statSync(f), n = t.size, et = `"${n}-${Math.round(t.mtimeMs)}"`; let a = 0, z = n - 1, c = 200; cab = { ...cab, 'accept-ranges': 'bytes', etag: et };
    if (q.headers['if-none-match'] === et) { r.writeHead(304, cab); return r.end(); }
    const m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || ''); // retomar descargas: importante com rede fraca
    if (m && (m[1] || m[2]) && (!q.headers['if-range'] || q.headers['if-range'] === et)) { if (m[1]) { a = +m[1]; if (m[2]) z = Math.min(+m[2], z); } else a = Math.max(0, n - +m[2]); if (a > z) { r.writeHead(416, { 'content-range': `bytes */${n}` }); return r.end(); } c = 206; cab['content-range'] = `bytes ${a}-${z}/${n}`; }
    r.writeHead(c, { ...cab, 'content-length': n ? z - a + 1 : 0 }); if (q.method === 'HEAD' || !n) return r.end(); const s = fs.createReadStream(f, { start: a, end: z }); s.on('error', () => r.destroy()); r.on('close', () => s.destroy()); s.pipe(r);
  }
  const dentro = (base, nome) => { const f = path.resolve(base, nome); return f.startsWith(base + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };

  const s = http.createServer(async (q, r) => {
    r.setHeader('x-content-type-options', 'nosniff'); r.setHeader('referrer-policy', 'strict-origin-when-cross-origin'); r.setHeader('content-security-policy', CSP); r.setHeader('x-frame-options', 'DENY'); if (seguro(q)) r.setHeader('strict-transport-security', 'max-age=31536000');
    const json = (c, d) => { r.writeHead(c, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(d)); };
    const html = (c, t) => { r.writeHead(c, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); r.end(q.method === 'HEAD' ? '' : t); };
    let ehApi = false;
    try {
      let u, p; try { u = new URL(q.url, 'http://x'); p = decodeURIComponent(u.pathname); } catch { throw new Erro(400, 'Endereço inválido.'); } if (p.includes('\0')) throw new Erro(400, 'Endereço inválido.');
      ehApi = p.startsWith('/api/');
      if (!['GET', 'HEAD', 'POST', 'PUT'].includes(q.method)) throw new Erro(405, 'Método não permitido.');
      if (!['GET', 'HEAD'].includes(q.method)) { let o; try { o = new URL(q.headers.origin).host; } catch {} if (o !== q.headers.host) throw new Erro(403, 'Origem não permitida.'); }
      if (ehApi) {
        const eu = quem(q), rota = p.slice(5), k = `${q.method} ${rota}`;
        if (rota.startsWith('admin/')) { if (eu?.papel !== 'admin') throw new Erro(eu ? 403 : 401, 'Só a administração.'); const f = adm[`${q.method} ${rota.slice(6)}`]; if (!f) throw new Erro(404, 'Não existe.'); return json(200, await f(q.method === 'PUT' ? q : q.method === 'POST' ? await corpo(q, 4e5) : null, eu, u.searchParams) ?? {}); }
        if (Object.hasOwn(api, k)) return json(200, await api[k](q, r, eu));
        if (Object.hasOwn(minha, k)) { if (!eu) throw new Erro(401, 'Entre na sua conta.'); return json(200, await minha[k](q, r, eu)); }
        throw new Erro(404, 'Não existe.');
      }
      if (p.startsWith('/estatico/')) { const f = dentro(PUBLICO, p.slice(10)); if (!f) throw new Erro(404, 'Não existe.'); return enviarFicheiro(q, r, f, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': f.endsWith('.woff2') ? 'public, max-age=31536000' : 'no-cache' }); }
      if (p.startsWith('/imagem/')) { const f = dentro(path.join(path.resolve(pasta), 'imagens'), p.slice(8)); if (!f) throw new Erro(404, 'Não existe.'); return enviarFicheiro(q, r, f, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable' }); }
      const d = /^\/descarregar\/(\d+)$/.exec(p);
      if (d) { const eu = quem(q), x = v.versao(+d[1]); if (!x || (x.estado !== 'publicado' && eu?.papel !== 'admin')) throw new Erro(404, 'Não encontrámos esse ficheiro.'); if (!v.podeDescarregar(eu, x)) { if (!eu) { r.writeHead(302, { location: '/conta' }); return r.end(); } throw new Erro(403, 'Precisa de uma licença válida para esta versão.'); }
        const f = dentro(path.join(path.resolve(pasta), 'ficheiros'), x.ficheiro); if (!f) throw new Erro(404, 'O ficheiro não está disponível. Avise a assistência.'); if (q.method === 'GET' && !/^bytes=[1-9]/.test(q.headers.range || '') && eu?.papel !== 'admin') b.faz('insert into descargas(versao,produto,utilizador,quando) values(?,?,?,?)', x.id, x.produto, eu?.id ?? null, Date.now());
        return enviarFicheiro(q, r, f, { 'content-type': TIPOS[path.extname(x.nome).toLowerCase()] || 'application/octet-stream', 'content-disposition': `attachment; filename="${x.nome.replace(/[^\w.-]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(x.nome)}`, 'cache-control': 'private, no-cache' }); }
      if (p === '/robots.txt') { r.writeHead(200, { 'content-type': 'text/plain' }); return r.end(`User-agent: *\nDisallow: /painel\nDisallow: /conta\nDisallow: /api/\n${endereco ? `Sitemap: ${endereco}/sitemap.xml\n` : ''}`); }
      if (p === '/sitemap.xml') { r.writeHead(200, { 'content-type': 'application/xml' }); return r.end(pag.mapa()); }
      const t = pag.ver(p); if (t) return html(200, t); throw new Erro(404, 'Esta página não existe.');
    } catch (e) {
      if (!(e instanceof Erro)) console.error(e); const c = e instanceof Erro ? e.codigo : 500, m = e instanceof Erro ? e.message : 'Algo falhou do nosso lado. Tente outra vez.';
      if (r.headersSent) return r.destroy(); if (ehApi) json(c, { erro: m }); else html(c, pag.erro(c, m));
    }
  });
  s.requestTimeout = 30 * 60e3;
  await new Promise((ok, no) => { s.once('error', no); s.listen(porta, anfitriao, ok); });
  try { b.copiar(); } catch (e) { console.error('Cópia diária:', e.message); } const rel = setInterval(() => { try { b.copiar(); } catch (e) { console.error('Cópia diária:', e.message); } }, 6 * 36e5); rel.unref();
  return { url: `http://localhost:${s.address().port}`, b, codigoAdmin, haAdmin, fechar: () => new Promise(ok => { clearInterval(rel); s.close(() => { b.fechar(); ok(); }); s.closeAllConnections(); }) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const abrir = u => process.argv.includes('--abrir') && spawn('explorer.exe', [u], { detached: true, stdio: 'ignore' }).unref(), porta = +(process.env.PORT || 8770);
  try {
    const s = await criarServidor({ pasta: process.env.PRUMO_DADOS || path.join(RAIZ, 'dados'), porta, anfitriao: process.env.PRUMO_ANFITRIAO || '127.0.0.1', endereco: (process.env.PRUMO_URL || '').replace(/\/$/, ''), proxy: process.env.PRUMO_PROXY === '1' });
    console.log(`\n  Página:   ${s.url}\n  Painel:   ${s.url}/painel`); if (!s.haAdmin()) console.log(`\n  Primeira vez. Código para criar a administração:  ${s.codigoAdmin}`); console.log('\n  Para fechar: feche esta janela.\n'); abrir(s.url);
  } catch (e) { if (e.code === 'EADDRINUSE') { console.log('O Portfólio já está aberto.'); abrir(`http://localhost:${porta}`); } else { console.error(e); process.exitCode = 1; } }
}
