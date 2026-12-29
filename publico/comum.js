export { icone, esc, mt, tamanho, SELO, periodo } from './icones.js';
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export async function api(rota, corpo) { let r; try { r = await fetch('/api/' + rota, corpo === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }); } catch { throw new Error('Sem ligação. Confirme a internet e tente outra vez.'); } const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.erro || 'Algo falhou. Tente outra vez.'), { codigo: r.status }); return d; }
export const data = t => t ? new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' }).format(t) : '';
export const campos = f => Object.fromEntries(new FormData(f));
/** Liga um formulário: bloqueia enquanto envia e mostra o erro junto ao botão. */
export function ligar(f, faz) { f.addEventListener('submit', async e => { e.preventDefault(); const b = $('button:not([type=button])', f), m = $('.falha', f); if (b.disabled) return; b.disabled = true; if (m) { m.className = 'falha'; m.textContent = ''; } try { await faz(campos(f), f); } catch (x) { if (m) { m.textContent = x.message; m.setAttribute('role', 'alert'); } else alert(x.message); } finally { b.disabled = false; } }); }
export const campo = (n, t, v = '', o = '') => `<label>${t}<input name="${n}" value="${String(v ?? '').replace(/[&"<]/g, c => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;' })[c])}" ${o}></label>`;
