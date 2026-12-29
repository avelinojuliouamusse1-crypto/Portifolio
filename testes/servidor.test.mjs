import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
import { criarServidor } from '../servidor/servidor.mjs';
const S = 'palavra-de-teste-1';
async function monta(op = {}) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'prumo-')), s = await criarServidor({ pasta, porta: 0, limites: false, semente: { instaladores: false }, ...op });
  const pessoa = () => { let ck = ''; const f = async (rota, corpo, o = {}) => { const r = await fetch(s.url + rota, { redirect: 'manual', method: corpo === undefined ? 'GET' : o.metodo || 'POST', headers: { ...(corpo === undefined ? {} : { origin: s.url }), cookie: ck, ...o.cab }, body: corpo === undefined ? undefined : Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo) }); const c = r.headers.get('set-cookie'); if (c) ck = c.split(';')[0]; const b = Buffer.from(await r.arrayBuffer()); let d; try { d = JSON.parse(b); } catch {} return { c: r.status, d, b, h: r.headers }; }; return f; };
  const adm = pessoa(); assert.equal((await adm('/api/primeira', { codigo: s.codigoAdmin, nome: 'Dona', email: 'dona@exemplo.test', senha: S })).c, 200);
  return { s, pasta, pessoa, adm, fim: async () => { await s.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); } };
}
const sobe = (adm, p, v, nome = 'app.exe', pl = 'windows', c = Buffer.from('conteudo-' + v)) => adm(`/api/admin/versao?produto=${p}&plataforma=${pl}&versao=${v}&nome=${nome}`, c, { metodo: 'PUT' });
const registo = async (f, e) => assert.equal((await f('/api/registar', { nome: 'Cliente ' + e, email: e + '@exemplo.test', senha: S })).c, 200);

test('compra: só há descarga depois de a administração confirmar', async () => {
  const t = await monta(), { adm } = t, a = t.pessoa(), b = t.pessoa(), fora = t.pessoa(); try {
    const P = (await adm('/api/admin/tudo')).d.produtos.find(p => p.tipo === 'pago').id; assert.equal((await sobe(adm, P, '1.0')).c, 200); const V = (await adm('/api/admin/tudo')).d.produtos.find(p => p.id === P).versoes[0].id;
    assert.equal((await adm('/api/admin/oferta', { produto: P, nome: 'Vitalícia', ambito: 'individual', duracao: 'vitalicia', preco: 5000, actualizacoes: 365, activa: true })).c, 200); const O = (await adm('/api/admin/tudo')).d.produtos.find(p => p.id === P).ofertas[0].id;
    await registo(a, 'ana'); await registo(b, 'beto'); assert.equal((await fora('/descarregar/' + V)).c, 302); assert.equal((await a('/descarregar/' + V)).c, 403);
    const N = (await a('/api/pedir', { oferta: O })).d.pedido; assert.ok(N); assert.equal((await a('/api/pedir', { oferta: O })).d.pedido, N, 'não duplica'); assert.equal((await a('/descarregar/' + V)).c, 403);
    assert.equal((await b('/api/pedido', { id: N, metodo: 'M-Pesa', referencia: 'ROUBO1' })).c, 404); assert.equal((await a('/api/pedido', { id: N, metodo: 'M-Pesa', referencia: 'ABC123' })).c, 200); assert.equal((await a('/descarregar/' + V)).c, 403, 'a referência sozinha não liberta');
    assert.equal((await a('/api/admin/pedido', { id: N, accao: 'confirmar' })).c, 403); await adm('/api/admin/oferta', { id: O, produto: P, nome: 'Vitalícia', ambito: 'individual', duracao: 'vitalicia', preco: 9000, activa: true });
    const r = await adm('/api/admin/pedido', { id: N, accao: 'confirmar' }); assert.match(r.d.codigo, /^PRM-/); assert.equal((await adm('/api/admin/pedido', { id: N, accao: 'confirmar' })).c, 409);
    const d = await a('/descarregar/' + V); assert.equal(d.c, 200); assert.equal(d.b.toString(), 'conteudo-1.0'); assert.equal((await b('/descarregar/' + V)).c, 403);
    const c = (await a('/api/conta')).d; assert.equal(c.pedidos[0].valor, 5000, 'fica o preço aceite'); assert.ok(c.licencas[0].actualizacoes_ate); assert.equal((await b('/api/conta')).d.licencas.length, 0);
    const parte = await a('/descarregar/' + V, undefined, { cab: { range: 'bytes=9-' } }); assert.equal(parte.c, 206); assert.equal(parte.b.toString(), '1.0');
    // terminam as actualizações: a versão antiga fica, a nova não
    await new Promise(k => setTimeout(k, 5)); t.s.b.faz('update licencas set actualizacoes_ate=?', Date.now()); await new Promise(k => setTimeout(k, 5)); await sobe(adm, P, '2.0'); const V2 = (await adm('/api/admin/tudo')).d.produtos.find(p => p.id === P).versoes.find(v => v.versao === '2.0').id;
    assert.equal((await a('/descarregar/' + V)).c, 200); assert.equal((await a('/descarregar/' + V2)).c, 403); const L = (await adm('/api/admin/tudo')).d.licencas[0].id; await adm('/api/admin/licenca', { id: L, accao: 'renovar', dias: 365 }); assert.equal((await a('/descarregar/' + V2)).c, 200);
    await adm('/api/admin/licenca', { id: L, activa: 0 }); assert.equal((await a('/descarregar/' + V)).c, 403); assert.equal((await adm('/api/admin/produto/apagar', { id: P })).c, 409);
  } finally { await t.fim(); }
});
test('demonstração e subscrição acabam na data', async () => {
  const t = await monta(), { adm } = t, a = t.pessoa(); try {
    const P = (await adm('/api/admin/tudo')).d.produtos.find(p => p.tipo === 'pago').id; await sobe(adm, P, '1.0'); await adm('/api/admin/oferta', { produto: P, nome: 'Experimentar', ambito: 'individual', duracao: 'demonstracao', dias: 15, activa: true }); const x = (await adm('/api/admin/tudo')).d.produtos.find(p => p.id === P), V = x.versoes[0].id, O = x.ofertas[0].id;
    await registo(a, 'ana'); assert.equal((await a('/api/pedir', { oferta: O })).d.demonstracao, true); assert.equal((await a('/descarregar/' + V)).c, 200); assert.equal((await a('/api/pedir', { oferta: O })).c, 409); t.s.b.faz('update licencas set fim=?', Date.now() - 1); assert.equal((await a('/descarregar/' + V)).c, 403);
    assert.equal((await adm('/api/admin/oferta', { produto: P, nome: 'Sem preço', ambito: 'individual', duracao: 'vitalicia', preco: 0, activa: true })).c, 400);
  } finally { await t.fim(); }
});
test('acesso: papéis, origem, caminhos e contas', async () => {
  const t = await monta(), { adm } = t, a = t.pessoa(), x = t.pessoa(); try {
    assert.equal((await x('/api/admin/tudo')).c, 401); await registo(a, 'ana'); assert.equal((await a('/api/admin/tudo')).c, 403); assert.equal((await a('/api/primeira', { codigo: t.s.codigoAdmin, nome: 'Outro', email: 'o@exemplo.test', senha: S })).c, 403);
    assert.equal((await a('/api/conta', { nome: 'Mau' }, { cab: { origin: 'https://outro.test' } })).c, 403); assert.equal((await x('/api/registar', { nome: 'Ana', email: 'ANA@exemplo.test', senha: S })).c, 409); assert.equal((await x('/api/registar', { nome: 'Curta', email: 'c@exemplo.test', senha: '123' })).c, 400);
    for (const c of ['/estatico/..%2fservidor%2fbase.mjs', '/imagem/..%2fprumo.sqlite', '/imagem/..%5cprumo.sqlite', '/estatico/%2e%2e/package.json']) { const st = await new Promise(ok => http.get(t.s.url + c, r => { r.resume(); ok(r.statusCode); })); assert.equal(st, 404, c); }
    const cod = (await adm('/api/admin/cliente', { id: (await adm('/api/admin/tudo')).d.clientes[0].id, accao: 'repor' })).d.codigo; assert.equal((await x('/api/repor', { codigo: cod, senha: 'outra-palavra-2' })).c, 200); assert.equal((await x('/api/repor', { codigo: cod, senha: 'outra-palavra-3' })).c, 400); assert.equal((await a('/api/conta')).c, 401, 'as sessões antigas fecham');
    assert.equal((await a('/api/entrar', { email: 'ana@exemplo.test', senha: S })).c, 401); assert.equal((await a('/api/entrar', { email: 'ana@exemplo.test', senha: 'outra-palavra-2' })).c, 200);
    const bd = fs.readFileSync(path.join(t.pasta, 'prumo.sqlite')).toString('latin1') + (fs.existsSync(path.join(t.pasta, 'prumo.sqlite-wal')) ? fs.readFileSync(path.join(t.pasta, 'prumo.sqlite-wal')).toString('latin1') : ''); assert.ok(!bd.includes(S) && !bd.includes('outra-palavra-2'));
  } finally { await t.fim(); }
});
test('tentativas a mais ficam travadas', async () => { const t = await monta({ limites: true }), x = t.pessoa(); try { for (let i = 0; i < 6; i++) assert.equal((await x('/api/entrar', { email: 'dona@exemplo.test', senha: 'errada' })).c, 401); assert.equal((await x('/api/entrar', { email: 'dona@exemplo.test', senha: S })).c, 429); } finally { await t.fim(); } });
test('catálogo: rascunho escondido, gratuito sem conta, texto escapado, ficheiros validados', async () => {
  const t = await monta(), { adm } = t, x = t.pessoa(); try {
    let h = (await x('/')).b.toString(); for (const n of ['AVELÉ', 'Orçamentos', 'Gestão de Obras', 'JOBAR', 'Energia da Casa', 'TIHLO']) assert.ok(h.includes(n), n); assert.ok(!h.includes('FLOWDROP')); assert.ok(!/\d\s?MT\b/.test(h), 'sem preços inventados'); assert.equal((await x('/solucao/flowdrop')).c, 404);
    const id = (await adm('/api/admin/produto', { nome: '<img src=x onerror=1>', tipo: 'gratuito', estado: 'publicado', resumo: '"><script>1</script>' })).d.id; h = (await x('/')).b.toString(); assert.ok(!h.includes('<img src=x') && !h.includes('<script>1')); assert.equal((await adm('/api/admin/produto', { id, nome: 'X', tipo: 'gratuito', estado: 'publicado', web: 'javascript:alert(1)' })).c, 400);
    assert.equal((await sobe(adm, id, '1', 'mau.apk', 'windows')).c, 400); assert.equal((await sobe(adm, id, '1', 'bom.apk', 'android')).c, 200); const V = (await adm('/api/admin/tudo')).d.produtos.find(p => p.id === id).versoes[0].id, d = await x('/descarregar/' + V); assert.equal(d.c, 200); assert.match(d.h.get('content-disposition'), /attachment; filename="bom.apk"/); assert.equal((await adm('/api/admin/tudo')).d.numeros.descargas, 1);
    assert.equal((await adm(`/api/admin/imagem?produto=${id}&forma=pc`, Buffer.from('<svg onload=1>'), { metodo: 'PUT' })).c, 400); assert.equal((await adm('/api/admin/produto', { id, nome: 'X', tipo: 'gratuito', estado: 'rascunho' })).c, 200); assert.equal((await x('/descarregar/' + V)).c, 404); assert.equal((await adm('/api/admin/produto/apagar', { id })).c, 200); assert.equal(fs.readdirSync(path.join(t.pasta, 'ficheiros')).length, 0);
    for (const p of ['/termos', '/privacidade', '/licenciamento', '/solucao/avele', '/conta', '/painel', '/sitemap.xml']) assert.equal((await x(p)).c, 200, p); assert.equal((await x('/nada')).c, 404);
  } finally { await t.fim(); }
});
