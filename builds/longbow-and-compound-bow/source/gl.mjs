// A small WebGL 2 renderer for the bows: flat kit tones, drawn outlines, a depth buffer.
const HEAD = `#version 300 es\nprecision highp float;precision highp int;\n`;
const PLACE = `uniform mat3 uR;uniform vec3 uT;uniform vec2 uView,uOrigin,uCanvas;uniform float uK;uniform vec4 uCam;
vec4 clipOf(vec3 w){
  vec2 s=uOrigin+uK*vec2(w.x*uCam.x-w.y*uCam.y,(w.x*uCam.y+w.y*uCam.x)*uCam.z-w.z*uCam.w);
  return vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,-dot(w,vec3(uCam.y*uCam.w,uCam.x*uCam.w,uCam.z))/12.,1.);
}`;
const MESH_V = `${HEAD}in vec3 aP;in vec3 aN;in vec2 aM;uniform float uGrow;${PLACE}
out vec3 vN;flat out float vM;
void main(){
  vec3 w=uR*aP+uT;vec3 n=uR*aN;vN=n;vM=aM.x;vec4 c=clipOf(w);
  if(uGrow>0.){
    vec2 s=vec2(n.x*uCam.x-n.y*uCam.y,-((n.x*uCam.y+n.y*uCam.x)*uCam.z-n.z*uCam.w));
    c.xy+=normalize(s+1e-5)*uGrow/uCanvas*2.;c.z+=.0022;if(aM.y<.5)c=vec4(2.,2.,2.,1.);
  }
  gl_Position=c;
}`;
const MESH_F = `${HEAD}in vec3 vN;flat in float vM;uniform float uGrow;uniform vec4 uCam;uniform vec3 uMat[8];uniform float uEdge,uShow;out vec4 o;
void main(){
  vec3 v=vec3(uCam.y*uCam.w,uCam.x*uCam.w,uCam.z);vec3 n=normalize(vN);float f=dot(n,v);
  if(uGrow>0.){if(f>.05)discard;o=vec4(vec3(uEdge),1.)*uShow;return;}
  if(f<0.)n=-n;
  vec3 m=uMat[int(vM+.5)];float lit=(dot(normalize(vec3(n.xy,.35*n.z)).xy,normalize(vec2(-.75,.5)))+1.)*.5;
  float c=mix(mix(m.x,m.y,smoothstep(.1,.95,lit)),m.z,smoothstep(.3,.9,n.z));
  o=vec4(vec3(c),1.)*uShow;
}`;
const LINE_V = `${HEAD}in vec3 aA;in vec3 aB;in vec4 aS;uniform float uPx;${PLACE}
flat out float vTone;
void main(){
  vec4 a=clipOf(uR*aA+uT),b=clipOf(uR*aB+uT);vec2 d=(b.xy-a.xy)*uCanvas;d=length(d)>1e-5?normalize(d):vec2(1.,0.);
  vec4 c=aS.y<.5?a:b;c.xy+=(vec2(-d.y,d.x)*aS.x+d*(aS.y*2.-1.)*.35)*aS.w*uPx/uCanvas;c.z-=.0007;vTone=aS.z;gl_Position=c;
}`;
const LINE_F = `${HEAD}flat in float vTone;uniform float uTones[5];uniform float uShow;out vec4 o;void main(){o=vec4(vec3(uTones[int(vTone+.5)]),1.)*uShow;}`;
export const LOOKS = {
  light: { mats: [[0.82, 0.975, 1], [0.87, 0.95, 0.97], [0.24, 0.34, 0.36], [0.9, 0.99, 1], [0.55, 0.78, 0.86], [0.34, 0.5, 0.6], [0.7, 0.89, 0.96], [0.72, 0.9, 0.95]], tones: [0.14, 0.42, 0.6, 0.79, 0.12], edge: 0.14 },
  dark: { mats: [[0.1, 0.22, 0.27], [0.12, 0.19, 0.22], [0.02, 0.05, 0.07], [0.3, 0.46, 0.5], [0.24, 0.42, 0.5], [0.46, 0.66, 0.72], [0.14, 0.28, 0.34], [0.3, 0.5, 0.55]], tones: [0.9, 0.58, 0.42, 0.32, 0.97], edge: 0.9 },
};
export function createScene(canvas, camera, view, unit) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true });
  if (!gl) return null;
  const program = (vs, fs, names) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = [gl.getUniformLocation(p, u.name), u.type]; }
    return (values) => { gl.useProgram(p); for (const [n, v] of Object.entries(values)) { if (!at[n]) continue; const [l, t] = at[n];
      if (t === gl.FLOAT) typeof v === "number" ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); } };
  };
  const mesh = program(MESH_V, MESH_F, ["aP", "aN", "aM"]), line = program(LINE_V, LINE_F, ["aA", "aB", "aS"]);
  const layout = (parts, stride) => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); let count = 0, size = 0, off = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); off += n; });
    return { put(data) { const a = new Float32Array(data); gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (a.length > size) { gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); size = a.length; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); count = a.length / stride; }, draw() { if (count) { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, count); } } };
  };
  const K = camera.k * unit;
  return {
    part(m) { const t = layout([3, 3, 2], 8), l = layout([3, 3, 4], 10); const p = { set(q) { t.put(q.tri); l.put(q.line); }, t, l }; if (m) p.set(m); return p; },
    draw(parts, look) { // parts: { part, R, T, show }
      const box = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(box.width * ratio)), h = Math.max(1, Math.round(box.height * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const px = ratio * Math.max(0.62, box.width / view[2]);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const base = { uView: [view[2], view[3]], uOrigin: [camera.origin[0] - view[0], camera.origin[1] - view[1]], uCanvas: [w, h], uK: K, uCam: camera.cam, uMat: look.mats.flat(), uEdge: look.edge, uTones: look.tones, uPx: px, uShow: 1 };
      for (const { part, R, T } of parts) {
        mesh({ ...base, uR: R, uT: T, uGrow: 0 }); part.t.draw(); mesh({ uGrow: 1.1 * px }); part.t.draw();
        line({ ...base, uR: R, uT: T }); part.l.draw();
      }
      gl.bindVertexArray(null);
    },
  };
}
