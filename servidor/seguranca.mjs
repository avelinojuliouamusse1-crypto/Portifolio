import crypto from 'node:crypto'; import { promisify } from 'node:util';
const scrypt = promisify(crypto.scrypt), OP = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const segredo = (n = 32) => crypto.randomBytes(n).toString('base64url'), resumo = t => crypto.createHash('sha256').update(String(t)).digest('hex');
export async function cifrar(p) { const s = crypto.randomBytes(16); return `${s.toString('hex')}:${(await scrypt(p, s, 32, OP)).toString('hex')}`; }
const FALSA = await cifrar(segredo());
/** Demora o mesmo quer a conta exista quer não, para não revelar que emails estão registados. */
export async function confere(p, guardada) { const [s, h] = (guardada || FALSA).split(':'), a = await scrypt(p, Buffer.from(s, 'hex'), 32, OP); return crypto.timingSafeEqual(a, Buffer.from(h, 'hex')) && !!guardada; }
export function limitador(max, ms) {
  const m = new Map();
  return { cheio: k => { const x = m.get(k); return !!x && x.ate > Date.now() && x.n >= max; }, conta: k => { const x = m.get(k), a = Date.now(); if (!x || x.ate < a) m.set(k, { n: 1, ate: a + ms }); else x.n++; if (m.size > 5000) for (const [i, v] of m) if (v.ate < a) m.delete(i); }, limpa: k => m.delete(k) };
}
/** Código de licença legível, sem letras que se confundem (0/O, 1/I). */
export const codigoLicenca = () => 'PRM-' + Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[crypto.randomInt(32)]).join('')).join('-');
export class Erro extends Error { constructor(codigo, texto) { super(texto); this.codigo = codigo; } }
