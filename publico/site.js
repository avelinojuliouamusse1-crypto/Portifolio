// Movimento da página pública. Sem isto a página lê-se na mesma.
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, limita = (v, a = 0, z = 1) => Math.min(z, Math.max(a, v));
const topo = $('.topo'), abre = $('.abre'), menu = v => { topo.classList.toggle('aberto', v); abre.setAttribute('aria-expanded', String(topo.classList.contains('aberto'))); };
abre.onclick = () => menu(); $('#menu').addEventListener('click', e => { if (e.target.closest('a')) menu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape') menu(false); });
// Títulos: palavra a palavra. O leitor de ecrã recebe a frase inteira.
for (const h of $$('[data-palavras]')) { const t = h.textContent; h.setAttribute('aria-label', t); h.replaceChildren(...t.split(' ').flatMap((p, i) => { const s = document.createElement('span'); s.className = 'p'; s.style.setProperty('--i', i); s.textContent = p; s.setAttribute('aria-hidden', 'true'); return [s, ' ']; })); }
// Imagens em leque: começam todas no mesmo monte.
const olho = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('visto'); olho.unobserve(e.target); } }, { threshold: .18 });
for (const l of $$('.leque')) $$('figure', l).forEach((f, i) => { f.style.setProperty('--dx', l.clientWidth / 2 - f.offsetLeft - f.offsetWidth / 2 + 'px'); f.style.setProperty('--dy', l.clientHeight / 2 - f.offsetTop - f.offsetHeight / 2 + 60 + 'px'); f.style.setProperty('--r', (i - 1) * 7 + 'deg'); f.style.transitionDelay = i * 90 + 'ms'; });
$$('[data-palavras],.leque').forEach(e => olho.observe(e));
// Slide da entrada: leque de cartões. O da frente sai para a esquerda e os outros endireitam-se, sem fim.
const slide = $('.slide');
if (slide) {
  const cs = $$('.carta', slide), n = cs.length, botao = $('.pausa', slide), PASSO = 1500, ESPERA = 1700, suave = x => x < .5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2; let t = 0, mov = null, desde = performance.now(), parado = calmo, sobre = false, puxa = null, aVista = true, pedido = 0;
  const estilo = getComputedStyle(cs[0]), medidas = () => [parseFloat(estilo.getPropertyValue('--e')), parseFloat(estilo.getPropertyValue('--g'))]; let [e, g] = medidas();
  const pinta = () => cs.forEach((c, i) => {
    let d = ((i - t) % n + n) % n; if (d > n - 1) d -= n; const some = d > 5; c.style.visibility = some ? 'hidden' : ''; c.inert = Math.round(d) !== 0; $('figcaption', c).style.opacity = limita(1 - Math.abs(d) * 1.6);
    if (d < 7) { const m = $('img[data-src]', c); if (m) { m.src = m.dataset.src; m.removeAttribute('data-src'); } } if (some) return;
    c.style.zIndex = Math.round(40 - d * 2); c.style.opacity = d > 4 ? 5 - d : 1;
    c.style.transform = d < 0 ? `translate(${d * Math.max(190, innerWidth / 2 / c.offsetWidth * 100 + 70)}%,${d * d * 26}%) rotate(${d * 30}deg)` : `translate(${d * e}%,${d * 1.8}%) rotate(${d * g}deg)`;
  });
  const vai = (para, ms = PASSO) => { mov = { de: t, para, ini: performance.now(), ms }; corre(); }, corre = () => { if (!pedido) pedido = requestAnimationFrame(quadro); };
  function quadro(agora) {
    pedido = 0; if (mov) { const k = limita((agora - mov.ini) / mov.ms); t = mov.de + (mov.para - mov.de) * (mov.livre ? 1 - (1 - k) ** 3 : suave(k)); if (k === 1) { t = ((Math.round(mov.para) % n) + n) % n; mov = null; desde = agora; } pinta(); }
    else if (!parado && !sobre && !puxa && agora - desde > ESPERA) return vai(t + 1);
    if (aVista && !document.hidden && (mov || !parado)) corre();
  }
  const solta = para => { mov = { de: t, para, ini: performance.now(), ms: calmo ? 1 : 700, livre: true }; corre(); };
  slide.classList.add('vivo'); botao.hidden = false; const rotulo = () => { botao.classList.toggle('parada', parado); botao.setAttribute('aria-label', parado ? 'Continuar o slide' : 'Parar o slide'); }; rotulo(); botao.onclick = () => { parado = !parado; rotulo(); document.body.classList.toggle('quieto', parado); document.dispatchEvent(new Event('quieto')); desde = 0; corre(); };
  slide.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') sobre = true; }); slide.addEventListener('pointerleave', () => { sobre = false; desde = performance.now(); });
  slide.addEventListener('pointerdown', ev => { if (ev.button || ev.target.closest('a,button')) return; mov = null; puxa = { x: ev.clientX, t, andou: 0 }; slide.setPointerCapture(ev.pointerId); });
  slide.addEventListener('pointermove', ev => { if (!puxa) return; const dx = ev.clientX - puxa.x; puxa.andou = Math.max(puxa.andou, Math.abs(dx)); t = puxa.t - dx / cs[0].offsetWidth; pinta(); });
  slide.addEventListener('pointerup', ev => { if (!puxa) return; const p = puxa, dx = ev.clientX - p.x; puxa = null; solta(p.andou < 6 ? Math.round(t) + 1 : Math.abs(dx) > 40 ? (dx < 0 ? Math.ceil(t) : Math.floor(t)) : Math.round(p.t)); });
  slide.addEventListener('pointercancel', () => { if (puxa) { puxa = null; solta(Math.round(t)); } });
  new IntersectionObserver(x => { aVista = x[0].isIntersecting; if (aVista) { desde = performance.now(); corre(); } }).observe(slide); document.addEventListener('visibilitychange', () => { desde = performance.now(); corre(); }); addEventListener('resize', () => { [e, g] = medidas(); pinta(); });
  pinta(); if (!calmo) cs.slice(0, 5).forEach((c, i) => c.animate([{ transform: `translateY(${60 + i * 6}%) rotate(0deg) scale(.86)`, opacity: 0 }, { transform: c.style.transform, opacity: 1 }], { duration: 1300, delay: 200 + i * 70, fill: 'backwards', easing: 'cubic-bezier(.16,1,.3,1)' }));
}
const rola = () => topo.classList.toggle('desceu', scrollY > 8); addEventListener('scroll', rola, { passive: true }); rola();
// Montra: com o rato em cima, os ecrãs passam sozinhos e inclinam-se para ele. No telemóvel passam enquanto estão à vista.
const roda = $('.roda');
if (roda && roda.children.length > 1) {
  const es = [...roda.children], n = es.length, nome = $('.r-nome'), toque = matchMedia('(hover: none)').matches; let t = 0, de = 0, para = 0, ini = 0, dentro = false, vista = false, prox = 0, pedido = 0, rx = 0, ry = 0, ax = 0, ay = 0, qual = -1, x0 = null;
  const suave = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2, anda = () => !calmo && (dentro || toque && vista);
  const pinta = () => { es.forEach((c, i) => { let d = ((i - t) % n + n) % n; if (d > n / 2) d -= n; const a = Math.abs(d), some = a > 2.2; c.style.visibility = some ? 'hidden' : ''; if (some) return; c.style.zIndex = Math.round(50 - a * 10); c.style.opacity = limita(2.2 - a); c.style.transform = `translate3d(${d * 46}%,${Math.sin(Math.min(a, 1) * Math.PI) * -3}%,${-a * 260}px) rotateY(${-d * 20 + ax * (1 - Math.min(a, 1) * .6)}deg) rotateX(${ay}deg)`; });
    const q = ((Math.round(t) % n) + n) % n; if (q !== qual) { qual = q; nome.textContent = es[q].dataset.nome; nome.href = es[q].dataset.ir; } };
  const corre = () => { if (!pedido) pedido = requestAnimationFrame(quadro); }, muda = k => { de = t; para = Math.round(para) + k; ini = performance.now(); prox = ini + 1500; corre(); };
  function quadro(agora) { pedido = 0; const k = calmo ? 1 : limita((agora - ini) / 850); t = de + (para - de) * suave(k); ax += (rx - ax) * .09; ay += (ry - ay) * .09; if (k === 1 && anda() && agora > prox) muda(1); pinta(); if (k < 1 || anda() || Math.abs(rx - ax) + Math.abs(ry - ay) > .05) corre(); }
  roda.classList.add('vivo'); pinta();
  roda.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; dentro = true; prox = performance.now() + 250; corre(); });
  roda.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calmo) return; const r = roda.getBoundingClientRect(); rx = ((e.clientX - r.left) / r.width - .5) * 16; ry = (.5 - (e.clientY - r.top) / r.height) * 9; });
  roda.addEventListener('pointerleave', () => { dentro = false; rx = ry = 0; corre(); });
  roda.addEventListener('pointerdown', e => { x0 = e.clientX; }); roda.addEventListener('pointerup', e => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; muda(d > 30 ? -1 : 1); });
  roda.addEventListener('pointercancel', () => { x0 = null; }); roda.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); muda(k); } });
  new IntersectionObserver(x => { vista = x[0].isIntersecting; prox = performance.now() + 900; if (vista) corre(); }, { threshold: .5 }).observe(roda);
}
$$('[data-g]').forEach(b => { b.onclick = () => $('.g-corre').scrollBy({ left: b.dataset.g * innerWidth * .6, behavior: calmo ? 'auto' : 'smooth' }); });
