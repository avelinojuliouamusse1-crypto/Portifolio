// Fitas contínuas: atravessam o espaço de um lado ao outro e nunca param. Desenhadas na placa gráfica.
// Cores em data-cores (quatro, em círculo). data-lado: junto ao texto, à esquerda, a fita fica muito leve.
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, PASSOS = 240, estreito = matchMedia('(max-width: 999px)');
const VERTICE = `#version 300 es
in vec2 a; uniform vec2 tela; uniform float t, larga, fase, amplo; out float s, u, luz, px;
const float PI = 6.2831853;
vec2 meio(float k) {
  float onda = max(tela.x / (tela.y * 1.9), .62), p = k * PI * onda - t * .34 + fase;
  float y = sin(p) * .62 + sin(p * .53 + t * .11 + fase * 2.) * .38;
  float x = sin(p * 2. + .6) * .05 * tela.y;
  return vec2(mix(-.16, 1.16, k) * tela.x + x, tela.y * (.5 + y * amplo));
}
void main() {
  float k = a.x, e = .0015; vec2 c = meio(k), d = normalize(meio(k + e) - meio(k - e)), n = vec2(-d.y, d.x);
  float torce = k * PI * max(tela.x / tela.y * .55, .8) - t * .27 + fase * 1.7, meia = larga * tela.y * (.68 + .32 * sin(torce));
  vec2 q = c + n * a.y * (meia + 1.); s = a.y * (meia + 1.) / meia; px = 1. / meia; u = k; luz = torce;
  gl_Position = vec4(q.x / tela.x * 2. - 1., 1. - q.y / tela.y * 2., 0., 1.);
}`, COR = `#version 300 es
precision highp float; in float s, u, luz, px; uniform vec3 cores[4]; uniform vec2 tela; uniform float t, fase, lado, forca; out vec4 sai;
void main() {
  float q = fract(u * .85 - t * .02 + fase * .13) * 4.; int i = int(q); float m = smoothstep(0., 1., fract(q));
  vec3 c = mix(cores[i % 4], cores[(i + 1) % 4], m);
  float seda = sin(luz + s * 1.9), prega = sin(luz * 1.3 - s * 2.6 + 1.);
  c = mix(c, c * .62, smoothstep(.1, -1., seda) * .75); c = mix(c, vec3(1.), smoothstep(.35, 1., prega) * .26);
  float a = forca * smoothstep(1. + px, 1. - px, abs(s)); a *= mix(1., mix(.22, 1., smoothstep(.32, .5, gl_FragCoord.x / tela.x)), lado);
  sai = vec4(c * a, a);
}`;
function fita(tela) {
  const g = tela.getContext('webgl2', { antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!g) return;
  const p = g.createProgram(); for (const [tipo, texto] of [[g.VERTEX_SHADER, VERTICE], [g.FRAGMENT_SHADER, COR]]) { const x = g.createShader(tipo); g.shaderSource(x, texto); g.compileShader(x); g.attachShader(p, x); }
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) return console.error(g.getProgramInfoLog(p)); g.useProgram(p);
  const v = new Float32Array((PASSOS + 1) * 4); for (let i = 0; i <= PASSOS; i++) v.set([i / PASSOS, -1, i / PASSOS, 1], i * 4);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, v, g.STATIC_DRAW); const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const L = n => g.getUniformLocation(p, n), l = Object.fromEntries(['tela', 't', 'larga', 'fase', 'amplo', 'lado', 'forca'].map(n => [n, L(n)]));
  g.uniform3fv(L('cores'), tela.dataset.cores.split(' ').flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255))); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  let t = +tela.dataset.inicio || 0, antes = 0, vista = false, pedido = 0;
  const faixa = (larga, fase, amplo, forca) => { g.uniform1f(l.larga, larga); g.uniform1f(l.fase, fase); g.uniform1f(l.amplo, amplo); g.uniform1f(l.forca, forca); g.drawArrays(g.TRIANGLE_STRIP, 0, (PASSOS + 1) * 2); };
  const pinta = () => { g.clear(g.COLOR_BUFFER_BIT); g.uniform1f(l.t, t); g.uniform1f(l.lado, 'lado' in tela.dataset && !estreito.matches ? 1 : 0); faixa(.05, 2.4, .3, .8); faixa(.125, 0, .3, 1); };
  const quadro = x => { pedido = 0; if (antes) t += Math.min(x - antes, 60) / 1000; antes = x; pinta(); corre(); };
  const corre = () => { if (vista && !calmo && !document.body.classList.contains('quieto')) pedido ||= requestAnimationFrame(quadro); else antes = 0; };
  new ResizeObserver(() => { const k = Math.min(devicePixelRatio || 1, 1.5); tela.width = Math.round(tela.clientWidth * k); tela.height = Math.round(tela.clientHeight * k); g.viewport(0, 0, tela.width, tela.height); g.uniform2f(l.tela, tela.width, tela.height); pinta(); }).observe(tela);
  new IntersectionObserver(x => { vista = x[0].isIntersecting; corre(); }).observe(tela); document.addEventListener('quieto', corre);
}
document.querySelectorAll('.fita').forEach(fita);
