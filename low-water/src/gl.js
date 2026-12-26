// Small WebGL2 toolkit: programs, pictures, buffers, matrices.
export let gl, cv, MAXA = 1;
export function initGL(canvas) {
  cv = canvas; gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__keep });
  if (!gl) return null;
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); MAXA = an ? Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0; return gl;
}
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;precision highp sampler2DArray;precision highp sampler2DShadow;\n';
export function program(name, vs, fs, defs = '') {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, HEAD + defs + s); gl.compileShader(o); return o; };
  const p = gl.createProgram(), v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, v); gl.attachShader(p, f);
  ['aPos', 'aNrm', 'aA', 'aB', 'aUV', 'iX', 'iY', 'iZ', 'iE', 'aJ', 'aW'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const e = name + ': ' + (gl.getShaderInfoLog(v) || '') + (gl.getShaderInfoLog(f) || '') + gl.getProgramInfoLog(p); console.error(e); (window.__err = window.__err || []).push(e); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace(/\[0\]$/, ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type, s: a.size };
    if ([gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW].includes(a.type)) { u[k].unit = unit; gl.uniform1i(u[k].l, unit++); } }
  return { p, u, name };
}
const TT = {};
export function use(P, vals) { gl.useProgram(P.p); for (const k in vals) set(P, k, vals[k]); }
export function set(P, k, v) {
  const u = P.u[k]; if (!u || v === undefined || v === null) return;
  if (u.unit !== undefined) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(u.t === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : u.t === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, v); return; }
  switch (u.t) {
    case gl.FLOAT: u.s > 1 ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(u.l, v); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break;
    case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, false, v); break; case gl.FLOAT_MAT4x3: gl.uniformMatrix4x3fv(u.l, false, v); break;
  }
}
export function tex2D(w, h, o = {}) {
  const t = gl.createTexture(), T = gl.TEXTURE_2D; gl.bindTexture(T, t); const f = o.fmt || [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (o.img) gl.texImage2D(T, 0, f[0], f[1], f[2], o.img); else gl.texImage2D(T, 0, f[0], w, h, 0, f[1], f[2], o.data || null);
  const mip = o.mip; if (mip) gl.generateMipmap(T);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, o.min || (mip ? gl.LINEAR_MIPMAP_LINEAR : o.near ? gl.NEAREST : gl.LINEAR)); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR);
  const w0 = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, o.wrapS || w0); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w0);
  if (MAXA && o.aniso) gl.texParameterf(T, 0x84FE, Math.min(MAXA, o.aniso));
  if (o.cmp) { gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
  return t;
}
export function texArray(w, h, layers, srgb, aniso) { // layers: Uint8Array rgba each
  const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY; gl.bindTexture(T, t); const lv = Math.floor(Math.log2(Math.max(w, h))) + 1; gl.texStorage3D(T, lv, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h, layers.length);
  layers.forEach((d, i) => gl.texSubImage3D(T, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, d)); gl.generateMipmap(T);
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); if (MAXA) gl.texParameterf(T, 0x84FE, Math.min(MAXA, aniso || 4)); return t;
}
export function buf(data, idx, dyn) { const b = gl.createBuffer(), T = idx ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER; if (idx) gl.bindVertexArray(null); gl.bindBuffer(T, b); gl.bufferData(T, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b; }
// attrs: [loc, size, type, normalized, stride, offset, buffer, divisor]
export function vao(attrs, ib) { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const a of attrs) { gl.bindBuffer(gl.ARRAY_BUFFER, a[6]); gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], a[4], a[5]); if (a[7]) gl.vertexAttribDivisor(a[0], a[7]); } if (ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bindVertexArray(null); return v; }
export function fbo(color, depth, o = {}) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const cs = Array.isArray(color) ? color : color ? [color] : []; cs.forEach((c, i) => o.rb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, c) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, o.face || gl.TEXTURE_2D, c, o.level || 0));
  if (depth) { o.rb || o.drb ? gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); } if (!cs.length) { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) (window.__err = window.__err || []).push('framebuffer ' + st.toString(16)); return f; }
export function rbuf(w, h, fmt, s) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); s ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); return r; }
let tri; export function full() { if (!tri) tri = vao([[0, 2, gl.FLOAT, false, 0, 0, buf(new Float32Array([-1, -1, 3, -1, -1, 3]))]]); gl.bindVertexArray(tri); gl.drawArrays(gl.TRIANGLES, 0, 3); }
export const FS_VS = 'in vec3 aPos;out vec2 vUV;void main(){vUV=aPos.xy*.5+.5;gl_Position=vec4(aPos.xy,0.,1.);}';
// matrices, column-major
export const M = {
  mul(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(f, a, n, fr) { const t = 1 / Math.tan(f / 2), o = new Float32Array(16); o[0] = t / a; o[5] = t; o[10] = (fr + n) / (n - fr); o[11] = -1; o[14] = 2 * fr * n / (n - fr); return o; },
  ortho(w, h, n, f) { const o = new Float32Array(16); o[0] = 1 / w; o[5] = 1 / h; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
  look(p, f, up) { const l = Math.hypot(...f), z = f.map(v => -v / l); let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; const m = Math.hypot(...x); x = x.map(v => v / m); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, p), -d(y, p), -d(z, p), 1]); },
  inv(m) { const a = m, o = new Float32Array(16), b = []; b[0] = a[0] * a[5] - a[1] * a[4]; b[1] = a[0] * a[6] - a[2] * a[4]; b[2] = a[0] * a[7] - a[3] * a[4]; b[3] = a[1] * a[6] - a[2] * a[5]; b[4] = a[1] * a[7] - a[3] * a[5]; b[5] = a[2] * a[7] - a[3] * a[6]; b[6] = a[8] * a[13] - a[9] * a[12]; b[7] = a[8] * a[14] - a[10] * a[12]; b[8] = a[8] * a[15] - a[11] * a[12]; b[9] = a[9] * a[14] - a[10] * a[13]; b[10] = a[9] * a[15] - a[11] * a[13]; b[11] = a[10] * a[15] - a[11] * a[14]; const d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
    o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d; o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o; },
  planes(m) { const p = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const a = m[3] + s * m[i], b = m[7] + s * m[4 + i], c = m[11] + s * m[8 + i], d = m[15] + s * m[12 + i], l = Math.hypot(a, b, c); p.push([a / l, b / l, c / l, d / l]); } return p; },
};
export const seen = (pl, x, y, z, r) => { for (const p of pl) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false; return true; };
