// Draws many copies of one shape in a single go on the graphics card.
// A shape is painted once as a mask, then stamped with its own place, colour and light.
// Without a graphics card, or on the exported picture, the same shapes are painted one by one.
export const INK = '#07070b';

const VERTEX = `#version 300 es
in vec2 corner; in vec4 turn; in vec2 move; in vec4 tint; in float lit;
uniform vec4 box; uniform vec2 view;
out vec2 uv; out vec4 color; out float light;
void main() {
  vec2 p = box.xy + corner * box.zw, d = vec2(turn.x * p.x + turn.z * p.y, turn.y * p.x + turn.w * p.y) + move;
  gl_Position = vec4(d.x / view.x * 2. - 1., 1. - d.y / view.y * 2., 0., 1.);
  uv = corner; color = tint; light = lit;
}`;
// Red holds the body of the shape, alpha its outline too. The slope of the body gives a lit edge.
const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 uv; in vec4 color; in float light; uniform sampler2D mask; uniform vec2 slope; uniform vec3 ink; out vec4 result;
void main() {
  vec4 m = texture(mask, uv);
  if (m.a < .004) discard;
  float body = m.r / m.a, edge = texture(mask, uv + slope).r - texture(mask, uv - slope).r;
  vec3 c = color.rgb * (1. + light * (.12 - .24 * uv.y + edge * .3)) + light * max(edge, 0.) * .07;
  float a = m.a * color.a;
  result = vec4(mix(ink + color.rgb * light * .26, clamp(c, 0., 1.), body) * a, a);
}`;
const FIELDS = [['turn', 4], ['move', 2], ['tint', 4], ['lit', 1]], STRIDE = 11, MOST_PIXELS = 2.4e6;

let gl = null, surface = null, target = null, program = null, where = {}, buffer = null, resolution = 1, stamping = true, textures = new Map();
const brush = document.createElement('canvas'), brushX = brush.getContext('2d');

/** Uses the graphics card for everything drawn on `canvas`. Returns false when there is none. */
export function useGraphicsCard(canvas) {
  surface = document.createElement('canvas');
  gl = surface.getContext('webgl2', {alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true});
  if (!gl) return false;
  // Some computers imitate a graphics card with the processor, which is far slower than not using one.
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))) { gl = null; return false; }
  try { prepare(); } catch { gl = null; return false; }
  surface.addEventListener('webglcontextlost', () => { gl = null; });
  target = canvas;
  return true;
}
/** Sharpness of the stamps, from 1 (one for one) down. */
export const setResolution = v => { resolution = v; };
/** Paints without the graphics card from now on, or uses it again. */
export const setStamping = v => { stamping = v; };

function prepare() {
  program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('shader');
  gl.useProgram(program);
  for (const u of ['box', 'view', 'slope', 'ink']) where[u] = gl.getUniformLocation(program, u);
  gl.uniform3f(where.ink, 7 / 255, 7 / 255, 11 / 255);
  const quad = gl.createBuffer(), corner = gl.getAttribLocation(program, 'corner');
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(corner); gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [name] of FIELDS) { where[name] = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(where[name]); gl.vertexAttribDivisor(where[name], 1); }
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
}
function texture(shape, scale) {
  const [x0, y0, w, h] = shape.box, k = Math.min(scale, 4096 / w, 4096 / h), key = `${shape.key}@${Math.round(k * 50)}`;
  let found = textures.get(key);
  if (found) { textures.delete(key); textures.set(key, found); return found; }   // most recently used last
  brush.width = Math.ceil(w * k); brush.height = Math.ceil(h * k);
  brushX.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); brushX.lineJoin = 'round';
  shape.paint(brushX, '#ff0', '#0f0');
  found = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, found);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, brush); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  textures.set(key, found);
  if (textures.size > 90) { const [old, tex] = textures.entries().next().value; gl.deleteTexture(tex); textures.delete(old); }
  return found;
}

let data = new Float32Array(STRIDE * 512), runs = [], count = 0;
/** Adds one copy: `color` is [r, g, b] in 0..1, `lit` how much relief it shows. Later copies cover earlier ones. */
export function put(shape, X, Y, color, {angle = 0, sx = 1, sy = sx, alpha = 1, lit = 1} = {}) {
  if (sx === 0 || sy === 0 || alpha <= 0) return;
  if ((count + 1) * STRIDE > data.length) { const more = new Float32Array(data.length * 2); more.set(data); data = more; }
  const c = Math.cos(angle), s = Math.sin(angle), last = runs[runs.length - 1];
  data.set([c * sx, s * sx, -s * sy, c * sy, X, Y, color[0], color[1], color[2], alpha, lit], count * STRIDE);
  if (last && last.shape.key === shape.key) last.n++; else runs.push({shape, from: count, n: 1});
  count++;
}
/** Shows everything added since the last call. */
export function flush(x) {
  if (count) (gl && stamping && x.canvas === target ? stampAll : paintAll)(x);
  runs = []; count = 0;
}
function paintAll(x) {
  for (const {shape, from, n} of runs) for (let i = from; i < from + n; i++) {
    const [a, b, c, d, e, f, r, g, l, alpha, lit] = data.subarray(i * STRIDE, (i + 1) * STRIDE);
    x.save(); x.transform(a, b, c, d, e, f); x.globalAlpha *= alpha; x.lineJoin = 'round';
    const css = k => `rgb(${7 * (k < 1) + r * k * 255 | 0},${7 * (k < 1) + g * k * 255 | 0},${11 * (k < 1) + l * k * 255 | 0})`;
    shape.paint(x, css(1), css(lit * .26)); x.restore();
  }
}
function stampAll(x) {
  // Sharp enough for any screen; beyond that, small graphics cards would struggle for nothing visible.
  const q = Math.min(1, Math.sqrt(MOST_PIXELS / (target.width * target.height))) * resolution, m = x.getTransform();
  const W = Math.ceil(target.width * q), H = Math.ceil(target.height * q);
  if (surface.width !== W || surface.height !== H) { surface.width = W; surface.height = H; gl.viewport(0, 0, W, H); gl.uniform2f(where.view, W, H); }
  const scale = Math.hypot(m.a, m.b) * q; let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const {shape, from, n} of runs) {
    const [bx, by, bw, bh] = shape.box;
    for (let i = from * STRIDE, end = (from + n) * STRIDE; i < end; i += STRIDE) {
      const a = data[i], b = data[i + 1], c = data[i + 2], d = data[i + 3], e = data[i + 4], f = data[i + 5];
      const A = data[i] = (m.a * a + m.c * b) * q, B = data[i + 1] = (m.b * a + m.d * b) * q, C = data[i + 2] = (m.a * c + m.c * d) * q, D = data[i + 3] = (m.b * c + m.d * d) * q;
      const E = data[i + 4] = (m.a * e + m.c * f + m.e) * q, F = data[i + 5] = (m.b * e + m.d * f + m.f) * q;
      const cx = A * (bx + bw / 2) + C * (by + bh / 2) + E, cy = B * (bx + bw / 2) + D * (by + bh / 2) + F;
      const rx = (Math.abs(A) * bw + Math.abs(C) * bh) / 2, ry = (Math.abs(B) * bw + Math.abs(D) * bh) / 2;
      x0 = Math.min(x0, cx - rx); x1 = Math.max(x1, cx + rx); y0 = Math.min(y0, cy - ry); y1 = Math.max(y1, cy + ry);
    }
  }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
  if (x1 <= x0 || y1 <= y0) return;
  gl.scissor(x0, H - y1, x1 - x0, y1 - y0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * STRIDE), gl.STREAM_DRAW);
  for (const {shape, from, n} of runs) {
    gl.bindTexture(gl.TEXTURE_2D, texture(shape, scale));
    gl.uniform4f(where.box, ...shape.box); gl.uniform2f(where.slope, 1 / shape.box[2], 2.2 / shape.box[3]);
    let offset = from * STRIDE * 4;
    for (const [name, size] of FIELDS) { gl.vertexAttribPointer(where[name], size, gl.FLOAT, false, STRIDE * 4, offset); offset += size * 4; }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(surface, x0, y0, x1 - x0, y1 - y0, x0 / q, y0 / q, (x1 - x0) / q, (y1 - y0) / q); x.restore();
}
