// Base de dados: um ficheiro SQLite, sem nada para instalar. Mudanças futuras entram em MIGRACOES, nunca se alteram as antigas.
import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs'; import path from 'node:path';
const MIGRACOES = [`
create table utilizadores(id integer primary key, nome text not null, email text not null unique, telefone text not null default '', senha text not null, papel text not null default 'cliente' check(papel in('cliente','admin')), activo integer not null default 1, criado integer not null);
create table sessoes(hash text primary key, utilizador integer not null references utilizadores(id) on delete cascade, expira integer not null);
create table reposicoes(hash text primary key, utilizador integer not null references utilizadores(id) on delete cascade, expira integer not null);
create table categorias(id integer primary key, nome text not null, texto text not null default '', icone text not null default 'pasta', ordem integer not null default 0);
create table produtos(id integer primary key, slug text not null unique, nome text not null, tipo text not null check(tipo in('gratuito','pago')), estado text not null default 'rascunho' check(estado in('rascunho','publicado')), destaque integer not null default 0, ordem integer not null default 0,
  resumo text not null default '', problema text not null default '', funciona text not null default '', funcoes text not null default '', publico text not null default '', requisitos text not null default '', nota text not null default '', web text not null default '', icone text not null default '', criado integer not null, mudado integer not null);
create table produto_categorias(produto integer not null references produtos(id) on delete cascade, categoria integer not null references categorias(id) on delete cascade, primary key(produto,categoria));
create table imagens(id integer primary key, produto integer not null references produtos(id) on delete cascade, ficheiro text not null, forma text not null check(forma in('pc','tel')), legenda text not null default '', ordem integer not null default 0);
create table ofertas(id integer primary key, produto integer not null references produtos(id) on delete cascade, nome text not null, ambito text not null check(ambito in('individual','empresarial')), duracao text not null check(duracao in('vitalicia','subscricao','demonstracao')), preco integer not null default 0, dias integer, actualizacoes integer, activa integer not null default 1);
create table versoes(id integer primary key, produto integer not null references produtos(id) on delete cascade, plataforma text not null check(plataforma in('windows','android')), versao text not null, notas text not null default '', nome text not null, ficheiro text not null, tamanho integer not null, sha256 text not null, publicada integer not null default 1, criado integer not null);
create table pedidos(id integer primary key, utilizador integer not null references utilizadores(id), produto integer not null references produtos(id), oferta integer references ofertas(id) on delete set null, descricao text not null, valor integer not null, condicoes text not null, metodo text not null default '', referencia text not null default '', estado text not null default 'pendente' check(estado in('pendente','pago','cancelado')), criado integer not null, confirmado integer, confirmado_por integer references utilizadores(id));
create table licencas(id integer primary key, codigo text not null unique, utilizador integer not null references utilizadores(id), produto integer not null references produtos(id), pedido integer unique references pedidos(id), nome text not null, ambito text not null, duracao text not null, inicio integer not null, fim integer, actualizacoes_ate integer, activa integer not null default 1);
create table descargas(id integer primary key, versao integer references versoes(id) on delete set null, produto integer not null references produtos(id) on delete cascade, utilizador integer references utilizadores(id) on delete set null, quando integer not null);
create table definicoes(chave text primary key, valor text not null);
create index d1 on descargas(produto,quando); create index l1 on licencas(utilizador,produto); create index p1 on pedidos(estado,criado); create index v1 on versoes(produto,plataforma,criado);
`];
export function abrirBase(pasta) {
  for (const p of ['', 'ficheiros', 'imagens', 'copias']) fs.mkdirSync(path.join(pasta, p), { recursive: true });
  const db = new DatabaseSync(path.join(pasta, 'prumo.sqlite'), { timeout: 4000 });
  db.exec('pragma journal_mode=wal; pragma foreign_keys=on; pragma synchronous=full');
  const um = (q, ...a) => db.prepare(q).get(...a), todos = (q, ...a) => db.prepare(q).all(...a), faz = (q, ...a) => db.prepare(q).run(...a);
  const junto = f => { db.exec('begin immediate'); try { const r = f(); db.exec('commit'); return r; } catch (e) { db.exec('rollback'); throw e; } };
  for (let v = um('pragma user_version').user_version; v < MIGRACOES.length; v++) junto(() => { db.exec(MIGRACOES[v]); db.exec(`pragma user_version=${v + 1}`); });
  const def = () => Object.fromEntries(todos('select chave,valor from definicoes').map(x => [x.chave, x.valor]));
  const copiar = () => { const n = path.join(pasta, 'copias', new Date().toISOString().slice(0, 10) + '.sqlite'); if (fs.existsSync(n)) return; faz('vacuum into ?', n); for (const f of fs.readdirSync(path.join(pasta, 'copias')).filter(x => /^\d{4}-\d\d-\d\d\.sqlite$/.test(x)).sort().slice(0, -14)) fs.unlinkSync(path.join(pasta, 'copias', f)); };
  return { db, um, todos, faz, junto, def, copiar, fechar: () => db.close() };
}
