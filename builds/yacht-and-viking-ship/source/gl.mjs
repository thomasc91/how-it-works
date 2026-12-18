import { GLSL_ISO } from "anatomy/gl.mjs";
import { L, DEEP, U } from "./scene.mjs";

const N = 160, CELL = 0.18, SPAN = N * CELL, R = DATA.reach, SHADE = 16;
const WAVES = 8;

const HEAD = `#version 300 es\nprecision highp float;precision highp int;\n`;
const QUAD = `${HEAD}in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const SIM = `${HEAD}precision highp float;precision highp sampler2D;
uniform sampler2D uH,uK;uniform vec2 uBoat;uniform vec2 uDir;uniform float uDt,uPress,uSpeed,uTime;uniform vec4 uShape;out vec4 o;
const int N=${N};const int R=${R};
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec2 d=(vec2(c)+.5)*${CELL.toFixed(3)}-uBoat;
  d=mod(d+${(SPAN / 2).toFixed(2)},${SPAN.toFixed(2)})-${(SPAN / 2).toFixed(2)};
  float lap=0.;
  for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){
    if(i*i+j*j>R*R)continue;
    lap+=texelFetch(uK,ivec2(i+R,j+R),0).r*texelFetch(uH,(c+ivec2(i,j)+N)%N,0).a;
  }
  vec4 s=texelFetch(uH,c,0);
  float h=s.r+(s.r-s.g)*.9985-9.81*uDt*uDt*lap;
  float mean=.25*(texelFetch(uH,(c+ivec2(1,0))%N,0).r+texelFetch(uH,(c+ivec2(-1,0)+N)%N,0).r+texelFetch(uH,(c+ivec2(0,1))%N,0).r+texelFetch(uH,(c+ivec2(0,-1)+N)%N,0).r);
  h+=(mean-s.r)*.012;
  float far=max(abs(d.x),abs(d.y));
  float edge=smoothstep(${(SPAN / 2 - 2.6).toFixed(2)},${(SPAN / 2 - 0.2).toFixed(2)},far);
  h*=1.-.22*edge;
  vec2 b=vec2(dot(d,uDir),dot(d,vec2(-uDir.y,uDir.x)));
  float nose=smoothstep(0.,uShape.x,b.x),tailEnd=smoothstep(0.,-uShape.x,b.x)*uShape.z;
  vec2 q=vec2(b.x/uShape.x,b.y/(uShape.y*(1.-.55*max(nose,tailEnd))));
  float px=max(1.-q.x*q.x*q.x*q.x,0.);float py=max(1.-q.y*q.y*.8,0.);float press=uPress*px*px*py*py;
  float e0=uShape.x;float broad=mix(1.9,.95,uShape.z);
  float stern=smoothstep(-e0-1.3,-e0-.3,b.x)*smoothstep(-e0+.5,-e0-.1,b.x)*smoothstep(broad,broad*.45,abs(b.y));
  float bow=smoothstep(e0-5.,e0-1.1,b.x)*smoothstep(e0+.5,e0-.5,b.x)*smoothstep(.5,.1,abs(abs(b.y)-.12-uShape.w*(e0-b.x)));
  float churn=uSpeed*uSpeed*(stern*1.1+bow*.55)*(.35+.9*hash(vec2(c)+floor(uTime*9.)));
  float foam=max(s.b*exp(-uDt/2.4),min(churn,1.))*(1.-edge);
  o=vec4(h,s.r*(1.-.22*edge),foam,h+press);
}`;

const DERIVE = `${HEAD}precision highp float;precision highp sampler2D;
uniform sampler2D uH;layout(location=0)out vec4 a;layout(location=1)out vec4 b;
const int N=${N};
float at(ivec2 c){return texelFetch(uH,(c+N)%N,0).r;}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  float n[9];for(int j=0;j<3;j++)for(int i=0;i<3;i++)n[j*3+i]=at(c+ivec2(i-1,j-1));
  float e=${(1 / CELL).toFixed(3)};
  float gx=((n[2]+2.*n[5]+n[8])-(n[0]+2.*n[3]+n[6]))*.125*e;
  float gy=((n[6]+2.*n[7]+n[8])-(n[0]+2.*n[1]+n[2]))*.125*e;
  float xx=((n[0]+n[2]-2.*n[1])+2.*(n[3]+n[5]-2.*n[4])+(n[6]+n[8]-2.*n[7]))*.25*e*e;
  float yy=((n[0]+n[6]-2.*n[3])+2.*(n[1]+n[7]-2.*n[4])+(n[2]+n[8]-2.*n[5]))*.25*e*e;
  float xy=(n[8]-n[6]-n[2]+n[0])*.25*e*e;
  a=vec4(gx,gy,texelFetch(uH,c,0).b,n[4]);b=vec4(xx,xy,yy,0.);
}`;

// The caustic inversion, reflection ramp and paper curve below are the ripple tank's, with a moving sea in place of its two dippers.
const WATER = `${HEAD}${GLSL_ISO}
precision highp sampler2D;
uniform sampler2D uD0,uD1,uShadow,uUnder,uMirror;
uniform vec4 uWave[${WAVES}];uniform vec2 uBoat,uSea;uniform float uPale,uRipple,uHead,uFrom,uRing,uWedge;uniform vec3 uInk,uPaper,uSun;uniform vec4 uEnv;uniform vec3 uGlint;
out vec4 o;
const float L=${L.toFixed(1)};const float DEEP=${DEEP.toFixed(2)};const float CAUSTIC=${(DEEP * 0.25 * 1.25).toFixed(3)};
float gPx;vec2 gGrad;vec3 gHess;float gCurv,gFoam;
void field(vec2 p){
  vec2 uv=(p+uBoat)/${SPAN.toFixed(2)};
  vec4 a=texture(uD0,uv);vec4 b=texture(uD1,uv);
  float bend=length(b.xyz);gGrad=a.xy/(1.+1.6*length(a.xy));gHess=b.xyz/(1.+.4*bend);gCurv=length(gHess.xz);gFoam=a.z;
  for(int i=0;i<${WAVES};i++){
    vec4 w=uWave[i];float A=w.z*uRipple;float th=dot(w.xy,p)+w.w;float s=sin(th),c=cos(th);
    gGrad-=A*w.xy*s;gHess-=A*vec3(w.x*w.x,w.x*w.y,w.y*w.y)*c;gCurv+=A*dot(w.xy,w.xy)*.5;
  }
}
float causticAt(vec2 u){
  vec2 u0=u;
  field(u0);u0=u-CAUSTIC*gGrad;field(u0);u0=u-CAUSTIC*gGrad;field(u0);
  float J=(1.+CAUSTIC*gHess.x)*(1.+CAUSTIC*gHess.z)-CAUSTIC*CAUSTIC*gHess.y*gHess.y;
  float b=sqrt(.0026+pow(.7*gPx,2.));
  float e=.6*pow(max(gCurv*b*1.4,1e-4),.6667);
  return sqrt(1.+e*e)/sqrt(J*J+e*e);
}
float shadowAt(vec2 q){
  float s=0.;vec2 uv=q/${(2 * SHADE).toFixed(1)}+.5;
  for(int i=0;i<12;i++){float a=float(i)*2.4;float r=sqrt((float(i)+.5)/12.)*.009;s+=texture(uShadow,uv+r*vec2(cos(a),sin(a))).r;}
  return s/12.;
}
float envAt(vec3 r,float blur){
  float el=asin(clamp(r.z,-1.,1.));
  float w=sqrt(uEnv.w*uEnv.w+blur*blur);float g=sqrt(uGlint.y*uGlint.y+blur*blur);
  float glint=(uGlint.y/g)*exp(-pow((el-asin(uCam.z)-uGlint.x)/g,2.));
  return mix(uEnv.x,uEnv.y,smoothstep(-w,w,el-asin(uCam.z)))+uEnv.z*smoothstep(-.3,1.2,el)+uGlint.z*glint;
}
float paperOf(float e){return uPale>.5?1.-.3/(1.+pow(max(e,.0)/.7,2.4)):(1.-exp(-.62*e))*.86;}
float box(vec2 p){vec2 q=abs(p)-L;return max(q.x,q.y);}
float lineAt(float x,float at,float w){return exp(-pow((x-at)/w,2.));}
void main(){
  vec2 vb=viewOf(gl_FragCoord.xy);
  float px=pixelOf();gPx=px/uCam.z;float soft=.7*gPx;
  vec3 s=onFloor(vb,0.);
  float wet=1.-smoothstep(-soft,soft,box(s.xy));
  vec3 wx=onWallX(vb,L),wy=onWallY(vb,L);
  float sz=.7*px/uCam.w;
  float nearX=window(wx.y,-L,L,.7*px/uCam.y)*window(wx.z,-DEEP,0.,sz);
  float nearY=window(wy.x,-L,L,.7*px/uCam.x)*window(wy.z,-DEEP,0.,sz);
  float glass=max(nearX,nearY)*(1.-wet);
  float cover=max(wet,glass);
  if(cover<.002){o=vec4(0.);return;}

  // Bend the line of sight at the surface, then find what it lands on: the floor or a far wall.
  vec2 shift=vec2(0.);vec3 n=vec3(0.,0.,1.);vec3 v=towardViewer();float foam=0.;vec2 g=vec2(0.);float curv=0.;
  if(wet>.002){
    field(s.xy);g=gGrad;curv=gCurv;foam=gFoam;
    n=normalize(vec3(-g,1.));
    vec3 a=refract(-v,n,1./1.333),b=refract(-v,vec3(0.,0.,1.),1./1.333);
    shift=(a.xy/-a.z-b.xy/-b.z)*wet;
  }
  vec3 q=onFloor(vb,-DEEP);q.xy+=shift*DEEP;
  float wallX=(-L-q.x)/v.x,wallY=(-L-q.y)/v.y,up=max(max(wallX,wallY),0.);
  vec3 hit=q+v*up;
  float e=causticAt(hit.xy*(1.+hit.z*.0))*(1.-.68*shadowAt(hit.xy));
  float rise=clamp(up*v.z/DEEP,0.,1.);
  float tone=paperOf(mix(e,mix(e,.9,.8),step(1e-4,up)));
  if(up>0.)tone*=uPale>.5?mix(.955,.985,rise):mix(.62,.8,rise);
  float corner=lineAt(hit.x-hit.y,0.,1.6*px)*step(1e-4,up);
  float sole=lineAt(up*v.z,0.,1.4*px)*step(1e-4,up);
  tone=mix(tone,uPale>.5?.62:.5,max(corner,sole)*.5);
  vec3 col=uPaper*tone;

  // The hull, keel and rudders below the surface, seen through the same bend.
  vec2 uv=gl_FragCoord.xy/uCanvas;
  vec2 d=uK*vec2(shift.x*uCam.x-shift.y*uCam.y,(shift.x*uCam.y+shift.y*uCam.x)*uCam.z)*1.1;
  vec4 under=texture(uUnder,uv+vec2(d.x/uView.x,-d.y/uView.y));
  under=mix(under,vec4(uPaper*(uPale>.5?.80:.30),1.)*under.a,.07);
  col=col*(1.-under.a)+under.rgb;

  float add=0.,tint=uPale>.5?.05:.03;
  if(wet>.002){
    float cosI=max(dot(n,v),0.);float fres=.02+.98*pow(1.-cosI,5.);
    vec3 r=reflect(-v,n);float spread=2.*gPx*curv;
    float refl=fres*envAt(r,spread);
    float flat0=(.02+.98*pow(1.-uCam.z,5.))*envAt(vec3(-v.xy,v.z),0.);
    float lift=uPale>.5?max(refl-flat0,0.)/.15:refl*.85;
    float sink=uPale>.5?max(flat0-refl,0.)/.3:0.;
    vec2 md=uK*vec2(g.x*uCam.x-g.y*uCam.y,(g.x*uCam.y+g.y*uCam.x)*uCam.z)*2.2;
    vec4 m=texture(uMirror,uv+vec2(md.x/uView.x,-md.y/uView.y));
    add+=lift*wet*(1.-m.a*.6);
    tint+=(sink+(uPale>.5?.07:0.)*m.a)*wet;
    add+=(uPale>.5?0.:.10)*dot(m.rgb,vec3(.333))*wet;
    // Foam: broken flecks fixed to the water.
    vec2 w=s.xy+uSea;
    float fleck=noise2(w*5.3)*.55+noise2(w*12.1+7.)*.45;
    float white=smoothstep(.98-foam*.86,1.26-foam*.8,fleck+.18)*smoothstep(.02,.16,foam)*wet;
    col=mix(col,vec3(uPale>.5?1.:.88),white*.92);
    tint*=1.-white;
  }
  // Near glass: a darker band with a bright lip, as on the ripple tank.
  float deep=nearX>nearY?-wx.z/DEEP:-wy.z/DEEP;
  tint+=glass*(uPale>.5?mix(.05,.13,deep):mix(.05,.25,deep))*(nearX>nearY?1.:.6);
  float lip=lineAt(nearX>nearY?wx.z:wy.z,-.03,1.3*px/uCam.w)*glass;
  float rim=lineAt(box(s.xy),-.02,1.2*gPx)*wet;

  // The wind rose on the surface: ticks each 10 degrees, and the wedge no sail can point into.
  float rr=length(s.xy);float ang=atan(s.y,s.x);
  float off=abs(atan(sin(ang-uFrom),cos(ang-uFrom)));
  float ringW=.75*gPx;
  float rose=lineAt(rr,11.1,ringW)*.8;
  float deg=off*57.29578;float near10=abs(mod(deg+5.,10.)-5.)*.0174533*rr;
  float major=step(abs(mod(deg+15.,30.)-15.),5.);
  rose=max(rose,lineAt(near10,0.,ringW*.8)*window(rr,mix(10.75,10.4,major),11.1,gPx)*.75);
  float wedge=(1.-smoothstep(uWedge-soft/rr,uWedge+soft/rr,off))*window(rr,7.,10.4,soft);
  float hatch=lineAt(abs(mod(rr,.62)-.31),0.,ringW*.75);
  float side=lineAt((off-uWedge)*rr,0.,ringW)*window(rr,7.,11.1,soft);
  vec2 hd=vec2(cos(uHead),sin(uHead));vec2 hp=vec2(dot(s.xy,hd),dot(s.xy,vec2(-hd.y,hd.x)));
  float bug=window(hp.x,10.0,11.0,soft)*(1.-smoothstep(-soft,soft,abs(hp.y)-(hp.x-10.0)*.0-(11.0-hp.x)*.42));
  float mark=max(max(rose,side)*.62,wedge*hatch*.42)*wet*uRing;
  col=mix(col,uPale>.5?vec3(.12):vec3(.95),mark);

  col=col*(1.-clamp(tint,0.,.9))+uInk*clamp(tint,0.,.9)+add;
  col=mix(col,uPale>.5?vec3(.35):vec3(.8),max(lip,rim*.8)*.8);
  col=mix(col,uPale>.5?vec3(.1):vec3(1.),bug*wet*uRing);
  col+=(hash12(gl_FragCoord.xy)-.5)/255.;
  o=vec4(clamp(col,0.,1.)*cover,cover);
}`;

const PLACE = `
uniform mat3 uR;uniform vec3 uT;uniform int uMode;uniform vec3 uSun;uniform vec2 uView,uOrigin,uCanvas;uniform float uK;uniform vec4 uCam;
vec3 toward(){return vec3(uCam.y*uCam.w,uCam.x*uCam.w,uCam.z);}
vec3 worldOf(vec3 p){vec3 w=uR*p+uT;if(uMode==2)w.z=-w.z;return w;}
vec4 clipOf(vec3 w){
  if(uMode==3){vec2 q=w.xy-uSun.xy/uSun.z*(w.z+${DEEP.toFixed(2)});return vec4(q/${SHADE.toFixed(1)},0.,1.);}
  vec2 s=uOrigin+uK*vec2(w.x*uCam.x-w.y*uCam.y,(w.x*uCam.y+w.y*uCam.x)*uCam.z-w.z*uCam.w);
  return vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,-dot(w,toward())/60.,1.);
}`;

const MESH_V = `${HEAD}precision highp float;
in vec3 aP;in vec3 aN;in vec2 aM;uniform float uGrow;${PLACE}
out vec3 vN;out float vZ;flat out float vM;out float vOut;
void main(){
  vec3 w=worldOf(aP);vec3 n=uR*aN;if(uMode==2)n.z=-n.z;
  vN=n;vZ=uMode==2?-w.z:w.z;vM=aM.x;vOut=aM.y;
  vec4 c=clipOf(w);
  if(uGrow>0.){
    vec2 s=vec2(n.x*uCam.x-n.y*uCam.y,-((n.x*uCam.y+n.y*uCam.x)*uCam.z-n.z*uCam.w));
    c.xy+=normalize(s+1e-5)*uGrow/uCanvas*2.;c.z+=.004;
    if(aM.y<.5)c=vec4(2.,2.,2.,1.);
  }
  gl_Position=c;
}`;
const MESH_F = `${HEAD}precision highp float;
in vec3 vN;in float vZ;flat in float vM;in float vOut;uniform float uGrow;uniform vec4 uCam;uniform int uMode;uniform vec3 uMat[8];uniform vec3 uEdge;uniform float uFog;uniform vec3 uFogC;out vec4 o;
void main(){
  if(uMode==0&&vZ<0.)discard;
  if(uMode==1&&vZ>0.02)discard;
  if(uMode==2&&vZ<0.)discard;
  if(uMode==3){o=vec4(1.);return;}
  vec3 v=vec3(uCam.y*uCam.w,uCam.x*uCam.w,uCam.z);
  vec3 n=normalize(vN);float f=dot(n,v);
  if(uGrow>0.){if(f>.05)discard;o=vec4(uEdge,1.);return;}
  if(f<0.)n=-n;
  vec3 m=uMat[int(vM+.5)];
  float lit=(dot(n.xy,vec2(-uCam.x,uCam.y))+1.)*.5;
  float c=mix(m.x,m.y,smoothstep(.05,.95,lit));
  c=mix(c,m.z,smoothstep(.35,.9,n.z));
  vec3 col=vec3(c);
  if(uMode==0)col=mix(uEdge,col,smoothstep(.02,.05,vZ));
  if(uMode==1)col=mix(col,uFogC,clamp(-vZ*uFog,0.,.8));
  o=vec4(col,1.);
}`;
const LINE_V = `${HEAD}precision highp float;
in vec3 aA;in vec3 aB;in vec4 aS;uniform float uPx;uniform float uFree;${PLACE}
out float vZ;flat out float vTone;out float vAlpha;
void main(){
  vec3 wa=uFree>.5?aA:worldOf(aA),wb=uFree>.5?aB:worldOf(aB);
  vec4 a=clipOf(wa),b=clipOf(wb);
  vec2 d=(b.xy-a.xy)*uCanvas;d=length(d)>1e-5?normalize(d):vec2(1.,0.);
  vec4 c=aS.y<.5?a:b;vec3 w=aS.y<.5?wa:wb;
  float width=uFree>.5?1.1:aS.w;
  c.xy+=(vec2(-d.y,d.x)*aS.x+d*(aS.y*2.-1.)*.35)*width*uPx/uCanvas;
  c.z-=uFree>.5?0.:.0016;
  vZ=uMode==2?-w.z:w.z;vTone=aS.z;vAlpha=uFree>.5?mix(aS.z,aS.w,aS.y):1.;
  gl_Position=c;
}`;
const LINE_F = `${HEAD}precision highp float;
in float vZ;flat in float vTone;in float vAlpha;uniform int uMode;uniform float uFree;uniform float uTones[5];uniform float uWind;uniform float uFog;uniform vec3 uFogC;out vec4 o;
void main(){
  if(uFree>.5){o=vec4(vec3(uWind),1.)*clamp(vAlpha,0.,1.);return;}
  if((uMode==0||uMode==2)&&vZ<0.)discard;
  if(uMode==1&&vZ>0.02)discard;
  if(uMode==3){o=vec4(1.);return;}
  vec3 c=vec3(uTones[int(vTone+.5)]);
  if(uMode==1)c=mix(c,uFogC,clamp(-vZ*uFog,0.,.8));
  o=vec4(c,1.);
}`;

export const LOOKS = {
  light: {
    mats: [[0.84, 0.965, 1], [0.87, 0.94, 0.965], [0.27, 0.36, 0.33], [0.9, 0.99, 1], [0.52, 0.74, 0.82], [0.36, 0.52, 0.56], [0.78, 0.93, 0.98], [0.76, 0.9, 0.93]],
    tones: [0.16, 0.42, 0.6, 0.79, 0.12], edge: 0.16, ink: [0.11, 0.11, 0.12], paper: [0.985, 0.985, 0.98], env: [0.3, 1, 0, 0.02], glint: [0.035, 0.006, 3], wind: 0.2, fog: 0.06, fogC: [0.82, 0.82, 0.82],
  },
  dark: {
    mats: [[0.1, 0.2, 0.25], [0.13, 0.19, 0.21], [0.02, 0.05, 0.05], [0.4, 0.62, 0.66], [0.3, 0.5, 0.58], [0.5, 0.68, 0.72], [0.22, 0.36, 0.42], [0.3, 0.5, 0.55]],
    tones: [0.86, 0.56, 0.4, 0.3, 0.97], edge: 0.86, ink: [0.02, 0.025, 0.03], paper: [0.96, 0.98, 1], env: [0.04, 6, 0.3, 0.02], glint: [0.035, 0.006, 26], wind: 0.95, fog: 0.07, fogC: [0.2, 0.21, 0.22],
  },
};

// view is the canvas's own window on the drawing, ship describes the hull's footprint.
export function createScene(canvas, camera, view, hull, ship) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
  const K = camera.k * U;
  const program = (vs, fs, names) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    names.forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const at = {}, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = [gl.getUniformLocation(p, u.name), u.type]; }
    const set = (values) => {
      for (const [name, v] of Object.entries(values)) {
        if (!at[name]) continue;
        const [loc, type] = at[name];
        if (type === gl.SAMPLER_2D || type === gl.INT) gl.uniform1i(loc, v);
        else if (type === gl.FLOAT) typeof v === "number" ? gl.uniform1f(loc, v) : gl.uniform1fv(loc, v);
        else if (type === gl.FLOAT_VEC2) gl.uniform2fv(loc, v);
        else if (type === gl.FLOAT_VEC3) gl.uniform3fv(loc, v);
        else if (type === gl.FLOAT_VEC4) gl.uniform4fv(loc, v);
        else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(loc, false, v);
      }
    };
    return { use(v) { gl.useProgram(p); set(v); }, set };
  };
  const sim = program(QUAD, SIM, ["p"]), derive = program(QUAD, DERIVE, ["p"]), water = program(QUAD, WATER, ["p"]);
  const mesh = program(MESH_V, MESH_F, ["aP", "aN", "aM"]), line = program(LINE_V, LINE_F, ["aA", "aB", "aS"]);

  const layout = (parts, stride) => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); let count = 0, size = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    let off = 0; parts.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); off += n; });
    return {
      put(data, usage = gl.DYNAMIC_DRAW) {
        const a = data instanceof Float32Array ? data : new Float32Array(data);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        if (a.length > size) { gl.bufferData(gl.ARRAY_BUFFER, a, usage); size = a.length; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, a);
        count = a.length / stride;
      },
      draw() { if (count) { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, count); } },
    };
  };
  const quad = layout([2], 2); quad.put([-1, -1, 3, -1, -1, 3], gl.STATIC_DRAW);
  const hullTri = layout([3, 3, 2], 8), hullLine = layout([3, 3, 4], 10), moveTri = layout([3, 3, 2], 8), moveLine = layout([3, 3, 4], 10), wind = layout([3, 3, 4], 10);
  hullTri.put(hull.tri, gl.STATIC_DRAW); hullLine.put(hull.line, gl.STATIC_DRAW);

  const texture = (w, h, internal, format, type, filter, wrap = gl.CLAMP_TO_EDGE, data = null) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = (...textures) => {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  };
  const weights = texture(2 * R + 1, 2 * R + 1, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE, new Float32Array(DATA.kernel.map((w) => w / CELL)));
  const heights = [0, 1].map(() => { const t = texture(N, N, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST); return { t, f: target(t) }; });
  const d0 = texture(N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.REPEAT), d1 = texture(N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.REPEAT), dF = target(d0, d1);
  const shadeT = texture(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), shadeF = target(shadeT);
  let turn = 0, size = [0, 0], soft = null;
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

  // Multisampled buffers for the two views of the boat that the water bends: from below, and mirrored.
  const layered = (w, h) => {
    const make = () => {
      const t = texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), resolve = target(t), f = gl.createFramebuffer();
      const color = gl.createRenderbuffer(), depth = gl.createRenderbuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      return { t, f, finish() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolve); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }, free() { gl.deleteTexture(t); gl.deleteRenderbuffer(color); gl.deleteRenderbuffer(depth); gl.deleteFramebuffer(f); gl.deleteFramebuffer(resolve); } };
    };
    return { under: make(), mirror: make() };
  };
  const mod = (v) => ((v % SPAN) + SPAN) % SPAN;

  return {
    step(s, dt) {
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, heights[1 - turn].f); gl.viewport(0, 0, N, N);
      bind(0, heights[turn].t); bind(1, weights);
      sim.use({ uH: 0, uK: 1, uBoat: [mod(s.x), mod(s.y)], uDir: [Math.cos(s.heading), Math.sin(s.heading)], uDt: dt, uPress: ship.press, uShape: ship.shape, uSpeed: Math.min(1.1, Math.abs(s.u) / 4), uTime: s.t });
      quad.draw(); turn = 1 - turn;
    },
    draw(s, { look, rotation, lift, moving, streaks, waves, ripple, ring, from, clear }) {
      const box = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(box.width * ratio)), h = Math.max(1, Math.round(box.height * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (size[0] !== w || size[1] !== h) { if (soft) { soft.under.free(); soft.mirror.free(); } soft = layered(w, h); size = [w, h]; }
      const px = ratio * Math.max(0.8, box.width / view[0]);
      moveTri.put(moving.tri); moveLine.put(moving.line);

      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dF); gl.viewport(0, 0, N, N); bind(0, heights[turn].t); derive.use({ uH: 0 }); quad.draw();

      const sun = [-0.2, 0.12, 1];
      const place = { uR: rotation, uT: [0, 0, lift], uSun: sun, uView: view, uOrigin: camera.origin, uCanvas: [w, h], uK: K, uCam: camera.cam };
      const boat = (mode, outline) => {
        const shared = { ...place, uMode: mode, uFog: look.fog, uFogC: look.fogC };
        mesh.use({ ...shared, uGrow: 0, uMat: look.mats.flat(), uEdge: [look.edge, look.edge, look.edge] });
        hullTri.draw(); moveTri.draw();
        if (outline) { mesh.set({ uGrow: 1.15 * px }); hullTri.draw(); moveTri.draw(); }
        line.use({ ...shared, uPx: px, uFree: 0, uTones: look.tones, uWind: look.wind });
        hullLine.draw(); moveLine.draw();
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadeF); gl.viewport(0, 0, 512, 512); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      mesh.use({ ...place, uMode: 3, uGrow: 0 }); hullTri.draw(); moveTri.draw();

      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      for (const [layer, mode] of [[soft.under, 1], [soft.mirror, 2]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, layer.f); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        boat(mode, mode === 1); layer.finish();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      [d0, d1, shadeT, soft.under.t, soft.mirror.t].forEach((t, i) => bind(i, t));
      water.use({ uD0: 0, uD1: 1, uShadow: 2, uUnder: 3, uMirror: 4, uCanvas: [w, h], uView: view, uOrigin: camera.origin, uK: K, uCam: camera.cam, uBoat: [mod(s.x), mod(s.y)], uSea: [s.x % 2048, s.y % 2048], uWave: waves, uPale: look === LOOKS.light ? 1 : 0, uRipple: ripple, uHead: s.heading, uWedge: ship.wedge, uFrom: from, uRing: ring, uInk: look.ink, uPaper: look.paper, uEnv: look.env, uGlint: look.glint, uSun: sun });
      quad.draw();
      gl.enable(gl.DEPTH_TEST);
      boat(0, true);
      if (streaks && streaks.length) {
        wind.put(streaks);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
        line.use({ ...place, uMode: 0, uPx: px, uFree: 1, uWind: look.wind }); wind.draw();
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    },
  };
}
