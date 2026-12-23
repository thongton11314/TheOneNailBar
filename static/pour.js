// The polish in the top section: a glossy coat that hangs in drips, drawn with
// WebGL and edged in gold leaf. window.Pour.to('#a30d2d') pours a new shade over the old one.
// Without WebGL, the flat .hero-paint block in styles.css shows instead.
// It pauses off screen, and stands still for visitors who reduce motion.
window.Pour = (() => {
  const canvas = document.getElementById('hero-pour');
  const drips = document.getElementById('hero-drips');
  // alpha stays on: Chrome can leave a black band at the bottom of an opaque canvas that has grown.
  const gl = canvas?.getContext('webgl', { antialias: false, alpha: true, powerPreference: 'low-power' });
  if (!gl || !drips) return null;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const POUR_MS = 2600;

  const FRAGMENT = `
    precision highp float;
    uniform vec2 res;
    uniform float dpr, time, pour, edge, tx, hasOld;
    uniform vec3 oldC, newC;

    float hash(float n) { return fract(sin(n * 91.7 + 3.1) * 4375.85); }
    float smin(float a, float b, float k) {
      float h = clamp(.5 + .5 * (b - a) / k, 0., 1.);
      return mix(b, a, h) - k * h * (1. - h);
    }

    // Signed distance to the coat in CSS px (negative = inside). g goes 0 to 1 as it pours.
    float coat(vec2 p, float g) {
      float cell = 96., id = floor(p.x / cell);
      float level = mix(-190., edge, g) + sin(p.x * .008 + 1.) * 15. + sin(p.x * .019 + time * .18) * 5.;
      float d = p.y - level;
      for (int i = -1; i <= 1; i++) {
        float n = id + float(i), r = hash(n), q = hash(n + 40.);
        float x = (n + .5 + (q - .5) * .5) * cell, w = 5.5 + r * 6.5;
        float late = clamp(g * 1.5 - q * .5, 0., 1.);
        float len = (14. + r * r * 150.) * late + sin(time * .35 + r * 6.) * 4.
          + 30. * exp(-(x - tx) * (x - tx) / 3600.) * late;   // longer near the finger
        float y = clamp(p.y, level - 60., level + len);
        float bulb = w * (.72 + .5 * smoothstep(level + len * .3, level + len, p.y));
        d = smin(d, length(p - vec2(x, y)) - bulb, 34.);
      }
      return d;
    }
    float dome(float d) { float k = clamp(-d / 17., 0., 1.); return 17. * sqrt(1. - (1. - k) * (1. - k)); }

    vec3 paint(vec2 p, vec3 c, float d, float g) {
      float h = dome(d);
      vec2 s = vec2(dome(coat(p + vec2(1.5, 0.), g)) - h, dome(coat(p + vec2(0., 1.5), g)) - h) / 1.5;
      s += vec2(sin(p.y * .012 + p.x * .02 + time * .3), cos(p.x * .014 - time * .2 + p.y * .009)) * .05;
      vec3 n = normalize(vec3(-s, 1.));
      vec3 col = c * (.74 + .27 * n.z);
      col *= 1. - .42 * smoothstep(.15, .95, n.y);
      float key = smoothstep(.50, .62, dot(n, normalize(vec3(-.62, -.32, .72))) * step(.12, length(n.xy))) * smoothstep(.96, .84, n.z);
      col = mix(col, vec3(1.), key * .72 * smoothstep(0., -.55, n.x));
      col += .30 * smoothstep(.55, .85, n.x) * smoothstep(1., .6, n.x) * (c + .25);
      col += .05 * smoothstep(.985, 1., dot(n, normalize(vec3(-.05, -.06, 1.))));
      col *= .80 + .24 * smoothstep(0., edge, p.y);   // deeper at the top, like a second coat
      // A thin rim of gold leaf where the polish ends
      vec3 leaf = mix(vec3(.62, .46, .21), vec3(1., .90, .66), smoothstep(-.5, .9, -n.x * .8 - n.y * .5 + .3 * sin(p.x * .07 + p.y * .05)));
      return mix(col, leaf, smoothstep(-2.7, -1.7, d));
    }

    void main() {
      vec2 p = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr;
      vec3 col = vec3(.0706, .0431, .0510);   // --night in styles.css
      if (p.y < edge + 260.) {
        float aa = .75, d0 = coat(p, 1.);
        col *= 1. - .13 * hasOld * smoothstep(16., -6., min(d0, coat(p - vec2(5., 12.), 1.)));
        if (d0 < aa && hasOld > .5) col = mix(col, paint(p, oldC, d0, 1.), smoothstep(aa, -aa, d0));
        if (pour < 1.) {
          float d1 = coat(p, pour);
          col *= 1. - .30 * smoothstep(18., -4., coat(p - vec2(3., 9.), pour)) * max(step(d0, 0.), 1. - hasOld);
          if (d1 < aa) col = mix(col, paint(p, newC, d1, pour), smoothstep(aa, -aa, d1));
        }
      }
      gl_FragColor = vec4(col, 1.);
    }`;

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const where = {};
  const set = (name, ...v) => gl[`uniform${v.length}f`](where[name] ??= gl.getUniformLocation(program, name), ...v);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

  let from = null;
  let to = null;
  let start = 0;
  let raf = 0;
  let seen = true;
  let finger = -999;
  let fingerNow = -999;

  function draw(now) {
    raf = 0;
    if (!to || !seen || document.hidden) return;
    start ||= now;
    const p = still ? 1 : Math.min(1, (now - start) / POUR_MS);
    if (p >= 1) from = to;
    fingerNow += (finger - fingerNow) * 0.06;
    set('time', still ? 4 : now / 1000);
    set('hasOld', from ? 1 : 0);
    set('oldC', ...rgb(from ?? '#ffffff'));
    set('newC', ...rgb(to));
    set('pour', p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
    set('tx', fingerNow);
    set('edge', drips.getBoundingClientRect().top - canvas.getBoundingClientRect().top + 14);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!still) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }

  new ResizeObserver(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    set('res', width, height);
    set('dpr', dpr);
    // Draw straight away: resizing clears the canvas.
    cancelAnimationFrame(raf);
    draw(performance.now());
  }).observe(canvas);
  new IntersectionObserver((entries) => { seen = entries.at(-1).isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  canvas.parentElement.addEventListener('pointermove', (e) => {
    finger = e.clientX - canvas.getBoundingClientRect().left;
    if (fingerNow < -500) fingerNow = finger;
  }, { passive: true });
  // If the phone drops the drawing context, fall back to the flat colour.
  canvas.addEventListener('webglcontextlost', () => { to = null; canvas.parentElement.classList.remove('poured'); });
  canvas.parentElement.classList.add('poured');

  return {
    to(hex) {
      if (hex === to) return;
      from = to;
      to = hex;
      start = 0;
      wake();
    },
  };
})();
