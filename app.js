// Tu: pagina dell'opera (16 dicembre 2026, Claude). Deriva da WEB/app.js (seconda versione) con le correzioni dell'autore:
// film intero in ciclo; nessun segno della bobina sulla parete; nessuna parte privilegiata; sfera perfetta, senza incavi.
// La parete (rifatta la sera del 16/12, vedi «la sfera: superficie fosforescente»): il presente del film, sdoppiato
// dallo scarto fra le bobine, percorre un'elica di uguale area; la sfera ne trattiene la luce con tre tempi e tiene
// anche la luce della struttura (cattura cubica dal centro); il corpo del fruitore spinge la rete in tempo reale
// (linearizzazione attorno all'equilibrio calcolato per ogni fotogramma) e getta un'ombra che la memoria conserva.
// Versioni precedenti della parete in _varianti/.
// Navigazione (17/12, terza versione): volo libero in tutte le direzioni con la ghiera e la barra in basso a sinistra,
// sei modi (segui il film, giro, verso il presente, dentro, volo col mouse, voltati, inizio), tastiera, doppio clic;
// vedi «navigazione: volo libero». Barra spaziatrice: pausa.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

THREE.ColorManagement.enabled = false;           // i valori dei pixel passano come nel bozzetto, senza conversioni
const statoEl = document.getElementById('stato');
const dice = (s) => { statoEl.textContent = s; };
const piccolo = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
dice('caricamento dei dati');
const M = await (await fetch('meta.json')).json();
const [BUF, SBUF] = await Promise.all(['dati.bin', 'statico.bin'].map((u) => fetch(u).then((r) => r.arrayBuffer())));
// dove sta il testo della frase di Sinossi in ogni fotogramma, [x0, x1] nella riga 1024 x 54, senza l'etichetta del film
// (es. «T.11») ne' i segni tenui residui: frase_estensione.py (17/12 notte; prima sinossi.json, larghezza con etichetta)
const paginaEl = document.getElementById('testo');
const FRX = await (await fetch('frase.json')).json(), FRMAX = Math.max(...FRX.map((e) => e[1] - e[0])) + 8;
const [CTJ, CTB] = await Promise.all([fetch('contatori.json').then((r) => r.json()), fetch('contatori.bin').then((r) => r.arrayBuffer())]);   // contatori
const lettore = (buf, idx) => (k) => {
  const d = idx[k];
  const T = { float32: Float32Array, uint16: Uint16Array, uint8: Uint8Array }[d.dtype];
  return new T(buf, d.offset, d.shape.reduce((a, b) => a * b, 1));
};
const D = lettore(BUF, M.DATI), S = lettore(SBUF, M.STATICO);
const NODI = D('nodi'), TEN = D('tensioni'), COMP = D('compressioni'), BC = D('bc'), BT = D('bt'), MISC = D('misc'), ALT = D('alt');
const PERC = S('percorsi'), CAVI = S('cavi'), FIB = S('fibre'), ASTE = S('aste'), CURVE = S('curve'), EV = S('eventi');
const { RX, RZ, YF, YC, AW, AH, NF, FPS, NSAMP, UNIT } = M;
const NN = M.DATI.nodi.shape[1], NC = M.STATICO.cavi.shape[0], NFB = M.STATICO.fibre.shape[0];
const [NP, PWW] = M.STATICO.percorsi.shape;
const NE = M.STATICO.eventi.shape.length > 1 ? M.STATICO.eventi.shape[0] : 0;
const NR = M.NODI.anelli, NS = M.NODI.sfera;
const SC = M.SFERA.C, SR = M.SFERA.R;
const TFILM = NF / FPS;
const f = (x) => Number(x).toFixed(6);

// numeri della presentazione presi dai dati
{
  const it = (x) => x.toLocaleString('it-IT');
  const val = { fotogrammi: it(NF), cavi: it(NC), istanti: it(M.ISTANTI.length) };
  for (const el of document.querySelectorAll('[data-n]')) if (val[el.dataset.n]) el.textContent = val[el.dataset.n];
}

// ------------------------------------------------------------------ resa
const L_PAGINA = 2, L_CUBO = 3;                  // strati: 0 comune; 2 solo la vista; 3 solo la cattura della luce
const cv = document.getElementById('gl'), hud = document.getElementById('hud');
const hx = hud.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
let maxDpr = piccolo ? 1.25 : 1.5;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxDpr));
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene();
// Il bozzetto calcolava con l'asse x orientato come l'immagine della coltura vista dall'alto; three.js ha l'orientamento
// opposto: lo specchio riporta coltura, film e scritte nel loro verso.
const mondo = new THREE.Group(); mondo.scale.set(-1, 1, 1); scene.add(mondo);
const off = (v) => new THREE.Vector3(-v[0], v[1], v[2]);
const SCw = off(SC);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.02, 60);
camera.rotation.order = 'YXZ';                                  // prima si gira, poi si alza o abbassa lo sguardo
camera.layers.enable(L_PAGINA);

// ------------------------------------------------------------------ atlante video
const video = document.getElementById('atl');
const atl = new THREE.VideoTexture(video);
atl.minFilter = atl.magFilter = THREE.LinearFilter; atl.generateMipmaps = false; atl.colorSpace = THREE.NoColorSpace;
video.addEventListener('loadeddata', () => { atl.needsUpdate = true; });
const V4 = (r) => new THREE.Vector4(r[0], r[1], r[2], r[3]);
const ATL = `uniform sampler2D atl;
vec3 atlante(vec4 r, vec2 t){ t = clamp(t, 0.5 / r.zw, 1.0 - 0.5 / r.zw);
  return texture2D(atl, vec2((r.x + t.x * r.z) / ${f(AW)}, 1.0 - (r.y + t.y * r.w) / ${f(AH)})).rgb; }`;

const anis = renderer.capabilities.getMaxAnisotropy();
const rtMip = (w, h, type = THREE.UnsignedByteType) => {
  const rt = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
                                                 magFilter: THREE.LinearFilter, depthBuffer: false, type });
  rt.texture.anisotropy = anis; rt.texture.colorSpace = THREE.NoColorSpace; return rt;
};
// banda e «tu» (1024) e l'immagine del film (il presente sulla parete) copiati a ogni fotogramma in tessiture con mipmap
// il film alla risoluzione della sorgente (1572 px; prima ridotto a 1024: sulla parete, da vicino, perdeva nitidezza;
// revisione del 17/12 notte). Sui telefoni resta 1024.
const FWV = piccolo ? 1024 : Math.min(M.FOTO[2], 2048), FHV = Math.round(FWV * M.FOTO[3] / M.FOTO[2]);
const RT = { lace: rtMip(1024, 1024), tu: rtMip(1024, 1024), film: rtMip(FWV, FHV) };
const qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const qMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qScene.add(qMesh);
const qAtl = new THREE.ShaderMaterial({
  uniforms: { atl: { value: atl }, rect: { value: new THREE.Vector4() } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `${ATL} uniform vec4 rect; varying vec2 vUv;
    void main(){ gl_FragColor = vec4(atlante(rect, vec2(vUv.x, 1.0 - vUv.y)), 1.0); }` });
qMesh.material = qAtl;
function copia() {
  qMesh.material = qAtl;
  for (const k of ['lace', 'tu', 'foto']) {
    qAtl.uniforms.rect.value.copy(V4(M.REG[k])); renderer.setRenderTarget(RT[k === 'foto' ? 'film' : k]); renderer.render(qScene, qCam);
  }
  renderer.setRenderTarget(null);
}

// ------------------------------------------------------------------ memoria: fermi del film (stessa immagine, senza perdita)
// servono solo a ricostruire, prima dell'ingresso, il giro di storia che la sfera ha gia' (vedi riscalda)
async function memoria() {
  const { w, h, n } = M.MEMORIA;
  const mw = 512, mh = Math.round(h * mw / w);
  const c = document.createElement('canvas'); c.width = mw; c.height = mh;
  const x = c.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(mw * mh * 4 * n);
  let fatti = 0;
  await Promise.all(Array.from({ length: n }, async (_, L) => {
    const im = new Image(); im.src = `memoria/m_${String(L).padStart(2, '0')}.jpg`; await im.decode();
    x.drawImage(im, 0, 0, mw, mh); data.set(x.getImageData(0, 0, mw, mh).data, L * mw * mh * 4);
    dice(`memoria del film ${++fatti}/${n}`);
  }));
  const t = new THREE.DataArrayTexture(data, mw, mh, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = anis; t.needsUpdate = true;
  return t;
}

// ------------------------------------------------------------------ tessiture di dati
const tex = (data, w, h, fmt = THREE.RGBAFormat) => {
  const t = new THREE.DataTexture(data, w, h, fmt, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
};
const nodiData = new Float32Array(NN * 4), nodiTex = tex(nodiData, NN, 1);
const tenData = new Float32Array(NC), tenTex = tex(tenData, NC, 1, THREE.RedFormat);
const percTex = tex(new Float32Array(PERC), PWW, NP);
const cabData = new Float32Array(NC * 8);
for (let c = 0; c < NC; c++) {
  const r = CAVI.subarray(c * 7, c * 7 + 7);
  cabData.set([r[0], r[1], r[2], r[3]], c * 4); cabData.set([r[4], r[5], r[6], 0], (NC + c) * 4);
}
const cabTex = tex(cabData, NC, 2);
const fibData = new Float32Array(NFB * 8);
for (let i = 0; i < NFB; i++) {
  const r = FIB.subarray(i * 8, i * 8 + 8);
  fibData.set(r.subarray(0, 4), i * 4); fibData.set(r.subarray(4, 8), (NFB + i) * 4);
}
const fibTex = tex(fibData, NFB, 2);
const curveTex = tex(new Float32Array(CURVE), NF, 6, THREE.RedFormat);
const fcolData = new Float32Array(NF * 4);
for (let n = 0; n < NF; n++) fcolData.set([MISC[n * 4 + 1], MISC[n * 4 + 2], MISC[n * 4 + 3], 1], n * 4);
const fcolTex = tex(fcolData, NF, 1);
const altData = new Float32Array(NSAMP * 8), altTex = tex(altData, NSAMP, 8, THREE.RedFormat);
const astaW = Array.from({ length: 10 }, (_, i) => ASTE[i * 4]);
const comp = new Array(10).fill(0);
const tinta = new THREE.Vector3(0.6, 0.6, 0.6);
const nCurU = { value: 0 };
const res = new THREE.Vector2(1, 1), pxs = { value: 1 };
// scarica dei colpi (tamburi, tuoni; vedi «la scossa»): x = intensita' della luce, y = fronte lungo i cavi (1 all'asta, 0 al
// capo opposto: velo o parete; < 0 nessun fronte)
const scaricaU = { value: new THREE.Vector2(0, -1) };
const COMUNI = { nodi: { value: nodiTex }, perc: { value: percTex }, res: { value: res }, pxs, nCur: nCurU,
                 tinta: { value: tinta }, lace: { value: RT.lace.texture }, tu: { value: RT.tu.texture }, scarica: scaricaU };
const GL_COMUNE = `
uniform sampler2D nodi, perc; uniform vec2 res, scarica; uniform float pxs, nCur; uniform vec3 tinta;
vec3 nodo(float i){ return texelFetch(nodi, ivec2(int(i + 0.5), 0), 0).xyz; }
vec4 percorso(float row, float k){ return texelFetch(perc, ivec2(int(clamp(floor(k + 0.5), 0.0, ${PWW - 1}.0)), int(row + 0.5)), 0); }
// nastro largo w (mondo) visto di fronte; mai sotto ~1,6 px, con la luce compensata
vec4 nastro(vec3 P, vec3 dir, float w, float side, out float k){
  vec4 q0 = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  vec4 q1 = projectionMatrix * modelViewMatrix * vec4(P + normalize(dir) * 0.02, 1.0);
  vec2 d = (q1.xy / q1.w - q0.xy / q0.w) * res; float ld = length(d); d = ld > 1e-6 ? d / ld : vec2(1.0, 0.0);
  float hpx = 0.5 * w * pxs / max(q0.w, 1e-3), h = max(hpx, 0.8); k = hpx / h * smoothstep(0.25, 1.2, q0.w);   // svanisce vicinissimo all'occhio
  q0.xy += vec2(-d.y, d.x) * side * h * 2.0 / res * q0.w;
  return q0;
}
// grafici delle aste (17/12 notte, «ricontrolla i grafici»): il valore sposta la linea nel piano dello schermo,
// perpendicolare all'asta, con i valori alti verso l'alto (a sinistra se l'asta e' verticale sullo schermo). Prima lo
// spostamento stava su un piano fisso e, visto di taglio, il grafico diventava una riga.
vec3 versoGrafico(vec3 a){
  mat3 mv = mat3(modelViewMatrix); vec3 aV = mv * a; vec2 q = vec2(-aV.y, aV.x); float l = length(q);
  vec3 p = l < 1e-4 ? vec3(0.0, 1.0, 0.0) : vec3(q / l, 0.0);
  if (p.y < 0.0) p = -p;
  return transpose(mv) * p;                                      // la vista e lo specchio sono ortogonali
}
void telaio(int i, out vec3 El, out vec3 Eu, out vec3 a, out vec3 v, out vec3 n){
  Eu = nodo(float(2 * i)); El = nodo(float(2 * i + 1)); a = normalize(Eu - El);
  v = cross(vec3(0.0, 1.0, 0.0), a); v = length(v) < 1e-3 ? vec3(1.0, 0.0, 0.0) : normalize(v); n = cross(a, v);
}`;
const NASTRO_F = `varying vec3 vCol; varying float vSide;
void main(){ gl_FragColor = vec4(vCol * exp(-vSide * vSide * 2.2), 1.0); }`;
function nastroGeo(seg, ids) {
  const g = new THREE.InstancedBufferGeometry();
  const s = new Float32Array((seg + 1) * 2), sd = new Float32Array((seg + 1) * 2), idx = [];
  for (let i = 0; i <= seg; i++) {
    s[2 * i] = s[2 * i + 1] = i / seg; sd[2 * i] = -1; sd[2 * i + 1] = 1;
    if (i < seg) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 1)); g.setAttribute('aSide', new THREE.BufferAttribute(sd, 1));
  g.setIndex(idx);
  g.setAttribute('iId', new THREE.InstancedBufferAttribute(new Float32Array(ids), 1));
  g.instanceCount = ids.length;
  return g;
}
const additivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

// ------------------------------------------------------------------ veli (4 della coltura, 4 del «tu»)
const VELO_V = `
uniform sampler2D alt; uniform vec4 K0, K1, K2; uniform float fam, idx; uniform vec4 bump[10];
varying vec2 vF; varying vec3 vP; varying vec3 vN;
float Hq(float q){
  float t = clamp((q - K1.w) / (K2.x - 1.0), 0.0, 1.0) * (K2.y - 1.0);
  float i0 = floor(t); int row = int(idx + (fam > 0.5 ? 4.0 : 0.0));
  float h0 = texelFetch(alt, ivec2(int(i0), row), 0).r;
  float h1 = texelFetch(alt, ivec2(int(min(i0 + 1.0, K2.y - 1.0)), row), 0).r;
  return mix(h0, h1, t - i0);
}
vec2 campo(vec2 xz){ return vec2((xz.x + K1.x) / K1.z, (K1.y - xz.y) / K1.z); }
vec2 lungoattr(vec2 p){ vec2 d = p - K0.xy; return vec2(d.x * K0.z - d.y * K0.w, d.x * K0.w + d.y * K0.z); }
float quota(vec2 xz){
  vec2 a = lungoattr(campo(xz));
  float q = fam > 0.5 ? a.y : a.x; float o = fam > 0.5 ? a.x : a.y;
  float y = Hq(q); float sg = fam > 0.5 ? -1.0 : 1.0;
  for (int i = 0; i < 10; i++) {
    vec4 b = bump[i];
    if (abs(b.w - idx) < 0.5) { float dq = q - b.x, dO = o - b.y; y += sg * b.z * exp(-(dq * dq + dO * dO) / K2.z); }
  }
  return y;
}
void main(){
  vec2 xz = position.xz; float y = quota(xz); float e = 0.04;
  float yx = quota(xz + vec2(e, 0.0)), yz = quota(xz + vec2(0.0, e));
  vN = normalize(vec3(-(yx - y) / e, 1.0, -(yz - y) / e));
  vP = vec3(xz.x, y, xz.y); vF = campo(xz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
}`;
const VELO_F = `
uniform sampler2D banda, etich; uniform float fam, idx, gain; uniform vec3 camOff; uniform vec2 scarica;
varying vec2 vF; varying vec3 vP; varying vec3 vN;
void main(){
  vec2 uv = vec2(vF.x / 1024.0, 1.0 - vF.y / 1024.0);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec3 e = texture2D(etich, uv).rgb;
  float lab = floor((fam > 0.5 ? e.g : e.r) * 255.0 / 50.0 + 0.5) - 1.0;
  if (abs(lab - idx) > 0.5) discard;
  vec3 c = texture2D(banda, uv).rgb;
  float cn = abs(dot(normalize(camOff - vP), normalize(vN)));
  vec2 m = min(uv, 1.0 - uv); float bordo = smoothstep(0.0, 0.06, min(m.x, m.y));   // il quadrato del campo non si vede
  float vic = smoothstep(0.15, 0.8, distance(camOff, vP));
  gl_FragColor = vec4(c * min(1.0 / max(cn, 1e-3), 2.0) * gain * bordo * vic * (1.0 + 0.6 * scarica.x), 1.0);
}`;
const camOff = new THREE.Vector3();
const etich = new THREE.TextureLoader().load('etichette.png');
etich.minFilter = etich.magFilter = THREE.NearestFilter; etich.generateMipmaps = false; etich.colorSpace = THREE.NoColorSpace;
const bumpC = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, -1));
const bumpT = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, -1));
const K = {
  K0: { value: new THREE.Vector4(M.cx, M.cy, M.cs, M.sn) },
  K1: { value: new THREE.Vector4(RX, RZ, 2 * M.S, M.AGLO) },
  K2: { value: new THREE.Vector4(M.NAG, NSAMP, 2 * (M.SIGB * M.UNIT) ** 2, 1) },
};
const gVelo = new THREE.PlaneGeometry(2 * RX, 2 * RZ, 255, 255).rotateX(-Math.PI / 2);
const gVeloCubo = new THREE.PlaneGeometry(2 * RX, 2 * RZ, 63, 63).rotateX(-Math.PI / 2);   // per la luce sulla parete
// guadagno: coltura 0,8 come nella seconda versione; «tu» raddoppiato (1,6), scelta di resa perche' si legga accanto alla coltura
for (const [fam, n, gain] of [[0, M.K, 0.8], [1, M.JT, 1.6]]) {
  for (let i = 0; i < n; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...K, alt: { value: altTex }, fam: { value: fam }, idx: { value: i }, bump: { value: fam ? bumpT : bumpC },
                  banda: { value: (fam ? RT.tu : RT.lace).texture }, etich: { value: etich }, gain: { value: gain },
                  camOff: { value: camOff }, scarica: scaricaU },
      vertexShader: VELO_V, fragmentShader: VELO_F, ...additivo });
    const mesh = new THREE.Mesh(gVelo, mat); mesh.frustumCulled = false; mesh.layers.set(L_PAGINA); mondo.add(mesh);
    const basso = new THREE.Mesh(gVeloCubo, mat); basso.frustumCulled = false; basso.layers.set(L_CUBO); mondo.add(basso);
  }
}

// ------------------------------------------------------------------ cavi: neuriti tracciati, tesi fra i nodi
const cavi = new THREE.Mesh(nastroGeo(40, Array.from({ length: NC }, (_, i) => i).filter((i) => CAVI[i * 7 + 6] !== 2)), new THREE.ShaderMaterial({
  uniforms: { ...COMUNI, cab: { value: cabTex }, ten: { value: tenTex } },
  vertexShader: `${GL_COMUNE}
uniform sampler2D cab, ten, lace, tu; attribute float aS, aSide, iId; varying vec3 vCol; varying float vSide;
void main(){
  vec4 c0 = texelFetch(cab, ivec2(int(iId + 0.5), 0), 0), c1 = texelFetch(cab, ivec2(int(iId + 0.5), 1), 0);
  vec3 A = nodo(c0.x), B = nodo(c0.y), P = mix(A, B, aS);
  vec4 p = percorso(c0.z, mix(c0.w, c1.x, aS)); vec2 uv = vec2(p.x, 1.0 - p.y);
  vec3 tc = textureLod(tu, uv, 0.8).rgb, L = c1.y > 0.5 ? tc : textureLod(lace, uv, 0.8).rgb + 0.3 * tc;
  float T = texelFetch(ten, ivec2(int(iId + 0.5), 0), 0).r;
  float kT = T <= 0.0 ? 0.2 : 0.45 + 0.55 * clamp(T / 2.0, 0.0, 2.5);           // la luce dice quanto il cavo tira
  float w = c1.z < 0.5 ? 0.010 : (c1.z < 1.5 ? 0.012 : 0.016), k;
  gl_Position = nastro(P, B - A, w, aSide, k);
  // la scarica corre lungo il neurite dall'asta verso il capo opposto (velo o parete)
  float fronte = scarica.y < 0.0 ? 0.0 : exp(-pow((aS - scarica.y) / 0.07, 2.0));
  vCol = (L * 1.25 + tinta * 0.08) * kT * k * (1.0 + scarica.x * (0.9 + 3.2 * fronte)); vSide = aSide;
}`, fragmentShader: NASTRO_F, ...additivo }));
cavi.frustumCulled = false; mondo.add(cavi);

// ------------------------------------------------------------------ i terminali verso la parete: fasci di neuriti, non cavi
// L'autore (16/12): i collegamenti con la parete devono essere parte del gruppo sinaptico stesso, «non... cavi». La linea
// della forza resta quella del cavo (la fisica non cambia), ma non si disegna: si disegna un fascio di NT fibre che
// seguono la forma vera del neurite tracciato assegnato al collegamento (lo scarto del percorso dalla sua corda, come
// nelle fibre delle aste), ciascuna su un tratto diverso dello stesso neurite. Stretto all'estremita' dell'asta, il fascio
// si apre verso la parete in una piccola arborizzazione terminale, come le terminazioni di un nervo; la luce dice la
// tensione e la scarica dei colpi corre lungo le fibre fino alla parete.
const NT = 5, idsT = [];
const piega = Array.from({ length: Math.max(1, NS) }, () => new THREE.Vector3(0, 1, 0)), termC = Array.from({ length: Math.max(1, NS) }, () => new THREE.Vector3());
for (let c = 0; c < NC; c++) if (CAVI[c * 7 + 6] === 2) for (let k = 0; k < NT; k++) idsT.push(c * NT + k);
const TERMINALE = `${GL_COMUNE}
uniform sampler2D cab, ten, lace, tu; attribute float aS, aSide, iId; varying vec3 vCol; varying float vSide;
uniform vec3 termC[${Math.max(1, NS)}];
vec3 termP(float s, vec4 c0, vec4 c1, float k, float cId){
  vec3 A = termC[int(c0.x - ${20 + NR}.0 + 0.5)], B = nodo(c0.y), ax = B - A; ax /= max(length(ax), 1e-5);
  vec3 v = normalize(cross(ax, abs(ax.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), n = cross(ax, v);
  float ang = 6.2831853 * k / ${NT}.0 + cId * 2.399;
  vec3 r = v * cos(ang) + n * sin(ang), t = -v * sin(ang) + n * cos(ang);
  float off = -min(k * 17.0, min(c0.w, c1.x)), i0 = c0.w + off, i1 = c1.x + off;   // tratti diversi dello stesso neurite
  vec4 p = percorso(c0.z, mix(i0, i1, s)), pa = percorso(c0.z, i0), pb = percorso(c0.z, i1);
  vec2 ch = pb.xy - pa.xy; vec2 cn = vec2(-ch.y, ch.x) / max(length(ch), 1e-6);
  float dev = clamp(dot(p.xy - mix(pa.xy, pb.xy, s), cn) * 1024.0 / ${f(UNIT)}, -0.6, 0.6);
  float apre = (1.0 - s) * (1.0 - s);                                 // verso la parete il fascio si apre
  return mix(A, B, s) + r * (0.012 + 0.34 * apre) + t * dev * 0.5 * (0.3 + 0.7 * sin(3.14159 * s));
}
void main(){
  float cId = floor(iId / ${NT}.0 + 1e-3), k = iId - cId * ${NT}.0;
  vec4 c0 = texelFetch(cab, ivec2(int(cId + 0.5), 0), 0), c1 = texelFetch(cab, ivec2(int(cId + 0.5), 1), 0);
  float ds = 1.0 / SEG;
  vec3 P = termP(aS, c0, c1, k, cId), P0 = termP(max(aS - ds, 0.0), c0, c1, k, cId), P1 = termP(min(aS + ds, 1.0), c0, c1, k, cId);
  vec4 p = percorso(c0.z, mix(c0.w, c1.x, aS) - min(k * 17.0, min(c0.w, c1.x))); vec2 uv = vec2(p.x, 1.0 - p.y);
  vec3 tc = textureLod(tu, uv, 0.8).rgb, L = c1.y > 0.5 ? tc : textureLod(lace, uv, 0.8).rgb + 0.3 * tc;
  float T = texelFetch(ten, ivec2(int(cId + 0.5), 0), 0).r;
  float kT = T <= 0.0 ? 0.2 : 0.45 + 0.55 * clamp(T / 2.0, 0.0, 2.5);
  float fronte = scarica.y < 0.0 ? 0.0 : exp(-pow((aS - scarica.y) / 0.07, 2.0));
  float kk; gl_Position = nastro(P, P1 - P0, 0.007, aSide, kk);
  vCol = (L * 1.25 + tinta * 0.08) * kT * kk * 0.8 * (1.0 + scarica.x * (0.9 + 3.2 * fronte)); vSide = aSide;
}`;
const terminali = new THREE.Mesh(nastroGeo(48, idsT), new THREE.ShaderMaterial({
  uniforms: { ...COMUNI, cab: { value: cabTex }, ten: { value: tenTex }, termC: { value: termC } }, defines: { SEG: '48.0' },
  vertexShader: TERMINALE, fragmentShader: NASTRO_F, ...additivo }));
terminali.frustumCulled = false; mondo.add(terminali);

// ------------------------------------------------------------------ aste: fasci di neuriti; nelle sei misure una fibra e' il grafico
const FIBRA = `${GL_COMUNE}
uniform sampler2D fib, curve, fcol, lace, tu; uniform float astaW[10], comp[10];
attribute float aS, aSide, iId; varying vec3 vCol; varying float vSide;
vec3 fibraP(float s){
  vec4 f0 = texelFetch(fib, ivec2(int(iId + 0.5), 0), 0), f1 = texelFetch(fib, ivec2(int(iId + 0.5), 1), 0);
  int i = int(f0.x + 0.5); vec3 El, Eu, a, v, n; telaio(i, El, Eu, a, v, n);
  vec4 p = percorso(f0.y, mix(f0.z, f0.w, s)), pa = percorso(f0.y, f0.z), pb = percorso(f0.y, f0.w);
  vec2 ch = pb.xy - pa.xy; vec2 cn = vec2(-ch.y, ch.x) / max(length(ch), 1e-6);
  float w = astaW[i];
  float dev = clamp(dot(p.xy - mix(pa.xy, pb.xy, s), cn) * 1024.0 / ${f(UNIT)}, -0.4 * w, 0.4 * w);
  vec3 P = mix(El, Eu, s) + v * f1.x + n * f1.y;
  if (f1.z > 0.5) {                     // grafico: il tempo corre lungo l'asta, il valore la sposta di lato; il neurite e' solo grana
    float y = texelFetch(curve, ivec2(int(floor(s * ${NF - 1}.0 + 0.5)), int(f1.w + 0.5)), 0).r;
    P += versoGrafico(a) * ((y - 0.5) * w + dev * 0.08);
  } else P += v * dev * 0.35;
  return P;
}
void main(){
  float ds = 1.0 / SEG;
  vec3 P = fibraP(aS), P0 = fibraP(max(aS - ds, 0.0)), P1 = fibraP(min(aS + ds, 1.0));
  vec4 f0 = texelFetch(fib, ivec2(int(iId + 0.5), 0), 0), f1 = texelFetch(fib, ivec2(int(iId + 0.5), 1), 0);
  int i = int(f0.x + 0.5);
  vec4 p = percorso(f0.y, mix(f0.z, f0.w, aS)); vec2 uv = vec2(p.x, 1.0 - p.y);
  vec3 lc = textureLod(lace, uv, 0.8).rgb, tc = textureLod(tu, uv, 0.8).rgb;
  float C = comp[i], kc = C < 0.5 ? 0.3 : 0.5 + 0.5 * clamp(C / 5.0, 0.0, 2.0);   // la luce dice quanto l'asta spinge
  float k;
  if (f1.z > 0.5) {
    float fr = floor(aS * ${NF - 1}.0 + 0.5);
    vec3 fc = texelFetch(fcol, ivec2(int(fr), 0), 0).rgb;
    float ora = 1.0 + 1.6 * exp(-abs(fr - nCur) / 2.0);
    vCol = fc * (fr <= nCur ? 1.15 : 0.22) * (0.85 + 0.3 * max(lc.r, max(lc.g, lc.b))) * ora;
    gl_Position = nastro(P, P1 - P0, 0.024, aSide, k);
  } else {
    vCol = (mix(tc, lc + 0.35 * tc, aS) * 1.2 + tinta * 0.10) * kc;            // in cima la coltura, in fondo il «tu»
    gl_Position = nastro(P, P1 - P0, 0.011, aSide, k);
  }
  vCol *= k * (1.0 + 1.4 * scarica.x); vSide = aSide;
}`;
const idsDritte = [], idsGrafici = [];
for (let i = 0; i < NFB; i++) (FIB[i * 8 + 6] > 0.5 ? idsGrafici : idsDritte).push(i);
const fibreU = { ...COMUNI, fib: { value: fibTex }, curve: { value: curveTex }, fcol: { value: fcolTex },
                 astaW: { value: astaW }, comp: { value: comp } };
for (const [ids, seg] of [[idsDritte, 48], [idsGrafici, NF - 1]]) {
  const mesh = new THREE.Mesh(nastroGeo(seg, ids), new THREE.ShaderMaterial({
    uniforms: fibreU, defines: { SEG: `${seg}.0` }, vertexShader: FIBRA, fragmentShader: NASTRO_F, ...additivo }));
  mesh.frustumCulled = false; mondo.add(mesh);
}

// attacchi dei linguaggi: punti di contatto accesi sulla fibra del grafico (o sull'asse delle aste del testo)
{
  const fr = [], st = [], amp = [], cu = [], col = [];
  const maxAmp = [1e-9, 1e-9, 1e-9];
  for (let e = 0; e < NE; e++) maxAmp[EV[e * 8 + 1]] = Math.max(maxAmp[EV[e * 8 + 1]], Math.abs(EV[e * 8 + 2]));
  for (let e = 0; e < NE; e++) {
    const r = EV.subarray(e * 8, e * 8 + 8);
    for (let i = 0; i < 10; i++) {
      if (ASTE[i * 4 + 1] !== r[1]) continue;
      fr.push(r[0]); st.push(i); amp.push(Math.abs(r[2]) / maxAmp[r[1]]); cu.push(ASTE[i * 4 + 3]); col.push(r[3], r[4], r[5]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fr.length * 3), 3));
  g.setAttribute('aFrame', new THREE.BufferAttribute(new Float32Array(fr), 1));
  g.setAttribute('aStrut', new THREE.BufferAttribute(new Float32Array(st), 1));
  g.setAttribute('aAmp', new THREE.BufferAttribute(new Float32Array(amp), 1));
  g.setAttribute('aCurve', new THREE.BufferAttribute(new Float32Array(cu), 1));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(col), 3));
  const punti = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, curve: { value: curveTex }, astaW: { value: astaW } },
    vertexShader: `${GL_COMUNE}
uniform sampler2D curve; uniform float astaW[10];
attribute float aFrame, aStrut, aAmp, aCurve; attribute vec3 aCol; varying vec3 vCol;
void main(){
  int i = int(aStrut + 0.5); vec3 El, Eu, a, v, n; telaio(i, El, Eu, a, v, n);
  vec3 P = mix(El, Eu, aFrame / ${NF - 1}.0);
  if (aCurve > -0.5) P += versoGrafico(a) * (texelFetch(curve, ivec2(int(aFrame + 0.5), int(aCurve + 0.5)), 0).r - 0.5) * astaW[i];
  P += n * 0.02;
  float age = (nCur - aFrame) / ${f(FPS)};
  float fl = age >= 0.0 ? exp(-age / 0.45) : 0.0;
  vCol = aCol * (age >= 0.0 ? 0.55 + 2.4 * fl : 0.10);                 // gia' avvenuti accesi, futuri appena accennati
  vec4 mv = modelViewMatrix * vec4(P, 1.0);
  // vicinissimi all'occhio si spengono prima e, quando diventano grandi, si attenuano: prima erano dischi abbaglianti
  float sz = clamp((0.045 + 0.05 * aAmp) * (1.0 + 1.3 * fl) * pxs / max(-mv.z, 1e-3), 2.0, 64.0);
  vCol *= smoothstep(0.4, 1.8, -mv.z) * min(1.0, sqrt(18.0 / sz)) * (1.0 + 1.0 * scarica.x);
  gl_PointSize = sz;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `varying vec3 vCol; void main(){ vec2 c = gl_PointCoord - 0.5; gl_FragColor = vec4(vCol * exp(-dot(c, c) * 22.0), 1.0); }`,
    ...additivo }));
  punti.frustumCulled = false; mondo.add(punti);
}

// aste del testo: le scritte del film come luce lungo l'asta, sempre leggibili da sinistra a destra
const SCRITTA_V = `${GL_COMUNE}
uniform float strut, w; varying vec2 vT; varying float vVic;
void main(){
  vec3 El, Eu, a, v, n; telaio(int(strut + 0.5), El, Eu, a, v, n);
  vec4 A = modelViewMatrix * vec4(El, 1.0), B = modelViewMatrix * vec4(Eu, 1.0);
  vec2 ax = B.xy / max(-B.z, 1e-3) - A.xy / max(-A.z, 1e-3);
  bool fl = ax.x < 0.0; vec2 a2 = normalize(ax + 1e-6) * (fl ? -1.0 : 1.0);
  vec3 P = mix(A.xyz, B.xyz, uv.x) + vec3(-a2.y, a2.x, 0.0) * (uv.y - 0.5) * w;
  vT = vec2(fl ? 1.0 - uv.x : uv.x, 1.0 - uv.y); vVic = smoothstep(0.45, 1.9, -P.z) * min(1.0, sqrt(70.0 / max(w * pxs / max(-P.z, 1e-3), 1.0)));   // grandi sullo schermo: piu' tenui
  gl_Position = projectionMatrix * vec4(P, 1.0);
}`;
const scritte = [];
for (let i = 0; i < 10; i++) {
  const t = ASTE[i * 4 + 2]; if (t < 0) continue;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...COMUNI, atl: { value: atl }, rect: { value: V4(M.TESTI[t]) }, strut: { value: i }, w: { value: astaW[i] * 0.9 },
                k: { value: 1 } },
    vertexShader: SCRITTA_V,
    fragmentShader: `${ATL} uniform vec4 rect; uniform float k; varying vec2 vT; varying float vVic;
      void main(){ gl_FragColor = vec4(atlante(rect, vT) * 1.5 * k * vVic, 1.0); }`, ...additivo });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 8, 1), mat); mesh.frustumCulled = false; mondo.add(mesh);
  scritte.push([i, mat]);
}
// nomi delle misure: piccole luci alla base del fascio (solo nella vista)
const nomi = [];
let zone = [], rettiCss = [], isola = null;                     // contatori: zone da toccare, pannelli disegnati, blocco isolato
for (let i = 0; i < 10; i++) {
  const j = ASTE[i * 4 + 3]; if (j < 0) continue;
  const c = document.createElement('canvas'); c.width = 256; c.height = 48;
  const x = c.getContext('2d'); x.font = '26px Consolas, "Courier New", monospace'; x.fillStyle = 'rgba(214, 219, 227, 0.8)';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(M.NOMI[j], 128, 25); const tw = x.measureText(M.NOMI[j]).width / 256;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(0.56, 0.105, 1); sp.layers.set(L_PAGINA); scene.add(sp); nomi.push([i, sp, tw, { off: 0 }]);
}

// ------------------------------------------------------------------ la rete in tempo reale: equilibrio del fotogramma + corpo del fruitore
// Le 20 estremita' delle aste si muovono; i punti d'anello sui veli e gli attacchi alla sfera restano fermi.
// Forze come nel calcolo per fotogramma (esporta.py, rilassa): f = EA (L - L0) / L0, cavi solo tesi, aste solo compresse;
// L0 dei cavi fissa, L0 delle aste dalla compressione del fotogramma. Si toglie la forza residua dell'equilibrio
// calcolato, cosi' senza corpo la rete resta esattamente quella del fotogramma.
const NM = 10 + NC, EA_S = M.RETE.EA_aste;
const mA = new Int32Array(NM), mB = new Int32Array(NM), mEA = new Float64Array(NM), mL0 = new Float64Array(NM), mCavo = new Uint8Array(NM);
for (let i = 0; i < 10; i++) { mA[i] = 2 * i; mB[i] = 2 * i + 1; mEA[i] = EA_S; }
for (let c = 0; c < NC; c++) {
  mA[10 + c] = CAVI[c * 7]; mB[10 + c] = CAVI[c * 7 + 1]; mEA[10 + c] = M.RETE.EA_cavi[c]; mL0[10 + c] = M.RETE.riposo_cavi[c]; mCavo[10 + c] = 1;
}
const ancCavo = new Int32Array(NS).fill(-1);                    // cavo che tira ciascun attacco della sfera
for (let c = 0; c < NC; c++) if (CAVI[c * 7 + 6] === 2) { const k = CAVI[c * 7] - 20 - NR; if (k >= 0 && k < NS) ancCavo[k] = c; }
const P0 = new Float64Array(NN * 3), U = new Float64Array(60), Vel = new Float64Array(60), Fv = new Float64Array(60),
      F0 = new Float64Array(60), fVivo = new Float64Array(NM), fBase = new Float64Array(NM);
// corpo del fruitore: sfera di raggio R; dentro, una spinta K*(R - d). Con K alto il corpo e' quasi impenetrabile:
// le aste vengono spostate, non attraversate (fino a MAX, oltre il quale la rete non cede piu')
const CORPO = { R: 0.9, K: 60.0, MAX: 1.2 };
function forze(out, conU, fout) {
  out.fill(0);
  for (let m = 0; m < NM; m++) {
    const a = mA[m], b = mB[m];
    let ax = P0[3 * a], ay = P0[3 * a + 1], az = P0[3 * a + 2], bx = P0[3 * b], by = P0[3 * b + 1], bz = P0[3 * b + 2];
    if (conU) {
      if (a < 20) { ax += U[3 * a]; ay += U[3 * a + 1]; az += U[3 * a + 2]; }
      if (b < 20) { bx += U[3 * b]; by += U[3 * b + 1]; bz += U[3 * b + 2]; }
    }
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.max(Math.hypot(dx, dy, dz), 1e-6);
    let fm = mEA[m] * (L - mL0[m]) / mL0[m];
    fm = mCavo[m] ? Math.max(fm, 0) : Math.min(fm, 0);
    if (fout) fout[m] = fm;
    const s = fm / L;
    if (a < 20) { out[3 * a] += s * dx; out[3 * a + 1] += s * dy; out[3 * a + 2] += s * dz; }
    if (b < 20) { out[3 * b] -= s * dx; out[3 * b + 1] -= s * dy; out[3 * b + 2] -= s * dz; }
  }
}
function base(n) {
  for (let k = 0; k < NN * 3; k++) P0[k] = NODI[n * NN * 3 + k];
  for (let i = 0; i < 10; i++) {
    const a = 2 * i, b = a + 1;
    const L = Math.hypot(P0[3 * b] - P0[3 * a], P0[3 * b + 1] - P0[3 * a + 1], P0[3 * b + 2] - P0[3 * a + 2]);
    mL0[i] = L / (1 - COMP[n * 10 + i] / EA_S);
  }
  forze(F0, false, fBase);
}
const occhio = new THREE.Vector3();                             // il fruitore, nelle coordinate del calcolo
let spintaMax = 0;
function corpo(F) {
  const px = occhio.x, py = occhio.y, pz = occhio.z, R = CORPO.R; let smax = 0;
  for (let m = 0; m < NM; m++) {
    const a = mA[m], b = mB[m];
    const ax = P0[3 * a] + (a < 20 ? U[3 * a] : 0), ay = P0[3 * a + 1] + (a < 20 ? U[3 * a + 1] : 0), az = P0[3 * a + 2] + (a < 20 ? U[3 * a + 2] : 0);
    const bx = P0[3 * b] + (b < 20 ? U[3 * b] : 0), by = P0[3 * b + 1] + (b < 20 ? U[3 * b + 1] : 0), bz = P0[3 * b + 2] + (b < 20 ? U[3 * b + 2] : 0);
    const ex = bx - ax, ey = by - ay, ez = bz - az, ll = ex * ex + ey * ey + ez * ez;
    const s = Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey + (pz - az) * ez) / Math.max(ll, 1e-9)));
    const qx = ax + s * ex - px, qy = ay + s * ey - py, qz = az + s * ez - pz, d = Math.hypot(qx, qy, qz);
    if (d >= R || d < 1e-4) continue;
    const g = CORPO.K * (R - d) / d; smax = Math.max(smax, R - d);
    if (a < 20) { F[3 * a] += (1 - s) * g * qx; F[3 * a + 1] += (1 - s) * g * qy; F[3 * a + 2] += (1 - s) * g * qz; }
    if (b < 20) { F[3 * b] += s * g * qx; F[3 * b + 1] += s * g * qy; F[3 * b + 2] += s * g * qz; }
  }
  spintaMax = smax;
}
// ------------------------------------------------------------------ la scossa: i colpi del suono (tamburi, tuoni)
// L'autore (16/12): «quando ci sono i colpi di tamburo e tuono tutto un po' si scuote e s'illumina come con una scarica
// di corrente elettrica». Dato: i colpi trovati nel suono della pagina (colpi.py -> colpi.json: parte percussiva sotto
// i 160 Hz; tempo e forza). Resa (scelte mie):
// - la struttura trema davvero: una spinta radiale dal suo centro, oscillante a 7 Hz e spenta in ~0,25 s, entra nella
//   stessa fisica del corpo del fruitore; ogni estremita' si muove quanto i suoi cavi glielo permettono, le tensioni
//   cambiano e gli attacchi lo dicono sulla parete (luce e parete tirata);
// - la scarica corre lungo i neuriti dei cavi, dall'asta al capo opposto (velo o parete), in 0,28 s, come un impulso
//   lungo un assone fino al terminale; quando arriva, l'attacco si accende e la parete si tende verso di lui;
// - un solo lampo per colpo (sale in 25 ms, si spegne in ~0,2 s), non uno sfarfallio: luci che lampeggiano piu' di tre
//   volte al secondo possono scatenare crisi nelle persone fotosensibili. I colpi distano almeno 0,5 s.
const COLPI = (await fetch('colpi.json').then((r) => (r.ok ? r.json() : { colpi: [] })).catch(() => ({ colpi: [] }))).colpi;
// G: spinta per forza 1. Tarata il 16/12 sul fotogramma 1000: con G = 2 le estremita' si spostano in media di 0,08
// (al piu' ~0,2 quella tenuta piu' debolmente), circa il 2% della lunghezza di un'asta; finito il colpo la rete torna
// esattamente all'equilibrio del fotogramma
const SCOSSA = { f: 7, tau: 0.25, G: 2, corsa: 0.28 };
const scossa = { t0: -1e9, forza: 0, a: 0, arrivo: 0 };
const radiale = new Float64Array(60);
let tColpo = null;
function colpi(tm, ora) {                                          // un colpo quando il tempo del film lo attraversa
  if (video.paused || tColpo === null) { tColpo = tm; return; }
  const giroNuovo = tm < tColpo - 0.5 * TFILM;
  if (!giroNuovo && (tm < tColpo || tm - tColpo > 0.5)) { tColpo = tm; return; }   // salto o ritorno: nessun colpo
  for (const c of COLPI) if (giroNuovo ? c.t > tColpo || c.t <= tm : c.t > tColpo && c.t <= tm) { scossa.t0 = ora; scossa.forza = c.forza; }
  tColpo = tm;
}
function scossaOra(ora) {
  const t = (ora - scossa.t0) / 1000;
  if (!(t >= 0 && t < 1.5)) { scossa.a = 0; scossa.arrivo = 0; scaricaU.value.set(0, -1); return 0; }
  const F = scossa.forza;
  scossa.a = F * SCOSSA.G * Math.sin(2 * Math.PI * SCOSSA.f * t) * Math.exp(-t / SCOSSA.tau);
  scossa.arrivo = F * THREE.MathUtils.smoothstep(t, SCOSSA.corsa - 0.06, SCOSSA.corsa + 0.02) * Math.exp(-Math.max(t - SCOSSA.corsa, 0) / 0.25);
  const luce = F * (1 - Math.exp(-t / 0.008)) * Math.exp(-t / 0.2);
  const y = 1 - t / SCOSSA.corsa;
  scaricaU.value.set(luce, y > -0.3 ? y : -1);
  return luce;
}
let rStruttura = 6;
function fisica(dt) {
  const vicino = occhio.distanceTo(new THREE.Vector3(SC[0], SC[1], SC[2])) < rStruttura + CORPO.R + 0.5;
  let quiete = !vicino && scossa.a === 0;
  if (scossa.a !== 0) {                                            // direzioni radiali dal baricentro delle estremita'
    let cx = 0, cy = 0, cz = 0;
    for (let e = 0; e < 20; e++) { cx += P0[3 * e]; cy += P0[3 * e + 1]; cz += P0[3 * e + 2]; }
    cx /= 20; cy /= 20; cz /= 20;
    for (let e = 0; e < 20; e++) {
      const x = P0[3 * e] - cx, y = P0[3 * e + 1] - cy, z = P0[3 * e + 2] - cz, l = Math.max(Math.hypot(x, y, z), 1e-6);
      radiale[3 * e] = x / l; radiale[3 * e + 1] = y / l; radiale[3 * e + 2] = z / l;
    }
  }
  if (quiete) for (let k = 0; k < 60; k++) if (Math.abs(U[k]) > 1e-4 || Math.abs(Vel[k]) > 1e-4) { quiete = false; break; }
  if (!quiete) {
    const it = Math.max(4, Math.min(40, Math.round(dt * 1200)));
    for (let r = 0; r < it; r++) {
      forze(Fv, true, null);
      for (let k = 0; k < 60; k++) Fv[k] -= F0[k];
      if (vicino) corpo(Fv); else spintaMax = 0;
      if (scossa.a !== 0) for (let k = 0; k < 60; k++) Fv[k] += scossa.a * radiale[k];
      for (let e = 0; e < 20; e++) {
        let l2 = 0;
        for (let j = 0; j < 3; j++) { const k = 3 * e + j; Vel[k] = 0.88 * Vel[k] + 0.05 * Fv[k]; U[k] += 0.05 * Vel[k]; l2 += U[k] * U[k]; }
        if (l2 > CORPO.MAX * CORPO.MAX) { const s = CORPO.MAX / Math.sqrt(l2); for (let j = 0; j < 3; j++) U[3 * e + j] *= s; }
      }
    }
    forze(Fv, true, fVivo);
  } else { U.fill(0); Vel.fill(0); fVivo.set(fBase); spintaMax = 0; }
  for (let k = 0; k < NN; k++) {
    const mv = k < 20;
    nodiData[k * 4] = P0[3 * k] + (mv ? U[3 * k] : 0); nodiData[k * 4 + 1] = P0[3 * k + 1] + (mv ? U[3 * k + 1] : 0);
    nodiData[k * 4 + 2] = P0[3 * k + 2] + (mv ? U[3 * k + 2] : 0);
  }
  nodiTex.needsUpdate = true;
  for (let c = 0; c < NC; c++) tenData[c] = fVivo[10 + c];
  tenTex.needsUpdate = true;
  for (let i = 0; i < 10; i++) comp[i] = -fVivo[i];
}

// ------------------------------------------------------------------ luce della struttura: cattura cubica dal centro della sfera
const CUBO = piccolo ? 64 : 128;
const cuboRT = new THREE.WebGLCubeRenderTarget(CUBO, { type: THREE.HalfFloatType, generateMipmaps: true,
  minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
cuboRT.texture.colorSpace = THREE.NoColorSpace;
const cuboCam = new THREE.CubeCamera(0.05, 30, cuboRT);
cuboCam.position.copy(SCw); scene.add(cuboCam);
for (const c of cuboCam.children) { c.layers.set(0); c.layers.enable(L_CUBO); }
const resVista = new THREE.Vector2();
function cattura() {
  resVista.copy(res); const p0 = pxs.value;
  res.set(CUBO, CUBO); pxs.value = CUBO / 2; camOff.set(SC[0], SC[1], SC[2]);
  cuboCam.update(renderer, scene);
  res.copy(resVista); pxs.value = p0; camOff.set(-camera.position.x, camera.position.y, camera.position.z);
}

// ------------------------------------------------------------------ la sfera: superficie fosforescente
// Criteri dell'autore che la sfera deve tenere insieme (16/12): nessun vero vuoto, «meno vuoti possibili», mai nero o
// fisso; il film su tutta la sfera in varianti; gli effetti pensati per le pareti (il bordo come lavoro: la luce che
// arriva al limite si allarga e si spegne lentamente; ogni superficie trattiene la luce con un suo ritmo); niente parti
// privilegiate, sfera perfetta e continua, qualcosa di elicoidale, il fruitore che provoca qualcosa fra parete e
// struttura; il film riconoscibile, «la solitudine inquietante e la dilacerazione», non un «guazzabuglio».
// Resa (scelte mie, dichiarate):
// - IL PRESENTE: un'immagine sola, grande e nitida, del fotogramma corrente. Si sdoppia quanto si scostano le due
//   bobine del film (dato: scansione.py di Video_Tu, frame_data dx, dy, in scarto.json; zero sul «noi.» f392-416 e
//   su «solo.» f710-771): due copie del fotogramma intero (non le bobine separate, che il film contiene gia'
//   sovrapposte), lontane fino agli antipodi allo scarto massimo, e una sola dove le bobine coincidono.
// - L'ELICA: il presente percorre la sfera da polo a polo e ritorno in un giro del film; al ritorno su un'elica
//   spostata di 150 gradi; theta = acos(1 - 2u): ogni parte della sfera ha lo stesso tempo. L'immagine e'
//   trasportata parallelamente (non ruota mai su se stessa); a ogni giro torna allo stesso punto ruotata di 60 gradi.
// - LE DUE BOBINE PICCOLE (richiesta dell'autore, 16/12: le grandi sono troppo ampie per vedere l'immagine intera):
//   lo stesso presente, intero e leggibile (~42 x 30 gradi), sopra le grandi. Corrono sulla stessa elica, ciascuna
//   col tempo di una delle due viste dello stato del modello (P1:2 e P3:4, come nel contatore; volo.py, volo.json):
//   avanzano quanto lo stato si sposta in quella vista, quindi restano indietro o passano avanti al presente e lo
//   ritrovano all'inizio di ogni giro. Le grandi: le due bobine del film, alla scala in cui si sta dentro l'immagine;
//   le piccole: le due viste del modello, alla scala in cui l'immagine si vede intera. Armonizzate col resto (l'autore:
//   «niente bordi troppo netti o effetti posticci… devono dialogare con la struttura»): il margine si scioglie nella
//   loro luce sfocata, dove il fotogramma e' buio lasciano trasparire la parete, si raddrizzano verso chi guarda.
// - LA PARETE TIRATA: attorno a ogni attacco dei cavi la superficie (immagini e memoria) si tende verso il punto, in
//   proporzione alla tensione viva che accende il punto; la spinta del fruitore sulla struttura la fa tendere di piu'.
// - LA MEMORIA: la sfera trattiene cio' che la raggiunge con tre ritmi (quelli del video: consolidamento 1,5 s;
//   traccia della relazione 6 s, con l'ingresso pesato dalla serie `rel` del modello; e il giro del film, scritto
//   solo agli istanti reali della coltura). Il ritmo lungo copre la sfera col palinsesto di dove il film e' passato.
// - LA LUCE DELLA STRUTTURA e degli attacchi dei cavi resta sulla sfera e si spegne in 6 s.
// - L'OMBRA del fruitore toglie luce anche alla memoria: chi si muove lascia una traccia che il presente ricopre.
// Le costanti (grandezza delle immagini, passo dell'elica, guadagni) sono scelte di resa.
const SCARTO = await (await fetch('scarto.json')).json();
const PRIMO = M.F0;                                               // primo fotogramma del film nella pagina
// phi = c*theta: 1,5 giri da polo a polo. Il ritorno corre su un'elica spostata di 150 gradi: con 180 andata e ritorno
// racchiuderebbero mezza sfera e l'olonomia del giro sarebbe nulla (verificato numericamente il 16/12: 0,1 gradi);
// con 150 l'immagine torna ruotata di 60 gradi a ogni giro (2 x area racchiusa) e ogni punto resta entro 33 gradi
// dal percorso, cioe' dentro l'immagine.
const ELICA = { c: 3.0, ritorno: 5 * Math.PI / 6 };
const KXI = 1.3, KYI = KXI * M.FOTO[3] / M.FOTO[2];               // mezza larghezza ~52 gradi, mezza altezza ~43
const KXP = 0.38, KYP = KXP * M.FOTO[3] / M.FOTO[2];              // bobine piccole: mezza larghezza ~21 gradi, mezza altezza ~15
const VOLO = await (await fetch('volo.json')).json();
const VISTE = VOLO.F0 === M.F0 && VOLO.NF === NF ? [VOLO.viste.P12, VOLO.viste.P34]
  : (console.warn('volo.json non corrisponde a meta.json: le bobine piccole seguono il tempo del film'), [null, null]);
// quota del giro percorsa da una vista al fotogramma fr (frazionario, 0..NF)
function tempoVista(v, fr) {
  if (!v) return fr / NF;
  const i = Math.min(Math.max(Math.floor(fr), 0), NF - 1), a = Math.min(Math.max(fr - i, 0), 1);
  return v[i] + (v[i + 1] - v[i]) * a;
}
const NSA = Math.max(1, NS);
const REL = S('rel'), ISTANTI = new Set(M.ISTANTI);
const TAU = { breve: 1.5, medio: 6.0, lungo: TFILM };
const cA = new THREE.Vector3(0, 1, 0), uA = new THREE.Vector3(1, 0, 0), cB = new THREE.Vector3(0, 1, 0), uB = new THREE.Vector3(1, 0, 0);
const _P = new THREE.Vector3(), _R = new THREE.Vector3(), _S = new THREE.Vector3(), _K = new THREE.Vector3(), _X = new THREE.Vector3();
function ruota(v, k, s, c) {                                       // Rodrigues: v ruotato attorno a k (unitario)
  const kv = k.dot(v); _K.copy(k).cross(v);
  return v.multiplyScalar(c).addScaledVector(_K, s).addScaledVector(k, kv * (1 - c));
}
// s in giri del film: andata nord -> sud nella prima meta', ritorno sud -> nord sull'elica spostata
function puntoElica(s, out) {
  const q = s - Math.floor(s), U = q < 0.5 ? 2 * q : 2 - 2 * q;
  const th = Math.acos(1 - 2 * U), ph = ELICA.c * th + (q < 0.5 ? 0 : ELICA.ritorno);
  return out.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
}
// trasporto parallelo discreto: a ogni passo 'su' viene proiettato sul piano tangente del nuovo punto
const nuovo = () => ({ s: 0, P: new THREE.Vector3(0, 1, 0), U: new THREE.Vector3(1, 0, 0), V: new THREE.Vector3(1, 0, 0) });
const pres = nuovo(), piccole = [nuovo(), nuovo()];                // il presente; le bobine piccole (P1:2, P3:4)
function trasporta(o, s) {
  const ds = s - o.s, k = Math.min(2000, Math.max(1, Math.ceil(Math.abs(ds) * 900)));
  for (let i = 1; i <= k; i++) {
    puntoElica(o.s + ds * i / k, _P);
    o.U.addScaledVector(_P, -o.U.dot(_P)).normalize(); o.P.copy(_P);
  }
  o.s = s;
}
function piccoleA(gr, fr) { piccole.forEach((o, j) => trasporta(o, gr + tempoVista(VISTE[j], fr))); }
// le piccole si volgono verso chi guarda: il loro 'su' (V) ruota attorno al centro dell'immagine verso l'alto dello
// sguardo, in ~0,35 s (subito se dt = 0). Le grandi restano trasportate lungo l'elica (e ruotano a ogni giro).
const _SU = new THREE.Vector3(), _W = new THREE.Vector3();
function volgi(o, dt) {
  o.V.addScaledVector(o.P, -o.V.dot(o.P));
  if (o.V.lengthSq() < 1e-8) o.V.copy(o.U).addScaledVector(o.P, -o.U.dot(o.P));
  o.V.normalize();
  _SU.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _SU.addScaledVector(o.P, -_SU.dot(o.P));
  if (_SU.lengthSq() < 0.02) return;                               // la bobina e' proprio sopra o sotto lo sguardo: resta com'e'
  _SU.normalize();
  const ang = Math.atan2(_W.copy(o.V).cross(_SU).dot(o.P), o.V.dot(_SU)), q = dt > 0 ? 1 - Math.exp(-dt / 0.35) : 1;
  ruota(o.V, o.P, Math.sin(ang * q), Math.cos(ang * q)).normalize();
}
// le bobine piccole si sdoppiano anche loro (l'autore, 16/12: «servono altre due coppie di bobine sdoppiate»): con lo
// stesso scarto delle bobine del film, nella loro scala (separazione ridotta come la loro grandezza, KXP/KXI: allo scarto
// massimo le due copie si staccano del tutto, come le grandi agli antipodi); il verso segue il loro 'su' (V)
const coppie = piccole.map(() => [[new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)], [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)]]);
let nScarto = 0;
function sdoppia() {
  const k = Math.min(Math.max(PRIMO + nScarto, 0), SCARTO.dx.length - 1), dx = SCARTO.dx[k], dy = SCARTO.dy[k];
  const m = Math.hypot(dx, dy), sig = Math.PI * m / SCARTO.max * KXP / KXI;
  piccole.forEach((o, j) => {
    const [[c1, u1], [c2, u2]] = coppie[j];
    if (m < 1e-6) { c1.copy(o.P); u1.copy(o.V); c2.copy(o.P); u2.copy(o.V); return; }
    _R.copy(o.P).cross(o.V);
    _S.copy(_R).multiplyScalar(dx / m).addScaledVector(o.V, -dy / m);
    _X.copy(o.P).cross(_S).normalize();
    for (const [c, uu, al] of [[c1, u1, -0.5 * sig], [c2, u2, 0.5 * sig]]) {
      const s = Math.sin(al), co = Math.cos(al);
      ruota(c.copy(o.P), _X, s, co).normalize(); ruota(uu.copy(o.V), _X, s, co).normalize();
    }
  });
}
function posizioni(n) {
  nScarto = n;
  _R.copy(pres.P).cross(pres.U);
  const k = Math.min(Math.max(PRIMO + n, 0), SCARTO.dx.length - 1), dx = SCARTO.dx[k], dy = SCARTO.dy[k];
  const m = Math.hypot(dx, dy), sig = Math.PI * m / SCARTO.max;
  if (m < 1e-6) { cA.copy(pres.P); uA.copy(pres.U); cB.copy(pres.P); uB.copy(pres.U); return; }
  _S.copy(_R).multiplyScalar(dx / m).addScaledVector(pres.U, -dy / m);   // verso dello scarto: dx a destra, dy in basso
  _X.copy(pres.P).cross(_S).normalize();
  for (const [c, uu, al] of [[cA, uA, -0.5 * sig], [cB, uB, 0.5 * sig]]) {
    const s = Math.sin(al), co = Math.cos(al);
    ruota(c.copy(pres.P), _X, s, co).normalize(); ruota(uu.copy(pres.U), _X, s, co).normalize();
  }
}
let giro = 0, tmPrec = 0;
function presente(tm, n) {
  if (tm < tmPrec - 0.5 * TFILM) giro++; tmPrec = tm;
  trasporta(pres, giro + tm / TFILM); posizioni(n); piccoleA(giro, tm / TFILM * NF);
}

// GLSL comune: una copia del presente e l'ombra del fruitore
const GLSL_COPIA = `
const float PI = 3.14159265;
const vec2 KG = vec2(${f(KXI)}, ${f(KYI)}), KP = vec2(${f(KXP)}, ${f(KYP)});
// immagine nitida del presente: maschera a superellisse (niente angoli ne' margini dritti). Le grandi (KG, piccola=0)
// sfumano dal 62% del raggio. Le piccole (KP, piccola=1) restano intere: l'ultimo margine e gli angoli si sciolgono
// nella luce sfocata della stessa immagine, che sfuma oltre il fotogramma (nessuna cornice netta). Il nero del film si
// riempie della sua luce
float copia(vec3 d, vec3 a, vec3 up, vec2 K, float piccola, float lod, out vec3 col){
  col = vec3(0.0); float z = dot(d, a); if (z <= 0.05) return 0.0;
  vec3 r = cross(a, up); vec2 s = vec2(dot(d, r), dot(d, up)) / z / K;
  vec2 s2 = s * s, s4 = s2 * s2, s6 = s4 * s2;
  float e = piccola > 0.5 ? pow(s6.x + s6.y, 1.0 / 6.0) : sqrt(sqrt(s4.x + s4.y));
  float w = piccola > 0.5 ? 1.0 - smoothstep(0.8, 1.3, e) : 1.0 - smoothstep(0.62, 1.0, e); if (w <= 0.0) return 0.0;
  float sf = piccola > 0.5 ? smoothstep(0.84, 1.16, e) : 0.0;        // verso il margine: la luce sfocata della stessa immagine
  vec2 v = clamp(0.5 + 0.5 * s, 0.0, 1.0); vec3 n, nb;
  if (daMemo > 0.5) { vec3 t = vec3(v.x, 1.0 - v.y, strato); n = textureLod(memo, t, lod).rgb; nb = textureLod(memo, t, 4.5).rgb; }
  else { n = lod < 0.0 ? texture(vivo, v).rgb : textureLod(vivo, v, lod).rgb; nb = textureLod(vivo, v, 5.0).rgb; }
  n = mix(n, nb, sf);
  col = n + nb * fondoK * (1.0 - smoothstep(0.03, 0.30, dot(n, vec3(0.299, 0.587, 0.114))));
  return w;
}
// ombra del fruitore: quanto del disco della struttura, visto dal punto della parete, il suo corpo copre
float ombra(vec3 d){
  vec3 W = d * ${f(SR)}, vs = sC - W, vv = occhio - W;
  float Ds = length(vs), Dv = length(vv); if (Dv >= Ds) return 0.0;
  float as_ = asin(min(sR / Ds, 0.99)), av = asin(min(ombraR / Dv, 0.99));
  float g = acos(clamp(dot(vs / Ds, vv / Dv), -1.0, 1.0));
  // si spegne con continuita' quando il corpo e' quasi alla stessa distanza della struttura: prima si interrompeva
  // di colpo (Dv = Ds), e con il fruitore dentro la struttura tagliava la parete con un bordo dritto, che la memoria
  // conservava a scalini (revisione del 17/12 notte). Dentro il nucleo non c'e' ombra: il corpo non sta fra i due.
  return clamp((as_ + av - g) / (2.0 * min(as_, av)), 0.0, 1.0) * min(1.0, (av * av) / (as_ * as_) * 1.6) * smoothstep(0.0, 1.4, Ds - Dv);
}
// fuori dalla maschera: la luce molto sfocata della stessa immagine, che si spegne allontanandosi (nessun margine)
vec3 alone(vec3 d, vec3 a, vec3 up, vec2 K, out float h){
  h = 0.0; float z = dot(d, a); if (z <= 0.05) return vec3(0.0);
  vec3 r = cross(a, up); vec2 s = vec2(dot(d, r), dot(d, up)) / z / K;
  float e = length(s); h = exp(-2.2 * max(e - 0.7, 0.0)) * smoothstep(0.05, 0.4, z);
  return textureLod(vivo, clamp(0.5 + 0.5 * s, 0.02, 0.98), 6.5).rgb;
}
vec3 luceStruttura(vec3 d){ return (textureLod(cubo, d, 2.5).rgb * 0.55 + textureLod(cubo, d, 4.5).rgb * 0.45) * glowK; }
`;
const UF = {
  vivo: { value: RT.film.texture }, cubo: { value: cuboRT.texture }, memo: { value: null }, daMemo: { value: 0 }, strato: { value: 0 },
  cA: { value: cA }, uA: { value: uA }, cB: { value: cB }, uB: { value: uB },
  cC: { value: coppie[0][0][0] }, uC: { value: coppie[0][0][1] }, cE: { value: coppie[0][1][0] }, uE: { value: coppie[0][1][1] },
  cD: { value: coppie[1][0][0] }, uD: { value: coppie[1][0][1] }, cF: { value: coppie[1][1][0] }, uF: { value: coppie[1][1][1] },
  filmOn: { value: 1 }, fondoK: { value: 0.9 }, glowK: { value: 0.55 },
  anc: { value: Array.from({ length: NSA }, () => new THREE.Vector4()) }, ancCol: { value: new THREE.Vector3(0.8, 0.8, 0.85) },
  occhio: { value: new THREE.Vector3() }, sC: { value: new THREE.Vector3() }, sR: { value: 0.6 }, ombraR: { value: 0.55 },
};
const UNI = `uniform sampler2D vivo; uniform mediump sampler2DArray memo; uniform samplerCube cubo;
uniform float daMemo, strato, filmOn, fondoK, glowK, sR, ombraR;
uniform vec4 anc[${NSA}]; uniform vec3 ancCol, occhio, sC, cA, uA, cB, uB, cC, uC, cD, uD, cE, uE, cF, uF;`;

// memoria della sfera: tre tessiture equirettangolari (meta' precisione), a coppie per scrivere l'una dall'altra
const EW = piccolo ? 512 : 1024, EH = EW / 2;
const rtE = () => {
  const rt = new THREE.WebGLRenderTarget(EW, EH, { type: THREE.HalfFloatType, generateMipmaps: true, depthBuffer: false,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
  rt.texture.colorSpace = THREE.NoColorSpace; return rt;
};
const FOS = { breve: [rtE(), rtE()], medio: [rtE(), rtE()], lungo: [rtE(), rtE()] }, fCur = { breve: 0, medio: 0, lungo: 0 };
const DEP = new THREE.ShaderMaterial({
  uniforms: { ...UF, prev: { value: null }, a: { value: 0 }, g: { value: 1 }, kS: { value: 0 } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `${UNI} uniform sampler2D prev; uniform float a, g, kS; varying vec2 vUv;
${GLSL_COPIA}
void main(){
  float ph = (vUv.x * 2.0 - 1.0) * PI, th = (1.0 - vUv.y) * PI;
  vec3 d = vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph));
  vec3 ca, cb, cc, cd; float wa = copia(d, cA, uA, KG, 0.0, 1.5, ca), wb = copia(d, cB, uB, KG, 0.0, 1.5, cb);
  float wc = copia(d, cC, uC, KP, 1.0, 3.0, cc), wd = copia(d, cD, uD, KP, 1.0, 3.0, cd);
  vec3 ce, cf; float we = copia(d, cE, uE, KP, 1.0, 3.0, ce), wf = copia(d, cF, uF, KP, 1.0, 3.0, cf);
  vec3 F = mix((ca * wa + cb * wb) / max(wa + wb, 1e-5) * max(wa, wb), (cc * wc + cd * wd + ce * we + cf * wf) / max(wc + wd + we + wf, 1e-5),
               max(max(wc, wd), max(we, wf))) * filmOn;
  vec3 Sx = vec3(0.0);
  if (kS > 0.0) {                                   // luce della struttura e degli attacchi: si allarga e resta
    vec3 punti = vec3(0.0);
    for (int k = 0; k < ${NSA}; k++) { vec4 q = anc[k]; float c = 1.0 - dot(d, q.xyz); punti += q.w * (exp(-c / 0.0007) * 0.5 + exp(-c / 0.006) * 0.12); }
    Sx = (luceStruttura(d) + punti * ancCol) * kS;
  }
  float om = ombra(d);
  vec3 D = (F * (1.0 - 0.72 * om) + Sx * (1.0 - 0.95 * om)) * g;
  gl_FragColor = vec4(mix(textureLod(prev, vUv, 0.0).rgb, D, a), 1.0);
}` });
function pulisci() {
  for (const k in FOS) for (const rt of FOS[k]) { renderer.setRenderTarget(rt); renderer.clear(); }
  renderer.setRenderTarget(null);
}
let nDep = 0;
function deposita(k, a, n) {
  const x = FOS[k][fCur[k]], y = FOS[k][1 - fCur[k]], u = DEP.uniforms;
  u.prev.value = x.texture; u.a.value = a;
  u.g.value = k === 'medio' ? 0.3 + 0.7 * REL[Math.min(Math.max(n, 0), REL.length - 1)] : 1;
  u.kS.value = k === 'medio' ? 1 : 0;
  qMesh.material = DEP; renderer.setRenderTarget(y); renderer.render(qScene, qCam); fCur[k] = 1 - fCur[k]; nDep++;
}
function legaFos() { for (const k in FOS) SF.uniforms['fos_' + k].value = FOS[k][fCur[k]].texture; }
// dal vivo: breve e medio a ogni quadro, lungo agli istanti reali della coltura
let ultimoN = -1, attesaL = 0;
function fosforo(dt, n) {
  if (video.paused || !(dt > 0)) return;
  UF.daMemo.value = 0;
  deposita('breve', 1 - Math.exp(-dt / TAU.breve), n);
  deposita('medio', 1 - Math.exp(-dt / TAU.medio), n);
  attesaL += dt;
  if (n !== ultimoN) {
    let ist = false;
    if (n > ultimoN) { for (let m = ultimoN + 1; m <= n; m++) if (ISTANTI.has(m)) ist = true; }
    else for (let m = 0; m <= n; m++) if (ISTANTI.has(m)) ist = true;           // ritorno all'inizio del giro
    if (ist) { deposita('lungo', 1 - Math.exp(-attesaL / TAU.lungo), n); attesaL = 0; }
    ultimoN = n;
  }
  renderer.setRenderTarget(null); legaFos();
}
// prima dell'ingresso: la sfera ha gia' un giro di storia (la pagina gira in loop; si entra in un punto della sua
// storia). Il giro precedente si ricostruisce dai fermi esportati del film, ai loro tempi e posti sull'elica.
const SU0 = new THREE.Vector3(-3.2, 0, -5.2).normalize();          // allo zenit, 'su' verso dove guarda la vista d'inizio
function riscalda(sFine = 0) {                                    // sFine in [0, 1): punto del primo giro
  sFine = Math.min(Math.max(sFine, 0), 1 - 1e-6);
  const t0 = performance.now(), FR = M.MEMORIA.fotogrammi;
  const strato = (n) => { let b = 0; for (let i = 1; i < FR.length; i++) if (Math.abs(FR[i] - n) < Math.abs(FR[b] - n)) b = i; return b; };
  pulisci(); dopoFisica(); cattura();
  // orientamento iniziale scelto in modo che al tempo 0 l'immagine sia dritta per la vista d'inizio
  pres.s = -1; pres.P.set(0, 1, 0); pres.U.set(1, 0, 0); trasporta(pres, 0);
  const ang = Math.atan2(_X.copy(pres.U).cross(SU0).dot(pres.P), pres.U.dot(SU0));
  pres.s = -1; pres.P.set(0, 1, 0); pres.U.set(1, 0, 0); ruota(pres.U, pres.P, Math.sin(ang), Math.cos(ang));
  for (const o of piccole) { o.s = -1; o.P.copy(pres.P); o.U.copy(pres.U); o.V.copy(pres.U); }   // all'inizio del giro coincidono
  const passi = Math.round((sFine - pres.s) * NF);
  UF.daMemo.value = 1; let attesa = 0;
  for (let i = 1; i <= passi; i++) {
    const s = -1 + i / NF, n = ((Math.round(s * NF) % NF) + NF) % NF, resto = (passi - i) / FPS, gr = Math.floor(s + 1e-9);
    trasporta(pres, s); posizioni(n); piccoleA(gr, (s - gr) * NF); for (const o of piccole) volgi(o, 0); sdoppia();
    UF.strato.value = strato(n); attesa += 1 / FPS;
    if (ISTANTI.has(n)) { deposita('lungo', 1 - Math.exp(-attesa / TAU.lungo), n); attesa = 0; }
    if (resto < 20 && i % 3 === 0) deposita('medio', 1 - Math.exp(-3 / FPS / TAU.medio), n);
    if (resto < 6 && i % 2 === 0) deposita('breve', 1 - Math.exp(-2 / FPS / TAU.breve), n);
  }
  UF.daMemo.value = 0; renderer.setRenderTarget(null); legaFos();
  giro = Math.floor(sFine); tmPrec = (sFine - giro) * TFILM; ultimoN = Math.round((sFine - giro) * NF); attesaL = 0;
  return { ms: Math.round(performance.now() - t0), passi, depositi: nDep };
}

const SF = new THREE.ShaderMaterial({
  uniforms: { ...UF, fos_breve: { value: null }, fos_medio: { value: null }, fos_lungo: { value: null },
              luce: { value: 0.85 }, ginocchio: { value: 0.52 }, kB: { value: 0.55 }, kM: { value: 0.45 }, kL: { value: 2.4 }, kF: { value: 0.8 }, kA: { value: 0.45 },
              tiro: { value: 0.12 } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `${UNI}
uniform sampler2D fos_breve, fos_medio, fos_lungo;
uniform float luce, ginocchio, kB, kM, kL, kF, kA, diag, tiro;
varying vec3 vD;
${GLSL_COPIA}
void main(){
  vec3 d0 = normalize(vD);
  // la parete tirata dai cavi: attorno a ogni attacco la superficie si tende verso il punto, in proporzione alla
  // tensione viva (la stessa che accende il punto, compresa la spinta del fruitore). Tocca tutto cio' che sta sulla
  // parete (immagini e memoria); i punti di luce e l'ombra restano nel loro posto
  vec3 d = d0;
  for (int k = 0; k < ${NSA}; k++) { vec4 q = anc[k]; float c = 1.0 - dot(d0, q.xyz); d += (q.xyz - d0) * exp(-c / 0.0035) * min(q.w, 2.0) * tiro; }
  d = normalize(d);
  vec3 ca, cb, cc, cd; float wa = copia(d, cA, uA, KG, 0.0, -1.0, ca), wb = copia(d, cB, uB, KG, 0.0, -1.0, cb);
  float wc = copia(d, cC, uC, KP, 1.0, -1.0, cc), wd = copia(d, cD, uD, KP, 1.0, -1.0, cd);
  vec3 ce, cf; float we = copia(d, cE, uE, KP, 1.0, -1.0, ce), wf = copia(d, cF, uF, KP, 1.0, -1.0, cf);
  float copG = max(wa, wb) * filmOn, copP = max(max(wc, wd), max(we, wf)) * filmOn, cop = max(copG, copP);
  vec3 nitG = (ca * wa + cb * wb) / max(wa + wb, 1e-5), nitP = (cc * wc + cd * wd + ce * we + cf * wf) / max(wc + wd + we + wf, 1e-5);
  vec3 nitido = mix(nitG, nitP, copP);
  vec2 ue = vec2(atan(d.z, d.x) / (2.0 * PI) + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / PI);
  vec3 mB = textureLod(fos_breve, ue, 0.0).rgb, mM = textureLod(fos_medio, ue, 0.0).rgb;
  vec3 mL = textureLod(fos_lungo, ue, 0.0).rgb, mLf = textureLod(fos_lungo, ue, 4.0).rgb;
  float lL = dot(mL, vec3(0.299, 0.587, 0.114));
  vec3 mem = (mB * kB + (mL + mLf * kF * (1.0 - smoothstep(0.01, 0.08, lL))) * kL) * filmOn + mM * kM;
  float ha, hb, hc, hd; vec3 la = alone(d, cA, uA, KG, ha), lb = alone(d, cB, uB, KG, hb);
  vec3 lc = alone(d, cC, uC, KP, hc), ld = alone(d, cD, uD, KP, hd);
  float he, hf; vec3 le = alone(d, cE, uE, KP, he), lf = alone(d, cF, uF, KP, hf);
  lc = (lc * hc + le * he) / max(hc + he, 1e-5); hc = max(hc, he); ld = (ld * hd + lf * hf) / max(hd + hf, 1e-5); hd = max(hd, hf);
  // le piccole sopra, non incollate: dove il loro fotogramma e' buio lasciano trasparire un poco la parete
  float trasp = 0.85 + 0.15 * smoothstep(0.02, 0.2, dot(nitP, vec3(0.299, 0.587, 0.114)));
  vec3 film = mix(mix(mem + (la * ha + lb * hb + (lc * hc + ld * hd) * 0.6) * kA * filmOn, nitG, copG), nitP, copP * trasp);
  float om = ombra(d0);
  vec3 luceS = luceStruttura(d0);
  vec3 punti = vec3(0.0);                                   // attacchi dei cavi: punti di luce dalla tensione viva
  for (int k = 0; k < ${NSA}; k++) { vec4 q = anc[k]; float c = 1.0 - dot(d0, q.xyz);
    punti += q.w * (exp(-c / 0.00004) * 1.6 + exp(-c / 0.0007) * 0.35); }
  vec3 o = (film * (1.0 - 0.72 * om * cop) + luceS * (1.0 - 0.95 * om) + punti * ancCol) * luce;
  vec3 kn = ginocchio + 0.22 * (1.0 - exp(-(o - ginocchio) / 0.22));
  gl_FragColor = vec4(mix(o, kn, step(vec3(ginocchio), o)), 1.0);
  // prove: 1 presente (rosso), memoria lunga (verde), media (blu); 2 presente; 3 luce struttura; 4 ombra; 5 sola memoria
  if (diag > 0.5) gl_FragColor = vec4(diag < 1.5 ? vec3(cop, lL * 6.0, dot(mM, vec3(0.33)) * 3.0) : (diag < 2.5 ? nitido :
    (diag < 3.5 ? luceS : (diag < 4.5 ? vec3(om, 0.0, 0.0) : mem))), 1.0);
}`,
  side: THREE.BackSide, depthWrite: false });
SF.uniforms.diag = { value: 0 };
// parete buia (prova del 16/12 su domanda dell'autore «se mettessimo tutto nero?»; scelta dall'autore: «la variante buia
// e' la migliore»): la base e' il nero del film. La memoria lunga non copre piu' la sfera (resta una traccia debole), il
// nero dentro le immagini resta nero, aloni e memoria media piu' bassi; restano il presente, le sue copie, la scia breve,
// la struttura e la sua luce. La versione precedente, per confronto, con ?chiaro nell'indirizzo.
const BUIO = !new URLSearchParams(location.search).has('chiaro');
if (BUIO) {
  Object.assign(SF.uniforms, { kL: { value: 0.45 }, kF: { value: 0 }, kM: { value: 0.3 }, kA: { value: 0.18 } });
  UF.fondoK.value = 0.2;
}
const sfera = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 80), SF);
sfera.position.copy(SCw); sfera.scale.setScalar(SR);
sfera.frustumCulled = false; sfera.renderOrder = -1; sfera.layers.set(L_PAGINA); scene.add(sfera);

// ------------------------------------------------------------------ aggiornamento per fotogramma
let nCur = -1;
const vA = new THREE.Vector3(), vB = new THREE.Vector3();
function aggiorna(n) {
  if (n === nCur) return; nCur = n; nCurU.value = n;
  const a0 = n * 8 * NSAMP;
  for (let i = 0; i < 8 * NSAMP; i++) altData[i] = YF + (ALT[a0 + i] / 65535) * (YC - YF);
  altTex.needsUpdate = true;
  for (let i = 0; i < 10; i++) {
    const o = (n * 10 + i) * 4;
    bumpC[i].set(BC[o], BC[o + 1], BC[o + 2], BC[o + 3]); bumpT[i].set(BT[o], BT[o + 1], BT[o + 2], BT[o + 3]);
  }
  base(n);
  tinta.set(MISC[n * 4 + 1], MISC[n * 4 + 2], MISC[n * 4 + 3]);
  SF.uniforms.ancCol.value.set(0.45 + 0.4 * tinta.x, 0.45 + 0.4 * tinta.y, 0.47 + 0.4 * tinta.z);
}
// i terminali tengono le immagini (l'autore, 16/12: «i terminali sulla parete dovrebbero seguire le immagini»; «migliora»):
// un terminale vicino a un'immagine del presente (le due grandi, le quattro piccole) va a prenderla sul bordo, dove
// l'immagine sfuma, come una tela tesa sul telaio: nel piano della parete scivola lungo la sua direzione fino al margine
// (80% della mezza grandezza per le grandi, 100% per le piccole, cioe' dentro la loro sfumatura). La presa e' piena fino a
// 1,6 volte il margine e si scioglie piano fino a 2,8 volte; un terminale gia' sotto l'immagine resta dov'e' finche'
// l'immagine non lo supera, e allora la trattiene dal bordo che si allontana. Ognuno tiene una sola immagine e la cambia
// solo se un'altra tira almeno un terzo di piu' (niente sfarfallio fra due immagini); quando il presente si sdoppia i
// terminali si dividono fra le copie. Segue col ritardo del consolidamento (TAU.breve, 1,5 s). Il punto dove la forza si
// applica resta fisso (fisica invariata); si spostano la terminazione visibile, il suo punto di luce e la tensione della
// parete attorno, che stira l'immagine verso chi la tiene. Col film spento le immagini non ci sono e i terminali tornano.
const _Y = new THREE.Vector3(), _Rt = new THREE.Vector3(), presa = new Int8Array(Math.max(1, NS)).fill(-1);
let piegaPronta = false, dtPiega = 0;
const IMMAGINI = () => [[cA, uA, KXI, KYI, 0.8], [cB, uB, KXI, KYI, 0.8],
  [coppie[0][0][0], coppie[0][0][1], KXP, KYP, 1], [coppie[0][1][0], coppie[0][1][1], KXP, KYP, 1],
  [coppie[1][0][0], coppie[1][0][1], KXP, KYP, 1], [coppie[1][1][0], coppie[1][1][1], KXP, KYP, 1]];
function piegaTerminale(d0, k) {
  const im = IMMAGINI(), G = new Float32Array(6), T = [];
  let bi = -1;
  for (let i = 0; i < im.length; i++) {
    const [c, u, kx, ky, eB] = im[i], z = d0.dot(c); T.push(null); if (z < 0.15) continue;
    _Rt.copy(c).cross(u);
    const sx = d0.dot(_Rt) / z / kx, sy = d0.dot(u) / z / ky, e = Math.hypot(sx, sy);
    if (e <= eB) { G[i] = 1; continue; }                                 // gia' sotto l'immagine: la presa c'e', resta dov'e'
    G[i] = 1 - THREE.MathUtils.smoothstep(e, 1.6 * eB, 2.8 * eB);
    if (G[i] > 0) T[i] = [sx * eB / e * kx, sy * eB / e * ky];         // il punto del bordo nel piano della parete
  }
  for (let i = 0; i < 6; i++) if (G[i] > 0 && (bi < 0 || G[i] > G[bi])) bi = i;
  const p = presa[k]; if (p >= 0 && G[p] > 0 && G[p] * 1.33 >= G[bi]) bi = p;   // si tiene l'immagine che ha gia'
  presa[k] = bi;
  const g = bi >= 0 && T[bi] ? UF.filmOn.value * G[bi] : 0;
  if (g > 0) {
    const [c, u] = im[bi]; _Rt.copy(c).cross(u);
    _Y.copy(c).addScaledVector(_Rt, T[bi][0]).addScaledVector(u, T[bi][1]).normalize();   // il punto del bordo
    _Y.multiplyScalar(g).addScaledVector(d0, 1 - g).normalize();
  } else _Y.copy(d0);
  const q = dtPiega > 0 && piegaPronta ? 1 - Math.exp(-dtPiega / TAU.breve) : 1;
  piega[k].lerp(_Y, q).normalize();
}// dopo la fisica: nomi, scritte, attacchi, centro e raggio della struttura per l'ombra
const Tref = Math.max(M.RETE.T_rif_sfera, 1e-6);
const _nP = new THREE.Vector3(), _nU = new THREE.Vector3(), _nQ = new THREE.Vector3();
function dopoFisica() {
  // nome all'inizio del grafico (l'estremita' da cui parte il tempo), sotto di essa sullo schermo; da lontano non scende
  // sotto ~26 px di altezza (prima, a 8-10 di distanza, le lettere erano di 5-9 px)
  const tanM = Math.tan(camera.fov * Math.PI / 360); _nU.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const sch = [];
  for (const [i, sp, tw, st] of nomi) {
    vA.set(nodiData[(2 * i + 1) * 4], nodiData[(2 * i + 1) * 4 + 1], nodiData[(2 * i + 1) * 4 + 2]);
    vB.set(nodiData[2 * i * 4], nodiData[2 * i * 4 + 1], nodiData[2 * i * 4 + 2]).sub(vA).normalize();
    vA.addScaledVector(vB, -0.1); _nP.set(-vA.x, vA.y, vA.z);
    const dc = Math.max(0.3, _nP.distanceTo(camera.position)), h = Math.max(0.105, 26 * 2 * dc * tanM / innerHeight);
    sp.scale.set(h * 0.56 / 0.105, h, 1); sp.position.copy(_nP).addScaledVector(_nU, -(0.12 + 0.75 * h));
    const ppu = innerHeight / (2 * dc * tanM); _nQ.copy(sp.position).project(camera);
    if (_nQ.z < 1) sch.push({ sp, st, ppu, x: (_nQ.x + 1) * innerWidth / 2, y: (1 - _nQ.y) * innerHeight / 2,
                              w: tw * h * 0.56 / 0.105 * ppu + 20, t: 0.5 * h * ppu + 4 });
    else st.off = 0;
  }
  // nomi vicini sullo schermo non si sovrappongono (revisione del 17/12 notte: «mutamento», «acuti», «bassi» si
  // coprivano): dall'alto in basso, chi tocca un nome gia' messo scende quanto basta; lo spostamento e' graduale
  sch.sort((a, b) => a.y - b.y);
  for (let j = 0; j < sch.length; j++) {
    const b = sch[j]; b.yy = b.y;
    for (let giro = 0; giro < 3; giro++) {
      let mosso = false;
      for (let i = 0; i < j; i++) {
        const a = sch[i];
        if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.yy - b.yy) < (a.t + b.t) / 2) { b.yy = a.yy + (a.t + b.t) / 2; mosso = true; }
      }
      if (!mosso) break;
    }
    const meta = (b.yy - b.y) / b.ppu; b.st.off += (meta - b.st.off) * 0.25;
    b.sp.position.addScaledVector(_nU, -b.st.off);
    // un nome che finisce sotto un pannello dei contatori si spegne piano (proposta di Codex accolta dall'autore, 17/12
    // notte: «eliminare le sovrapposizioni fra nomi delle aste e pannelli»); prima le scritte si accavallavano
    const sotto = rettiCss.some((r) => b.x + b.w / 2 > r[0] && b.x - b.w / 2 < r[2] && b.yy + b.t > r[1] && b.yy - b.t < r[3]);
    b.st.op = (b.st.op ?? 1) + ((sotto ? 0 : 1) - (b.st.op ?? 1)) * 0.2; b.sp.material.opacity = b.st.op;
  }
  for (const [i, mat] of scritte) mat.uniforms.k.value = comp[i] < 0.5 ? 0.45 : 1.0;
  const anc = SF.uniforms.anc.value;
  for (let k = 0; k < NS; k++) {
    const o = (20 + NR + k) * 4, c = ancCavo[k];
    vA.set(-nodiData[o] - SCw.x, nodiData[o + 1] - SCw.y, nodiData[o + 2] - SCw.z).normalize();
    piegaTerminale(vA, k); vA.copy(piega[k]);
    termC[k].set(-(SCw.x + SR * vA.x), SCw.y + SR * vA.y, SCw.z + SR * vA.z);
    const T = c >= 0 ? fVivo[10 + c] : 0, Tb = c >= 0 ? fBase[10 + c] : 0;
    anc[k].set(vA.x, vA.y, vA.z, 0.2 + 0.6 * Math.min(Math.max(T / Tref, 0), 1.6) + 3.0 * Math.min(Math.abs(T - Tb) / Tref, 1.5)
      + 1.6 * scossa.arrivo);                                    // la scarica arrivata al terminale
  }
  let cx = 0, cy = 0, cz = 0;
  for (let e = 0; e < 20; e++) { cx += nodiData[e * 4]; cy += nodiData[e * 4 + 1]; cz += nodiData[e * 4 + 2]; }
  cx /= 20; cy /= 20; cz /= 20; let r2 = 0;
  for (let e = 0; e < 20; e++) r2 = Math.max(r2, (nodiData[e * 4] - cx) ** 2 + (nodiData[e * 4 + 1] - cy) ** 2 + (nodiData[e * 4 + 2] - cz) ** 2);
  rStruttura = Math.sqrt(r2); piegaPronta = true;
  // sorgente dell'ombra: il nucleo della struttura (raggio 0,6 attorno al baricentro delle aste), non tutta la sua
  // estensione: con la struttura intera come sorgente il corpo darebbe solo una penombra larga e invisibile (provato
  // il 16/12). Scelta di resa: l'ombra ha un bordo morbido ma riconoscibile.
  SF.uniforms.sC.value.set(-cx - SCw.x, cy - SCw.y, cz - SCw.z); SF.uniforms.sR.value = 0.6;
  SF.uniforms.occhio.value.copy(camera.position).sub(SCw);
}

// ------------------------------------------------------------------ luce e tono, come nel bozzetto
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.6, 0.25, 120 / 255);
// il bagliore nasce dalla luce della struttura, non dalle immagini: la parete, dopo il suo ginocchio, non supera 0,74, e
// fino a li' entra nel bagliore appena (0,15). Prima le parti chiare del film, grandi, ricevevano un velo lattiginoso che le
// rendeva bianche e piatte, piu' chiare della sorgente (vista «presente», revisione del 17/12 notte: p90 213 -> 163)
bloom.materialHighPassFilter.fragmentShader = `uniform sampler2D tDiffuse; uniform float luminosityThreshold; varying vec2 vUv;
  void main(){ vec3 t = texture2D(tDiffuse, vUv).rgb;
    vec3 p = 0.15 * clamp(t - vec3(luminosityThreshold), 0.0, 0.74 - luminosityThreshold) + max(t - vec3(0.74), 0.0) * 1.3;
    gl_FragColor = vec4(p, 1.0); }`;
bloom.materialHighPassFilter.needsUpdate = true;
composer.addPass(bloom);
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec3 x = texture2D(tDiffuse, vUv).rgb; vec3 k = 0.686 + 0.314 * (1.0 - exp(-(x - 0.686) / 0.314));
      gl_FragColor = vec4(mix(x, k, step(vec3(0.686), x)), 1.0); }` }));
composer.addPass(new OutputPass());

// ------------------------------------------------------------------ sovraimpressione: contatori e frase di Sinossi
let filmOn = true, contOn = true, fraseOn = true, fraseCentro = true;   // la frase parte al centro (l'autore, 17/12 notte)
const sinC = document.createElement('canvas'); sinC.width = 1024; sinC.height = 54;
const sx = sinC.getContext('2d');
// la frase di Sinossi. L'autore, 17/12, dopo le prove di colore: «togli per il testo qualunque scelta cromatica.
// riportalo bianco»; e tre tasti al posto di «film e frase»: la frase al centro, la frase accesa o spenta, il film
// separato dalla frase. La frase e' bianca; sta su un suo strato a fusione normale (non piu' in «schiarire» sopra la
// scena, che sulle parti chiare la cancellava) e un'ombra scura e morbida, senza colore, la stacca dal fondo.
// Al centro: stessa grandezza, a meta' altezza dello schermo.
// ------------------------------------------------------------------ i contatori, disegnati dal vivo
// L'autore, 17/12 notte: «rendi più leggibili i contatori portandoli fino alla base (ma sempre sopra i tasti)», poi
// «approfittiamone per aggiornare, integrare e migliorare i contatori». Prima erano le immagini di pannelli_tcs.py
// incollate nell'atlante video a 256 x 691 px: ingranditi si sfocavano, e sulle parti chiare della parete la fusione
// «schiarire» li sbiadiva. Ora la pagina li disegna con le stesse serie del film intero (contatori.bin, esportate da
// esporta_contatori.py senza ricalcolo), nitidi a ogni grandezza, su uno strato a fusione normale con un velo scuro morbido,
// senza colore e senza bordi. Ciascun pannello scende fin sopra i tasti che ha sotto (a sinistra la ghiera e i modi, a
// destra i tasti): largo al piu' un quarto dello schermo (meno di un terzo sui piccoli), riempie l'altezza allungando i
// grafici, non le scritte. Colori come nella v7: solo il rosso e il blu del film, la posizione fra i due segue la tinta di
// ogni fotogramma; in blu cio' che passa (accesso, trasporto, capacita', traccia, traiettoria), in rosso cio' che resiste o
// costa (inibizione, carico, residuo, perdita); titoli bianchi.
// Aggiornati sulla ricomposizione estesa TCS0 v0.5 (TCS0_RICOMPOSIZIONE_ESTESA_v0_5.md, l'ultima):
// - «C · CARICO  T · CAPACITÀ» al posto di «ρ = C/T»: C e T sono profili situati e «non esiste qui un rapporto C/T
//   universale» (riga 82); il loro rapporto resta come numero di questo modello, senza soglia;
// - «H · MEMORIA CONFIGURAZIONALE»: H e' «la storia che modifica le prosecuzioni» (§2.7, riga 120); la prova
//   controfattuale lo mostra: con la traccia azzerata a f417 la prosecuzione e' uguale fino a f421 e diverge da f422;
// - «Ω · RESIDUO» resta: un residuo relativo a un'articolazione (§2.4, riga 94), qui ai canali del modello.
// Integrati:
// - TENSEGRITÀ (a sinistra), dal vivo, dalla fisica della pagina. «La tensegrità interroga il modo in cui una tenuta è
//   distribuita tra relazioni e portatori» (riga 124): le aste (portatori) e quanto ciascuna e' compressa; i cavi
//   (relazioni) e quanti portano davvero il carico (numero effettivo, come per W); la parte del carico ridistribuita dal
//   corpo di chi guarda e dai colpi del suono, negli ultimi 10 s. E' la struttura dell'opera, non il modello del cervello.
// - Ψ · SINTESI DI SCALA (a destra; l'autore: «a destra c'è ancora spazio per aggiungere qualcosa di fondamentale per la
//   TCS, forse dalle sue ultime versioni»). §3.4 e A.1: una dinamica macro autonoma esiste solo se stati con la stessa
//   sintesi hanno, dopo l'aggiornamento, ancora la stessa sintesi; A.4: aggiungere coordinate puo' ridurre una perdita
//   che dipende dalla grana. Ψ porta gli 82 canali di accesso al solo n_eff: in rosso quanto il passo successivo resta
//   imprevedibile dalla sola sintesi (a parita' di ingresso), in blu quanto resta aggiungendo le quattro coordinate dello
//   spazio degli stati. Prova empirica approssimata, calcolata in esporta_contatori.py; il resto non prova un Ω_rac.
const CTD = lettore(CTB, CTJ.indice), Q = {};
for (const k of Object.keys(CTJ.indice)) Q[k] = CTD(k);
const NQ = CTJ.NF, VW = 520, PAD = 16;
const R0c = [1, 0.65, 0.71], B0c = [0.62, 0.71, 1];
function col7(m, sat, fam, k = 1) {                              // come colore7 di pannelli_tcs.py
  if (fam != null) m = 0.4 * m + 0.6 * fam;
  const b = [0, 1, 2].map((i) => m * R0c[i] + (1 - m) * B0c[i]), mx = Math.max(b[0], b[1], b[2]);
  const a = Math.min(0.72, Math.max(0.42, 0.42 + sat));
  return b.map((v) => Math.round(Math.min(255, Math.max(0, 196 * (1 - a + (a * v) / mx) * k))));
}
const css = (c, k = 1) => `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`;
const FILM = [], BLU = [], ROS = [];
for (let f = 0; f < NQ; f++) { FILM.push(col7(Q.m[f], Q.sat[f])); BLU.push(col7(Q.m[f], Q.sat[f], 0)); ROS.push(col7(Q.m[f], Q.sat[f], 1)); }
const C_BIANCO = 'rgb(240,240,240)', C_VAL = 'rgb(178,192,200)', C_LAB = 'rgb(138,154,165)', C_DIM = 'rgb(38,46,52)', C_CUR = 'rgb(70,80,88)';
const FONT = (px) => `${px}px Consolas, "Courier New", monospace`;
const xf = (f) => (f / (NQ - 1)) * VW;
const lim01 = (v) => Math.min(1.05, Math.max(0, v));
const EVL = [0, 1, 2].map((e) => CTJ.eventi.filter((k) => k.l === e).sort((a, b) => a.f - b.f));
// la parola «tu» sopra gli attacchi rivolti al tu: solo dove non si sovrappone alla precedente (prima si accavallavano)
for (const l of EVL) { let ux = -1e9; for (const k of l) { k.scritta = k.tu && xf(k.f) - ux >= 30; if (k.scritta) ux = xf(k.f); } }
const EVC = EVL.map((l) => { const c = new Int16Array(NQ); for (const k of l) c[k.f]++; for (let f = 1; f < NQ; f++) c[f] += c[f - 1]; return c; });
// ISTANTI (gli istanti reali della coltura) e' gia' definito sopra, da M.ISTANTI: sono gli stessi di CTJ.istanti
// ---- impaginazione elastica: a allunga i grafici (non le scritte) perche' il pannello arrivi fin sopra i tasti
function impagina(j, a) {
  const P = { a, curve: [], titoli: [], basi: [] }; let y = 0;
  const tit = (t, x, yy) => P.titoli.push([t, x, yy, 30, C_BIANCO]), lab = (t, x, yy) => P.titoli.push([t, x, yy, 24, C_LAB]);
  if (j === 0) {
    P.ling = [];
    ['TESTO', 'MUSICA', 'IMMAGINI'].forEach((nome, e) => {
      const th = 46 * a, ch = 36 * a, ty = y + 40, cy = ty + th + 8;
      tit(nome, 0, y + 26); P.basi.push(ty + th);
      P.curve.push({ x: 0, y: cy, w: VW, h: ch, v: (f) => Q.lang[f * 3 + e], c: FILM, lw: 3 });
      P.ling.push({ y, ty, th, cy, ch }); y = cy + ch + 20;
    });
    P.blocchi = P.ling.map((L, e) => [['testo', 'musica', 'immagini'][e], L.y, L.cy + L.ch + 20]);   // blocchi da isolare
    P.tempi = y; tit('TEMPI', 0, y + 26);
    const sh = 24 * a; P.sh = sh;
    P.righe = [0, 1, 2, 3].map((k) => y + 64 + k * (38 + sh));
    ['coltura', 'modello', 'racconto', 'adattamento'].forEach((nome, k) => lab(nome, 0, P.righe[k]));
    P.strisce = P.righe.map((r) => r + 10);
    P.curve.push({ x: 0, y: P.strisce[2], w: VW, h: sh, v: (f) => Q.rel[f], c: FILM, lw: 2 });
    P.curve.push({ x: 0, y: P.strisce[3], w: VW, h: sh, v: (f) => Q.adapt[f], c: FILM, lw: 2 });
    y = P.strisce[3] + sh + 28;
    P.blocchi.push(['tempi', P.tempi, y]);
    const T = (P.tens = { y }); tit('TENSEGRITÀ', 0, y + 26);
    T.l1 = y + 62; T.h1 = 52 * a; T.b1 = T.l1 + 12 + T.h1;
    T.l2 = T.b1 + 24; T.h2 = 40 * a; T.b2 = T.l2 + 10 + T.h2;
    T.l3 = T.b2 + 26; T.y3 = T.l3 + 12; T.h3 = 34 * a;
    lab('aste', 0, T.l1); lab('cavi', 0, T.l2); lab('ridistribuito', 0, T.l3);
    y = T.y3 + T.h3 + 14; P.blocchi.push(['tensegrita', T.y, y]);
    tit('SCALA  ℓ^Σ = 1', 0, y + 26); P.blocchi.push(['scala', y, y + 34]); y += 34;
  } else {
    const A = (P.acc = { y }); tit('W · ACCESSO', 0, y + 26);
    A.hb = 66 * a; A.b = y + 44 + A.hb; P.basi.push(A.b);
    P.curve.push({ x: 0, y: A.b + 10, w: VW, h: 30 * a, v: (f) => Q.neff[f], c: BLU, lw: 2 }); y = A.b + 10 + 30 * a + 22;
    P.tr = y; tit('R · TRASPORTO', 0, y + 26); tit('INIBIZIONE', 262, y + 26);
    P.curve.push({ x: 0, y: y + 48, w: VW, h: 76 * a, v: (f) => Q.flow[f], c: BLU, lw: 3 });
    P.curve.push({ x: 0, y: y + 48, w: VW, h: 76 * a, v: (f) => Q.inh[f], c: ROS, lw: 3 }); y += 48 + 76 * a + 16;
    P.ct = y; tit('C · CARICO', 0, y + 26); tit('T · CAPACITÀ', 262, y + 26);
    P.curve.push({ x: 0, y: y + 86, w: VW, h: 76 * a, v: (f) => Q.Tn[f], c: BLU, lw: 3 });
    P.curve.push({ x: 0, y: y + 86, w: VW, h: 76 * a, v: (f) => Q.Cn[f], c: ROS, lw: 3 }); y += 86 + 76 * a + 16;
    P.mem = y; tit('H · MEMORIA CONFIGURAZIONALE', 0, y + 26);
    P.curve.push({ x: 0, y: y + 84, w: VW, h: 76 * a, v: (f) => Q.rel[f], c: BLU, lw: 3 });
    P.curve.push({ x: 0, y: y + 84, w: VW, h: 76 * a, v: (f) => Q.cfd[f], c: BLU, lw: 3, dash: true }); y += 84 + 76 * a + 16;
    P.om = y; tit('Ω · RESIDUO', 0, y + 26);
    P.curve.push({ x: 0, y: y + 42, w: VW, h: 64 * a, v: (f) => Q.res[f], c: ROS, lw: 3 }); y += 42 + 64 * a + 16;
    P.psi = y; tit('Ψ · SINTESI DI SCALA', 0, y + 26);
    P.curve.push({ x: 0, y: y + 84, w: VW, h: 64 * a, v: (f) => Q.psi1[f], c: ROS, lw: 3 });
    P.curve.push({ x: 0, y: y + 84, w: VW, h: 64 * a, v: (f) => Q.psi4[f], c: BLU, lw: 3 }); y += 84 + 64 * a + 16;
    P.sp = y; tit('SPAZIO DEGLI STATI', 0, y + 26);
    P.titoli.push([`P1:2 · ${(100 * CTJ.pv).toFixed(1)}%`, 0, y + 58, 22, C_VAL], [`P3:4 · ${(100 * CTJ.pv34).toFixed(1)}%`, 270, y + 58, 22, C_VAL]);
    P.traj = [{ x: 0, y: y + 72, w: 250, h: 176 * a, q: Q.pca, lim: CTJ.pca_lim }, { x: 270, y: y + 72, w: 250, h: 176 * a, q: Q.pca34, lim: CTJ.pca34_lim }];
    y += 72 + 176 * a + 10;
    P.blocchi = [['W', A.y, P.tr], ['R', P.tr, P.ct], ['CT', P.ct, P.mem], ['H', P.mem, P.om], ['Om', P.om, P.psi], ['Psi', P.psi, P.sp], ['spazio', P.sp, y]];
  }
  P.H = y; return P;
}
const LAY = [impagina(0, 1), impagina(1, 1)];
const ELAST = [0, 1].map((j) => { const h1 = impagina(j, 1).H, h2 = impagina(j, 2).H; return { H0: 2 * h1 - h2, Hs: h2 - h1 }; });
const pTraj = (t, f) => [t.x + ((t.q[2 * f] - t.lim[0][0]) / Math.max(t.lim[1][0] - t.lim[0][0], 1e-12)) * t.w,
                         t.y + t.h - ((t.q[2 * f + 1] - t.lim[0][1]) / Math.max(t.lim[1][1] - t.lim[0][1], 1e-12)) * t.h];
// ---- tratti incrementali: il passato non cambia, si aggiunge solo il pezzo nuovo
function tratta(g, c, f0, f1) {
  g.lineWidth = c.lw; g.lineJoin = 'round'; g.lineCap = 'round';
  let col = null, aperto = false;
  for (let f = Math.max(0, f0); f < f1; f++) {
    const a = c.v(f), b = c.v(f + 1);
    if ((c.dash && Math.floor(f / 3) % 3 === 2) || !(Number.isFinite(a) && Number.isFinite(b))) { if (aperto) g.stroke(); aperto = false; continue; }
    const cc = css(c.c[f]);
    if (!aperto || cc !== col) {
      if (aperto) g.stroke();
      g.strokeStyle = col = cc; g.beginPath(); g.moveTo(c.x + xf(f), c.y + c.h - lim01(a) * c.h); aperto = true;
    }
    g.lineTo(c.x + xf(f + 1), c.y + c.h - lim01(b) * c.h);
  }
  if (aperto) g.stroke();
}
function aggiungi(j, g, f0, f1) {                                 // tutto cio' che si accumula da f0 (escluso) a f1
  const P = LAY[j];
  for (const c of P.curve) tratta(g, c, f0, f1);
  if (j === 0) {
    for (let e = 0; e < 3; e++) for (const k of EVL[e]) if (k.f > f0 && k.f <= f1) tacca(g, P.ling[e], k, 1);
    for (let f = Math.max(0, f0 + 1); f <= f1; f++) {
      if (ISTANTI.has(f)) { g.strokeStyle = css(FILM[f]); g.lineWidth = 2; g.beginPath(); g.moveTo(xf(f), P.strisce[0]); g.lineTo(xf(f), P.strisce[0] + P.sh); g.stroke(); }
      if (f > 0) { g.fillStyle = css(FILM[f], 0.8); g.fillRect(xf(f - 1), P.strisce[1] + P.sh / 2 - 6, xf(f) - xf(f - 1) + 0.6, 12); }
    }
  } else {
    g.lineWidth = 2; g.lineCap = 'round';
    for (const t of P.traj) for (let f = Math.max(1, f0 + 1); f <= f1; f++) {
      const a = pTraj(t, f - 1), b = pTraj(t, f);
      g.strokeStyle = css(BLU[f], 0.25 + (0.75 * f) / (NQ - 1)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
  }
}
function tacca(g, L, k, kk) {                                    // attacco di un linguaggio: colore del film all'attacco
  const x = xf(k.f), hh = L.th * (0.45 + (0.45 * k.a) / 1.3), c = css(col7(k.m, k.s, null, kk));
  g.strokeStyle = c; g.lineWidth = 4; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, L.ty + L.th - hh); g.lineTo(x, L.ty + L.th); g.stroke();
  if (k.scritta) { g.fillStyle = c; g.font = FONT(18); g.fillText('tu', x + 5, L.ty + L.th - hh + 2); }
}
function statico(j, g) {
  const P = LAY[j];
  g.textBaseline = 'alphabetic';
  for (const [t, x, y, px, c] of P.titoli) {
    g.fillStyle = c; const i = t.indexOf('^');
    if (i < 0) { g.font = FONT(px); g.fillText(t, x, y); continue; }
    g.font = FONT(px); const a = t.slice(0, i); g.fillText(a, x, y); let xx = x + g.measureText(a).width;
    g.font = FONT(Math.round(px * 0.62)); g.fillText(t[i + 1], xx + 1, y - px * 0.42); xx += g.measureText(t[i + 1]).width + 3;
    g.font = FONT(px); g.fillText(t.slice(i + 2), xx, y);                // esponente vero (ℓ con Σ in alto), non «^»
  }
  g.strokeStyle = C_DIM; g.lineWidth = 1;
  for (const c of P.curve) { g.beginPath(); g.moveTo(c.x, c.y + c.h + 0.5); g.lineTo(c.x + c.w, c.y + c.h + 0.5); g.stroke(); }
  for (const y of P.basi) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(VW, y + 0.5); g.stroke(); }
  if (j === 0) {
    for (let e = 0; e < 3; e++) for (const k of EVL[e]) tacca(g, P.ling[e], k, 0.32);
    g.strokeStyle = C_DIM; g.lineWidth = 2;
    for (const f of ISTANTI) { g.beginPath(); g.moveTo(xf(f), P.strisce[0]); g.lineTo(xf(f), P.strisce[0] + P.sh); g.stroke(); }
    g.lineWidth = 1; g.beginPath(); g.moveTo(0, P.strisce[1] + P.sh / 2 + 6.5); g.lineTo(VW, P.strisce[1] + P.sh / 2 + 6.5); g.stroke();
  }
}
// ---- dal vivo: valori, barre, punto presente, tensegrita'
const STORIA = new Float32Array(250); let storiaI = 0, storiaT = 0;
function ultimo(g, c, n) {
  const v = c.v(n); if (!Number.isFinite(v)) return;
  g.fillStyle = css(c.c[n]); g.beginPath(); g.arc(c.x + xf(n), c.y + c.h - lim01(v) * c.h, 4.5, 0, 2 * Math.PI); g.fill();
}
const tst = (g, t, x, y, px, c) => { g.font = FONT(px); g.fillStyle = c; g.fillText(t, x, y); };
const campione = (g, x0, x1, y, c, tratteggio) => {
  g.strokeStyle = c; g.lineWidth = 3; g.lineCap = 'butt'; g.setLineDash(tratteggio ? [9, 7] : []);
  g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]);
};
function vivo(j, g, n) {
  const P = LAY[j], x = xf(n);
  g.textBaseline = 'alphabetic';
  for (const c of P.curve) ultimo(g, c, n);
  if (j === 0) {
    g.strokeStyle = C_CUR; g.lineWidth = 1;
    P.ling.forEach((L, e) => {
      tst(g, `${EVC[e][n]}/${EVL[e].length}`, 230, L.y + 26, 26, C_VAL);
      g.beginPath(); g.moveTo(x, L.ty - 4); g.lineTo(x, L.cy + L.ch); g.stroke();
    });
    const tk = Math.floor((180 * n) / 1749);
    [`t${String(tk).padStart(3, '0')}`, `f${String(n).padStart(4, '0')}`, Q.rel[n].toFixed(2), Q.adapt_raw[n].toFixed(3)]
      .forEach((v, k) => tst(g, v, 230, P.righe[k], 24, C_VAL));
    g.strokeStyle = C_CUR; g.lineWidth = 1; g.beginPath(); g.moveTo(x, P.strisce[0] - 4); g.lineTo(x, P.strisce[3] + P.sh + 4); g.stroke();
    tensegrita(g, P.tens, n);
  } else {
    const a0 = n * 82, bw = VW / 82, cb = css(BLU[n]), cr = css(ROS[n]), A = P.acc;
    tst(g, `n_eff ${Q.neff_raw[n].toFixed(0)} / 82`, 262, A.y + 26, 24, C_VAL);
    g.fillStyle = cb;
    for (let i = 0; i < 82; i++) { const h = (Q.access[a0 + i] / 255) * A.hb; g.fillRect(i * bw, A.b - h, bw * 0.62, h); }
    campione(g, 0, 229, P.tr + 38, cb); campione(g, 262, 438, P.tr + 38, cr);
    campione(g, 0, 190, P.ct + 38, cr); campione(g, 262, 474, P.ct + 38, cb);
    tst(g, `C/T ${Q.rho[n].toFixed(2)} · rifiutato ${Q.refused[n].toFixed(1)}`, 0, P.ct + 64, 24, C_VAL);
    tst(g, `traccia ${Q.rel[n].toFixed(2)}`, 0, P.mem + 56, 24, C_VAL); campione(g, 0, 120, P.mem + 66, cb);
    const d = Q.cfd_raw[n];
    tst(g, `differenza ${Number.isFinite(d) ? d.toFixed(3) : '—'}`, 262, P.mem + 56, 24, C_VAL); campione(g, 262, 420, P.mem + 66, cb, true);
    tst(g, Q.res_raw[n].toFixed(2), 262, P.om + 26, 26, C_VAL);
    // oltre 1 i vicini divergono piu' della media dei passi: la sintesi non dice nulla, come a 1 (la curva e' tagliata li')
    const pcs = (x) => x > 1 ? '>100%' : `${(100 * x).toFixed(0)}%`;
    tst(g, `n_eff ${pcs(Q.psi1[n])}`, 0, P.psi + 56, 24, C_VAL); campione(g, 0, 150, P.psi + 66, cr);
    tst(g, `+ P1:4 ${pcs(Q.psi4[n])}`, 262, P.psi + 56, 24, C_VAL); campione(g, 262, 450, P.psi + 66, cb);
    g.fillStyle = C_BIANCO;
    for (const t of P.traj) { const p = pTraj(t, n); g.beginPath(); g.arc(p[0], p[1], 5, 0, 2 * Math.PI); g.fill(); }
  }
}
function tensegrita(g, T, n) {
  const cr = css(ROS[n]), cb = css(BLU[n]);
  let car = 0; for (let i = 0; i < 10; i++) if (comp[i] >= 0.5) car++;
  tst(g, `${car}/10 caricate`, 230, T.l1, 24, C_VAL);
  const bw = VW / 10;
  for (let i = 0; i < 10; i++) {                                 // compressione di ciascuna asta (11,8 la massima del calcolo)
    const h = Math.min(1, comp[i] / 12) * T.h1, x0 = i * bw + bw * 0.22;
    if (comp[i] >= 0.5) { g.fillStyle = cr; g.fillRect(x0, T.b1 - h, bw * 0.56, h); }
    else { g.strokeStyle = C_DIM; g.lineWidth = 1.5; g.strokeRect(x0 + 0.75, T.b1 - 5.25, bw * 0.56 - 1.5, 4.5); }
  }
  let S = 0, E = 0, dif = 0, base = 0;
  for (let c = 0; c < NC; c++) S += Math.max(0, fVivo[10 + c]);
  for (let c = 0; c < NC; c++) { const p = Math.max(0, fVivo[10 + c]) / Math.max(S, 1e-9); if (p > 0) E -= p * Math.log(p); }
  for (let m = 0; m < 10 + NC; m++) { dif += Math.abs(fVivo[m] - fBase[m]); base += Math.abs(fBase[m]); }
  tst(g, `n_eff ${Math.exp(E).toFixed(0)} / ${NC}`, 230, T.l2, 24, C_VAL);
  g.fillStyle = cb; const cw = VW / NC;
  for (let c = 0; c < NC; c++) {                                 // tensione di ciascun cavo (radice: poche tirano molto)
    const h = Math.sqrt(Math.min(1, Math.max(0, fVivo[10 + c]) / 28)) * T.h2; g.fillRect(c * cw, T.b2 - h, cw * 0.6, h);
  }
  g.strokeStyle = C_DIM; g.lineWidth = 1; g.beginPath(); g.moveTo(0, T.b2 + 0.5); g.lineTo(VW, T.b2 + 0.5); g.stroke();
  const r = dif / Math.max(base, 1e-9), ora = performance.now();
  if (ora - storiaT > 40) { storiaT = ora; STORIA[storiaI] = r; storiaI = (storiaI + 1) % STORIA.length; }
  const chi = spintaMax > 0 ? ' · tu' : scossa.a !== 0 ? ' · colpo' : '';
  tst(g, `${(100 * r).toFixed(0)}%${chi}`, 230, T.l3, 24, C_VAL);
  let mx = 0.1; for (let i = 0; i < STORIA.length; i++) mx = Math.max(mx, STORIA[i]);
  const y0 = T.y3, h = T.h3;
  g.strokeStyle = C_DIM; g.beginPath(); g.moveTo(0, y0 + h + 0.5); g.lineTo(VW, y0 + h + 0.5); g.stroke();
  g.fillStyle = cb; g.beginPath(); g.moveTo(0, y0 + h);              // area piena: a riposo non resta una riga chiara
  for (let i = 0; i < STORIA.length; i++) {
    const v = STORIA[(storiaI + i) % STORIA.length]; g.lineTo((i / (STORIA.length - 1)) * VW, y0 + h - (v / mx) * h);
  }
  g.lineTo(VW, y0 + h); g.closePath(); g.fill();
}
// ---- composizione: velo, pannelli (memoria dei tratti + parte viva), frase
const frase = document.getElementById('frase'), fx = frase.getContext('2d'), guidaEl = document.getElementById('guida'), tastiEl = document.getElementById('tasti');
const PANC = [0, 1].map(() => ({ cv: document.createElement('canvas'), s: 0, a: 0, n: -1 }));
const veloC = document.createElement('canvas'); let veloK = '';
// la frase sulla scheda grafica (17/12 notte). Prima la pagina la rileggeva dal video sul processore a ogni fotogramma
// (12-15 ms ciascuna): con la frase accesa scendeva a 19-26 quadri al secondo, spenta a 60, e abbassava la risoluzione
// credendo lenta la scena. Ora la disegna uno shader dalla tessitura del video che la scena ha gia': le lettere bianche
// con la loro trasparenza ((m - 22) * 1,6 su 255: prima 1,3, e le righe che nel film sono grigie, ~160, restavano grigie) e la stessa ombra scura e morbida, senza colore (sfocatura
// gaussiana di raggio bl, due passate a 0,9).
let frN = -2;
const frScene = new THREE.Scene(), frCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const frU = { atl: { value: atl }, rA: { value: V4(M.REG.sinA) }, rB: { value: V4(M.REG.sinB) }, box: { value: new THREE.Vector4() },
              x0: { value: 0 }, w: { value: 1 }, sc: { value: 1 }, bl: { value: 4 }, mg: { value: 10 } };
const frMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: frU, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `uniform vec4 box; uniform float x0, w, mg; varying vec2 vP;
    void main(){ vP = vec2(mix(x0 - mg, x0 + w + mg, uv.x), mix(54.0 + mg, -mg, uv.y)); gl_Position = vec4(mix(box.xy, box.zw, uv), 0.0, 1.0); }`,
  fragmentShader: `uniform sampler2D atl; uniform vec4 rA, rB; uniform float x0, w, sc, bl; varying vec2 vP;
    float lett(vec2 p){                                    // p: pixel della riga composta (1024 x 54), y verso il basso
      if (p.x < x0 || p.y < 0.0 || p.y > 54.0 || p.x > x0 + w) return 0.0;
      bool a = p.x < 512.0; vec4 r = a ? rA : rB; vec2 t = vec2((a ? p.x : p.x - 512.0) / 512.0, p.y / 54.0);
      vec3 c = texture2D(atl, vec2((r.x + t.x * r.z) / ${f(AW)}, 1.0 - (r.y + t.y * r.w) / ${f(AH)})).rgb;
      return clamp((max(c.r, max(c.g, c.b)) * 255.0 - 22.0) * 1.6 / 255.0, 0.0, 1.0);   // 1,6: le righe grigie del film restano bianche
    }
    void main(){
      float a = lett(vP), s = 0.0, ws = 0.0, sg = 0.5 * bl / sc;
      for (int i = 0; i < 3; i++) for (int j = 0; j < 8; j++) {
        float r = (float(i) + 0.6) * 0.75 * sg, ang = (float(j) + 0.5 * float(i)) * 0.7853982;
        float g = exp(-0.5 * r * r / (sg * sg)) * r; s += g * lett(vP + r * vec2(cos(ang), sin(ang))); ws += g;
      }
      s = s / ws; float q = 1.0 - 0.9 * s, o = 1.0 - q * q * q;     // tre passate: l'alone regge anche sopra le aste chiare
      gl_FragColor = vec4(vec3(a), a + o * (1.0 - a));
    }`,
}));
frMesh.frustumCulled = false; frScene.add(frMesh);
function pannello(j, s, a, n) {                                  // la memoria dei tratti di un pannello, fino a n
  const p = PANC[j], g = p.cv.getContext('2d');
  if (p.s !== s || p.a !== a || n < p.n) {
    if (p.a !== a) LAY[j] = impagina(j, a);
    p.cv.width = Math.ceil((VW + 2 * PAD) * s); p.cv.height = Math.ceil((LAY[j].H + 2 * PAD) * s);
    p.s = s; p.a = a; g.setTransform(s, 0, 0, s, PAD * s, PAD * s); statico(j, g); p.n = -1;
  }
  if (n > p.n) { g.setTransform(s, 0, 0, s, PAD * s, PAD * s); aggiungi(j, g, p.n, n); p.n = n; }
  return p.cv;
}
function sovra(forza) {
  const W = frase.width, H = frase.height, n = Math.max(0, Math.min(NQ - 1, indice()));
  fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, W, H);
  const gb = guidaEl.getBoundingClientRect(), tb = tastiEl.getBoundingClientRect(), dpr = W / innerWidth;
  const basso = gb.height ? Math.max(110, innerHeight - gb.top + 14) : 110;
  const k = Math.min(H / 1080, (W / 1920) * 1.25, (H - (basso * W) / innerWidth) / 960);   // misura della frase
  const larg = [0, 0]; zone = []; rettiCss = []; let fondoP = 0;
  if (contOn) {
    const mg = 12 * dpr, cima = fraseOn && !fraseCentro ? Math.max(mg, 60 * k) : mg, quota = innerWidth < 900 ? 0.3 : 0.25;
    const fondo = [(gb.height ? gb.top : innerHeight - 110) * dpr - mg, (tb.height ? tb.top : innerHeight - 60) * dpr - mg];
    let rett = [0, 1].map((j) => {
      // larghezza al piu' quota dello schermo; i grafici si allungano (a fino a 2,4) o si accorciano (fino a 0,45)
      // perche' il pannello occupi l'altezza disponibile; le scritte restano della stessa misura
      const hAv = fondo[j] - cima, sw = (W * quota) / (VW + 2 * PAD), E = ELAST[j];
      let a = (hAv / sw - 2 * PAD - E.H0) / E.Hs;
      a = Math.round(Math.min(2.4, Math.max(0.45, a)) * 50) / 50;
      if (LAY[j].a !== a) LAY[j] = impagina(j, a);
      const s = Math.max(0.05, Math.min(sw, hAv / (E.H0 + a * E.Hs + 2 * PAD)));
      return { j, X: j === 0 ? mg - PAD * s * 0.5 : W - mg - (VW + 2 * PAD) * s + PAD * s * 0.5, s, a, y0: -PAD, y1: LAY[j].H + PAD, hAv };
    });
    // un contatore isolato (proposta di Codex accolta dall'autore, 17/12 notte: «conservare tutti i contatori, ma permettere
    // di isolarne uno», e la leggibilita' sul telefono): resta il solo blocco toccato, ingrandito quanto consentono l'altezza
    // e al piu' due quinti della larghezza (la meta' sugli schermi piccoli, dove i pannelli interi si leggono a fatica);
    // l'altro pannello si spegne. Un secondo tocco, o Esc, li riporta tutti.
    const bi = isola && LAY[isola.j].blocchi.find((q) => q[0] === isola.key);
    if (bi) {
      const r = rett[isola.j], qI = innerWidth < 900 ? 0.5 : 0.4;
      const s = Math.max(r.s, Math.min((W * qI) / (VW + 2 * PAD), r.hAv / (bi[2] - bi[1] + 2 * PAD), 2.8 * r.s));
      rett = [{ j: r.j, X: r.j === 0 ? mg - PAD * s * 0.5 : W - mg - (VW + 2 * PAD) * s + PAD * s * 0.5, s, a: r.a, y0: bi[1] - PAD, y1: bi[2] - 4, k: bi[0] }];   // -4: non il titolo che segue
    }
    const chiave = `${W}x${H}|${Math.round(cima)}|` + rett.map((q) => `${Math.round(q.X)},${q.s.toFixed(4)},${q.a},${q.y0},${q.y1}`).join('|');
    if (chiave !== veloK) {                                      // il velo si ridisegna solo se cambiano le misure
      veloK = chiave; veloC.width = W; veloC.height = H; const vx = veloC.getContext('2d'), F = 1e5;
      vx.shadowColor = 'rgba(0, 0, 0, 0.7)'; vx.shadowBlur = 30 * dpr; vx.shadowOffsetX = F;   // solo l'ombra, sfumata
      for (const q of rett) vx.fillRect(q.X - F + 6 * q.s, cima + 6 * q.s, (VW + 2 * PAD - 12) * q.s, (q.y1 - q.y0 - 12) * q.s);
    }
    fx.drawImage(veloC, 0, 0);
    for (const q of rett) {
      const c = pannello(q.j, q.s, q.a, n), X = Math.round(q.X), Y = Math.round(cima), sy = Math.round((q.y0 + PAD) * q.s);
      const h = Math.min(c.height - sy, Math.ceil((q.y1 - q.y0) * q.s));
      fx.drawImage(c, 0, sy, c.width, h, X, Y, c.width, h);
      fx.save(); fx.beginPath(); fx.rect(X, Y, c.width, h); fx.clip();
      fx.setTransform(q.s, 0, 0, q.s, X + PAD * q.s, Y + PAD * q.s - sy); vivo(q.j, fx, n); fx.restore();
      fx.setTransform(1, 0, 0, 1, 0, 0);
      larg[q.j] = c.width + mg; fondoP = Math.max(fondoP, Y + h); rettiCss.push([X / dpr, Y / dpr, (X + c.width) / dpr, (Y + h) / dpr]);
      if (q.k) zone.push({ j: q.j, key: q.k, r: rettiCss[rettiCss.length - 1] });
      else for (const b of LAY[q.j].blocchi) zone.push({ j: q.j, key: b[0], r: [X / dpr, (Y + (b[1] + PAD) * q.s) / dpr, (X + c.width) / dpr, (Y + (b[2] + PAD) * q.s) / dpr] });
    }
  }
  // con la pagina di testo aperta la frase non passa sotto le righe da leggere
  if (!fraseOn || video.readyState < 2 || paginaEl.classList.contains('aperto')) return;
  // al centro la frase sta fra i due pannelli: stessa grandezza per tutte le righe, ridotta (al piu' del 40%) quanto serve
  // perche' la riga piu' lunga (FRMAX, ~673 px) non copra i contatori. Si centra il solo testo.
  const ex = FRX[Math.min(n, FRX.length - 1)]; if (!ex || ex[1] <= ex[0]) return;
  const spazio = W - 2 * Math.max(larg[0], larg[1]) - 48 * dpr;    // e un po' d'aria fra frase e pannelli
  // si riduce solo se i pannelli scendono fino all'altezza della frase (un contatore isolato resta in alto e non la tocca)
  const sc = fraseCentro && contOn && fondoP > (H - 54 * 1.5 * k) / 2 - 8 * dpr ? Math.min(1.5 * k, Math.max(0.9 * k, spazio / FRMAX)) : 1.5 * k;
  const x0 = Math.max(0, ex[0] - 4), w = Math.min(1024, ex[1] + 4) - x0, bl = Math.max(4, 9 * k), mg = Math.ceil(bl * 2.5);
  const X = Math.round((W - w * sc) / 2), Y = Math.round(fraseCentro ? (H - 54 * sc) / 2 : 14 * k);
  frU.box.value.set(((X - mg) / W) * 2 - 1, 1 - ((Y + 54 * sc + mg) / H) * 2, ((X + w * sc + mg) / W) * 2 - 1, 1 - ((Y - mg) / H) * 2);
  frU.x0.value = x0; frU.w.value = w; frU.sc.value = sc; frU.bl.value = bl; frU.mg.value = mg / sc;
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); renderer.render(frScene, frCam); renderer.autoClear = ac;
}

// ------------------------------------------------------------------ navigazione: volo libero, con «segui il film»
// L'autore, 17/12: «una navigazione ancora più facile, intuitiva»; poi, sul giro attorno a un perno: «così non ci si
// può spostare più in verticale ... devi rendere la navigazione molto più figa», tenendo il tasto «segui il film».
// - Si vola liberamente in tutte le direzioni. Trascinare guarda (si afferra la stanza); W A S D o le frecce portano
//   avanti, indietro e di lato (avanti va dove si guarda, anche in alto o in basso); E e Q, o Pagina su e giu', salgono
//   e scendono in verticale; la rotella o due dita che si allargano avanzano; il tasto destro o due dita che si
//   spostano insieme fanno scivolare di lato, in alto e in basso.
// - Tenendo premuto un tasto di moto si accelera: da 3,4 a circa 8,5 in 1,6 s (sul telefono non c'e' il Maiuscolo).
// - Doppio clic o doppio tocco su un'asta o sulla parete: si vola li' con una curva, guardando il punto.
// - «Segui il film», acceso all'ingresso: lo sguardo tiene davanti il presente (la copia piu' vicina quando si sdoppia)
//   e ci si puo' muovere lo stesso; trascinare per guardare lo spegne, l'occhio lo riaccende; la casa riporta alla
//   vista d'ingresso (la struttura in mezzo, il presente dietro).
// Resa, scelte dichiarate: la velocita' allarga un poco il campo visivo (60 -> 70 gradi); gli spostamenti laterali e le
// curve in moto inclinano lo sguardo di pochi gradi, come in volo; da fermi si galleggia appena (pochi centimetri della
// stanza, periodi di 9, 11 e 13 s), cosi' la parallasse fa leggere la profondita' della struttura anche senza muoversi.
// Sguardo, passo e inclinazione inseguono il comando con molle smorzate; vicino alla parete si scivola lungo di essa.
// Poi (17/12 notte): «la navigazione continua a non funzionare. più creatività ... i movimenti possibili devono essere
// quelli e anche di più ma serve un'interfaccia più bella». Al posto dei tasti da tenere premuti:
// - la ghiera: un disco da trascinare; il pomo si sposta, un filo di luce lo lega al centro, e si vola in quella
//   direzione (su = avanti, giu' = indietro, lati = di lato), tanto piu' veloci quanto piu' lontano dal centro; lasciato,
//   il pomo torna al centro; accanto, una barra da trascinare in su o in giu' per salire e scendere;
// - sei modi: segui il film; giro (si gira da soli attorno alla struttura, guardandola, salendo e scendendo piano; la
//   rotella o due dita stringono e allargano il giro); verso il presente (si vola davanti all'immagine sulla parete);
//   dentro (nel cuore della struttura, col film davanti); voltati (mezzo giro dello sguardo); torna all'inizio.
// - quando nulla si muove per 4 s i tasti si attenuano, e tornano al primo gesto.
// molla a smorzamento critico (forma stabile per ogni passo di tempo): insegue il bersaglio con velocita' continua
function molla(x, bersaglio, v, tau, dt) {
  const w = 2 / tau, a = w * dt, e = 1 / (1 + a + 0.48 * a * a + 0.235 * a * a * a), d = x - bersaglio, q = (v + w * d) * dt;
  return [bersaglio + (d + q) * e, (v - w * q) * e];
}
const nav = { yaw: 0, pitch: 0, yawT: 0, pitchT: 0, vY: 0, vP: 0, wY: 0, wP: 0, tMossa: 0, roll: 0, vR: 0, fov: 60, vF: 0,
              pos: new THREE.Vector3(), vel: new THREE.Vector3(), acc: new THREE.Vector3(), spinta: 0, sposta: new THREE.Vector3(),
              tasti: new Set(), tTenuto: 0, quiete: 0, segui: true, copia: 0, volo: null, prima: new THREE.Vector3(), vVolo: 0,
              leva: { x: 0, y: 0 }, quota: 0, giro: null, mouseVolo: false };
const PMAX = 1.5, LIM = SR - 0.7, MORBIDO = SR - 2.4, FOV0 = 60, PASSO = 3.4, D_CENTRO = 7.5;
// centro della struttura: media delle estremita' delle aste su tutto il film (coordinate del calcolo -> mondo)
const CENTRO = (() => {
  let x = 0, y = 0, z = 0;
  for (let n = 0; n < NF; n++) for (let e = 0; e < 20; e++) { const o = (n * NN + e) * 3; x += NODI[o]; y += NODI[o + 1]; z += NODI[o + 2]; }
  const q = NF * 20; return new THREE.Vector3(-x / q, y / q, z / q);
})();
const _f = new THREE.Vector3(), _g = new THREE.Vector3(), _o = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(),
      _r = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), SU = new THREE.Vector3(0, 1, 0);
const clampP = (p) => THREE.MathUtils.clamp(p, -PMAX, PMAX);
const angolo = (a) => Math.atan2(Math.sin(a), Math.cos(a));                    // in (-pi, pi]
const liscio = (x) => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const avanti = (yaw, pitch, out) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const destra = (yaw, out) => out.set(Math.cos(yaw), 0, -Math.sin(yaw));
const yawDi = (d) => Math.atan2(-d.x, -d.z), pitchDi = (d) => clampP(Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)));
function tieniDentro(v, r = LIM) { _o.copy(v).sub(SCw); if (_o.length() > r) v.copy(SCw).addScaledVector(_o.normalize(), r); return v; }
function fermo() { nav.vel.set(0, 0, 0); nav.acc.set(0, 0, 0); nav.sposta.set(0, 0, 0); nav.spinta = 0; nav.vY = nav.vP = nav.wY = nav.wP = 0; }
// camera in da, sguardo verso a
function guarda(da, a) {
  const d = _g.copy(a).sub(da).normalize();
  nav.yaw = nav.yawT = yawDi(d); nav.pitch = nav.pitchT = pitchDi(d);
  nav.pos.copy(da); tieniDentro(nav.pos); nav.prima.copy(nav.pos); fermo(); nav.volo = null;
}
// vista d'ingresso: dal centro della struttura, all'indietro rispetto al presente (che all'inizio e' al polo nord)
function puntoIngresso(dirPresente) { return tieniDentro(CENTRO.clone().addScaledVector(dirPresente, -D_CENTRO), LIM - 0.4); }
{ const d0 = _a.set(0, SR, 0).add(SCw).sub(CENTRO).normalize(); guarda(puntoIngresso(d0), CENTRO); }
// volo verso P1 guardando X: curva di Bezier (il punto di controllo e' spostato di lato e in alto), lo sguardo arriva prima
function viaggio(P1, X) {
  const P0 = nav.pos.clone(); P1 = tieniDentro(P1.clone(), LIM - 0.2);
  const fw = _g.copy(X).sub(P1).normalize(), L = P0.distanceTo(P1);
  const lato = _b.copy(P1).sub(P0).cross(SU); if (lato.lengthSq() < 1e-8) lato.set(1, 0, 0); lato.normalize();
  const M = P0.clone().lerp(P1, 0.5).addScaledVector(lato, 0.14 * L).addScaledVector(SU, 0.1 * L); tieniDentro(M, LIM - 0.4);
  nav.volo = { t0: performance.now(), dur: THREE.MathUtils.clamp(650 + 80 * L, 800, 1700), P0, M, P1,
               Y0: nav.yaw, Pi0: nav.pitch, Y1: nav.yaw + angolo(yawDi(fw) - nav.yaw), Pi1: pitchDi(fw) };
  fermo();
}
function interrompi() {                                           // un gesto durante un volo: si resta dove si e'
  if (!nav.volo) return;
  nav.volo = null; nav.yawT = nav.yaw; nav.pitchT = nav.pitch; fermo();
}
const bSegui = document.getElementById('segui'), bGiro = document.getElementById('giro');
function smettiGiro() { if (!nav.giro) return; nav.giro = null; bGiro.classList.remove('attivo'); nav.yawT = nav.yaw; nav.pitchT = nav.pitch; }
function segui(si) { nav.segui = si; bSegui.classList.toggle('attivo', si); if (si) smettiGiro(); }
function avviaGiro() {                                            // giro attorno alla struttura, dal punto in cui si e'
  interrompi(); segui(false);
  const d = _g.copy(nav.pos).sub(CENTRO);
  nav.giro = { ang: Math.atan2(d.x, d.z), r: THREE.MathUtils.clamp(Math.hypot(d.x, d.z), 3.2, 7.5), h: THREE.MathUtils.clamp(d.y, -2.5, 2.5), t: 0 };
  nav.vel.set(0, 0, 0); nav.acc.set(0, 0, 0); bGiro.classList.add('attivo');
}
// direzione (dal punto p) dell'immagine del presente piu' vicina allo sguardo
function versoPresente(p, out) {
  const fT = avanti(nav.yaw, nav.pitch, _s);
  const dA = _a.copy(cA).multiplyScalar(SR).add(SCw).sub(p).normalize(), dB = _b.copy(cB).multiplyScalar(SR).add(SCw).sub(p).normalize();
  return out.copy(fT.dot(dB) > fT.dot(dA) + 0.02 ? cB : cA).normalize();
}
function torna() {                                                // alla vista d'ingresso, col film davanti
  smettiGiro(); segui(true);
  const d = _a.copy(nav.copia ? cB : cA).multiplyScalar(SR).add(SCw).sub(CENTRO).normalize();
  viaggio(puntoIngresso(d), CENTRO);
}
function alPresente() {                                           // davanti all'immagine del presente, sulla parete
  smettiGiro(); segui(true);
  const u = versoPresente(nav.pos, new THREE.Vector3());
  viaggio(SCw.clone().addScaledVector(u, SR - 3.4), SCw.clone().addScaledVector(u, SR));
}
function dentro() {                                               // nel cuore della struttura, col film davanti
  smettiGiro(); segui(true);
  const d = versoPresente(CENTRO, new THREE.Vector3()).multiplyScalar(SR).add(SCw).sub(CENTRO).normalize();
  viaggio(CENTRO.clone().addScaledVector(d, -0.7), CENTRO.clone().addScaledVector(d, 5));
}
function voltati() {
  // con la struttura davanti: le si danno le spalle, lungo la linea che va dal suo nucleo attraverso chi guarda, dove
  // cade la sua ombra (17/12 notte; prima il mezzo giro all'orizzonte la lasciava quasi sempre fuori campo). Altrimenti
  // mezzo giro dello sguardo, all'orizzonte
  smettiGiro(); segui(false);
  const fw = avanti(nav.yaw, nav.pitch, _f), d = _g.copy(SF.uniforms.occhio.value).sub(SF.uniforms.sC.value);
  if (d.length() > 0.9 && fw.dot(d) < 0) { viaggio(nav.pos.clone(), nav.pos.clone().add(d.normalize())); return; }
  viaggio(nav.pos.clone(), nav.pos.clone().add(_g.set(-fw.x, 0, -fw.z).normalize()));
}
function scivola(dx, dy) {                                        // il tasto destro o due dita: si afferra e si sposta
  smettiGiro();
  const s = 12 / innerHeight, fw = avanti(nav.yaw, nav.pitch, _f), rg = destra(nav.yaw, _r), up = _s.crossVectors(rg, fw);
  nav.sposta.addScaledVector(rg, -dx * s).addScaledVector(up, dy * s);
}
// doppio clic: il punto piu' vicino lungo il raggio fra le dieci aste e la parete
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2(), _A = new THREE.Vector3(), _B = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
function vaiA(x, y) {
  _ray.setFromCamera(_ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
  const o = _ray.ray.origin.clone(), d = _ray.ray.direction.clone();
  _o.copy(o).sub(SCw); const b = _o.dot(d), tW = -b + Math.sqrt(Math.max(0, b * b - (_o.lengthSq() - SR * SR)));
  let tBest = tW, punto = null;
  for (let i = 0; i < 10; i++) {
    const a = 8 * i, c = a + 4;
    _A.set(-nodiData[a], nodiData[a + 1], nodiData[a + 2]); _B.set(-nodiData[c], nodiData[c + 1], nodiData[c + 2]);
    _u.copy(_B).sub(_A); _w.copy(o).sub(_A);
    const uu = _u.dot(_u), du = d.dot(_u), dw = d.dot(_w), uw = _u.dot(_w), den = uu - du * du;
    let s = den > 1e-9 ? (uw - du * dw) / den : 0; s = THREE.MathUtils.clamp(s, 0, 1);
    const P = _A.clone().addScaledVector(_u, s), t = d.dot(_g.copy(P).sub(o));
    if (t <= 0.2 || t >= tBest) continue;
    if (_g.copy(o).addScaledVector(d, t).distanceTo(P) < 0.35 + 0.02 * t) { tBest = t; punto = P; }
  }
  smettiGiro(); segui(false);
  if (punto) viaggio(o.clone().addScaledVector(d, Math.max(0.3 * tBest, tBest - 2.4)), punto);
  else { const W = o.clone().addScaledVector(d, tW); viaggio(o.clone().addScaledVector(d, Math.max(0.4 * tW, tW - 3.6)), W); }
}
const puntatori = new Map();
let prec = null, tocco = null, ultimoTocco = null;
const centro = () => { const p = [...puntatori.values()]; return p.length < 2 ? null :
  { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; };
cv.addEventListener('contextmenu', (e) => e.preventDefault());
// volo col mouse (l'autore, 17/12 notte: «tra i tasti di navigazione metti anche quello che permetta a uno di spostarsi
// col mouse»): col tasto acceso si preme e si trascina nella direzione in cui si vuole andare (su = avanti, giu' =
// indietro, lati = di lato), tanto piu' veloci quanto piu' ci si allontana dal punto premuto; un filo di luce va dal
// punto premuto al puntatore; la rotella sale e scende; il tasto destro guarda. Vale anche per un dito.
const bMouse = document.getElementById('mouse'), scia = document.getElementById('scia'), sciaL = scia.querySelector('line'), sciaC = scia.querySelector('circle');
function guardaDi(dx, dy) {                                       // guardare: si afferra la stanza
  const k = 3.1 * (FOV0 * Math.PI / 180) / innerHeight, aY = dx * k, aP = dy * k;
  smettiGiro(); nav.yawT += aY; nav.pitchT = clampP(nav.pitchT + aP); if (nav.segui) segui(false);
  const ora = performance.now(), dtm = Math.max(8, ora - nav.tMossa) / 1000; nav.tMossa = ora;
  nav.wY = 0.6 * nav.wY + 0.4 * aY / dtm; nav.wP = 0.6 * nav.wP + 0.4 * aP / dtm;   // velocita' per l'inerzia
}
function volaDi(p, x, y) {
  const R = Math.min(innerWidth, innerHeight) * 0.2;
  let dx = x - p.ox, dy = y - p.oy; const L = Math.hypot(dx, dy), m = Math.min(1, L / R);
  const k = m < 0.06 ? 0 : Math.pow((m - 0.06) / 0.94, 1.3) / Math.max(L, 1e-6);
  nav.leva.x = dx * k; nav.leva.y = -dy * k; smettiGiro();
  scia.style.display = 'block'; sciaC.setAttribute('cx', p.ox); sciaC.setAttribute('cy', p.oy);
  sciaL.setAttribute('x1', p.ox); sciaL.setAttribute('y1', p.oy); sciaL.setAttribute('x2', x); sciaL.setAttribute('y2', y);
  sciaL.style.opacity = 0.25 + 0.75 * m;
}
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId); interrompi(); nav.quiete = 0;
  const p = { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, b: e.pointerType === 'mouse' ? e.button : 0, sh: e.shiftKey };
  p.vola = nav.mouseVolo && p.b === 0 && !p.sh && puntatori.size === 0;
  puntatori.set(e.pointerId, p); prec = centro();
  if (puntatori.size > 1) for (const q of puntatori.values()) if (q.vola) { q.vola = false; nav.leva.x = nav.leva.y = 0; scia.style.display = 'none'; }
  tocco = puntatori.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), mosso: 0 } : null;
});
cv.addEventListener('pointermove', (e) => {
  const p = puntatori.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; nav.quiete = 0;
  if (tocco) tocco.mosso += Math.abs(dx) + Math.abs(dy);
  if (puntatori.size === 1) {
    const sinistro = p.b === 0 && !p.sh;
    if (p.vola) volaDi(p, e.clientX, e.clientY);
    else if (sinistro || nav.mouseVolo) { if (tocco && tocco.mosso < 4) return; guardaDi(dx, dy); }   // un tocco fermo non sposta lo sguardo
    else scivola(dx, dy);                                         // tasto destro o centrale, o Maiuscolo
  } else {                                                        // due dita: spostarle insieme sposta, allargarle avanza
    const c = centro(); if (!c || !prec) { prec = c; return; }
    scivola(c.x - prec.x, c.y - prec.y); nav.spinta += (c.d - prec.d) * 0.035;
    nav.wY = nav.wP = 0; prec = c;
  }
});
// un tocco su un contatore lo isola; un secondo tocco li riporta tutti (sopra i contatori il puntatore diventa una mano)
const zonaA = (x, y) => zone.find((z) => x >= z.r[0] && x <= z.r[2] && y >= z.r[1] && y <= z.r[3]);
function toccaContatore(x, y) {
  const z = zonaA(x, y); if (!z) return false;
  isola = isola && isola.key === z.key ? null : { j: z.j, key: z.key }; return true;
}
cv.addEventListener('pointermove', (e) => { if (!puntatori.size && e.pointerType === 'mouse') cv.style.cursor = zonaA(e.clientX, e.clientY) ? 'pointer' : ''; });
const fine = (e) => {
  const p = puntatori.get(e.pointerId);
  if (p && p.vola) { nav.leva.x = nav.leva.y = 0; scia.style.display = 'none'; }
  puntatori.delete(e.pointerId); prec = centro();
  if (performance.now() - nav.tMossa > 70) nav.wY = nav.wP = 0;        // fermo prima di lasciare: nessuna inerzia
  const ora = performance.now();
  if (tocco && puntatori.size === 0 && e.type === 'pointerup' && tocco.mosso < 10 && ora - tocco.t < 350) {
    if (toccaContatore(e.clientX, e.clientY)) ultimoTocco = null;
    else if (ultimoTocco && ora - ultimoTocco.t < 420 && Math.hypot(e.clientX - ultimoTocco.x, e.clientY - ultimoTocco.y) < 32) {
      vaiA(e.clientX, e.clientY); ultimoTocco = null;
    } else ultimoTocco = { x: e.clientX, y: e.clientY, t: ora };
  }
  if (puntatori.size === 0) tocco = null;
};
cv.addEventListener('pointerup', fine); cv.addEventListener('pointercancel', fine);
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); interrompi(); nav.quiete = 0;
  const q = THREE.MathUtils.clamp(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, -240, 240);   // righe -> pixel
  if (nav.mouseVolo && !nav.giro) { smettiGiro(); nav.sposta.addScaledVector(SU, -q * 0.008); }  // col volo col mouse: sale e scende
  else nav.spinta += -q * 0.008;
}, { passive: false });
const testo = document.getElementById('testo');
const aperto = () => testo.classList.contains('aperto');
const AVANTI = ['KeyW', 'ArrowUp'], INDIETRO = ['KeyS', 'ArrowDown'], SINISTRA = ['KeyA', 'ArrowLeft'], DESTRA = ['KeyD', 'ArrowRight'],
      SALI = ['KeyE', 'KeyR', 'PageUp'], SCENDI = ['KeyQ', 'KeyF', 'PageDown'];
const TASTI_NAV = new Set([...AVANTI, ...INDIETRO, ...SINISTRA, ...DESTRA, ...SALI, ...SCENDI]);
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && aperto()) { leggi(false); return; }
  if (e.code === 'Escape' && isola) { isola = null; return; }
  if (aperto() || avvioEl.style.display !== 'none') return;
  if (e.code === 'Space') { e.preventDefault(); video.paused ? video.play() : video.pause(); return; }
  if (TASTI_NAV.has(e.code)) { e.preventDefault(); interrompi(); smettiGiro(); }
  nav.tasti.add(e.code);
});
addEventListener('keyup', (e) => nav.tasti.delete(e.code));
addEventListener('blur', () => nav.tasti.clear());
// la ghiera (volo) e la barra (quota): si trascina il pomo; la risposta e' morbida vicino al centro (zona morta 12%,
// poi potenza 1,4), piena al bordo
function leva(el, scrivi) {
  const pomo = el.querySelector('.pomo'), filo = el.querySelector('.filo'), soloY = el.id === 'quota';
  let id = null, c = null;
  const R = () => (soloY ? el.clientHeight * 0.38 : el.clientWidth * 0.345);
  const muovi = (e) => {
    let dx = soloY ? 0 : e.clientX - c.x, dy = e.clientY - c.y;
    const r = R(), L = Math.hypot(dx, dy); if (L > r) { dx *= r / L; dy *= r / L; }
    pomo.style.transform = `translate(${dx}px, ${dy}px)`;
    const vb = el.querySelector('svg').viewBox.baseVal, kx = vb.width / el.clientWidth, ky = vb.height / el.clientHeight;
    filo.setAttribute('x2', vb.width / 2 + dx * kx); filo.setAttribute('y2', vb.height / 2 + dy * ky);
    const m = Math.hypot(dx, dy) / r, k = m < 0.12 ? 0 : Math.pow((m - 0.12) / 0.88, 1.4) / m;
    scrivi(dx / r * k, -dy / r * k);
  };
  const via = (e) => {
    if (e.pointerId !== id) return; id = null; el.classList.remove('attiva'); pomo.style.transform = '';
    const vb = el.querySelector('svg').viewBox.baseVal; filo.setAttribute('x2', vb.width / 2); filo.setAttribute('y2', vb.height / 2); scrivi(0, 0);
  };
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); if (id !== null) return;
    interrompi(); smettiGiro(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) { /* vale lo stesso */ }
    const b = el.getBoundingClientRect(); c = { x: b.left + b.width / 2, y: b.top + b.height / 2 }; el.classList.add('attiva'); muovi(e);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) muovi(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, via);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
leva(document.getElementById('leva'), (x, y) => { nav.leva.x = x; nav.leva.y = y; });
leva(document.getElementById('quota'), (x, y) => { nav.quota = y; });
const modo = (id, f) => document.getElementById(id).addEventListener('click', (e) => { f(); e.currentTarget.blur(); });
modo('segui', () => { interrompi(); segui(!nav.segui); nav.seguiTolto = !nav.segui; });
modo('mouse', () => { nav.mouseVolo = !nav.mouseVolo; bMouse.classList.toggle('attivo', nav.mouseVolo); cv.classList.toggle('vola', nav.mouseVolo); });
modo('giro', () => { if (nav.giro) smettiGiro(); else avviaGiro(); });
modo('presente', alPresente); modo('dentro', dentro); modo('voltati', voltati); modo('centro', torna);
segui(true);
// i tasti si attenuano dopo 4 s senza gesti e tornano al primo movimento
const quieti = [document.getElementById('guida'), document.getElementById('tasti')];
let tGesto = performance.now();
const sveglia = () => { tGesto = performance.now(); for (const q of quieti) q.classList.remove('quieto'); };
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, sveglia, { passive: true });
setInterval(() => { if (performance.now() - tGesto > 4000 && !aperto()) for (const q of quieti) if (!q.querySelector('.richiama')) q.classList.add('quieto'); }, 500);
// «segui il film» riparte da solo (l'autore, 17/12 notte: «fai partire in automatico anche quello del segui filmato»):
// all'ingresso e' acceso; se un gesto lo ha spento (guardarsi intorno, il doppio clic), torna dopo 12 s senza gesti.
// Non torna se lo si e' spento col suo tasto, ne' durante il giro.
setInterval(() => {
  if (!nav.segui && !nav.seguiTolto && !nav.giro && !nav.volo && !puntatori.size && !nav.tasti.size && !aperto()
      && performance.now() - tGesto > 12000) segui(true);
}, 500);
// l'ombra di chi guarda (proposta di Codex accolta dall'autore, 17/12 notte: «farei in modo che lo spettatore abbia
// occasione di scoprire spontaneamente, voltandosi, la propria assenza ancora presente»). L'ombra cade sulla parete dalla
// parte opposta alla struttura, quasi sempre alle spalle di chi la guarda. Nessuna scritta: quando e' netta e alle
// spalle, e chi guarda sta fermo da cinque secondi, il tasto «voltati» respira piano tre volte; al piu' una volta al minuto.
// L'ombra si vede solo dove la parete e' illuminata (con la parete scura, all'ingresso cade quasi sempre sul nero: provato
// il 17/12 notte): il richiamo scatta solo quando cade su una delle immagini, di solito l'altra bobina, alle spalle.
const bVolt = document.getElementById('voltati'), _oD = new THREE.Vector3(), _oF = new THREE.Vector3(), _oW = new THREE.Vector3(), _oR = new THREE.Vector3();
let ultimoRichiamo = performance.now();
function suCopia(w, c, up, kx, ky, e) {                           // w dentro l'immagine di centro c (come copia() nello shader)
  const z = w.dot(c); if (z <= 0.05) return false;
  _oR.copy(c).cross(up); const sx = Math.abs(w.dot(_oR) / z / kx), sy = Math.abs(w.dot(up) / z / ky);
  return Math.pow(sx ** e + sy ** e, 1 / e) < (e === 4 ? 0.8 : 1.0);
}
function ombraAlleSpalle() {                                      // stessa geometria dello shader (ombra), al centro dell'ombra
  const sc = SF.uniforms.sC.value, oc = SF.uniforms.occhio.value, Uf = SF.uniforms;
  _oD.copy(oc).sub(sc); const dist = _oD.length(); if (dist < 0.9) return 0; _oD.multiplyScalar(1 / dist);
  const b = oc.dot(_oD), t = -b + Math.sqrt(Math.max(0, b * b - (oc.lengthSq() - SR * SR)));
  _oW.copy(oc).addScaledVector(_oD, t).normalize();
  const sulFilm = filmOn && (suCopia(_oW, Uf.cA.value, Uf.uA.value, KXI, KYI, 4) || suCopia(_oW, Uf.cB.value, Uf.uB.value, KXI, KYI, 4)
    || [['cC', 'uC'], ['cD', 'uD'], ['cE', 'uE'], ['cF', 'uF']].some(([c, u]) => suCopia(_oW, Uf[c].value, Uf[u].value, KXP, KYP, 6)));
  if (!sulFilm) return 0;
  const as_ = Math.asin(Math.min(0.6 / (dist + t), 0.99)), av = Math.asin(Math.min(0.55 / Math.max(t, 1e-3), 0.99));
  const forza = Math.min(1, (av * av) / (as_ * as_) * 1.6) * liscio(dist / 1.4);
  return avanti(nav.yaw, nav.pitch, _oF).dot(_oD) < -0.25 ? forza : 0;
}
bVolt.addEventListener('click', () => { bVolt.classList.remove('richiama'); ultimoRichiamo = performance.now(); });
setInterval(() => {
  const ora = performance.now();
  if (ora - ultimoRichiamo < 60000 || video.paused || aperto() || avvioEl.style.display !== 'none' || nav.giro || nav.volo || nav.quiete < 5) return;
  if (ombraAlleSpalle() < 0.6) return;
  ultimoRichiamo = ora; bVolt.classList.add('richiama'); document.getElementById('guida').classList.remove('quieto');
  setTimeout(() => bVolt.classList.remove('richiama'), 8000);
}, 500);
const premuto = (lista) => lista.some((k) => nav.tasti.has(k));
function vola(dt) {
  const ora = performance.now();
  if (nav.volo) {                                                 // volo: curva e sguardo interpolati
    const v = nav.volo, u = Math.min(1, (ora - v.t0) / v.dur), e = u * u * (3 - 2 * u);
    const g = 1 - Math.pow(1 - Math.min(1, u * 1.4), 3);          // lo sguardo arriva prima del corpo
    const a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
    nav.pos.set(a * v.P0.x + b * v.M.x + c * v.P1.x, a * v.P0.y + b * v.M.y + c * v.P1.y, a * v.P0.z + b * v.M.z + c * v.P1.z);
    nav.yaw = nav.yawT = v.Y0 + (v.Y1 - v.Y0) * g; nav.pitch = nav.pitchT = v.Pi0 + (v.Pi1 - v.Pi0) * g;
    if (u >= 1) { nav.volo = null; fermo(); }
    nav.quiete = 0;
  } else {
    const t = nav.tasti;
    // tastiera, ghiera e barra si sommano (la ghiera e la barra danno valori intermedi: si va piano o forte)
    const f = (premuto(AVANTI) ? 1 : 0) - (premuto(INDIETRO) ? 1 : 0) + nav.leva.y,
          l = (premuto(DESTRA) ? 1 : 0) - (premuto(SINISTRA) ? 1 : 0) + nav.leva.x,
          h = (premuto(SALI) ? 1 : 0) - (premuto(SCENDI) ? 1 : 0) + nav.quota;
    const muove = Math.abs(f) + Math.abs(l) + Math.abs(h) > 0.02;
    if (muove && nav.giro) smettiGiro();
    nav.tTenuto = muove ? nav.tTenuto + dt : 0;
    if (muove || puntatori.size || Math.abs(nav.spinta) > 1e-3) nav.quiete = 0; else nav.quiete += dt;
    const corsa = t.has('ShiftLeft') || t.has('ShiftRight') ? 2.5 : 1 + 1.5 * liscio((nav.tTenuto - 0.5) / 1.6);
    const fw = avanti(nav.yaw, nav.pitch, _f), rg = destra(nav.yaw, _r);
    _v.set(0, 0, 0).addScaledVector(fw, f).addScaledVector(rg, l).addScaledVector(SU, h);
    const mag = _v.length(); if (mag > 1) _v.multiplyScalar(1 / mag);
    _v.multiplyScalar(PASSO * corsa);
    if (dt > 0) { const tau = muove ? 0.16 : 0.3;                 // parte in ~0,3 s, plana ~0,6 s dopo il rilascio
      for (const c of ['x', 'y', 'z']) [nav.vel[c], nav.acc[c]] = molla(nav.vel[c], _v[c], nav.acc[c], tau, dt); }
    if (nav.giro) {                                               // giro: attorno alla struttura, guardandola
      const G = nav.giro; G.t += dt; G.ang += dt * 0.17;
      if (nav.spinta) { G.r = THREE.MathUtils.clamp(G.r - nav.spinta, 2.2, 8.2); nav.spinta = 0; }   // rotella: giro piu' stretto o largo
      nav.sposta.set(0, 0, 0);
      const T = _o.set(CENTRO.x + Math.sin(G.ang) * G.r, CENTRO.y + G.h + Math.sin(G.t * 0.23) * 1.2, CENTRO.z + Math.cos(G.ang) * G.r);
      tieniDentro(T, LIM - 0.3); nav.pos.lerp(T, 1 - Math.exp(-dt / 0.9));
      const d = _a.copy(CENTRO).sub(nav.pos).normalize();
      nav.yawT = nav.yaw + angolo(yawDi(d) - nav.yaw); nav.pitchT = pitchDi(d); nav.quiete = 0;
    } else {
      // vicino alla parete la componente verso di essa si smorza: si scivola lungo la sfera
      const r = _g.copy(nav.pos).sub(SCw), L = r.length();
      if (L > MORBIDO) { const nr = r.normalize(), vn = nav.vel.dot(nr);
        if (vn > 0) nav.vel.addScaledVector(nr, -vn * Math.min(1, (L - MORBIDO) / (LIM - MORBIDO))); }
      nav.pos.addScaledVector(nav.vel, dt);
      if (nav.spinta) {                                           // rotella e due dita: avanti/indietro, smorzato
        const q = nav.spinta * (1 - Math.exp(-dt * 8)); nav.pos.addScaledVector(fw, q); nav.spinta -= q;
        if (Math.abs(nav.spinta) < 1e-4) nav.spinta = 0;
      }
      if (nav.sposta.lengthSq() > 1e-10) { const q = 1 - Math.exp(-dt * 12); nav.pos.addScaledVector(nav.sposta, q); nav.sposta.multiplyScalar(1 - q); }
    }
    tieniDentro(nav.pos);
    // segui il film: il presente davanti (la copia piu' vicina allo sguardo, con isteresi), al piu' ~40 gradi al secondo
    if (nav.segui && filmOn && dt > 0) {
      const dA = _a.copy(cA).multiplyScalar(SR).add(SCw).sub(nav.pos).normalize(), dB = _b.copy(cB).multiplyScalar(SR).add(SCw).sub(nav.pos).normalize();
      const fT = avanti(nav.yawT, nav.pitchT, _s);
      if (nav.copia === 0 ? fT.dot(dB) > fT.dot(dA) + 0.25 : fT.dot(dA) > fT.dot(dB) + 0.25) nav.copia = 1 - nav.copia;
      const d = nav.copia ? dB : dA, k = 1 - Math.exp(-dt / 0.8);
      let gy = angolo(yawDi(d) - nav.yawT) * k, gp = (pitchDi(d) - nav.pitchT) * k;
      const arco = Math.hypot(gy * Math.cos(nav.pitchT), gp), cap = 0.7 * dt;
      if (arco > cap) { gy *= cap / arco; gp *= cap / arco; }
      nav.yawT += gy; nav.pitchT = clampP(nav.pitchT + gp);
    }
    // inerzia dello sguardo dopo il rilascio (o, se il puntatore resta fermo premuto, si azzera)
    if (puntatori.size === 0 && (nav.wY || nav.wP)) {
      const cap = 6.0; nav.wY = THREE.MathUtils.clamp(nav.wY, -cap, cap); nav.wP = THREE.MathUtils.clamp(nav.wP, -cap, cap);
      nav.yawT += nav.wY * dt; nav.pitchT = clampP(nav.pitchT + nav.wP * dt);
      if (Math.abs(nav.pitchT) >= PMAX) nav.wP = 0;
      const sm = Math.exp(-dt / 0.3); nav.wY *= sm; nav.wP *= sm;
      if (Math.abs(nav.wY) + Math.abs(nav.wP) < 2e-3) nav.wY = nav.wP = 0;
    } else if (puntatori.size === 1 && ora - nav.tMossa > 70) nav.wY = nav.wP = 0;
    if (dt > 0) { [nav.yaw, nav.vY] = molla(nav.yaw, nav.yawT, nav.vY, 0.06, dt); [nav.pitch, nav.vP] = molla(nav.pitch, nav.pitchT, nav.vP, 0.06, dt); }
  }
  // resa del volo: velocita' (anche dei voli e della rotella), inclinazione, campo visivo, galleggiamento da fermi
  if (dt > 0) {
    const vel = nav.pos.distanceTo(nav.prima) / dt; nav.vVolo += (vel - nav.vVolo) * (1 - Math.exp(-dt / 0.15));
    const lat = _g.copy(nav.pos).sub(nav.prima).dot(destra(nav.yaw, _r)) / dt;
    const rollT = THREE.MathUtils.clamp(-0.022 * lat + 0.045 * nav.vY * Math.min(1, nav.vVolo / 3), -0.075, 0.075);
    [nav.roll, nav.vR] = molla(nav.roll, rollT, nav.vR, 0.25, dt);
    const fovT = FOV0 + 10 * liscio((nav.vVolo - 2.5) / 7);
    [nav.fov, nav.vF] = molla(nav.fov, fovT, nav.vF, 0.3, dt);
    if (Math.abs(camera.fov - nav.fov) > 0.02) { camera.fov = nav.fov; camera.updateProjectionMatrix(); pxs.value = res.y * camera.projectionMatrix.elements[5] / 2; }
  }
  nav.prima.copy(nav.pos);
  const gal = liscio((nav.quiete - 1.2) / 2.5), s = ora / 1000;
  camera.position.copy(nav.pos);
  if (gal > 0) camera.position.add(_g.set(Math.sin(s * 0.698) * 0.06, Math.sin(s * 0.571 + 1.3) * 0.045, Math.cos(s * 0.483 + 0.4) * 0.06).multiplyScalar(gal));
  camera.rotation.set(nav.pitch, nav.yaw, nav.roll);
  occhio.set(-camera.position.x, camera.position.y, camera.position.z);
}

// ------------------------------------------------------------------ tasti: musica; film e frase; presentazione
const bMus = document.getElementById('musica'), bFilm = document.getElementById('film'), bLeggi = document.getElementById('leggi');
bMus.addEventListener('click', () => { video.muted = !video.muted; bMus.classList.toggle('spento', video.muted); bMus.blur(); });
bFilm.addEventListener('click', () => {
  filmOn = !filmOn; SF.uniforms.filmOn.value = filmOn ? 1 : 0; bFilm.classList.toggle('spento', !filmOn); bFilm.blur();
});
// la frase separata dal film (l'autore, 17/12 notte): accesa o spenta, e in alto o al centro dello schermo
const bFrase = document.getElementById('tasto-frase'), bFraseC = document.getElementById('tasto-centro');
bFrase.addEventListener('click', () => { fraseOn = !fraseOn; bFrase.classList.toggle('spento', !fraseOn); bFrase.blur(); sovra(true); });
bFraseC.addEventListener('click', () => { fraseCentro = !fraseCentro; bFraseC.classList.toggle('attivo', fraseCentro); bFraseC.blur(); sovra(true); });
// istruzioni d'ingresso (l'autore, 17/12 notte: «aggiorna anche le istruzioni all'inizio»): solo navigazione; le icone
// sono copiate dai tasti veri, cosi' la legenda resta uguale ai tasti
{
  const L = document.getElementById('legenda'), SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">';
  const colonna = (titolo) => { const c = document.createElement('div'); c.className = 'col'; c.innerHTML = `<h3>${titolo}</h3>`; L.appendChild(c); return c; };
  const voce = (c, svg, testo, cls) => {
    const i = document.createElement('span'); i.className = 'ic' + (cls ? ' ' + cls : ''); i.innerHTML = svg;
    const s = document.createElement('span'); s.textContent = testo; if (cls) s.className = cls; c.append(i, s);
  };
  const daTasto = (c, id, testo, cls) => { const b = document.getElementById(id); voce(c, b.querySelector('svg').outerHTML, testo || b.getAttribute('aria-label'), cls); };
  const v = colonna('volare, in basso a sinistra');
  voce(v, SVG + '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2" fill="currentColor" stroke="none"/></svg>', 'la ghiera: trascina il pomo per volare');
  voce(v, SVG + '<rect x="9" y="3" width="6" height="18" rx="3"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/></svg>', 'la barra: trascina per salire e scendere');
  const m = colonna('modi');
  daTasto(m, 'segui'); daTasto(m, 'giro'); daTasto(m, 'presente'); daTasto(m, 'dentro');
  daTasto(m, 'mouse', 'vola col mouse: trascina verso dove vuoi andare', 'mouse'); daTasto(m, 'voltati'); daTasto(m, 'centro');
  const d = colonna('in basso a destra');
  daTasto(d, 'musica'); daTasto(d, 'film'); daTasto(d, 'tasto-frase'); daTasto(d, 'tasto-centro'); daTasto(d, 'contatori'); daTasto(d, 'leggi');
  for (const t of ['musica, film e frase: spegnendoli li togli a te, non al modello', 'tocca un contatore per isolarlo', 'nella presentazione, le parole sottolineate ti portano nel punto di cui parlano']) {
    const s = document.createElement('span'); s.className = 'chiosa'; s.textContent = t; d.appendChild(s);
  }
}
// contatori in sovraimpressione (l'autore, 17/12: «un tasto che permetta anche di accendere o spegnere i contatori»)
const bCont = document.getElementById('contatori');
bCont.addEventListener('click', () => { contOn = !contOn; bCont.classList.toggle('spento', !contOn); bCont.blur(); sovra(true); });
let ritorno = null;                                               // il punto della lettura lasciato per una porta
function leggi(si) {
  testo.classList.toggle('aperto', si); testo.setAttribute('aria-hidden', si ? 'false' : 'true');
  if (si) { testo.scrollTop = ritorno ?? 0; ritorno = null; bLeggi.classList.remove('attivo'); nav.tasti.clear(); }
}
bLeggi.addEventListener('click', () => { leggi(!aperto()); bLeggi.blur(); });
document.getElementById('chiudi').addEventListener('click', () => leggi(false));
document.getElementById('leggiPrima')?.addEventListener('click', (e) => { e.preventDefault(); leggi(true); });
// il testo come seconda porta (proposta di Codex accolta dall'autore, 17/12 notte: «toccando "noi" si entra nella
// configurazione corrispondente; toccando "bassi" si raggiunge la fibra che ne disegna l'andamento. Tornando alla lettura
// si ritrova il punto lasciato»). Le parole sottolineate portano a un istante del film (data-f), a una vista (il presente,
// le immagini piccole, dentro la struttura), a un'asta o a un contatore isolato. La pagina si chiude; il tasto della
// presentazione resta acceso finche' non la si riapre, e riaprendola si torna al punto in cui si era.
const ASTA_DI = {}; for (const [i] of nomi) ASTA_DI[M.NOMI[ASTE[i * 4 + 3]]] = i;
function versoAsta(i) {                                           // di fianco all'asta, dal lato esterno della struttura
  smettiGiro(); segui(false);
  const A = new THREE.Vector3(-nodiData[8 * i], nodiData[8 * i + 1], nodiData[8 * i + 2]);
  const B = new THREE.Vector3(-nodiData[8 * i + 4], nodiData[8 * i + 5], nodiData[8 * i + 6]);
  const mid = A.clone().add(B).multiplyScalar(0.5), u = B.clone().sub(A).normalize(), fuori = mid.clone().sub(CENTRO);
  fuori.addScaledVector(u, -fuori.dot(u)); if (fuori.lengthSq() < 1e-4) fuori.copy(u).cross(SU); fuori.normalize();
  viaggio(mid.clone().addScaledVector(fuori, Math.max(2.2, 0.9 * A.distanceTo(B))).addScaledVector(SU, 0.3), mid);
}
function versoPiccole() {                                         // davanti alle due immagini piccole, abbastanza lontano da vederle insieme
  smettiGiro(); segui(false);
  const a = piccole[0].P, b = piccole[1].P, mid = a.clone().add(b);
  if (mid.lengthSq() < 1e-6) mid.copy(a); mid.normalize();
  // distanza dalla parete: 8 quando quasi si coprono (al «noi»), fino a 15, oltre il centro, quando sono lontane (al «solo»)
  const D = THREE.MathUtils.clamp(8 + 12 * a.angleTo(b), 8, 15);
  viaggio(SCw.clone().addScaledVector(mid, SR - D), SCw.clone().addScaledVector(mid, SR));
}
function dopoSalto(fn) {                                          // le immagini si spostano al fotogramma nuovo, poi si vola
  let fatto = false; const via = () => { if (fatto) return; fatto = true; requestAnimationFrame(() => requestAnimationFrame(fn)); };
  video.addEventListener('seeked', via, { once: true }); setTimeout(via, 700);
}
function porta(el) {
  const d = el.dataset; ritorno = testo.scrollTop; leggi(false); bLeggi.classList.add('attivo');
  tGesto = performance.now() + 18000;                            // si resta dove porta la parola: «segui» riparte dopo 30 s, non 12
  const azione = () => {
    if (d.cont) { if (!contOn) bCont.click(); isola = { j: LAY[0].blocchi.some((q) => q[0] === d.cont) ? 0 : 1, key: d.cont }; }
    if (d.vista === 'presente') alPresente(); else if (d.vista === 'piccole') versoPiccole(); else if (d.vista === 'dentro') dentro();
    if (d.asta && ASTA_DI[d.asta] != null) versoAsta(ASTA_DI[d.asta]);
  };
  // l'istante indicato dura poco (il «noi» un secondo): il film resta fermo li' finche' non si e' arrivati, poi riparte
  if (d.f != null) { video.pause(); vai(+d.f); dopoSalto(() => { azione(); arrivato(() => video.play()); }); } else azione();
}
function arrivato(fn) {
  const t0 = performance.now(), id = setInterval(() => {
    if (!nav.volo || performance.now() - t0 > 3000) { clearInterval(id); setTimeout(fn, 350); }
  }, 100);
}
testo.addEventListener('click', (e) => { const el = e.target.closest('.porta'); if (el) { e.preventDefault(); porta(el); } });
testo.addEventListener('keydown', (e) => {
  const el = e.target.closest && e.target.closest('.porta');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); porta(el); }
});

// ------------------------------------------------------------------ tempo, avvio, ciclo
let mediaT = 0, ultimoRVFC = -1e9, copiato = -1;
if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) {
  const cb = (now, md) => { mediaT = md.mediaTime; ultimoRVFC = performance.now(); video.requestVideoFrameCallback(cb); };
  video.requestVideoFrameCallback(cb);
}
const tempo = () => (video.paused || performance.now() - ultimoRVFC < 250 ? (video.paused ? video.currentTime : mediaT) : video.currentTime);
const indice = () => Math.min(NF - 1, Math.max(0, Math.floor(tempo() * FPS + 1e-3)));
const avvioEl = document.getElementById('avvio'), entra = document.getElementById('entra');
let memoTex = null, videoPronto = video.readyState >= 3;
const forsePronto = () => { if (memoTex && videoPronto) { dice(''); entra.disabled = false; } else if (memoTex) dice('caricamento del film'); };
if (!videoPronto) video.addEventListener('canplay', () => { videoPronto = true; forsePronto(); }, { once: true });
memoria().then((t) => { memoTex = t; UF.memo.value = t; console.log('riscalda', JSON.stringify(riscalda(0))); forsePronto(); });
entra.addEventListener('click', () => {
  avvioEl.style.opacity = '0'; setTimeout(() => { avvioEl.style.display = 'none'; }, 1200);
  document.body.classList.add('dentro');
  video.play();
});

function misura() {
  const dpr = renderer.getPixelRatio();
  renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  hud.width = frase.width = Math.round(innerWidth * dpr); hud.height = frase.height = Math.round(innerHeight * dpr); frN = -2;
  res.set(innerWidth * dpr, innerHeight * dpr);
  pxs.value = res.y * camera.projectionMatrix.elements[5] / 2;
}
addEventListener('resize', misura); misura();

// qualita': se la scena e' lenta si abbassa la risoluzione e si cattura la luce meno spesso
let tPrec = performance.now(), quadri = 0, tMis = performance.now(), passoCubo = 2, ultimaCattura = -1;
const prestazioni = { fps: 0 };
function qualita(ora) {
  quadri++;
  if (ora - tMis < 2500) return;
  prestazioni.fps = quadri * 1000 / (ora - tMis); const n = quadri; quadri = 0; tMis = ora;
  // si misura solo a pagina visibile e in movimento (una scheda nascosta rallenta i quadri senza che la scena sia lenta)
  if (document.visibilityState !== 'visible' || n < 20 || video.paused) return;
  if (avvioEl.style.display === 'none' && prestazioni.fps < 38 && renderer.getPixelRatio() > 1) {
    maxDpr = Math.max(1, renderer.getPixelRatio() - 0.25); renderer.setPixelRatio(maxDpr); misura();
  } else if (prestazioni.fps < 30) passoCubo = 4;
}
let fotogrammi = 0;
renderer.setAnimationLoop(() => {
  const ora = performance.now(), dt = Math.min(0.1, (ora - tPrec) / 1000); tPrec = ora;
  qualita(ora);
  vola(dt);
  camOff.set(-camera.position.x, camera.position.y, camera.position.z);
  const n = indice();
  aggiorna(n);
  const tm = tempo();
  colpi(tm, ora);
  const lampo = scossaOra(ora);                                  // la scarica: la parete appena, la luce un po' di piu'
  SF.uniforms.luce.value = 0.85 * (1 + 0.1 * lampo); bloom.strength = 0.6 + 0.3 * lampo;
  fisica(dt);
  dtPiega = dt; dopoFisica(); dtPiega = 0;
  // il tempo del film avanza a 25 quadri al secondo; il moto delle immagini sulla parete segue un tempo continuo
  // (ultimo quadro + tempo trascorso, al piu' 80 ms), cosi' non procede a scatti di 40 ms sullo schermo a 60 Hz
  const tL = !video.paused && ora - ultimoRVFC < 250 ? mediaT + Math.min((ora - ultimoRVFC) / 1000 * video.playbackRate, 0.08) : tm;
  presente(Math.min(tL, TFILM - 1e-3), n); for (const o of piccole) volgi(o, dt); sdoppia();
  fosforo(dt, n);
  if (video.readyState >= 2 && tm !== copiato) { copia(); copiato = tm; }
  if (fotogrammi++ % passoCubo === 0 || ultimaCattura < 0) { cattura(); ultimaCattura = ora; }
  composer.render();
  sovra();
});
// per le prove: istantanea della vista (scena + sovraimpressione) salvata dal server locale in _catture/
async function foto(nome) {
  vola(0); camOff.set(-camera.position.x, camera.position.y, camera.position.z);
  presente(Math.min(video.currentTime, TFILM - 1e-3), indice()); for (const o of piccole) volgi(o, 0); sdoppia(); legaFos();
  fisica(0); dopoFisica(); cattura(); composer.render(); sovra(true);
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const x = c.getContext('2d'); x.drawImage(cv, 0, 0); x.globalCompositeOperation = 'screen'; x.drawImage(hud, 0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over'; x.drawImage(frase, 0, 0, c.width, c.height);
  const b = await new Promise((r) => c.toBlob(r, 'image/png'));
  return (await fetch('__cattura/' + nome, { method: 'POST', body: b })).status;
}
const vai = (n) => { video.currentTime = (n + 0.5) / FPS; };
window.__opera = { scene, mondo, sfera, cuboRT, fisica, dopoFisica, vola, nodiData, video, camera, nav, guarda, aggiorna, indice, foto, off, vai, SF, M, bloom, composer, sovra, copia, renderer,
                   prestazioni, CORPO, U, fVivo, fBase, cattura, leggi, entra, riscalda, fosforo, deposita, presente, pres, FOS, UF, legaFos,
                   piccole, VISTE, tempoVista, atl, COLPI, SCOSSA, scossa, scossaOra, colpi, scaricaU, presa, piega, coppie };
