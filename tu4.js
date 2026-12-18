// Tu · il fuori (18/12/2026). Pubblicato il 18/12 col si' dell'autore («aggiusta i testi e pubblica»); app.js non e' toccato.
//
// L'ipersfera S3 e' lo spazio della relazione fra le due bobine: Q = -qA^-1 qB, fotogramma per fotogramma, per i 6 giri
// del ciclo (iper_dati.json, da BOZZETTI/iper_dati.py, a partire dalle due copie del presente sulla parete). Carta
// stereografica dal polo Q = +1, con il centro e il raggio della stanza del sito:
//   «noi» (Q = -1, le due bobine coincidono)  -> il centro della stanza, dove sta la struttura;
//   il bivio (Re Q = 0, mezzo giro fra le bobine) -> la parete;
//   il «solo» (Q = +1, coincidono un giro dopo) -> l'infinito.
// La stanza e' la meta' buia (Re Q < 0); fuori, la meta' di luce. Coordinate della carta: Y = (Qx, Qz, Qy, Qw).
// Strati: il sito disegna come sempre (nero, struttura, film); sotto, la tela #luce disegna la luce dell'ipersfera, in
// controluce: lo sfondo e' luce che arriva da lontano, la meta' buia la assorbe lungo ogni raggio (con la metrica di S3),
// e ogni cosa nella luce e' una pellicola che filtra (moltiplicazione). Il sito si compone sopra in «screen».
import * as THREE from 'three';

const O = await new Promise((r) => { const f = () => (window.__opera && window.__opera.composer ? r(window.__opera) : setTimeout(f, 40)); f(); });
const { scene, camera, renderer, composer, nav, video } = O;
const SCw = O.sfera.position.clone(), SR = O.sfera.scale.x;
const NF = 1750, FPS = 25, L_PAGINA = 2;
const R0c = [1, 0.65, 0.71], B0c = [0.62, 0.71, 1];                  // il rosso e il blu del film (come i contatori)
const liscio = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const angolo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const TU4 = { pronto: false };
window.__tu4 = TU4;

// ------------------------------------------------------------------ dati
const [D, SEZJ, CTJ, CTB] = await Promise.all([
  fetch('iper_dati.json').then((r) => r.json()), fetch('fuori_sezioni.json').then((r) => r.json()),
  fetch('contatori.json').then((r) => r.json()), fetch('contatori.bin').then((r) => r.arrayBuffer())]);
const NQ = D.Q.length, PQ = D.passo, INIZIO = D.inizio, NTOT = NQ * PQ;       // 6 giri di 1750 fotogrammi
const leggiC = (k) => { const d = CTJ.indice[k]; return new Float32Array(CTB, d.offset, d.shape.reduce((a, b) => a * b, 1)); };
const CM = leggiC('m');                                                 // rosso/blu del film, fotogramma per fotogramma
const inchiostro = (f) => {                                             // il colore del film come filtro nella luce
  const m = Math.min(1, Math.max(0, CM[((f % NF) + NF) % NF]));
  return [0, 1, 2].map((i) => Math.max(0, 1 - (1 - (m * R0c[i] + (1 - m) * B0c[i])) * 2.3));
};
function qRel(n, out) {                                                 // Q all'indice di relazione n (fotogrammi dal «noi»)
  const u = ((((n % NTOT) + NTOT) % NTOT) / PQ), i = Math.floor(u) % NQ, t = u - Math.floor(u), a = D.Q[i], b = D.Q[(i + 1) % NQ];
  const w = a[0] + (b[0] - a[0]) * t, x = a[1] + (b[1] - a[1]) * t, y = a[2] + (b[2] - a[2]) * t, z = a[3] + (b[3] - a[3]) * t, l = Math.hypot(w, x, y, z);
  out[0] = x / l; out[1] = y / l; out[2] = z / l; out[3] = w / l; return out;   // (i, j, k, reale)
}
const fotoDi = (n) => ((Math.round(INIZIO + n) % NF) + NF) % NF;          // fotogramma del film all'indice n
const cellaDi = (n) => Math.floor(fotoDi(n) / 5);                       // posto nell'atlante dei fermi (25 x 14)
const aY = (X) => [X[0], X[2], X[1], X[3]];                             // relazione -> carta
const perK = (X) => [X[1], -X[0], X[3], -X[2]];                         // X * k (giro proprio, fibra di Hopf)
// le venti frasi del film (VERIFICA/montaggio.json, esposizioni): un anello per frase, al suo centro
const FRASI = [[4, 58], [63, 151], [157, 235], [243, 323], [324, 417], [422, 505], [515, 591], [594, 692], [693, 753], [775, 857],
  [861, 930], [934, 1039], [1043, 1113], [1113, 1197], [1203, 1284], [1284, 1363], [1368, 1469], [1470, 1536], [1541, 1609], [1610, 1723]];

// centro della struttura, lo stesso di app.js (media delle estremita' delle aste su tutto il film, da dati.bin, «nodi»
// 1750 x 126 x 3), calcolato una volta il 18/12 per non ricaricare 18 MB
const CENTRO = new THREE.Vector3(-0.1826530411515917, -0.4283603417788649, -1.7834057603359224);

// ------------------------------------------------------------------ geometria di S3
const IM = new THREE.Matrix4(), EW4 = new THREE.Vector4(0, 0, 0, 1);
function piano(a, b, th, out) {                                         // rotazione di th nel piano (a, b): a -> cos a + sin b
  const s = Math.sin(th), c1 = Math.cos(th) - 1, A = [a.x, a.y, a.z, a.w], B = [b.x, b.y, b.z, b.w], e = new Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) e[i * 4 + j] = (i === j ? 1 : 0) + s * (B[i] * A[j] - A[i] * B[j]) + c1 * (A[i] * A[j] + B[i] * B[j]);
  return out.set(...e);
}
const _y = new THREE.Vector4();
function suCarta(Y, out) {                                              // punto (coordinate della carta) -> scena, con la rotazione IM
  _y.set(Y[0], Y[1], Y[2], Y[3]).applyMatrix4(IM);
  const d = Math.max(1 - _y.w, 1e-4); out.set(_y.x / d, _y.y / d, _y.z / d).multiplyScalar(SR).add(SCw); return 1 - _y.w;
}
function suS3(p, out) {                                                 // scena -> punto della carta vista (dopo IM)
  const x = (p.x - SCw.x) / SR, y = (p.y - SCw.y) / SR, z = (p.z - SCw.z) / SR, r2 = x * x + y * y + z * z;
  return out.set(2 * x / (r2 + 1), 2 * y / (r2 + 1), 2 * z / (r2 + 1), (r2 - 1) / (r2 + 1));
}
const _Mt = new THREE.Matrix4(), _e4 = new THREE.Vector4();
function quotaOcchio() {                                                // w originale di chi guarda (< 0: nella stanza)
  suS3(camera.position, _e4); _Mt.copy(IM).transpose(); _e4.applyMatrix4(_Mt); return _e4.w;
}

// ------------------------------------------------------------------ lo strato di luce
const cvL = document.getElementById('luce');
const RL = new THREE.WebGLRenderer({ canvas: cvL, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
RL.outputColorSpace = THREE.LinearSRGBColorSpace; RL.setClearColor(0x000000, 1); RL.autoClear = true;
const SL = new THREE.Scene();
// la luce di fuori non e' bianca: e' la carta delle tavole anatomiche di Leonardo (l'autore, 18/12: «tra un disegno
// anatomico schematico e una tavola di Leonardo... voglio questo salto»). Il film non da' un colore suo: i suoi chiari
// sono grigi neutri (77 fotogrammi su 90). Sull'avorio il blu del film resta inchiostro, il rosso diventa sanguigna.
const LUCE = new THREE.Vector3(0.93, 0.888, 0.812);
const U = {
  uIM: { value: IM }, uN: { value: new THREE.Vector4(0, 0, 0, 1) }, uC: { value: SCw }, uR: { value: SR },
  uT: { value: 0 }, uNT: { value: NTOT }, uPx: { value: 1 / 800 }, uLontano: { value: 7 * SR }, uOra: { value: 0 },
  // uLuce e' una copia: a ogni quadro vi si scrive LUCE per il colpo (prima era LUCE stessa e cresceva senza fine)
  uG: { value: 0 }, uKappa: { value: 3.0 }, uOnda: { value: new THREE.Vector2(0, 0) }, uVera: { value: 0 }, uAlfa: { value: 2.0 }, uLuce: { value: LUCE.clone() },
  uCam: { value: new THREE.Vector3() }, uInvPV: { value: new THREE.Matrix4() }, uDentro: { value: 1 }, uScossa: { value: 0 }, uProf: { value: new THREE.Vector2(10, 60) },
};
const GLC = /* glsl */`
uniform mat4 uIM; uniform vec3 uC; uniform float uR;
vec4 qm(vec4 a, vec4 b){ return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
vec4 aY(vec4 X){ return vec4(X.x, X.z, X.y, X.w); }
vec3 carta(vec4 Y, out float den){ den = 1.0 - Y.w; vec3 v = Y.xyz / max(den, 2e-4); float l = length(v); if (l > 300.0) v *= 300.0 / l; return uC + uR * v; }
`;
const MOLT = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor };
const SOMMA = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };
const mio = (m) => { m.userData.tu4 = true; return m; };

// lo sfondo: la luce che arriva da lontano, assorbita dalla meta' buia lungo il raggio (metrica di S3: ds = 2/(1+|p|^2) dl)
const sfondo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mio(new THREE.ShaderMaterial({
  uniforms: U, depthWrite: false, depthTest: false,
  vertexShader: `varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`varying vec2 vN; uniform vec3 uCam, uC, uLuce; uniform vec4 uN; uniform float uKappa, uR, uVera, uAlfa, uG; uniform mat4 uInvPV;
    float G(float t, float b, float s){ return 2.0 / s * atan((t + b) / s); }
    float tratto(float t0, float t1, float b, float s){ return t1 <= t0 ? 0.0 : G(t1, b, s) - G(t0, b, s); }
    // con poca luce l'occhio non vede i colori (vedono i bastoncelli, ciechi al colore, un poco piu' sensibili al
    // blu-verde): la luce che arriva attraverso il buio perde il colore della carta man mano che si attenua, e del
    // tutto quando l'occhio si e' adattato al buio (ad). Prima, a meta' rotazione, la luce racchiusa nella stanza era
    // una palla ocra: la carta calda, vista da un occhio adattato al buio come fosse giorno
    vec3 scotopica(vec3 v, float ad){ float y = dot(v, vec3(0.299, 0.587, 0.114));
      return mix(vec3(y) * mix(vec3(1.0), vec3(0.95, 0.985, 1.04), ad), v, smoothstep(0.1, 0.62, y) * (1.0 - ad)); }
    // lunghezza (metrica di S3) dei tratti bui (Q(t) < 0) del raggio fra 0 e T1
    float buio(float A, float B, float C, float b, float s, float T1){
      float L = 0.0;
      if (abs(A) < 1e-5) {
        if (abs(B) < 1e-9) L = C < 0.0 ? tratto(0.0, T1, b, s) : 0.0;
        else { float r = clamp(-C / B, 0.0, T1); L = B > 0.0 ? tratto(0.0, r, b, s) : tratto(r, T1, b, s); }
      } else {
        float disc = B * B - 4.0 * A * C;
        if (disc <= 0.0) L = A < 0.0 ? tratto(0.0, T1, b, s) : 0.0;
        else {
          float q = sqrt(disc), r1 = (-B - q) / (2.0 * A), r2 = (-B + q) / (2.0 * A), lo = min(r1, r2), hi = max(r1, r2);
          L = A > 0.0 ? tratto(clamp(lo, 0.0, T1), clamp(hi, 0.0, T1), b, s)
                      : tratto(0.0, clamp(lo, 0.0, T1), b, s) + tratto(clamp(hi, 0.0, T1), T1, b, s);
        }
      }
      return L;
    }
    void main(){
      vec4 w = uInvPV * vec4(vN, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w - uCam);
      vec3 a = (uCam - uC) / uR;
      float b = dot(a, d), s = sqrt(max(1.0 + dot(a, a) - b * b, 1e-6));
      float A = uN.w, B = 2.0 * (uN.w * b + dot(uN.xyz, d)), C = uN.w * (dot(a, a) - 1.0) + 2.0 * dot(uN.xyz, a);
      // il buio assorbe appena prima il blu: il bordo della stanza e' una velatura calda, il cuore e' nero (inchiostro).
      // Piu' forte di cosi' la luce raccolta nella stanza, a meta' rotazione, diventa una palla arancione: senza fonte
      float INF = 1e6, L = 0.0; vec3 tinta = vec3(0.96, 1.0, 1.05);
      if (uVera > 0.5 && C > 0.0) {                  // occhio al centro della carta, nella luce: prima luce, poi buio
        float tp = INF;
        if (abs(A) < 1e-5) { if (B < 0.0) tp = -C / B; }
        else { float q = sqrt(max(B * B - 4.0 * A * C, 0.0)), r1 = (-B - q) / (2.0 * A), r2 = (-B + q) / (2.0 * A);
               float lo = min(r1, r2), hi = max(r1, r2); tp = lo > 0.0 ? lo : (hi > 0.0 ? hi : INF); }
        float sw = 2.0 * atan(tp), e = exp(-uAlfa * sw);
        gl_FragColor = vec4(scotopica(uLuce * (e * exp(-uKappa * 3.14159 * tinta) + (1.0 - e)), 0.0) * uG, 1.0); return;
      }
      // La luce viene dal «solo». Lungo il raggio (un cerchio di S3) la quota w e' una sinusoide nell'angolo psi del
      // cerchio: w = al + R cos(psi - pm), psi da 2 atan(b/s) (l'occhio) a pi (l'infinito della carta). Il raggio porta
      // la luce del suo punto piu' vicino al «solo» (w massima), smorzata dal buio che sta fra l'occhio e quel punto.
      // Quando il «solo» e' all'infinito della carta (sempre, salvo la rotazione) e' esattamente il modello di prima: la
      // luce da lontano, assorbita dalla meta' buia. Ruotando, il «solo» entra nella carta: la luce si raccoglie attorno
      // a lui e, con la stanza attorno all'occhio, il fuori diventa una sfera che splende nel buio.
      float K = A * b * b - B * b + C, s2 = s * s;
      float al = (A * s2 + K) / (2.0 * s2), be = (K - A * s2) / (2.0 * s2), ga = (B - 2.0 * A * b) / (2.0 * s);
      float R = sqrt(be * be + ga * ga), pm = atan(ga, be + 1e-12), p0 = 2.0 * atan(b / s), PI = 3.14159265;
      float pt = pm < p0 ? pm + 6.2831853 : pm;
      float ps = pt <= PI ? pt : (cos(p0 - pm) > cos(PI - pm) ? p0 : PI);
      float wmax = al + R * cos(ps - pm), tst = ps >= PI - 1e-4 ? INF : max(s * tan(0.5 * ps) - b, 0.0);
      L = buio(A, B, C, b, s, tst);
      float glow = smoothstep(-0.15, 0.6, wmax);
      // l'occhio nel buio profondo si adatta: la luce lontana gli appare piu' forte (nel passaggio non succede: li'
      // l'occhio non scende sotto -0,22 con la luce accesa)
      float wOcchio = C / (1.0 + dot(a, a)), ex = mix(14.0, 1.0, smoothstep(-0.6, -0.2, wOcchio));
      gl_FragColor = vec4(scotopica(uLuce * min(vec3(1.0), glow * ex * exp(-uKappa * L * tinta)), smoothstep(1.5, 8.0, ex)) * uG, 1.0);
    }`,
})));
sfondo.frustumCulled = false; sfondo.renderOrder = -10; SL.add(sfondo);

// ------------------------------------------------------------------ atlante dei fermi (un fermo ogni 5 fotogrammi)
const atl = new THREE.TextureLoader().load('fermi_hd.jpg', () => preparaTutto());   // subito sulla scheda: niente scatto dopo
atl.generateMipmaps = true; atl.minFilter = THREE.LinearMipmapLinearFilter; atl.anisotropy = 8; atl.colorSpace = THREE.NoColorSpace;
const U_ATL = { uAtl: { value: atl } };

// ------------------------------------------------------------------ gli anelli: uno per frase, di film, tondi che ruotano
// Anello = fibra di Hopf del giro proprio: Q * e^{k t}. Lungo l'anello la stessa immagine gira su se stessa due volte
// (720 gradi): e' la doppia torsione che l'anello e'. Visibili secondo l'eta' (tau: quasi un giro intero).
const VS_ANELLO = /* glsl */`${GLC}
attribute vec2 st; attribute vec4 aQ; attribute float aF, aT;
uniform float uT, uNT, uW, uTau, uPx;
varying vec2 vUv; varying float vA, vF, vDen, vVicino; varying vec3 vPos;
void main(){
  float age = mod(uT - aT + uNT, uNT); vA = exp(-age / uTau);
  float th = 6.2831853 * st.x;
  vec4 p = qm(aQ, vec4(0.0, 0.0, sin(th), cos(th)));
  vec4 W = qm(p, vec4(1.0, 0.0, 0.0, 0.0));
  float a = uW * st.y;
  vec4 Y = uIM * aY(cos(a) * p + sin(a) * W); float den; vec3 x = carta(Y, den);
  vDen = den; vUv = st; vF = aF; vPos = x;
  // a un passo dall'occhio si scansano; e quando sullo schermo sarebbero troppo grandi (il fermo si sgranerebbe)
  float dd = max(distance(x, cameraPosition), 1e-3); vec3 qq = (x - uC) / uR;
  float px = uW * uR * (1.0 + dot(qq, qq)) * 0.5 * projectionMatrix[1][1] / (dd * uPx);
  vVicino = smoothstep(0.05 * uR, 0.32 * uR, dd) * (1.0 - smoothstep(110.0, 260.0, px));
  gl_Position = projectionMatrix * viewMatrix * vec4(x, 1.0);
}`;
// con l'eta' i tondi si stringono (non sbiadiscono): restano fermi di film nitidi, sempre piu' piccoli
// Il negativo: dove il film e' luce, nella luce di fuori e' inchiostro, nel colore di quella luce; il nero del film e' la
// carta. Le stesse immagini, rovesciate dal passaggio della parete (scelta di resa, dichiarata).
// Stampa a tratto: il tono del fotogramma entra solo in parte (un campo luminoso uniforme non diventa un disco grigio
// pieno), i contorni (luminanza meno la media dei vicini) entrano pieni: le immagini restano disegni leggibili. Lontano,
// con la mipmap, i contorni si spengono da soli e resta un'ombra leggera.
const NEGATIVO = /* glsl */`float lumN(vec3 c){ return dot(c, vec3(0.3, 0.55, 0.15)); }
vec3 negativo(sampler2D at, vec2 a, vec3 img){
  vec2 d = vec2(1.6 / 6400.0, 1.6 / 2520.0); float L = lumN(img);
  float Lm = 0.25 * (lumN(texture2D(at, a + vec2(d.x, 0.0)).rgb) + lumN(texture2D(at, a - vec2(d.x, 0.0)).rgb)
                   + lumN(texture2D(at, a + vec2(0.0, d.y)).rgb) + lumN(texture2D(at, a - vec2(0.0, d.y)).rgb));
  float tono = clamp(pow(L, 0.72) * 1.9, 0.0, 1.0), tratto = clamp(abs(L - Lm) * 9.0, 0.0, 1.0);
  float mx = max(img.r, max(img.g, img.b)); vec3 cn = img / max(mx, 0.03);
  // il colore del film resta colore: dove il fotogramma e' acromatico l'inchiostro e' grafite (com'e' il film), dove e'
  // rosso o blu l'inchiostro e' quel rosso o quel blu, rafforzato perche' su carta la luce colorata si sbiadisce
  float cr = smoothstep(0.05, 0.28, 1.0 - min(cn.r, min(cn.g, cn.b))) * step(0.06, mx);
  float lc = dot(cn, vec3(0.3333)); vec3 viva = clamp(vec3(lc) + (cn - vec3(lc)) * 3.2, 0.0, 1.0);
  vec3 ink = mix(vec3(0.25, 0.22, 0.19), viva * 0.72, cr);          // la grafite, sulla carta calda, e' bistro
  // il tono pesa piu' dei contorni: il fotogramma si stampa come immagine (si riconosce), non come puntinato di bordi
  return mix(vec3(1.0), ink, clamp((0.62 + 0.25 * cr) * tono + 0.5 * tratto, 0.0, 0.94));
}`;
const FS_ANELLO = /* glsl */`uniform sampler2D uAtl; uniform vec3 uC; uniform float uR, uLontano, uDens;
varying vec2 vUv; varying float vA, vF, vDen, vVicino; varying vec3 vPos;
${NEGATIVO}
void main(){
  if (vA < 0.2 || vDen < 0.003 || vVicino < 0.01) discard;
  float s = vUv.x * 42.0; float c = floor(s); vec2 q = vec2(fract(s) - 0.5, vUv.y * 0.5);
  float sA = 0.28 + 0.72 * vA;
  float r = length(q) * 2.0 / sA; float m = 1.0 - smoothstep(0.84, 0.98, r); if (m <= 0.0) discard;
  float ang = 12.5663706 * (c + 0.5) / 42.0, cs = cos(ang), sn = sin(ang);
  q = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y);
  q /= sA; vec2 t = clamp(vec2(0.5 + q.x * 0.701, 0.5 + q.y), 0.004, 0.996);
  float col = mod(vF, 25.0), row = floor(vF / 25.0);
  vec2 at = vec2((col + t.x) / 25.0, 1.0 - (row + 1.0 - t.y) / 14.0);
  vec3 img = texture2D(uAtl, at).rgb;
  vec3 T = negativo(uAtl, at, img) * 0.965;                      // nella luce il film si stampa in negativo
  float orlo = smoothstep(0.86, 0.94, r) * (1.0 - smoothstep(0.95, 0.99, r));
  T = mix(T, vec3(0.42, 0.37, 0.32), 0.4 * orlo);                // l'orlo del tondo: un filo, non una bolla
  vec3 nn = normalize(cross(dFdx(vPos), dFdy(vPos))), vv = normalize(cameraPosition - vPos);
  float k = (0.62 + 0.38 * vA) * m * vVicino * smoothstep(0.1, 0.32, abs(dot(nn, vv))) * exp(-max(length(vPos - uC) - 2.0 * uR, 0.0) / uLontano) * uDens;
  gl_FragColor = vec4(mix(vec3(1.0), T, clamp(k, 0.0, 1.0)), 1.0);
}`;
function nastro(SEG) {
  const g = new THREE.InstancedBufferGeometry(), st = new Float32Array((SEG + 1) * 4), idx = [];
  for (let i = 0; i <= SEG; i++) for (let j = 0; j < 2; j++) { st[(i * 2 + j) * 2] = i / SEG; st[(i * 2 + j) * 2 + 1] = j ? 1 : -1; }
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('st', new THREE.BufferAttribute(st, 2)); g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3));
  return g;
}
const matAnello = (extra) => mio(new THREE.ShaderMaterial({ uniforms: { ...U, ...U_ATL, uW: { value: 0.075 }, uTau: { value: 1100 }, uDens: { value: 1.0 }, ...extra },
  vertexShader: VS_ANELLO, fragmentShader: FS_ANELLO, side: THREE.DoubleSide, ...MOLT }));
const NASCITE = [];
for (let L = 0; L <= 6; L++) for (const [a, b] of FRASI) { const n = L * NF + Math.round((a + b) / 2) - INIZIO; if (n >= 0 && n < NTOT) NASCITE.push(n); }
const gA = nastro(1400), nA = NASCITE.length, aQ = new Float32Array(nA * 4), aF = new Float32Array(nA), aT = new Float32Array(nA), _q = [0, 0, 0, 0];
NASCITE.forEach((n, i) => { aQ.set(qRel(n, _q), i * 4); aF[i] = cellaDi(n); aT[i] = n; });
gA.setAttribute('aQ', new THREE.InstancedBufferAttribute(aQ, 4)); gA.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 1));
gA.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 1)); gA.instanceCount = nA;
const anelli = new THREE.Mesh(gA, matAnello()); anelli.frustumCulled = false; anelli.renderOrder = 4; SL.add(anelli);
// l'anello vivo: la relazione in questo istante, con il fermo di adesso
const gV = nastro(1400), vQ = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), vF = new THREE.InstancedBufferAttribute(new Float32Array(1), 1),
  vT = new THREE.InstancedBufferAttribute(new Float32Array(1), 1);
gV.setAttribute('aQ', vQ); gV.setAttribute('aF', vF); gV.setAttribute('aT', vT); gV.instanceCount = 1;
const vivo = new THREE.Mesh(gV, matAnello({ uW: { value: 0.06 } })); vivo.frustumCulled = false; vivo.renderOrder = 5; SL.add(vivo);

// ------------------------------------------------------------------ cerchi: griglia, tessitura, corridoio, Σ
// Ogni cerchio di S3: X(s) = c + a cos(2 pi s) + b sin(2 pi s) (coordinate della carta). Nastro sottile rivolto a chi
// guarda, largo in pixel. Nella luce e' inchiostro (moltiplica), nel buio e' luce (si somma, nella scena del sito).
// par: x = tratteggi per giro, y = larghezza in px, z = nascita (indice di relazione, -1 = sempre), w = 1 corridoio.
const VS_CERCHIO = /* glsl */`${GLC}
attribute vec2 st; attribute vec4 c4, a4, b4, col, par;
uniform float uT, uNT, uPx, uTauF, uLontano, uFilm, uAdd, uMondo, uAlone, uSegno; uniform vec2 uOnda, uProf;
varying vec4 vCol, vPar; varying float vS, vSide, vW0, vY0, vRho0, vOk, vAge, vFade, vOnda, vFase, vSeme, vAria, vSott, vBer, vLuce, vVic;
vec4 cerchio(float s){ float t = 6.2831853 * s; return normalize(c4 + a4 * cos(t) + b4 * sin(t)); }
vec3 puntoC(float s){ float dd; return carta(uIM * cerchio(s), dd); }
void main(){
  vec4 X = cerchio(st.x), X2 = cerchio(st.x + 0.0012);
  vW0 = X.w; vY0 = X.y; vRho0 = length(X.xyz) / max(1.0 - X.w, 1e-4);
  float den, den2; vec3 P = carta(uIM * X, den), P2 = carta(uIM * X2, den2);
  vec4 cA = projectionMatrix * viewMatrix * vec4(P, 1.0), cB = projectionMatrix * viewMatrix * vec4(P2, 1.0);
  vOk = (den < 0.004 || den2 < 0.004 || cA.w < 0.03 || cB.w < 0.03) ? 0.0 : 1.0;
  float age = par.z < 0.0 ? 0.0 : mod(uT - par.z + uNT, uNT);
  vAge = par.z < 0.0 ? 1.0 : exp(-age / uTauF);
  float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 d = (cB.xy / cB.w - cA.xy / cA.w) * vec2(asp, 1.0); float l = length(d); d = l > 1e-9 ? d / l : vec2(1.0, 0.0);
  float dO = (par.w - 2.0 - uOnda.x) / 0.24; vOnda = par.w > 1.5 ? uOnda.y * exp(-dO * dO) : 0.0;   // l'onda di un colpo
  vS = st.x; vSide = st.y; vCol = col; vPar = par; vFade = exp(-max(length(P - uC) - 2.0 * uR, 0.0) / uLontano);
  vFase = 0.0; vSeme = 0.0; vAria = 0.0; vSott = 1.0; vBer = 1.0; vLuce = dot(vec2(-d.y, d.x), vec2(-0.5524, 0.8336)); vVic = 1.0;
  if (uMondo > 0.0 && uAdd < 0.5) {
    // il tratto ha un corpo nella scena (largo uMondo), non sul vetro dello schermo: vicino e' grande, lontano sottile.
    // Sui cerchi delle sfere annidate il nastro giace sulla sua sfera: dove la sfera si volta, si assottiglia.
    vec3 T = normalize(P2 - P), V = normalize(cameraPosition - P), acr;
    if (par.w > 1.5) {
      vec4 Nq = uIM * vec4(0.0, 0.0, 0.0, -1.0); float dn = Nq.w - cos(par.w - 2.0); dn = abs(dn) < 1e-4 ? 1e-4 : dn;
      vec3 p0 = uC - uR * Nq.xyz / dn; acr = normalize(cross(T, normalize(P - p0)));
    } else acr = normalize(cross(T, V));
    float w = uMondo * (par.w > 1.5 || uSegno > 1.5 ? 1.0 : 0.3) * (1.0 + 2.2 * vOnda);   // gli assi grigi restano fini
    vec4 cE = projectionMatrix * viewMatrix * vec4(P + acr * (0.5 * w * st.y), 1.0);
    vec2 o = cE.xy / max(cE.w, 0.03) - cA.xy / cA.w;
    // conta solo la parte del corpo che attraversa la linea sullo schermo (di taglio un nastro sparisce: si assottiglia)
    // tetto della larghezza: le linee rosse e blu possono farsi corpo (fino a 30 px), gli assi grigi e la trama no.
    // A un passo dall'occhio il tratto si dissolve (non diventa una sbarra davanti agli occhi)
    float rb = par.w > 1.5 ? 1.0 : 0.0, cap = rb > 0.5 ? 30.0 : (uSegno > 1.5 ? 3.0 : 6.0);
    float wpx = abs(dot(o * vec2(asp, 1.0), vec2(-d.y, d.x))) / uPx, ber = clamp(wpx, 0.8, cap);
    float dz = -(viewMatrix * vec4(P, 1.0)).z;
    vVic = rb > 0.5 ? smoothstep(0.03 * uR, 0.25 * uR, dz) : smoothstep(0.1 * uR, 0.6 * uR, dz);
    vBer = ber;
    if (uAlone > 1.01) ber = ber * 1.3 + 2.5;                         // l'alone: taglia chi passa dietro
    vSott = 0.3 + 0.7 * clamp(wpx / 1.6, 0.0, 1.0);
    gl_Position = cA + vec4(-d.y / asp, d.x, 0.0, 0.0) * (ber * uPx * st.y * cA.w);
    vAria = clamp((-(viewMatrix * vec4(P, 1.0)).z - uProf.x) / max(uProf.y - uProf.x, 1e-3), 0.0, 1.0);
    vSeme = fract(sin(dot(a4 + 1.7 * b4 + 0.3 * c4, vec4(12.9898, 78.233, 45.164, 94.673))) * 43758.5453);
    if (uFilm > 0.5) {                                              // fotogrammi in fila, misurati nella scena
      float giro = 0.0; vec3 qa = puntoC(0.0);
      for (int k = 1; k <= 16; k++) { vec3 qb = puntoC(float(k) / 16.0); giro += distance(qa, qb); qa = qb; }
      vFase = st.x * clamp(floor(giro * 1.02 / (w * 1.42) + 0.5), 4.0, 400.0);
    }
  } else {
    float wpx = uAdd > 0.5 ? min(par.y, 1.2) : par.y;
    gl_Position = cA + vec4(-d.y / asp, d.x, 0.0, 0.0) * (wpx * (1.0 + 2.2 * vOnda) * uPx * st.y * cA.w);
  }
}`;
const FS_CERCHIO = /* glsl */`uniform float uLato, uAdd, uK, uRhoMax, uOra, uFilm, uIni, uMondo, uAlone, uSegno; uniform sampler2D uAtl;
varying vec4 vCol, vPar; varying float vS, vSide, vW0, vY0, vRho0, vOk, vAge, vFade, vOnda, vFase, vSeme, vAria, vSott, vBer, vLuce, vVic;
${NEGATIVO}
void main(){
  if (vOk < 0.5) discard;
  if (uLato > 0.5 && vW0 < 0.0) discard;
  if (uLato < -0.5 && vW0 > 0.0) discard;
  float a = vCol.a, o = vOnda; vec3 tinta = vCol.rgb;      // griglia: l'onda di un colpo corre dal «noi» al «solo»
  tinta = mix(tinta, uAdd > 0.5 ? vec3(1.0, 0.97, 0.94) : vec3(0.1, 0.07, 0.05), min(1.0, 1.5 * o));
  if (vPar.w > 0.5 && vPar.w < 1.5) {                         // corridoio: solo il tratto fra la parete e le Σ successive
    if (vW0 < -0.02 || vY0 < 0.0 || vRho0 > uRhoMax) discard;
    a *= (1.0 - smoothstep(0.55 * uRhoMax, uRhoMax, vRho0)) * smoothstep(0.96, 1.08, vRho0);
    a *= 0.55 + 0.45 * pow(0.5 + 0.5 * sin(9.0 * log(vRho0) - 2.4 * uOra + vPar.z), 3.0);   // impulsi che salgono
  }
  if (uAlone > 1.01) {                                          // solo profondita': l'alone di chi passa davanti
    if (vCol.a * vAge * vFade * uK * (1.0 - 0.8 * vAria) < 0.02) discard; gl_FragColor = vec4(1.0); return;
  }
  if (uMondo > 0.0 && uFilm < 0.5 && uAdd < 0.5) {
    float lat = abs(vSide), al = clamp(a * vAge * vFade * uK, 0.0, 1.0), af; vec3 col;
    if (uSegno > 1.5) {
      // la trama: filo sottile e traslucido; la luce scorre lungo il filo come su una fibra (non un tratto uniforme)
      float sc = 0.5 + 0.5 * sin(6.2831853 * (vS * 5.0 + vSeme)) * sin(6.2831853 * (vS * 2.0 + 0.61 * vSeme) + 1.3);
      af = exp(-pow(vSide / 0.62, 2.0)) * clamp(al * 1.6, 0.0, 0.62) * (0.3 + 0.7 * sc) * mix(1.0, 0.1, vAria) * vSott;
      col = mix(tinta, vec3(0.78, 0.75, 0.69), 0.6 * vAria);
    } else if (vPar.w > 1.5) {
      // le linee rosse e blu: stesso asse, stessa curva, stesso colore. Nello spessore, un fascio di fibre sottilissime
      // che si separano, si addensano e si sfiorano, con piccoli rigonfiamenti (come i bottoni lungo un assone). Nessuna
      // fibra esce dal tratto. Il fascio ha un lato in luce e uno in ombra (luce dall'alto a sinistra): ha volume.
      float px = max(vBer, 0.8), kov = clamp(px / 9.0, 0.22, 1.0);
      float sp = mix(0.24, 0.94, smoothstep(0.2, 0.85, 0.65 * (0.5 + 0.5 * sin(6.2831853 * (5.0 * vS + vSeme)))
                                                     + 0.35 * (0.5 + 0.5 * sin(6.2831853 * (11.0 * vS + 2.3 * vSeme)))));
      vec3 ink = mix(vec3(1.0), mix(tinta, vec3(1.0), 0.55), 0.14 * (1.0 - smoothstep(sp, sp + 0.12, lat)));   // la guaina
      for (int i = 0; i < 9; i++) {
        float fi = float(i), h = fract(sin(fi * 91.17 + vSeme * 317.3) * 43758.5453), h2 = fract(h * 13.37 + 0.21), h3 = fract(h * 7.11 + 0.63);
        float y = clamp((-1.0 + 2.0 * (fi + 0.5 + 0.35 * (h - 0.5)) / 9.0) * sp
                        + sp * (0.22 * sin(6.2831853 * (floor(6.0 + 10.0 * h) * vS + h2)) + 0.1 * sin(6.2831853 * (floor(17.0 + 20.0 * h2) * vS + h3))), -0.95, 0.95);
        float bot = smoothstep(0.94, 0.995, sin(6.2831853 * (floor(28.0 + 46.0 * h3) * vS + h)));
        float sig = (0.5 + 0.3 * h2) * (1.0 + 1.2 * bot) / px;
        float ai = exp(-0.5 * pow((vSide - y) / sig, 2.0)) * (0.3 + 0.7 * (0.5 + 0.5 * sin(6.2831853 * (floor(2.0 + 4.0 * h2) * vS + h3))));
        ai = clamp(ai * (0.85 + 0.4 * bot) * kov, 0.0, 1.0);
        ink *= mix(vec3(1.0), mix(mix(tinta, vec3(1.0), 0.3), tinta * 0.4, 0.5 - 0.5 * y * vLuce), ai);
      }
      af = clamp(al * 3.4, 0.0, 1.0) * mix(1.0, 0.1, vAria) * vSott;
      col = mix(ink, vec3(dot(ink, vec3(0.3333))), 0.55 * vAria);
    } else {
      // gli assi grigi: tratto inciso e fine. Vicino pieno, col nero d'inchiostro al centro; grana della carta
      float gr = 0.84 + 0.16 * fract(sin(floor(vS * 900.0) * 12.9898 + vSeme * 78.233) * 43758.5453);
      af = (1.0 - smoothstep(0.55, 1.0, lat)) * clamp(al * 3.2, 0.0, 0.92) * gr * mix(1.0, 0.09, vAria) * vSott;
      col = mix(mix(tinta * 0.5, tinta, smoothstep(0.0, 0.6, lat)), vec3(0.8, 0.77, 0.71), 0.65 * vAria);
    }
    af = clamp(af + 0.6 * o * vFade * (1.0 - smoothstep(0.5, 1.0, lat)), 0.0, 1.0) * vVic;
    if (af < 0.003) discard;
    gl_FragColor = vec4(mix(vec3(1.0), col, af), 1.0); return;
  }
  if (uFilm > 0.5 && uAdd < 0.5) {                            // la griglia: striscia di pellicola, fotogrammi veri in fila
    float k = floor(vFase), f = fract(vFase);
    float base = vPar.z < 0.0 ? floor(vSeme * 350.0) : floor(mod(uIni + vPar.z, 1750.0) / 5.0);   // la trama parte dal suo momento
    float cel = mod(base + k, 350.0), cc = mod(cel, 25.0), rr = floor(cel / 25.0);
    vec2 q = clamp(vec2(f, 0.5 - 0.5 * vSide), 0.01, 0.99);
    vec2 at = vec2((cc + q.x) / 25.0, 1.0 - (rr + 1.0 - q.y) / 14.0);
    vec3 img = texture2D(uAtl, at).rgb, T = negativo(uAtl, at, img);
    float sep = smoothstep(0.0, 0.05, f) * smoothstep(0.0, 0.05, 1.0 - f), lat = abs(vSide);
    float tela = 1.0 - smoothstep(0.86, 1.0, lat), orlo = smoothstep(0.6, 0.84, lat) * tela;
    // vicino: corpo e colore pieni; lontano il colore si ritira e il tratto lascia passare lo sguardo
    vec3 C = mix(mix(vec3(1.0), T, sep * (1.0 - 0.6 * vAria)), mix(tinta, vec3(0.62, 0.64, 0.68), 0.7 * vAria), orlo * 0.9);
    float af = clamp(vCol.a * 2.6 * vAge * vFade * uK, 0.0, 1.0) * tela * mix(1.0, 0.16, vAria) * vSott;
    if (af < 0.003) discard;
    gl_FragColor = vec4(mix(vec3(1.0), C, af), 1.0); return;
  }
  float aa = 1.0 - smoothstep(0.3, 1.0, abs(vSide));
  if (vPar.x > 0.5) { float q = fract(vS * vPar.x); aa *= 1.0 - smoothstep(0.42, 0.52, q) + smoothstep(0.92, 1.0, q); }
  a = clamp(a * aa * vAge * vFade * uK + (uK > 0.0 ? 0.85 * o * aa * vFade : 0.0), 0.0, 1.0);
  if (a < 0.003) discard;
  // nel buio la stessa linea e' luce: il colore d'inchiostro torna al colore del film da cui era stato scurito
  gl_FragColor = uAdd > 0.5 ? vec4((vec3(1.0) - (vec3(1.0) - tinta) / 2.5) * a, 1.0) : vec4(mix(vec3(1.0), tinta, a), 1.0);
}`;
function geoCerchi(n, SEG = 160) {
  const g = nastro(SEG);
  for (const k of ['c4', 'a4', 'b4', 'col', 'par']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  g.instanceCount = 0; return g;
}
function mettiCerchio(g, i, c, a, b, col, par) {
  g.attributes.c4.array.set(c, i * 4); g.attributes.a4.array.set(a, i * 4); g.attributes.b4.array.set(b, i * 4);
  g.attributes.col.array.set(col, i * 4); g.attributes.par.array.set(par, i * 4);
}
const tocca = (g) => { for (const k of ['c4', 'a4', 'b4', 'col', 'par']) g.attributes[k].needsUpdate = true; };
function matCerchio(add, lato, k, extra = {}) {
  const u = { ...U, ...U_ATL, uFilm: { value: 0 }, uIni: { value: INIZIO }, uMondo: { value: 0 }, uAlone: { value: 1 }, uSegno: { value: 0 }, uLato: { value: lato }, uAdd: { value: add ? 1 : 0 }, uK: { value: k }, uRhoMax: { value: 4 }, uTauF: { value: 600 }, ...extra };
  return mio(new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS_CERCHIO, fragmentShader: FS_CERCHIO, side: THREE.DoubleSide, ...(add ? SOMMA : MOLT) }));
}
function doppio(g, kL, kS, ordine, extra = {}, latoL = 1, latoS = -1) {  // lo stesso insieme: inchiostro nella luce, luce nel buio
  const mL = matCerchio(false, latoL, kL, extra), mS = matCerchio(true, latoS, kS, extra);
  const a = new THREE.Mesh(g, mL), b = new THREE.Mesh(g, mS);
  for (const m of [a, b]) { m.frustumCulled = false; m.renderOrder = ordine; }
  b.layers.set(L_PAGINA); SL.add(a); scene.add(b);
  return { L: mL, S: mS, mL: a, mS: b };
}
// cerchio su una piccola sfera di S3 di centro P e raggio r: latitudine (lambda) o meridiano (mu)
function cornice(P) {                                                    // tre direzioni ortonormali perpendicolari a P
  const out = [], cand = [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0], [0, 0, 0, 1]];
  for (const c of cand) {
    const v = c.slice(), via = (u) => { const d = v[0] * u[0] + v[1] * u[1] + v[2] * u[2] + v[3] * u[3]; for (let r = 0; r < 4; r++) v[r] -= d * u[r]; };
    via(P); for (const u of out) via(u);
    const l = Math.hypot(...v); if (l > 1e-6) { out.push(v.map((x) => x / l)); if (out.length === 3) break; }
  }
  return out;                                                            // e1, e2 orizzontali, e3 «verticale» quando possibile
}
const lin = (k, u, kk, v) => u.map((x, r) => k * x + kk * v[r]);
function latitudine(P, r, lam, E) { const [e1, e2, e3] = E; return [lin(Math.cos(r), P, Math.sin(r) * Math.sin(lam), e3), e1.map((x) => x * Math.sin(r) * Math.cos(lam)), e2.map((x) => x * Math.sin(r) * Math.cos(lam))]; }
function meridiano(P, r, mu, E) { const [e1, e2, e3] = E; return [P.map((x) => x * Math.cos(r)), lin(Math.sin(r) * Math.cos(mu), e1, Math.sin(r) * Math.sin(mu), e2), e3.map((x) => x * Math.sin(r))]; }

// la griglia della relazione (come la GIF di Wikimedia delle coordinate dell'ipersfera, ma centrata sul «noi»):
// chi = quanto una bobina e' girata rispetto all'altra (mezzo angolo), latitudine e longitudine = attorno a quale asse.
// Sfere di chi costante (paralleli blu, meridiani rossi) e ipermeridiani (cerchi massimi per «noi» e «solo», grigi).
const NOI = [0, 0, 0, -1];
const gGriglia = geoCerchi(80, 200);
{
  let i = 0; const E = [[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]];
  const blu = [...B0c.map((x) => Math.max(0, 1 - (1 - x) * 2.6)), 0.3], ros = [...R0c.map((x) => Math.max(0, 1 - (1 - x) * 2.6)), 0.26], gri = [0.37, 0.33, 0.29, 0.24];
  // chi = pi/2 e' la parete stessa (mezzo giro fra le bobine): la sua griglia e' piu' tenue
  for (const chi of [Math.PI / 6, Math.PI / 3, Math.PI / 2, 2 * Math.PI / 3, 5 * Math.PI / 6]) {
    const t = Math.abs(chi - Math.PI / 2) < 1e-6 ? 0.5 : 1, B = [...blu.slice(0, 3), blu[3] * t], Rr = [...ros.slice(0, 3), ros[3] * t];
    for (const lam of [-1, -0.5, 0, 0.5, 1].map((x) => x * Math.PI / 3)) { const [c, a, b] = latitudine(NOI, chi, lam, E); mettiCerchio(gGriglia, i++, c, a, b, B, [0, 18, -1, 2 + chi]); }
    for (let k = 0; k < 6; k++) { const [c, a, b] = meridiano(NOI, chi, k * Math.PI / 6, E); mettiCerchio(gGriglia, i++, c, a, b, Rr, [0, 18, -1, 2 + chi]); }
  }
  const dir = [[1, 0, 0], [0, 0, 1], [0.7071, 0, 0.7071], [0.7071, 0, -0.7071]];
  for (let k = 0; k < 6; k++) { const az = k * Math.PI / 3 + 0.3; dir.push([Math.cos(az) * 0.82, 0.57, Math.sin(az) * 0.82]); }
  for (const u of dir) mettiCerchio(gGriglia, i++, [0, 0, 0, 0], NOI, [u[0], u[1], u[2], 0], gri, [0, 18, -1, 0]);
  gGriglia.instanceCount = i; tocca(gGriglia);
}
// larghezza del tratto nella scena (non sullo schermo): la griglia incisa, la trama a filo sottile
const W_GRIGLIA = 0.03 * SR, W_TRAMA = 0.0075 * SR;
const GRIGLIA = doppio(gGriglia, 1.0, 0.05, 3, { uMondo: { value: W_GRIGLIA }, uSegno: { value: 1 } });   // le sfere annidate

// la tessitura: la superficie che gli anelli campionano. Ogni 4 fotogrammi la fibra di Hopf per la relazione di quel
// momento, nel colore del film di quel fotogramma; un giro di film, poi svanisce (l'immagine 4 dell'autore, dai dati).
const KT = 90, PASSO_T = 20;                                             // un giro di film in 90 fili
const gTrama = geoCerchi(KT, 200);
const TRAMA = doppio(gTrama, 1.0, 0.09, 2, { uTauF: { value: 720 }, uMondo: { value: W_TRAMA }, uSegno: { value: 2 } });
// gli incroci: prima la sola profondita' (con un alone piu' largo del tratto), poi l'inchiostro che la rispetta: chi passa
// dietro si interrompe accanto a chi passa davanti, e subito dopo riprende
function profondita(g, extra) {
  const m = matCerchio(false, 1, 1, { ...extra, uAlone: { value: 2.0 } });
  Object.assign(m, { colorWrite: false, depthWrite: true, depthTest: true, transparent: false, blending: THREE.NoBlending,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 0; SL.add(me); return me;
}
profondita(gGriglia, { uMondo: { value: W_GRIGLIA }, uSegno: { value: 1 } }); profondita(gTrama, { uTauF: { value: 720 }, uMondo: { value: W_TRAMA }, uSegno: { value: 2 } });
for (const m of [GRIGLIA.L, TRAMA.L]) { m.depthTest = true; m.depthFunc = THREE.LessEqualDepth; }
let tramaN = null;
function scriviFibra(slot, n) {
  const X = qRel(n, _q), a = aY(X), b = aY(perK(X)), c = inchiostro(fotoDi(n));
  mettiCerchio(gTrama, slot, [0, 0, 0, 0], a, b, [...c, 0.42], [0, 10, n, 0]);
}
function tessi(n) {                                                      // aggiunge le fibre fino a n (o riparte se si salta)
  const ultimo = Math.floor(n / PASSO_T) * PASSO_T;
  if (tramaN == null || ultimo < tramaN - 1 || ultimo - tramaN > KT * PASSO_T) {
    for (let k = 0; k < KT; k++) scriviFibra(k, ultimo - k * PASSO_T);
    tramaN = ultimo; gTrama.instanceCount = KT; tocca(gTrama); return;
  }
  let cambiato = false;
  while (tramaN < ultimo) { tramaN += PASSO_T; scriviFibra(((tramaN / PASSO_T) % KT + KT) % KT, tramaN); cambiato = true; }
  if (cambiato) tocca(gTrama);
}

// il corridoio delle Σ: la sinapsi prosegue, dentro un tubo di buio, lungo la fibra del «noi» (la stessa famiglia degli
// anelli: e' la fibra che passa per «noi» e per «solo»). Le Σ successive non sono costruite: solo il loro posto.
const EPS_C = 0.125, S_FINE = 0.9 * Math.PI, SIGMA = [0.64 * Math.PI, 0.81 * Math.PI], R_SIGMA = 0.15;
const asse = (s) => [0, Math.sin(s), 0, -Math.cos(s)];
const tubo = (() => {
  const NS = 220, NB = 48, pos = new Float32Array((NS + 1) * (NB + 1) * 4), sv = new Float32Array((NS + 1) * (NB + 1)), idx = [];
  for (let i = 0; i <= NS; i++) {
    const s = Math.PI / 2 - 0.3 + (S_FINE - Math.PI / 2 + 0.3) * i / NS, A = asse(s);   // parte gia' dentro la stanza: nessuno stacco
    for (let j = 0; j <= NB; j++) {
      const be = 2 * Math.PI * j / NB, o = i * (NB + 1) + j;
      pos.set([Math.sin(EPS_C) * Math.cos(be), Math.cos(EPS_C) * A[1], Math.sin(EPS_C) * Math.sin(be), Math.cos(EPS_C) * A[3]], o * 4);
      sv[o] = i / NS;
    }
  }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NB; j++) { const a = i * (NB + 1) + j, b = a + NB + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.length / 4 * 3), 3));
  g.setAttribute('aX4', new THREE.BufferAttribute(pos, 4)); g.setAttribute('aS', new THREE.BufferAttribute(sv, 1)); g.setIndex(idx);
  // il corridoio e' buio: e' la stanza che prosegue, e la sinapsi ci sta dentro come luce (nella luce non va portata)
  const m = mio(new THREE.ShaderMaterial({ uniforms: { ...U, uKc: { value: 1.2 } }, side: THREE.DoubleSide, ...MOLT,
    vertexShader: `${GLC} attribute vec4 aX4; attribute float aS; varying vec3 vP; varying float vS, vDen;
      void main(){ float den; vP = carta(uIM * aX4, den); vDen = den; vS = aS; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragmentShader: `uniform float uKc; varying vec3 vP; varying float vS, vDen;
      void main(){ if (vDen < 0.004) discard;
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(cameraPosition - vP);
        float c = abs(dot(n, v)), k = uKc * smoothstep(0.0, 0.75, c) * smoothstep(0.0, 0.2, vS) * (1.0 - smoothstep(0.72, 1.0, vS));   // bordi sfumati, non un camino
        gl_FragColor = vec4(exp(-k * vec3(1.0, 0.985, 0.94)), 1.0); }` }));
  const t = new THREE.Mesh(g, m); t.frustumCulled = false; t.renderOrder = 1; SL.add(t); return t;
})();
// ------------------------------------------------------------------ le diramazioni vere che proseguono nel corridoio
// L'autore (18/12): «almeno alcune diramazioni reali della struttura continuino riconoscibili nel corridoio, dentro
// l'elica ... Non portare la sinapsi nel fuori luminoso». Niente fibre inventate. Si prendono i tre neuriti tracciati della
// coltura con piu' rami veri (percorsi i cui capi cadono su di loro a meno di 0,006 del campo: 11, 9 e 7) che nella
// struttura portano gia' un terminale.
// - Nella stanza: dal nodo di quel terminale alla bocca del corridoio sale un fascio di cinque fibre, ciascuna su un tratto
//   diverso dello stesso neurite, come i terminali del sito (scarto vero dalla corda, stretto ai due capi).
// - Nel corridoio: l'albero vero (il neurite e tutti i suoi rami) e' posato sul toro a distanza costante dall'asse. In S3
//   quel toro e' piatto (di Clifford): il piano della coltura ci si avvolge senza deformarsi, lungo la corda -> verso le Σ,
//   di lato -> attorno all'asse, e le fibre di Hopf lo fanno girare come un'elica. Una sola scala per i tre alberi (il
//   piu' lungo arriva poco oltre Σ2): le proporzioni vere restano.
// Restano dentro il tubo buio: sono luce come nella stanza, nella luce non ci sono. Hanno la luce della coltura lungo il
// loro percorso e la scarica dei colpi corre anche su di loro. Le Σ successive restano aperte.
const RAMI = (() => {
  const S = (() => { let m = null; scene.traverse((o) => { const u = o.material && o.material.uniforms; if (!m && u && u.termC && u.perc && u.cab && u.lace) m = u; }); return m; })();
  if (!S) { console.warn('tu4: rami, uniformi del sito non trovate'); return null; }
  const PI = S.perc.value.image, PD = PI.data, PW = PI.width, NPR = PI.height;
  const CI = S.cab.value.image, CD = CI.data, NCB = CI.width, NO = S.nodi.value.image.data, NNO = S.nodi.value.image.width, NSF = S.termC.value.length;
  const pt = (r, k) => [PD[(r * PW + k) * 4], PD[(r * PW + k) * 4 + 1]];
  const E = [];
  for (let r = 0; r < NPR; r++) { let k = PW - 1; while (k > 0 && Math.abs(PD[(r * PW + k) * 4] - PD[(r * PW + k - 1) * 4]) < 1e-7 && Math.abs(PD[(r * PW + k) * 4 + 1] - PD[(r * PW + k - 1) * 4 + 1]) < 1e-7) k--; E.push(k); }
  const rami = Array.from({ length: NPR }, () => []);                     // rami veri: capi di altri percorsi sul percorso
  for (let r = 0; r < NPR; r++) for (const capo of [0, E[r]]) {
    const [x, y] = pt(r, capo);
    for (let s = 0; s < NPR; s++) {
      if (s === r) continue; let best = 1, kb = -1;
      for (let k = 0; k <= E[s]; k++) { const [a, b] = pt(s, k), d = Math.hypot(a - x, b - y); if (d < best) { best = d; kb = k; } }
      if (best < 0.006 && kb > 6 && kb < E[s] - 6) rami[s].push({ r, capo });
    }
  }
  const term = [];                                                         // terminali: neurite, nodo della struttura, verso
  for (let c = 0; c < NCB; c++) {
    const a = CD[c * 4], b = CD[c * 4 + 1]; if (a < NNO - NSF) continue;
    const T = S.termC.value[a - (NNO - NSF)], dx = T.x - NO[b * 4], dy = T.y - NO[b * 4 + 1], dz = T.z - NO[b * 4 + 2];
    term.push({ row: CD[c * 4 + 2], b, i0: CD[c * 4 + 3], i1: CD[(NCB + c) * 4], su: dy / Math.hypot(dx, dy, dz) });
  }
  const righe = [...new Set(term.map((t) => t.row))].filter((r) => rami[r].length >= 5).sort((p, q) => rami[q].length - rami[p].length).slice(0, 3);
  const RH = 0.8 * EPS_C, S_ARR = 0.7 * Math.PI;
  const corr = (s, be) => {                                                // punto del toro attorno all'asse: avanzare s, giro be
    const X = [-Math.sin(RH) * Math.cos(be), -Math.sin(RH) * Math.sin(be), 0, -Math.cos(RH)];
    const a = aY(X), b = aY(perK(X)), c = Math.cos(-s), d = Math.sin(-s);
    return [c * a[0] + d * b[0], c * a[1] + d * b[1], c * a[2] + d * b[2], c * a[3] + d * b[3]];
  };
  const carta0 = (Y) => { const d = Math.max(1 - Y[3], 1e-4); return new THREE.Vector3(Y[0] / d, Y[1] / d, Y[2] / d).multiplyScalar(SR).add(SCw); };
  const STELI = righe.map((row, j) => {
    const t = term.filter((x) => x.row === row).sort((p, q) => q.su - p.su)[0];
    const kN = t.i1 > t.i0 ? E[row] : 0, kO = kN ? 0 : E[row];               // dal capo del nodo verso l'altro capo
    const P0 = pt(row, kN), P1 = pt(row, kO), L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]);
    const be = 2 * Math.PI * j / 3 + 0.4;
    return { row, b: t.b, kN, kO, P0, tx: (P1[0] - P0[0]) / L, ty: (P1[1] - P0[1]) / L, L, be, Mo: carta0(corr(Math.PI / 2, be)) };
  });
  const ELL = (S_ARR - Math.PI / 2) * Math.cos(RH) / Math.max(...STELI.map((s) => s.L));   // radianti di S3 per unita' di campo
  // l'albero nel corridoio (fermo)
  const punti = [], seg = [];
  STELI.forEach((st) => {
    const mappa = (p) => {
      const ex = p[0] - st.P0[0], ey = p[1] - st.P0[1], lungo = ex * st.tx + ey * st.ty, lato = -ex * st.ty + ey * st.tx;
      // esatto per gli scarti piccoli; un ramo che corre molto di traverso non chiude un anello attorno all'asse (al piu' 3/4 di giro)
      const giro = 0.75 * Math.PI * Math.tanh(ELL * lato / Math.sin(RH) / (0.75 * Math.PI));
      return { Y: corr(Math.PI / 2 + ELL * lungo / Math.cos(RH), st.be + giro), a: lungo / st.L };
    };
    const tratto = (r, k0, k1, w) => {                                    // un percorso vero, campionato ogni 3 punti
      const n = Math.max(2, Math.ceil(Math.abs(k1 - k0) / 3)), base = punti.length;
      for (let i = 0; i <= n; i++) { const p = pt(r, Math.round(k0 + (k1 - k0) * i / n)); punti.push({ ...mappa(p), uv: [p[0], 1 - p[1]] }); }
      for (let i = 0; i < n; i++) seg.push([base + i, base + i + 1, w]);
    };
    tratto(st.row, st.kN, st.kO, 2.5);
    for (const { r, capo } of rami[st.row]) tratto(r, capo, capo ? 0 : E[r], 1.7);
  });
  // il fascio nella stanza (segue il nodo a ogni fotogramma): cinque tratti diversi dello stesso neurite
  const NFB = 5, NSB = 40, fasci = [];
  STELI.forEach((st, j) => {
    const n = E[st.row], lung = Math.round(0.3 * n);
    for (let k = 0; k < NFB; k++) {
      const off = Math.min(k * 17, n - lung), ka = st.kN ? st.kN - off : off, kb = st.kN ? ka - lung : ka + lung;
      const pa = pt(st.row, ka), pb = pt(st.row, kb), ch = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) || 1e-6;
      const nx = -(pb[1] - pa[1]) / ch, ny = (pb[0] - pa[0]) / ch, dev = [], uv = [];
      for (let i = 0; i <= NSB; i++) {
        const u = i / NSB, p = pt(st.row, Math.round(ka + (kb - ka) * u));
        dev.push(((p[0] - pa[0] - (pb[0] - pa[0]) * u) * nx + (p[1] - pa[1] - (pb[1] - pa[1]) * u) * ny) / ch); uv.push([p[0], 1 - p[1]]);
      }
      fasci.push({ st: j, dev, uv, ang: 2 * Math.PI * k / NFB + j * 2.399 });
    }
  });
  const nastri = (ns) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ns * 12), 3));
    for (const [k, d] of [['aA4', 4], ['aB4', 4], ['aE', 1], ['aS', 1], ['aU', 1], ['aW', 1], ['aUV', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(ns * 4 * d), d));
    const idx = new Uint32Array(ns * 6);
    for (let s = 0; s < ns; s++) {
      idx.set([s * 4, s * 4 + 1, s * 4 + 3, s * 4, s * 4 + 3, s * 4 + 2], s * 6);
      for (let v = 0; v < 4; v++) { g.attributes.aE.array[s * 4 + v] = v >> 1; g.attributes.aS.array[s * 4 + v] = v & 1 ? 1 : -1; }
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
  };
  const metti = (g, s, A, B, uA, uB, uvA, uvB, w) => {
    const at = g.attributes;
    for (let v = 0; v < 4; v++) {
      const o = s * 4 + v, fine = v >> 1;
      at.aA4.array.set(A, o * 4); at.aB4.array.set(B, o * 4); at.aU.array[o] = fine ? uB : uA; at.aW.array[o] = w; at.aUV.array.set(fine ? uvB : uvA, o * 2);
    }
  };
  const gC = nastri(seg.length);
  seg.forEach(([p, q, w], s) => metti(gC, s, punti[p].Y, punti[q].Y, punti[p].a, punti[q].a, punti[p].uv, punti[q].uv, w));
  const gS = nastri(fasci.length * NSB);
  const mat = mio(new THREE.ShaderMaterial({ uniforms: { ...U, lace: S.lace, tinta: S.tinta, scarica: S.scarica, uK: { value: 0 } }, side: THREE.DoubleSide, ...SOMMA,
    vertexShader: `${GLC} uniform float uPx; attribute vec4 aA4, aB4; attribute float aE, aS, aU, aW; attribute vec2 aUV;
      varying float vS, vOk, vU; varying vec2 vUV;
      void main(){
        float k1, k2; vec3 A = carta(uIM * aA4, k1), B = carta(uIM * aB4, k2);
        bool fine = aE > 0.5; vS = aS; vU = aU; vUV = aUV;
        vec4 cA = projectionMatrix * viewMatrix * vec4(A, 1.0), cB = projectionMatrix * viewMatrix * vec4(B, 1.0), c = fine ? cB : cA;
        vOk = (k1 < 0.004 || k2 < 0.004 || cA.w < 0.03 || cB.w < 0.03) ? 0.0 : 1.0;
        float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
        vec2 d = (cB.xy / cB.w - cA.xy / cA.w) * vec2(asp, 1.0); float l = length(d); d = l > 1e-9 ? d / l : vec2(1.0, 0.0);
        vOk *= 1.0 - smoothstep(0.2, 0.5, l);                                // un tratto a un soffio dall'occhio: niente righe sullo schermo
        gl_Position = c + vec4(-d.y / asp, d.x, 0.0, 0.0) * (aW * uPx * aS * c.w); }`,
    fragmentShader: `uniform sampler2D lace; uniform vec3 tinta; uniform vec2 scarica; uniform float uK; varying float vS, vOk, vU; varying vec2 vUV;
      void main(){ if (vOk < 0.002) discard;
        vec3 L = textureLod(lace, vUV, 0.8).rgb;                          // la luce della coltura lungo il percorso vero
        float fronte = scarica.y < 0.0 ? 0.0 : exp(-pow((vU - scarica.y) / 0.08, 2.0));
        float a = (1.0 - smoothstep(0.35, 1.0, abs(vS))) * (1.0 - smoothstep(0.85, 1.1, vU)) * uK * vOk;
        gl_FragColor = vec4((L * 2.0 + tinta * 0.1 + 0.06) * a * (1.0 + scarica.x * (0.9 + 3.2 * fronte)), 1.0); }` }));
  const mS = new THREE.Mesh(gS, mat), mC = new THREE.Mesh(gC, mat);
  for (const m of [mS, mC]) { m.frustumCulled = false; m.renderOrder = 6; m.layers.set(L_PAGINA); scene.add(m); }
  const _B = new THREE.Vector3(), _ax = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3(), _Y = new THREE.Vector4();
  const pA = [0, 0, 0, 0], pB = [0, 0, 0, 0];
  function segui(nodi) {                                                   // il fascio parte dal nodo di adesso
    if (!nodi) return;
    let s = 0;
    for (const f of fasci) {
      const st = STELI[f.st]; _B.set(-nodi[st.b * 4], nodi[st.b * 4 + 1], nodi[st.b * 4 + 2]);
      _ax.copy(st.Mo).sub(_B); const D = _ax.length(); _ax.divideScalar(Math.max(D, 1e-5));
      _v.set(0, 1, 0).cross(_ax); if (_v.lengthSq() < 1e-4) _v.set(1, 0, 0).cross(_ax); _v.normalize(); _w.copy(_ax).cross(_v);
      const ca = Math.cos(f.ang), sa = Math.sin(f.ang);
      const punto = (i, out) => {
        const u = i / NSB, sn = Math.sin(Math.PI * u), apre = 0.04 + 0.3 * sn, dv = Math.max(-0.7, Math.min(0.7, f.dev[i] * D * 0.5)) * (0.3 + 0.7 * sn) * Math.min(1, 3 * (1 - u));
        _p.copy(_B).addScaledVector(_ax, u * D)
          .addScaledVector(_v, ca * apre - sa * dv).addScaledVector(_w, sa * apre + ca * dv);
        if (i === NSB) _p.copy(st.Mo);
        const r = _p.distanceTo(SCw); if (r > 0.998 * SR) _p.sub(SCw).multiplyScalar(0.998 * SR / r).add(SCw);
        suS3(_p, _Y); out[0] = _Y.x; out[1] = _Y.y; out[2] = _Y.z; out[3] = _Y.w;
      };
      punto(0, pA);
      for (let i = 0; i < NSB; i++) {
        punto(i + 1, pB);
        metti(gS, s++, pA, pB, -0.25 + 0.25 * i / NSB, -0.25 + 0.25 * (i + 1) / NSB, f.uv[i], f.uv[i + 1], 1.25);
        pA[0] = pB[0]; pA[1] = pB[1]; pA[2] = pB[2]; pA[3] = pB[3];
      }
    }
    for (const k of ['aA4', 'aB4', 'aU', 'aW', 'aUV']) gS.attributes[k].needsUpdate = true;
  }
  console.log(`tu4: rami nel corridoio dai neuriti ${righe.join(', ')} (rami veri ${righe.map((r) => rami[r].length).join(', ')}), ${seg.length} tratti, scala ${ELL.toFixed(3)}`);
  return { mat, mS, mC, segui, STELI, righe, tratti: seg.length };
})();
// il posto delle Σ successive: sfere tratteggiate, vuote
const gSigma = geoCerchi(20, 160);
{
  let i = 0; const ink = [0.2, 0.22, 0.26, 0.5];
  for (const s of SIGMA) {
    const P = asse(s), E = [[1, 0, 0, 0], [0, 0, 1, 0], [0, Math.cos(s), 0, Math.sin(s)]];
    for (const lam of [-0.75, 0, 0.75]) { const [c, a, b] = latitudine(P, R_SIGMA, lam, E); mettiCerchio(gSigma, i++, c, a, b, ink, [36, 1.2, -1, 0]); }
    for (let k = 0; k < 4; k++) { const [c, a, b] = meridiano(P, R_SIGMA, k * Math.PI / 4, E); mettiCerchio(gSigma, i++, c, a, b, ink, [36, 1.2, -1, 0]); }
  }
  gSigma.instanceCount = i; tocca(gSigma);
}
// nella luce sono inchiostro; dentro il tubo buio del corridoio si vedono come luce
const SIGMA_D = doppio(gSigma, 1, 0.8, 7, {}, 0, 0);

// ------------------------------------------------------------------ il punto della relazione: il fermo di adesso
const VS_PUNTO = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// il fermo di adesso, nel punto della relazione: rettangolo pieno a bordi sfumati (nella luce, in negativo)
const FS_PUNTO = (add) => `uniform sampler2D uAtl; uniform float uF, uK; varying vec2 vUv; ${NEGATIVO}
  void main(){ if (uK <= 0.002) discard;
    float col = mod(uF, 25.0), row = floor(uF / 25.0); vec2 u = clamp(vUv, 0.004, 0.996);
    vec2 at = vec2((col + u.x) / 25.0, 1.0 - (row + 1.0 - u.y) / 14.0); vec3 img = texture2D(uAtl, at).rgb;
    // un ovale a bordo sfumato, come i tondi dei fermi (non un rettangolo: sembrava un riquadro dell'interfaccia)
    float bordo = 1.0 - smoothstep(0.62, 1.0, length((vUv - 0.5) * 2.0));
    ${add ? 'gl_FragColor = vec4(clamp(img * 1.3, 0.0, 1.0) * uK * bordo, 1.0);'
    : 'gl_FragColor = vec4(mix(vec3(1.0), negativo(uAtl, at, img) * 0.93, uK * bordo), 1.0);'} }`;
const puntoL = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mio(new THREE.ShaderMaterial({ uniforms: { ...U_ATL, uF: { value: 0 }, uK: { value: 1 } }, vertexShader: VS_PUNTO, fragmentShader: FS_PUNTO(false), ...MOLT })));
const puntoS = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mio(new THREE.ShaderMaterial({ uniforms: { ...U_ATL, uF: { value: 0 }, uK: { value: 0 } }, vertexShader: VS_PUNTO, fragmentShader: FS_PUNTO(true), ...SOMMA })));
puntoL.renderOrder = 8; SL.add(puntoL); puntoS.renderOrder = 8; puntoS.layers.set(L_PAGINA); puntoS.frustumCulled = false; scene.add(puntoS);

// ------------------------------------------------------------------ il filo della relazione e la pellicola
// Il filo: Q(t) passo per passo sui sei giri, nel colore del film; nei tagli di montaggio (salti di oltre 0,3 rad in
// un passo) il filo non si ricuce: resta lo strappo. Si vede l'ultimo giro e mezzo, che si assottiglia con l'eta'.
// La pellicola: un fermo ogni 10 fotogrammi, posato nel punto della relazione di quel fotogramma, sempre rivolto a chi
// guarda; con l'eta' si rimpicciolisce. Fotogramma, frase (anelli), giro (tessitura), ciclo: la stessa relazione a
// quattro scale di tempo.
const TAU_FILO = 1.5 * NF, TAU_PELL = 1.0 * NF;
const FILO = (() => {
  const seg = []; const a = [0, 0, 0, 0], b = [0, 0, 0, 0];
  for (let i = 0; i < NQ; i++) {
    const n0 = i * PQ, n1 = ((i + 1) % NQ) * PQ; qRel(n0, a); qRel(n1 === 0 ? NTOT : n1, b);
    const d = Math.acos(Math.min(1, Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3])));
    if (d > 0.3) continue;                                               // strappo del montaggio
    seg.push([aY(a), aY(b), n0]);
  }
  const ns = seg.length, A4 = new Float32Array(ns * 16), B4 = new Float32Array(ns * 16), E = new Float32Array(ns * 4), S = new Float32Array(ns * 4),
    N = new Float32Array(ns * 4), C = new Float32Array(ns * 12), idx = new Uint32Array(ns * 6);
  seg.forEach(([p, q, n], s) => {
    const c = inchiostro(fotoDi(n));
    for (let v = 0; v < 4; v++) { A4.set(p, (s * 4 + v) * 4); B4.set(q, (s * 4 + v) * 4); E[s * 4 + v] = v >> 1; S[s * 4 + v] = v & 1 ? 1 : -1; N[s * 4 + v] = n; C.set(c, (s * 4 + v) * 3); }
    const o = s * 4; idx.set([o, o + 1, o + 3, o, o + 3, o + 2], s * 6);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ns * 12), 3));
  for (const [k, v, d] of [['aA4', A4, 4], ['aB4', B4, 4], ['aE', E, 1], ['aS', S, 1], ['aN', N, 1], ['aCol', C, 3]]) g.setAttribute(k, new THREE.BufferAttribute(v, d));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = (add) => mio(new THREE.ShaderMaterial({ uniforms: { ...U, uTauF: { value: TAU_FILO }, uK: { value: 1 }, uLato: { value: add ? -1 : 1 } }, side: THREE.DoubleSide, ...(add ? SOMMA : MOLT),
    vertexShader: `${GLC} uniform float uPx, uT, uNT, uTauF, uLato; uniform vec2 uProf; attribute vec4 aA4, aB4; attribute float aE, aS, aN; attribute vec3 aCol;
      varying float vS, vOk, vA, vW, vAria, vVic; varying vec3 vCol, vP;
      void main(){
        float age = mod(uT - aN + uNT, uNT); vA = age < uTauF ? 1.0 - age / uTauF : 0.0;
        float k1, k2; vec3 A = carta(uIM * aA4, k1), B = carta(uIM * aB4, k2);
        bool fine = aE > 0.5; vP = fine ? B : A; vS = aS; vCol = aCol; vW = fine ? aB4.w : aA4.w;
        vec4 cA = projectionMatrix * viewMatrix * vec4(A, 1.0), cB = projectionMatrix * viewMatrix * vec4(B, 1.0), c = fine ? cB : cA;
        // un tratto che scavalca il polo della carta (nel cammino: l'antipodo dell'occhio) ha i capi lontanissimi da parti
        // opposte, e la corda dritta che li unisce passerebbe davanti all'occhio: due righe a «V» sullo schermo (18/12).
        // Lo dice il suo punto medio in S3, che cade sul polo
        float km = 1.0 - normalize(uIM * aA4 + uIM * aB4).w;
        vOk = (vA <= 0.0 || k1 < 0.004 || k2 < 0.004 || km < 0.02 || cA.w < 0.03 || cB.w < 0.03) ? 0.0 : 1.0;
        float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
        vec2 d = (cB.xy / cB.w - cA.xy / cA.w) * vec2(asp, 1.0); float l = length(d); d = l > 1e-9 ? d / l : vec2(1.0, 0.0);
        // 18/12 («una linea lilla attraversa il testo»): nel cammino il filo passa a un soffio dall'occhio e un suo tratto
        // diventava una riga lunga quanto lo schermo. Come i tratti del sito, a un passo dall'occhio si dissolve
        vVic = smoothstep(0.06 * uR, 0.5 * uR, min(cA.w, cB.w)) * (1.0 - smoothstep(0.2, 0.5, l));
        // e dove corre quasi lungo lo sguardo (il cammino passa vicino al centro della stanza, il «noi», per cui passa anche
        // il filo) i suoi tratti, visti di punta, si allineano in una riga dritta verso il centro dello schermo: di punta
        // il filo si dissolve
        vec3 dd = B - A, vv = 0.5 * (A + B) - cameraPosition; float ld = length(dd) * length(vv);
        vVic *= 1.0 - smoothstep(0.95, 0.99, ld > 1e-9 ? abs(dot(dd, vv)) / ld : 0.0);
        // nella luce il percorso del film ha un corpo nella scena: largo al presente, sottile nel passato, fine se lontano
        vec3 acr = normalize(cross(B - A + vec3(1e-6), cameraPosition - vP));
        vec4 e = projectionMatrix * viewMatrix * vec4(vP + acr * (uR * 0.013 * (0.18 + 0.82 * vA)), 1.0);
        float px = abs(dot((e.xy / max(e.w, 0.03) - c.xy / c.w) * vec2(asp, 1.0), vec2(-d.y, d.x))) / uPx;
        vAria = clamp((-(viewMatrix * vec4(vP, 1.0)).z - uProf.x) / max(uProf.y - uProf.x, 1e-3), 0.0, 1.0);
        float wpx = uLato < -0.5 ? 0.6 + 1.9 * vA : clamp(px, 0.7, 40.0);
        gl_Position = c + vec4(-d.y / asp, d.x, 0.0, 0.0) * (wpx * uPx * aS * c.w); }`,
    fragmentShader: `uniform float uK, uLato, uR, uLontano; uniform vec3 uC; varying float vS, vOk, vA, vW, vAria, vVic; varying vec3 vCol, vP;
      void main(){ if (vOk < 0.5 || vVic < 0.002) discard; if (uLato > 0.5 && vW < 0.0) discard; if (uLato < -0.5 && vW > 0.0) discard;
        float lat = abs(vS), fade = exp(-max(length(vP - uC) - 2.0 * uR, 0.0) / uLontano) * vVic;
        ${add ? 'float a = (1.0 - smoothstep(0.35, 1.0, lat)) * (0.35 + 0.65 * vA) * uK * fade; gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.35) * a, 1.0);'
    : `// inchiostro steso col pennello: il colore si raccoglie ai bordi, al centro resta piu' chiaro (un altro segno dalla griglia)
        float orlo = smoothstep(0.4, 0.82, lat), a = (0.4 + 0.6 * orlo) * (1.0 - smoothstep(0.86, 1.0, lat));
        a *= (0.3 + 0.7 * vA) * uK * fade * mix(1.0, 0.3, vAria);
        gl_FragColor = vec4(mix(vec3(1.0), mix(vCol * 0.85, vCol * 0.45, orlo), clamp(a, 0.0, 0.95)), 1.0);`} }` }));
  const L = new THREE.Mesh(g, mat(false)), S2 = new THREE.Mesh(g, mat(true));
  for (const m of [L, S2]) { m.frustumCulled = false; m.renderOrder = 6; }
  S2.layers.set(L_PAGINA); SL.add(L); scene.add(S2);
  return { L, S: S2, segmenti: ns };
})();
const PELL = (() => {
  const P = 10, n = Math.floor(NTOT / P), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const Y4 = new Float32Array(n * 4), N = new Float32Array(n), F = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = i * P; Y4.set(aY(qRel(k, _q)), i * 4); N[i] = k; F[i] = fotoDi(k); }
  g.setAttribute('aY4', new THREE.InstancedBufferAttribute(Y4, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 1));
  g.setAttribute('aF', new THREE.InstancedBufferAttribute(F, 1)); g.instanceCount = n;
  const mat = (add) => mio(new THREE.ShaderMaterial({ uniforms: { ...U, ...U_ATL, uTauP: { value: TAU_PELL }, uSz: { value: 0.03 }, uLato: { value: add ? -1 : 1 }, uK: { value: 1 } }, ...(add ? SOMMA : MOLT),
    vertexShader: `${GLC} uniform float uT, uNT, uTauP, uSz, uLato, uPx; attribute vec4 aY4; attribute float aN, aF;
      varying vec2 vUv; varying float vA, vF, vVic;
      void main(){
        float age = mod(uT - aN + uNT, uNT); vA = age < uTauP ? 1.0 - age / uTauP : 0.0;
        float lato = uLato > 0.5 ? step(0.0, aY4.w) : step(aY4.w, 0.0);
        float den; vec3 c = carta(uIM * aY4, den); vec3 q = (c - uC) / uR;
        float s = uSz * uR * (1.0 + dot(q, q)) * 0.5 * (0.3 + 0.7 * vA);
        vec4 mv = viewMatrix * vec4(c, 1.0);
        float px = 2.0 * s * projectionMatrix[1][1] / (max(-mv.z, 1e-3) * 2.0 * uPx);
        vVic = smoothstep(0.04 * uR, 0.25 * uR, -mv.z) * (1.0 - smoothstep(150.0, 330.0, px));
        mv.xy += position.xy * vec2(1.4222, 1.0) * s;
        vUv = position.xy * 0.5 + 0.5; vF = aF;
        gl_Position = (lato < 0.5 || vA <= 0.0 || den < 0.004 || length(q) > 40.0) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uAtl; uniform float uK; varying vec2 vUv; varying float vA, vF, vVic; ${NEGATIVO}
      void main(){
        float cel = floor(vF / 5.0), col = mod(cel, 25.0), row = floor(cel / 25.0);
        vec2 u = clamp(vUv, 0.004, 0.996);
        vec2 at = vec2((col + u.x) / 25.0, 1.0 - (row + 1.0 - u.y) / 14.0); vec3 img = texture2D(uAtl, at).rgb;
        // nessuna cornice: il fermo sfuma ai bordi, come una stampa a contatto, non un riquadro
        float bordo = smoothstep(0.0, 0.1, min(min(vUv.x, 1.0 - vUv.x) * 1.4222, min(vUv.y, 1.0 - vUv.y)));
        float k = (0.55 + 0.45 * vA) * vVic * uK * bordo;
        ${add ? 'gl_FragColor = vec4(clamp(img * 1.35, 0.0, 1.0) * k, 1.0);'
    : 'gl_FragColor = vec4(mix(vec3(1.0), negativo(uAtl, at, img) * 0.94, k), 1.0);'} }` }));
  const L = new THREE.Mesh(g, mat(false)), S2 = new THREE.Mesh(g, mat(true));
  for (const m of [L, S2]) { m.frustumCulled = false; m.renderOrder = 7; }
  S2.layers.set(L_PAGINA); SL.add(L); scene.add(S2);
  return { L, S: S2, fermi: n };
})();
PELL.S.material.uniforms.uK.value = 0.4;                                  // nel buio, sommessa: la struttura deve leggersi

// ------------------------------------------------------------------ i colpi (tamburo, tuono): un'onda dal «noi» al «solo»
const COLPI = (O.COLPI || []).slice().sort((a, b) => a.t - b.t);
function onda() {
  const t = video.currentTime; let c = null;
  for (const k of COLPI) { if (k.t <= t + 1e-3) c = k; else break; }
  if (!c) return [0, 0, 0];
  const e = t - c.t; if (e > 2.6) return [0, 0, 0];
  return [Math.PI * Math.min(1.2, e / 1.15), c.forza * Math.exp(-e / 1.1) * liscio(e / 0.04), e];
}

// ------------------------------------------------------------------ le celle del testo lungo (l'immagine 2 dell'autore)
const SEZ = SEZJ.sezioni.map((s, i) => ({ ...s, i, op: 0, r: null }));
const FACCE_M = mio(new THREE.ShaderMaterial({ uniforms: { ...U, cor: { value: -1 } }, side: THREE.DoubleSide, ...MOLT,
  vertexShader: `${GLC} attribute vec4 aX4; attribute vec2 aC; varying vec2 vC; varying vec3 vP; varying float vDen; varying vec4 vX4;
    void main(){ float den; vP = carta(uIM * aX4, den); vDen = den; vC = aC; vX4 = aX4; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
  // i volumi blu come in una tavola anatomica a penna: chiaroscuro (luce dall'alto a sinistra), tratteggio che segue la
  // forma della cella (curve di livello nelle sue coordinate: e' legato alla materia, non allo schermo), piu' fitto e
  // incrociato nell'ombra, contorni blu. Restano trasparenti: si vede cio' che sta dietro.
  fragmentShader: `uniform float cor; uniform vec3 uC; uniform float uR, uLontano; varying vec2 vC; varying vec3 vP; varying float vDen; varying vec4 vX4;
    float tratti(float h, float u){                     // linee a h intero, spezzate in tratti brevi e sfalsati lungo u
      float w = max(fwidth(h), 1e-5), i = floor(h + 0.5), l = 1.0 - smoothstep(0.3 * w, 1.0 * w, abs(h - i));
      float s = fract(u + fract(sin(i * 12.9898) * 43758.5453));
      return l * smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.66, 0.8, s)) * (1.0 - smoothstep(0.12, 0.25, w)); }
    void main(){ if (vDen < 0.004) discard;
      vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.0) n = -n;
      float fr = pow(1.0 - dot(n, v), 2.2), sel = (abs(vC.x - cor) < 0.5 || abs(vC.y - cor) < 0.5) ? 1.0 : 0.0;
      float tono = 1.0 - clamp(dot(normalize((viewMatrix * vec4(n, 0.0)).xyz), vec3(-0.4848, 0.6681, 0.5645)), 0.0, 1.0);
      float h1 = dot(vX4, vec4(0.43, 0.61, -0.37, 0.55)) * 120.0, h2 = dot(vX4, vec4(-0.52, 0.18, 0.66, 0.5)) * 120.0;
      float tr = tratti(h1, 0.16 * h2) * smoothstep(0.5, 0.8, tono) + 0.6 * tratti(h2, 0.16 * h1) * smoothstep(0.82, 0.97, tono);
      vec3 b = vec3(${B0c.map((x) => Math.max(0, 1 - (1 - x) * 2.2).toFixed(4)).join(', ')});           // i contorni blu
      // 18/12 («volumi blu ancora troppo piatti e invasivi»): le celle vicine a chi guarda si sciolgono prima (erano le
      // grandi lastre ai lati), e quelle che stanno davanti alla stanza la lasciano vedere
      float dv = distance(vP, cameraPosition), dr = length(cameraPosition - uC);
      float k = exp(-max(length(vP - uC) - 2.0 * uR, 0.0) / (1.4 * uLontano)) * smoothstep(0.1 * uR, 1.1 * uR, dv);
      { vec3 rd = (vP - cameraPosition) / max(dv, 1e-4), oc = cameraPosition - uC; float bb = dot(oc, rd), cc = dot(oc, oc) - uR * uR, hh = bb * bb - cc;
        if (cc > 0.0 && hh > 0.0 && dv < -bb - sqrt(hh)) k *= mix(1.0, 0.3, smoothstep(0.0, 0.35 * uR, sqrt(hh))); }
      // prospettiva aerea, come nelle tavole: le celle oltre la stanza si sciolgono nella carta (prima il blu delle
      // lontane copriva tutto il fondo); vicino alla stanza il corpo resta pieno
      k *= 0.1 + 0.9 * exp(-max(dv - dr - 0.5 * uR, 0.0) / (0.36 * uLontano));
      // il corpo sta nell'ombra e verso il contorno, come una membrana vista in trasparenza: il centro di ogni faccia
      // rivolta a chi guarda resta quasi carta, il bordo si addensa e si stringe (ogni cella si legge come un volume)
      vec3 c = mix(vec3(1.0), mix(b, vec3(1.0), 0.45), (0.01 + 0.16 * tono * tono * (0.35 + 0.65 * fr)) * k)  // il corpo
             * mix(vec3(1.0), b * 0.82, 0.42 * pow(fr, 1.6) * k)                                         // il contorno
             * mix(vec3(1.0), b * 0.5, clamp(0.24 * tr, 0.0, 0.3) * k)                // il tratteggio, solo nell'ombra
             * mix(vec3(1.0), b * 0.6, 0.12 * sel * k);
      gl_FragColor = vec4(c, 1.0); }` }));
const SPIGOLI_M = mio(new THREE.ShaderMaterial({ uniforms: { ...U }, side: THREE.DoubleSide, ...MOLT,
  vertexShader: `${GLC} uniform float uPx; attribute vec4 aA4, aB4; attribute float aE, aS; varying float vS, vOk; varying vec3 vP;
    void main(){
      float k1, k2; vec3 A = carta(uIM * aA4, k1), B = carta(uIM * aB4, k2);
      bool fine = aE > 0.5; vP = fine ? B : A; vS = aS;
      vec4 cA = projectionMatrix * viewMatrix * vec4(A, 1.0), cB = projectionMatrix * viewMatrix * vec4(B, 1.0), c = fine ? cB : cA;
      vOk = (k1 < 0.004 || k2 < 0.004 || cA.w < 0.03 || cB.w < 0.03) ? 0.0 : 1.0;
      float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
      vec2 d = (cB.xy / cB.w - cA.xy / cA.w) * vec2(asp, 1.0); float l = length(d); d = l > 1e-9 ? d / l : vec2(1.0, 0.0);
      vOk *= 1.0 - smoothstep(0.2, 0.5, l);                                  // a un soffio dall'occhio: niente righe sullo schermo
      gl_Position = c + vec4(-d.y / asp, d.x, 0.0, 0.0) * (1.25 * uPx * aS * c.w); }`,
  fragmentShader: `uniform vec3 uC; uniform float uR, uLontano; varying float vS, vOk; varying vec3 vP;
    void main(){ if (vOk < 0.002) discard; float a = vOk * (1.0 - smoothstep(0.3, 1.0, abs(vS))) * 0.08 * exp(-max(length(vP - uC) - 2.0 * uR, 0.0) / (1.4 * uLontano));
      gl_FragColor = vec4(mix(vec3(1.0), vec3(0.09, 0.1, 0.13), a), 1.0); }` }));
const FONTE_T = 'Georgia, "Times New Roman", serif';
function etichetta(testo, px = 40) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `${px}px ${FONTE_T}`; const w = Math.ceil(x.measureText(testo).width) + 64;
  c.width = w; c.height = Math.round(px * 1.6);
  x.font = `${px}px ${FONTE_T}`; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(22,25,30,0.95)'; x.beginPath(); x.arc(22, c.height / 2, 7, 0, 2 * Math.PI); x.fill();
  x.shadowColor = 'rgba(237,227,207,0.95)'; x.shadowBlur = 10; x.fillStyle = '#1d1813'; x.fillText(testo, 44, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
  sp.center.set(22 / w, 0.5); sp.renderOrder = 30; sp.frustumCulled = false; sp.visible = false; SL.add(sp);
  return { sp, asp: w / c.height, ax: 22 / w };
}
let CELLE = null;
{
  const lun = SEZ.map((z) => (z.blocchi || []).reduce((t, b) => t + String(b.x || '').length, 0) + 1);
  const wk = new Worker(new URL('./tu4_celle.js', import.meta.url), { type: 'module' });
  wk.onmessage = (ev) => {
    const { S, F, FC, SG, ms } = ev.data;
    SEZ.forEach((z, i) => { z.Y = S[i]; Object.assign(z, etichetta(/^\d+$/.test(z.id) ? `${z.id} · ${z.titolo}` : z.titolo)); });
    { const nv = F.length / 4, aC = new Float32Array(nv * 2);
      for (let t = 0; t < FC.length / 2; t++) for (let k = 0; k < 3; k++) { aC[(3 * t + k) * 2] = FC[2 * t]; aC[(3 * t + k) * 2 + 1] = FC[2 * t + 1]; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      g.setAttribute('aX4', new THREE.BufferAttribute(F, 4)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 2));
      const m = new THREE.Mesh(g, FACCE_M); m.frustumCulled = false; m.renderOrder = 9; SL.add(m); }
    { const ns = SG.length / 8, aA = new Float32Array(ns * 16), aB = new Float32Array(ns * 16), aE = new Float32Array(ns * 4), aS = new Float32Array(ns * 4), idx = new Uint32Array(ns * 6);
      for (let s = 0; s < ns; s++) { for (let v = 0; v < 4; v++) { aA.set(SG.subarray(s * 8, s * 8 + 4), (s * 4 + v) * 4); aB.set(SG.subarray(s * 8 + 4, s * 8 + 8), (s * 4 + v) * 4); aE[s * 4 + v] = v >> 1; aS[s * 4 + v] = v & 1 ? 1 : -1; }
        const o = s * 4; idx.set([o, o + 1, o + 3, o, o + 3, o + 2], s * 6); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ns * 12), 3));
      g.setAttribute('aA4', new THREE.BufferAttribute(aA, 4)); g.setAttribute('aB4', new THREE.BufferAttribute(aB, 4));
      g.setAttribute('aE', new THREE.BufferAttribute(aE, 1)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      const m = new THREE.Mesh(g, SPIGOLI_M); m.frustumCulled = false; m.renderOrder = 10; SL.add(m); }
    CELLE = { ms, facce: F.length / 12, spigoli: SG.length / 8 }; console.log('tu4: celle del testo', CELLE); wk.terminate();
    preparaTutto();
  };
  wk.postMessage({ lun, liv: 4 });
}

// ------------------------------------------------------------------ il sito piegato dalla rotazione dell'ipersfera
// Ogni proiezione di un punto della scena del sito passa per S3: carta inversa, rotazione IM, carta. Con IM = identita'
// (dentro, sempre) il sito e' quello di sempre.
const PIEGA_U = { tu4M: { value: IM }, tu4On: { value: 0 }, tu4C: { value: SCw }, tu4R: { value: SR } };
// Un triangolo del sito che, ruotato, scavalca il polo della carta (il «solo», all'infinito) ha i vertici all'infinito
// da parti opposte: disegnato dritto, attraverserebbe lo schermo. Nell'ipersfera e' minuscolo e lontanissimo, e i suoi
// vertici stanno tutti oltre 12 raggi: non si disegna la parte del sito che sta oltre (la distanza, interpolata, da' un
// orlo continuo; il 18/12 un segno a scatto tagliava triangoli interi e lasciava sulle pareti un orlo a gradini).
const PIEGA_GLSL = `
uniform mat4 tu4M; uniform float tu4On; uniform vec3 tu4C; uniform float tu4R; varying float vTu4K;
vec3 tu4iper(vec3 p){ if (tu4On < 0.5) return p; vec3 x = (p - tu4C) / tu4R; float r2 = dot(x, x); vec4 Y = tu4M * (vec4(2.0 * x, r2 - 1.0) / (r2 + 1.0));
  float den = max(1.0 - Y.w, 0.005), l = length(Y.xyz), rr = sqrt(max(1.0 + Y.w, 0.0) / den); vTu4K = max(vTu4K, rr);
  return tu4C + tu4R * (l > 1e-7 ? Y.xyz / l : vec3(0.0)) * rr; }
`;
const MAIN_RE = /void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/;
function piegaShader(src) {
  const chiave = 'modelViewMatrix * vec4('; let out = '', i = 0, n = 0;
  for (;;) {
    const j = src.indexOf(chiave, i); if (j < 0) { out += src.slice(i); break; }
    let k = j + chiave.length, liv = 1;
    while (k < src.length && liv > 0) { const c = src[k]; if (c === '(') liv++; else if (c === ')') liv--; k++; }
    const m = /^([\s\S]*),\s*1\.0\s*$/.exec(src.slice(j + chiave.length, k - 1));
    if (!m) { out += src.slice(i, k); i = k; continue; }
    out += src.slice(i, j) + `(viewMatrix * vec4(tu4iper((modelMatrix * vec4(${m[1]}, 1.0)).xyz), 1.0))`; i = k; n++;
  }
  return [out, n];
}
let piegati = 0;
function piegaTutto() {
  const visti = new Set();
  scene.traverse((o) => {
    const m = o.material; if (!m || !m.isShaderMaterial || m.isRawShaderMaterial || m.userData.tu4 || m.userData.tu4piega || visti.has(m)) return; visti.add(m);
    const [v, k] = piegaShader(m.vertexShader); if (!k || !MAIN_RE.test(v) || !MAIN_RE.test(m.fragmentShader)) return;
    m.vertexShader = PIEGA_GLSL + v.replace(MAIN_RE, (s) => `${s} vTu4K = 0.0;`);
    m.fragmentShader = 'varying float vTu4K;\n' + m.fragmentShader.replace(MAIN_RE, (s) => `${s} if (vTu4K > 12.0) discard;`);
    Object.assign(m.uniforms, PIEGA_U); m.userData.tu4piega = true; m.needsUpdate = true; piegati++;
  });
}
piegaTutto();
// Da fuori, la stanza buia mostra la struttura in piccolo e i grafici delle aste (la cosa piu' luminosa) la coprivano:
// con la luce di fuori i grafici si abbassano e il sito (struttura, veli, neuriti) si alza (filtro sulla sua tela,
// legato alla luce: dentro tutto resta com'e'). app.js non e' toccato: il guadagno entra nel suo shader da qui.
const GAIN_U = { tu4GG: { value: 1 } };
let graficiPatch = 0;
{
  const chiave = 'vCol *= k * (1.0 + 1.4 * scarica.x); vSide = aSide;', visti = new Set();
  scene.traverse((o) => {
    const m = o.material; if (!m || !m.isShaderMaterial || visti.has(m) || m.userData.tu4gain || !m.vertexShader.includes(chiave)) return; visti.add(m);
    m.vertexShader = 'uniform float tu4GG;\n' + m.vertexShader.replace(chiave, 'vCol *= k * (1.0 + 1.4 * scarica.x) * (f1.z > 0.5 ? tu4GG : 1.0); vSide = aSide;');
    Object.assign(m.uniforms, GAIN_U); m.userData.tu4gain = true; m.needsUpdate = true; graficiPatch++;
  });
}
let filtroGl = '';
function filtroSito(g) {                                                 // g = luce di fuori (0 dentro, 1 fuori)
  GAIN_U.tu4GG.value = 1 - 0.6 * g;
  const f = g > 0.01 ? `brightness(${(1 + 0.3 * g).toFixed(2)}) contrast(${(1 + 0.06 * g).toFixed(2)})` : '';
  if (f !== filtroGl) { filtroGl = f; renderer.domElement.style.filter = f; }
}
// La pelle della stanza. Da fuori il sito mostra solo l'interno della parete di fondo (la parete e' disegnata dal suo
// rovescio): quando il film non vi passa, la stanza e' un disco nero. Ma la parete e' uno schermo: da fuori il film si
// vede anche sulla parete vicina, da dietro, rovesciato, come su una tela da retroproiezione. Stesso shader della parete
// (stessi uniformi: stesse immagini nello stesso istante), lato esterno, sommato con poca forza: piu' denso sul bordo,
// dove la pelle si vede di taglio, rado al centro, dove lascia vedere la struttura.
const PELLE = (() => {
  const SF = O.sfera.material, fin = 'gl_FragColor = vec4(mix(o, kn, step(vec3(ginocchio), o)), 1.0);';
  if (!SF || !SF.fragmentShader || !SF.fragmentShader.includes(fin)) { console.warn('tu4: pelle non trovata'); return null; }
  const u = { tu4Pelle: { value: 0 }, tu4SC: { value: SCw }, tu4SR: { value: SR } };
  Object.assign(SF.uniforms, u);
  // la pelle porta anche la memoria fosforescente della parete (quella della variante chiara, piu' bassa): quando il
  // presente e' buio la stanza, da fuori, resta la sfera del film che vi e' passato, non un disco nero. Dentro nulla cambia
  const MEM = 'vec3 mem = (mB * kB + (mL + mLf * kF * (1.0 - smoothstep(0.01, 0.08, lL))) * kL) * filmOn + mM * kM;';
  let fs0 = SF.fragmentShader;
  if (fs0.includes(MEM)) fs0 = fs0.replace(MEM, 'vec3 mem = (mB * kB + (mL + mLf * 0.5 * (1.0 - smoothstep(0.01, 0.08, lL))) * 1.3) * filmOn + mM * 0.42;');
  else console.warn('tu4: memoria della pelle non trovata');
  const fs = 'uniform float tu4Pelle; uniform vec3 tu4SC; uniform float tu4SR;\n' + fs0.replace(fin,
    `vec3 tu4n = normalize(vD); float tu4mu = abs(dot(tu4n, normalize(cameraPosition - (tu4SC + tu4SR * tu4n))));
  gl_FragColor = vec4(mix(o, kn, step(vec3(ginocchio), o)) * tu4Pelle * (0.34 + 0.66 * pow(1.0 - tu4mu, 1.4)), 1.0);`);
  const m = new THREE.ShaderMaterial({ uniforms: SF.uniforms, vertexShader: SF.vertexShader, fragmentShader: fs, side: THREE.FrontSide,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  m.userData.tu4 = true;
  const mesh = new THREE.Mesh(O.sfera.geometry, m);
  mesh.position.copy(SCw); mesh.scale.setScalar(SR); mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.layers.set(L_PAGINA); mesh.visible = false;
  scene.add(mesh);
  return { m: mesh, u: u.tu4Pelle, k: 0 };
})();
function pelle(dt) {
  if (!PELLE) return;
  const dc = camera.position.distanceTo(SCw) / SR;
  const t = (st4.modo === 'fuori' && !st4.quarta) || st4.modo === 'passa' || st4.modo === 'torna' ? liscio((dc - 1.04) / 0.4) : 0;
  PELLE.k += (t - PELLE.k) * (dt > 0 ? 1 - Math.exp(-dt / 0.4) : 1);
  PELLE.u.value = 0.75 * PELLE.k * gLuce; PELLE.m.visible = PELLE.u.value > 0.002;
}

// ------------------------------------------------------------------ tempo del film e giro del ciclo
let giro = 0, tPrecFilm = null, nRel = 0;
function aggiornaTempo() {
  const t = video.currentTime;
  if (tPrecFilm != null && t < tPrecFilm - 30) giro = (giro + 1) % 6;
  tPrecFilm = t;
  nRel = ((giro * NF + t * FPS - INIZIO) % NTOT + NTOT) % NTOT;
  U.uT.value = nRel;
}

// ------------------------------------------------------------------ modi: dentro, passaggio, fuori, ritorno, cammino
const st4 = { modo: 'dentro', t0: 0, dur: 1, phi: 0, verso: 0, quarta: null, occhi: null, P0: new THREE.Vector3(), S: new THREE.Vector3(),
  orb: { az: 0, el: 0.25, dist: 2.7 * SR, vaz: 0, vel: 0, vd: 0 }, inattivo: 0, lettura: false };
const camP = new THREE.Vector3(), camQ = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), SU = new THREE.Vector3(0, 1, 0);
// fuori si guarda un poco sopra la stanza: entrano nel quadro anche il corridoio e il posto delle Σ successive
const MIRA = SCw.clone().add(new THREE.Vector3(0, 0.5 * SR, 0));
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
function guardaVerso(p, bersaglio, q) { _m4.lookAt(p, bersaglio, SU); return q.setFromRotationMatrix(_m4); }
function versoDi(q, out) { return out.set(0, 0, -1).applyQuaternion(q); }
function raggioParete(P, u) {                                            // t > 0 per cui |P + t u - SCw| = SR
  const o = _d.copy(P).sub(SCw), b = o.dot(u), c = o.lengthSq() - SR * SR, h = b * b - c; return -b + Math.sqrt(Math.max(h, 0));
}
// UN tasto, un passo alla volta: dentro si scopre l'ipersfera; fuori la si rovescia; rovesciata, la si attraversa, e
// attraversandola si rientra nella stanza dalla parte opposta. Ogni passo lo sceglie chi guarda. Il rientro e' accanto.
const bPasso = document.getElementById('t4-passo'), bRientra = document.getElementById('t4-rientra');
// ogni passo: una riga che lo dice, una in corsivo che ne dice l'immagine (l'autore: «non dire semplicemente scopri
// l'ipersfera, rendi il testo del tasto piu' bello»); al passaggio del puntatore, la frase intera
const TAPPE = {
  scopri: ["Esci dall'ombra", "e scopri l'ipersfera", 'Attraversi la parete del film, esci dalla tua ombra e vedi la stanza da fuori. Poi puoi muoverti liberamente.'],
  rovescia: ['Rovescia dentro e fuori', 'un giro nella quarta dimensione', "L'ipersfera ruota nella quarta dimensione, per un giro intero: guarda che cosa diventano la stanza e la luce."],
  attraversa: ['Cammina dritto', 'e la stanza ti ritrova', "Vai dritto, in prima persona: attraversi la stanza, la luce che sta oltre, e rientri dall'altra parte."],
};
st4.tappa = 'scopri';
function tasti() {
  const fuori = st4.modo !== 'dentro';
  document.body.classList.toggle('fuori', fuori);
  let t = st4.tappa, corso = false;
  if (st4.modo === 'dentro') t = 'scopri';
  else if (st4.modo === 'passa' || st4.modo === 'torna') { t = 'scopri'; corso = true; }
  else if (st4.modo === 'occhi') { t = 'attraversa'; corso = true; }
  else if (st4.quarta) { t = 'rovescia'; corso = true; }
  bPasso.dataset.tappa = t; bPasso.classList.toggle('in-corso', corso);
  const [riga, imm, frase] = TAPPE[t];
  bPasso.querySelector('.t b').textContent = riga; bPasso.querySelector('.t i').textContent = imm; bPasso.title = frase;
  bRientra.classList.toggle('visibile', st4.modo === 'fuori' || (st4.modo === 'passa' && st4.dir > 0) || (st4.modo === 'occhi' && !(st4.occhi && st4.occhi.svelto)));
}
const qIn = new THREE.Quaternion(), qOut = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function esci() {                                                       // dall'ombra: dritti attraverso la parete, poi ci si volta
  if (st4.modo !== 'dentro') return;
  st4.P0.copy(camera.position); qIn.copy(camera.quaternion);
  const u = _a.copy(camera.position).sub(CENTRO); if (u.lengthSq() < 1e-4) versoDi(camera.quaternion, u); u.normalize();
  st4.u = u.clone(); st4.S.copy(camera.position).addScaledVector(u, raggioParete(camera.position, u));
  const fd = _b.copy(st4.S).sub(SCw).normalize(), az = Math.atan2(fd.x, fd.z), el = THREE.MathUtils.clamp(0.3 + 0.35 * fd.y, 0.14, 0.5);
  st4.H = MIRA.clone().add(_c.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(3.1 * SR));
  // 18/12: a 9 s l'uscita risultava troppo lenta
  st4.modo = 'passa'; st4.t0 = performance.now(); st4.dur = 6000; st4.pu = 0; st4.dir = 1; camP.copy(camera.position); camQ.copy(camera.quaternion);
  tasti();
}
function passoPassa(ora, dt) {
  // il passaggio avanza col tempo; «rientra» lo fa tornare indietro dal punto raggiunto, piu' svelto
  st4.pu = THREE.MathUtils.clamp(st4.pu + st4.dir * (st4.dir < 0 ? 1.8 : 1) * dt * 1000 / st4.dur, 0, 1);
  const u = st4.pu, d = st4.S.distanceTo(st4.P0);
  if (st4.dir < 0 && u <= 0) {
    camP.copy(st4.P0); camQ.copy(qIn); O.guarda(st4.P0, _c.copy(st4.P0).add(versoDi(qIn, _b)));
    st4.modo = 'dentro'; st4.tappa = 'scopri'; st4.dopoPassa = null; tasti(); return d;
  }
  const a = liscio(u / 0.22), b = liscio((u - 0.16) / 0.42), c = liscio((u - 0.42) / 0.58);
  // 1: ci si volge verso la propria ombra; 2: dritti fino oltre la parete; 3: ci si allontana, voltandosi verso la stanza
  const P1 = _a.copy(st4.S).addScaledVector(st4.u, 0.12 * SR);
  camP.copy(st4.P0).lerp(P1, b * b * (1.6 - 0.6 * b));
  // il terzo tratto parte dal punto raggiunto (non da P1: niente salto) e c ha derivata nulla all'inizio: posizione e
  // velocita' si raccordano
  if (c > 0) camP.lerp(st4.H, c).addScaledVector(SU, Math.sin(Math.PI * c) * 0.25 * SR);
  guardaVerso(st4.P0, _c.copy(st4.P0).add(st4.u), _q1); _q2.copy(qIn).slerp(_q1, a);
  guardaVerso(camP, MIRA, qOut); camQ.copy(_q2).slerp(qOut, liscio((u - 0.4) / 0.42));   // fuori ci si volta presto
  if (u >= 1 && st4.dir > 0) {
    const r = _d.copy(camP).sub(MIRA); st4.orb.dist = r.length(); st4.orb.az = Math.atan2(r.x, r.z); st4.orb.el = Math.asin(r.y / st4.orb.dist);
    st4.modo = 'fuori'; st4.inattivo = 0; st4.tappa = 'rovescia'; tasti();
  }
  return d;
}
function passoFuori(dt) {
  const o = st4.orb, lv = nav.leva, t = nav.tasti, k = 1 - Math.exp(-dt / 0.35);
  const tx = (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0) + lv.x;
  const ty = (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0) - (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0) + lv.y;
  const tz = (t.has('KeyE') ? 1 : 0) - (t.has('KeyQ') ? 1 : 0) + nav.quota;
  const comandi = Math.abs(tx) + Math.abs(ty) + Math.abs(tz) > 0.02;
  st4.inattivo = comandi || trascina.attivo ? 0 : st4.inattivo + dt;
  const auto = 0.045 * liscio((st4.inattivo - 3) / 3);                  // fermi: la stanza gira piano davanti
  o.vaz += ((-tx * 0.9 + auto) - o.vaz) * k; o.vel += (tz * 0.6 - o.vel) * k; o.vd += (-ty * 0.55 - o.vd) * k;
  o.az += o.vaz * dt; o.el = THREE.MathUtils.clamp(o.el + o.vel * dt, -1.35, 1.35); o.dist = THREE.MathUtils.clamp(o.dist * Math.exp(o.vd * dt), 1.65 * SR, 9 * SR);
  camP.set(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(o.dist).add(MIRA);
  guardaVerso(camP, MIRA, _q1); camQ.slerp(_q1, 1 - Math.exp(-dt / 0.12));
}
function rientra() {                                                    // dal fuori: si torna alla parete e si rientra
  if (st4.modo !== 'fuori') return;
  if (st4.quarta) { st4.quarta.fine = true; st4.dopo = rientra; return; }
  chiudiScheda();
  st4.modo = 'torna'; st4.t0 = performance.now(); st4.dur = 7000;
  st4.R0 = camP.clone(); st4.Rq = camQ.clone();
  const dir = _a.copy(camP).sub(SCw).normalize();
  st4.Sr = SCw.clone().addScaledVector(dir, SR);
  st4.Pin = st4.P0.distanceTo(SCw) > 1e-3 && st4.P0.clone().sub(SCw).normalize().dot(dir) > 0.6 ? st4.P0.clone() : SCw.clone().addScaledVector(dir, 0.62 * SR);
  tasti();
}
function passoTorna(ora) {
  const u = Math.min(1, (ora - st4.t0) / st4.dur), a = liscio(u / 0.55), b = liscio((u - 0.45) / 0.55);
  const fuoriP = _a.copy(st4.Sr).sub(SCw).multiplyScalar(1.08).add(SCw);
  camP.copy(st4.R0).lerp(fuoriP, a); if (b > 0) camP.lerp(st4.Pin, b);
  guardaVerso(camP, SCw, _q1); guardaVerso(st4.Pin, CENTRO, _q2); camQ.copy(st4.Rq).slerp(_q1, liscio(u / 0.3)).slerp(_q2, b);
  if (u >= 1) { O.guarda(st4.Pin, CENTRO); st4.modo = 'dentro'; st4.tappa = 'scopri'; tasti(); }
}
// la quarta dimensione: tutta l'ipersfera ruota in un piano che contiene la direzione della quarta coordinata (come la
// GIF di Wikimedia). La stanza si gonfia, la parete diventa un piano, poi la stanza avvolge il fuori; un giro e torna.
const _r4 = new THREE.Vector4(), _G = new THREE.Matrix4();
function quarta() {
  if (st4.modo !== 'fuori' || st4.quarta) return;
  chiudiScheda();
  const r = _a.set(1, 0, 0).applyQuaternion(camQ);
  st4.quarta = { asse: new THREE.Vector4(r.x, r.y, r.z, 0), phi: 0, v: 0, fine: false }; tasti();
}
function passoQuarta(dt) {
  const q = st4.quarta; if (!q) return;
  // il passo della rotazione di prima (l'autore: «mi piaceva l'animazione che avevi per i tre tasti precedenti»): costante
  const vmax = 2 * Math.PI / 24, meta = q.fine ? (q.phi < Math.PI ? 0 : 2 * Math.PI) : 2 * Math.PI;
  if (q.fine) q.phi += THREE.MathUtils.clamp((meta - q.phi) * 1.4, -0.9, 0.9) * dt;
  else { q.v += (vmax - q.v) * (1 - Math.exp(-dt / 2.5)); q.phi += q.v * Math.min(1, (2 * Math.PI - q.phi) / 0.8 + 0.12) * dt; }
  if (Math.abs(q.phi - meta) < 0.004 || q.phi >= 2 * Math.PI) {
    const compiuto = !q.fine || meta > Math.PI;
    st4.quarta = null; IM.identity(); if (compiuto) st4.tappa = 'attraversa'; tasti();
    if (st4.dopo) { const f = st4.dopo; st4.dopo = null; f(); } return;
  }
  piano(q.asse, EW4, q.phi, IM);
}
// attraversare l'ipersfera, con l'ottica vera: il «cammina» di prima, che l'autore ha chiesto di riprendere («si capiva
// il tutto»). Chi guarda si porta al centro della carta (il mondo ruota per tenerlo dove era) e va dritto dove guarda
// (fuori si guarda la stanza), lungo un cerchio massimo: la parete gli viene incontro e passa per l'occhio (orizzonte),
// la stanza e la struttura, la parete opposta, la luce, il punto piu' vicino al «solo», di nuovo la luce dalla parte
// da cui era partito; e la stanza lo ritrova. Rientra (dalla parte opposta a quella da cui ne era uscito camminando) e
// si ferma dentro, a meta' raggio, rivolto alla struttura. Non si torna al punto di partenza: si resta dentro.
const _E = new THREE.Vector4(), _B = new THREE.Vector4(), _W = new THREE.Matrix4(), _G2 = new THREE.Matrix4(), _R4 = new THREE.Matrix4();
const C0 = new THREE.Vector4(0, 0, 0, -1), _qm = new THREE.Quaternion();
function centratore(E, B) {                                              // il piano che porta E al centro della carta
  B.set(E.x * E.w, E.y * E.w, E.z * E.w, -1 + E.w * E.w); const lb = B.length();
  if (lb > 1e-6) B.multiplyScalar(1 / lb); else B.set(0, 0, 1, 0);
  return lb > 1e-6 ? Math.acos(THREE.MathUtils.clamp(-E.w, -1, 1)) : 0;
}
// profilo del cammino: parte piano, va a passo costante, arriva piano (0..1 -> 0..1, velocita' continua)
function profilo(x, a) {
  x = THREE.MathUtils.clamp(x, 0, 1);
  const F = (y) => { const u = y / a; return a * (u * u * u - 0.5 * u * u * u * u); };
  return (x < a ? F(x) : x > 1 - a ? (1 - a) - F(1 - x) : 0.5 * a + (x - a)) / (1 - a);
}
const W_ARRIVO = -0.6;                                                   // quota dell'arrivo: a meta' raggio della stanza (r = 0,5)
const V_CAMMINO = 0.3;                                                   // radianti di S3 al secondo (prima 0,27 per un giro solo)
function attraversa() {
  if (st4.modo !== 'fuori' || st4.quarta) return;
  chiudiScheda();
  suS3(camP, _E); const al = centratore(_E, _B);
  const f = versoDi(camQ, _a), f4 = new THREE.Vector4(f.x, f.y, f.z, 0);  // dritti dove si guarda, come prima
  // lungo il cammino la quota dell'occhio e' w(phi) = E.w cos phi + F.w sin phi = A cos(phi - alfa), con F la direzione
  // del passo nel mondo. Si arriva dove w scende a W_ARRIVO: al primo passaggio nella stanza (entrando o uscendo dalla
  // meta' interna), e davvero al primo rientro dopo il punto piu' vicino al «solo» (w massima)
  piano(_E, _B, al, _G); const F = f4.clone().applyMatrix4(_Mt.copy(_G).transpose());
  const A = Math.hypot(_E.w, F.w), alfa = Math.atan2(F.w, _E.w), x = Math.acos(THREE.MathUtils.clamp(W_ARRIVO / A, -1, 1));
  const pA = alfa + x, pB = alfa + 2 * Math.PI - x, fine = alfa > 0 ? pA : pA + 2 * Math.PI;
  st4.occhi = { E: _E.clone(), B: _B.clone(), al, IM0: IM.clone(), f4, fase: 'avvio', t: 0, phi: 0, v: 0, fine, k: 1, svelto: false,
    tappe: alfa > 0 ? [fine] : [pA, pB, fine] };
  st4.modo = 'occhi'; tasti();
}
function affretta() {                                                    // «rientra» nel cammino: al primo arrivo davanti, svelti
  const o = st4.occhi; if (!o || o.svelto) return;
  o.svelto = true;
  if (o.fase !== 'arriva') o.fine = o.tappe.find((p) => p >= o.phi + 0.12) ?? o.fine;
}
function passoAttraversa(dt) {
  const o = st4.occhi;
  o.k += ((o.svelto ? 3.2 : 1) - o.k) * (1 - Math.exp(-dt / 0.6)); o.t += dt * o.k;   // «rientra»: lo stesso cammino, piu' svelto
  if (o.fase === 'avvio' || o.fase === 'cammina') {
    let s = 1;
    if (o.fase === 'avvio') {                                            // ci si porta al centro (lo sguardo resta libero)
      s = liscio(o.t / 2.2);
      if (o.t >= 2.2) { o.fase = 'cammina'; o.t = 0; }
    } else {                                                             // il passo di prima: parte piano, poi costante
      const dk = dt * o.k, resto = o.fine - o.phi;                       // e si posa piano all'arrivo
      o.v += (V_CAMMINO - o.v) * (1 - Math.exp(-dk / 1.6));
      o.phi = Math.min(o.fine, o.phi + o.v * o.k * Math.min(1, resto / 0.35 + 0.25) * dt);
    }
    o.s = s;                                                             // al centro della carta: l'ottica vera (uVera)
    piano(o.E, o.B, s * o.al, _G); IM.multiplyMatrices(_G, o.IM0);
    if (o.phi > 0) { piano(o.f4, EW4, -o.phi, _W); IM.premultiply(_W); }
    _y.copy(o.E).applyMatrix4(_G); const den = Math.max(1 - _y.w, 1e-4); camP.set(_y.x / den, _y.y / den, _y.z / den).multiplyScalar(SR).add(SCw);
    if (o.fase === 'cammina' && o.phi >= o.fine - 1e-4) {
      // arrivati: dove si e' davvero (nel mondo) e il piano che di li' riporta alla carta della stanza. Le due rotazioni
      // stanno nello stesso piano e coincidono; l'eventuale scarto numerico e' un giro attorno all'occhio, compensato
      // sulla camera (niente salto)
      o.E2 = C0.clone().applyMatrix4(_Mt.copy(IM).transpose()); o.B2 = new THREE.Vector4(); o.al2 = centratore(o.E2, o.B2);
      piano(o.E2, o.B2, o.al2, _G2); _R4.multiplyMatrices(_G2, _Mt.copy(IM).transpose());
      const r = _R4.elements; _Mt.set(r[0], r[4], r[8], 0, r[1], r[5], r[9], 0, r[2], r[6], r[10], 0, 0, 0, 0, 1);
      _qm.setFromRotationMatrix(_Mt); camQ.premultiply(_qm); IM.copy(_G2);
      const den2 = Math.max(1 - o.E2.w, 1e-4); o.Pfin = new THREE.Vector3(o.E2.x / den2, o.E2.y / den2, o.E2.z / den2).multiplyScalar(SR).add(SCw);
      o.qA = camQ.clone(); o.qFin = guardaVerso(o.Pfin, CENTRO, new THREE.Quaternion());
      o.fase = 'arriva'; o.t = 0;
    }
    return;
  }
  // la stanza torna alla sua carta: l'occhio va dal centro al punto vero, dentro, dalla parte opposta; lo sguardo si
  // posa sulla struttura
  const v = liscio(o.t / 2.8); o.s = 1 - v;
  piano(o.E2, o.B2, (1 - v) * o.al2, _G2); IM.copy(_G2);
  _y.copy(o.E2).applyMatrix4(_G2); const den = Math.max(1 - _y.w, 1e-4); camP.set(_y.x / den, _y.y / den, _y.z / den).multiplyScalar(SR).add(SCw);
  camQ.copy(o.qA).slerp(o.qFin, v);
  if (o.t >= 2.8) {
    IM.identity(); camP.copy(o.Pfin); camQ.copy(o.qFin); st4.occhi = null;
    O.guarda(o.Pfin, CENTRO); st4.modo = 'dentro'; st4.tappa = 'scopri'; tasti();
  }
}
bPasso.addEventListener('click', () => {
  bPasso.blur(); if (bPasso.classList.contains('in-corso')) return;
  const t = bPasso.dataset.tappa;
  if (t === 'scopri' && st4.modo === 'dentro') esci();
  else if (t === 'rovescia' && st4.modo === 'fuori') quarta();
  else if (t === 'attraversa' && st4.modo === 'fuori') attraversa();
});
bRientra.addEventListener('click', () => {                               // rientrare: sempre possibile, mai in primo piano
  bRientra.blur();
  if (st4.modo === 'passa') st4.dir = -1;                               // si torna indietro dal punto raggiunto
  else if (st4.modo === 'fuori') rientra();
  else if (st4.modo === 'occhi' && st4.occhi) affretta();               // il cammino gia' riporta dentro: piu' svelto
  tasti();
});

// spingere nella propria ombra: vicino alla parete, andando avanti verso di essa per 1,2 s, si esce
let spinta = 0;
function soglia(dt) {
  if (st4.modo !== 'dentro' || dt <= 0) { spinta = 0; return; }
  const r = _a.copy(camera.position).sub(SCw), L = r.length() / SR;
  const fw = versoDi(camera.quaternion, _b), u = _c.copy(camera.position).sub(CENTRO).normalize();
  const t = nav.tasti, avanti = t.has('KeyW') || t.has('ArrowUp') || nav.leva.y > 0.35 || nav.spinta > 0.02;
  if (L > 0.86 && avanti && fw.dot(u) > 0.55 && fw.dot(r.normalize()) > 0.3) spinta += dt; else spinta = Math.max(0, spinta - 2 * dt);
  if (spinta > 1.2) { spinta = 0; esci(); }
}

// trascinare fuori (gira attorno), nel cammino (guarda attorno); rotella: vicino/lontano
const trascina = { attivo: false, id: null, x: 0, y: 0, p: new Map(), d0: 0 };
const cv = renderer.domElement;
const prendi = (e) => st4.modo !== 'dentro' && st4.modo !== undefined;
cv.addEventListener('pointerdown', (e) => {
  if (!prendi(e)) return; e.stopImmediatePropagation(); e.preventDefault();
  trascina.p.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
  trascina.attivo = true; trascina.x = e.clientX; trascina.y = e.clientY; st4.inattivo = 0;
  if (trascina.p.size === 2) { const [a, b] = [...trascina.p.values()]; trascina.d0 = Math.hypot(a.x - b.x, a.y - b.y); }
  if (e.pointerType === 'mouse' || trascina.p.size === 1) cliccaEtichetta(e.clientX, e.clientY, true);
}, true);
cv.addEventListener('pointermove', (e) => {
  if (!prendi(e)) { return; }
  e.stopImmediatePropagation();
  if (!trascina.p.has(e.pointerId)) { cursore(e.clientX, e.clientY); return; }
  const p = trascina.p.get(e.pointerId), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (trascina.p.size === 2) {
    const [a, b] = [...trascina.p.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (trascina.d0 > 0 && st4.modo === 'fuori') st4.orb.dist = THREE.MathUtils.clamp(st4.orb.dist * trascina.d0 / d, 1.65 * SR, 9 * SR);
    trascina.d0 = d; return;
  }
  if (Math.hypot(dx, dy) > 2) trascina.mosso = true;
  if (st4.modo === 'fuori') { st4.orb.az -= dx * 0.0055; st4.orb.el = THREE.MathUtils.clamp(st4.orb.el + dy * 0.0045, -1.35, 1.35); }
  else if (st4.modo === 'occhi') { _q1.setFromAxisAngle(SU, -dx * 0.004); camQ.premultiply(_q1); _a.set(1, 0, 0).applyQuaternion(camQ); _q1.setFromAxisAngle(_a, -dy * 0.004); camQ.premultiply(_q1); }
}, true);
const lascia = (e) => { if (!trascina.p.has(e.pointerId)) return; e.stopImmediatePropagation(); trascina.p.delete(e.pointerId); if (!trascina.p.size) { trascina.attivo = false; trascina.mosso = false; } };
cv.addEventListener('pointerup', lascia, true); cv.addEventListener('pointercancel', lascia, true);
cv.addEventListener('wheel', (e) => {
  if (!prendi(e)) return; e.stopImmediatePropagation(); e.preventDefault();
  if (st4.modo === 'fuori') st4.orb.dist = THREE.MathUtils.clamp(st4.orb.dist * Math.exp(e.deltaY * 0.0011), 1.65 * SR, 9 * SR);
}, { capture: true, passive: false });
cv.addEventListener('dblclick', (e) => { if (prendi(e)) e.stopImmediatePropagation(); }, true);
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && scheda.classList.contains('aperta')) { chiudiScheda(); e.stopImmediatePropagation(); return; }
  if (st4.modo !== 'dentro' && (e.code === 'Space')) return;
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'KeyX' && !e.repeat) { if (st4.modo === 'dentro') esci(); else if (st4.modo === 'fuori') rientra(); }
}, true);

// ------------------------------------------------------------------ scheda di lettura delle sezioni del testo lungo
const scheda = document.createElement('div'); scheda.id = 't4-scheda';
scheda.innerHTML = '<button class="chiudi" aria-label="chiudi">×</button><div class="dentro"><div class="parte"></div><h2></h2><div class="corpo"></div><div class="passi"><button class="prec">‹ precedente</button><button class="succ">successiva ›</button></div></div>';
document.body.appendChild(scheda);
const stile = document.createElement('style');
stile.textContent = `
#t4-scheda { position: fixed; top: 0; right: 0; bottom: 0; width: min(34em, 92vw); z-index: 5; overflow-y: auto; transform: translateX(104%);
  transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1); background: rgba(243, 236, 222, 0.95); color: #1f1a14;
  box-shadow: -20px 0 60px rgba(70, 50, 30, 0.2); -webkit-overflow-scrolling: touch; touch-action: pan-y; backdrop-filter: blur(6px); }
#t4-scheda.aperta { transform: none; }
#t4-scheda .dentro { padding: 9vh 34px 12vh; font: 17px/1.62 Georgia, 'Times New Roman', serif; }
#t4-scheda .parte { font-variant: small-caps; letter-spacing: 0.1em; color: #6b5d4c; font-size: 14px; margin-bottom: 6px; }
#t4-scheda h2 { font-weight: normal; font-size: 30px; margin: 0 0 1.1em; color: #17120d; letter-spacing: 0.01em; }
#t4-scheda p { margin: 0 0 0.9em; } #t4-scheda .cit { margin: 0.4em 0 1em 1.3em; color: #2a231b; font-style: italic; }
#t4-scheda .fonte { margin: -0.6em 0 1.2em 1.3em; font-size: 14px; color: #7a6b58; }
#t4-scheda .sotto { font-variant: small-caps; letter-spacing: 0.07em; font-size: 17px; margin: 1.6em 0 0.5em; color: #17120d; }
#t4-scheda .voce { margin: 0 0 0.6em 1em; } #t4-scheda .firma { text-align: right; letter-spacing: 0.18em; margin-top: 2em; }
#t4-scheda .chiudi { position: sticky; top: 14px; float: right; margin: 14px 16px 0 0; width: 36px; height: 36px; border-radius: 50%;
  border: 1px solid rgba(60, 46, 32, 0.3); background: rgba(250, 245, 236, 0.75); font-size: 21px; color: #1f1a14; cursor: pointer; }
#t4-scheda .passi { display: flex; justify-content: space-between; margin-top: 2.4em; }
#t4-scheda .passi button { font: 15px Georgia, serif; background: none; border: none; color: #4a3d2f; cursor: pointer; padding: 6px 0; }
#t4-scheda .passi button:disabled { opacity: 0.25; cursor: default; }
#t4-scheda figure { margin: 0.4em 0 1.6em; } #t4-scheda figure canvas { width: 100%; display: block; }
#t4-scheda figcaption { font-size: 13px; color: #7a6b58; margin-top: 6px; line-height: 1.45; }
body.fuori #guida.quieto, body.fuori #tasti.quieto { opacity: 0.62; }   /* sulla carta un quarto di opacita' non si vede */
body.fuori #tasti button, body.fuori #modi button { background: rgba(250, 245, 236, 0.88); color: rgba(30, 24, 18, 0.92); border-color: rgba(60, 46, 32, 0.45); box-shadow: 0 1px 7px rgba(60, 40, 20, 0.18); }
body.fuori #tasti button:hover, body.fuori #modi button:hover { color: #140f0a; border-color: rgba(60, 46, 32, 0.65); }
body.fuori #tasti button.attivo, body.fuori #modi button.attivo { background: rgba(40, 32, 24, 0.84); color: #f6efe2; }
body.fuori #leva, body.fuori #quota { background: radial-gradient(circle at 50% 50%, rgba(252, 248, 240, 0.5), rgba(232, 222, 204, 0.35) 70%); border-color: rgba(60, 46, 32, 0.3); }
body.fuori #guida .segno, body.fuori #guida .anello { stroke: rgba(50, 40, 30, 0.45); }
body.fuori #guida .pomo { background: radial-gradient(circle at 38% 34%, rgba(52, 42, 32, 0.9), rgba(72, 60, 48, 0.45) 46%, rgba(92, 80, 66, 0.1) 76%); }
body.fuori #modi button#segui, body.fuori #modi button#giro, body.fuori #modi button#presente, body.fuori #modi button#dentro,
body.fuori #modi button#mouse, body.fuori #modi button#voltati, body.fuori #modi button#centro { opacity: 0.3; pointer-events: none; }
`;
document.head.appendChild(stile);
let corrente = -1;
const qs = (s) => scheda.querySelector(s);
qs('.chiudi').addEventListener('click', () => chiudiScheda());
qs('.prec').addEventListener('click', () => apriScheda(corrente - 1));
qs('.succ').addEventListener('click', () => apriScheda(corrente + 1));
function apriScheda(i) {
  if (i < 0 || i >= SEZ.length) return;
  corrente = i; FACCE_M.uniforms.cor.value = i; const z = SEZ[i];
  qs('.parte').textContent = z.parte && z.parte !== z.titolo ? z.parte : '';
  qs('h2').textContent = /^\d+$/.test(z.id) ? `${z.id}. ${z.titolo}` : z.titolo;
  const corpo = qs('.corpo'); corpo.innerHTML = '';
  for (const b of z.blocchi || []) {
    const el = document.createElement(b.t === 'sotto' ? 'div' : 'p'); el.className = b.t === 'p' ? '' : b.t;
    // «^Σ» nel testo e' l'esponente di ℓ (ℓ^Σ, come nella pagina): nodi di testo e <sup>, mai HTML dal file
    for (const pz of String(b.x || '').split(/(\^Σ)/)) {
      if (pz === '^Σ') { const s = document.createElement('sup'); s.textContent = 'Σ'; el.appendChild(s); } else if (pz) el.appendChild(document.createTextNode(pz));
    }
    corpo.appendChild(el);
  }
  infografica(z, corpo);
  qs('.prec').disabled = i === 0; qs('.succ').disabled = i === SEZ.length - 1;
  scheda.scrollTop = 0; scheda.classList.add('aperta');
  if (st4.modo === 'fuori' && z.Y) {                                    // la cella viene davanti: ci si gira verso il suo seme
    const p = new THREE.Vector3(); suCarta(z.Y, p); const r = p.sub(SCw);
    st4.verso = { az: Math.atan2(r.x, r.z), el: THREE.MathUtils.clamp(Math.asin(r.y / Math.max(r.length(), 1e-6)) * 0.8, -1.2, 1.2) };
  }
}
function chiudiScheda() { scheda.classList.remove('aperta'); corrente = -1; FACCE_M.uniforms.cor.value = -1; }
// una sola infografica, coi dati della pagina: dove sta nella relazione fra le bobine il punto del film di cui la sezione
// parla (ancore verificate nel bozzetto del 17/12); per le altre, il giro intero della relazione
const ANCORA = { prologo: 157, '2': 404, '4': 422, '8': 857, '9': 1749, '10': 740, '12': 4, '13': 1470, '28': 234, '31': 1694, '32': 690 };
function infografica(z, corpo) {
  const f = ANCORA[z.id] ?? null, fig = document.createElement('figure'), c = document.createElement('canvas'), W = 680, H = 210;
  c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
  // lo stesso giro della scena alla prima visione (giro 0): prima del «noi» la relazione e' la coda del ciclo, come in scena
  const re = new Float32Array(NF); for (let k = 0; k < NF; k++) { qRel(k - INIZIO, _q); re[k] = _q[3]; }
  x.fillStyle = '#f2ebdd'; x.fillRect(0, 0, W, H);
  const y0 = 24, hh = H - 64, Y = (v) => y0 + (1 - (v + 1) / 2) * hh, X = (k) => 34 + k / (NF - 1) * (W - 54);
  x.fillStyle = 'rgba(60,40,20,0.08)'; x.fillRect(X(0), Y(0), X(NF - 1) - X(0), Y(-1) - Y(0));
  x.strokeStyle = 'rgba(40,30,20,0.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(X(0), Y(0)); x.lineTo(X(NF - 1), Y(0)); x.stroke();
  for (let k = 1; k < NF; k++) { const ci = inchiostro(k); x.strokeStyle = `rgb(${ci.map((v) => Math.round(v * 255)).join(',')})`; x.lineWidth = 2;
    x.beginPath(); x.moveTo(X(k - 1), Y(re[k - 1])); x.lineTo(X(k), Y(re[k])); x.stroke(); }
  x.font = '12px Georgia, serif'; x.fillStyle = '#54473a';
  x.fillText('«solo»', 2, Y(1) + 4); x.fillText('parete', 2, Y(0) + 4); x.fillText('«noi»', 2, Y(-1) + 4);
  for (const s of [0, 10, 20, 30, 40, 50, 60, 70]) { x.fillText(`${s}s`, X(s * FPS) - 8, H - 22); }
  if (f != null) {
    x.strokeStyle = '#11141a'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X(f), y0 - 6); x.lineTo(X(f), Y(-1) + 4); x.stroke();
    x.beginPath(); x.arc(X(f), Y(re[f]), 4.5, 0, 2 * Math.PI); x.fillStyle = '#11141a'; x.fill();
  }
  const cap = document.createElement('figcaption');
  cap.textContent = f != null ? `Il primo giro del film: quanto le due bobine sono vicine al «noi» (in basso) o al «solo» (in alto). Sopra la linea della parete la relazione è fuori, nella luce. Il punto: ${(f / FPS).toFixed(1)} s, il momento di cui parla questa sezione.`
    : 'Il primo giro del film: quanto le due bobine sono vicine al «noi» (in basso) o al «solo» (in alto). Sopra la linea della parete la relazione è fuori, nella luce.';
  fig.append(c, cap); corpo.appendChild(fig);
}
function cliccaEtichetta(px, py, giu) {
  for (const z of SEZ) if (z.r && z.op > 0.3 && px >= z.r[0] && px <= z.r[2] && py >= z.r[1] && py <= z.r[3]) { if (giu) apriScheda(z.i); return true; }
  return false;
}
function cursore(px, py) { cv.style.cursor = cliccaEtichetta(px, py, false) ? 'pointer' : ''; }
const _mq = new THREE.Vector3(), _mo = new THREE.Vector3(), _md = new THREE.Vector3(), _mg = new THREE.Vector3();
function etichette(dt) {
  const vedi = (st4.modo === 'fuori' || st4.modo === 'occhi') && SEZ[0].sp, sm = dt > 0 ? 1 - Math.exp(-dt / 0.2) : 1;
  if (!SEZ[0].sp) return;
  if (!vedi) { for (const z of SEZ) { z.r = null; z.op += (0 - z.op) * sm; z.sp.material.opacity = z.op; z.sp.visible = z.op > 0.01; } return; }
  const tanM = Math.tan(camera.fov * Math.PI / 360), messi = [];
  const o = _mo.copy(camera.position).sub(SCw), c0 = o.lengthSq() - SR * SR;
  const nascosto = (p, d) => {                                           // dietro la stanza buia, da fuori: non si legge
    if (c0 <= 0) return false; const b = o.dot(_md.copy(p).sub(camera.position).divideScalar(d)), h = b * b - c0;
    return h > 0 && -b - Math.sqrt(h) > 0 && -b - Math.sqrt(h) < d;
  };
  const ord = SEZ.map((z) => { const den = suCarta(z.Y, z.sp.position); return { z, den, d: z.sp.position.distanceTo(camera.position) }; })
    .sort((a, b) => (a.z.i === corrente ? -1 : b.z.i === corrente ? 1 : a.d - b.d));
  let quanti = 0; const chiaro = liscio((quotaOcchio() + 0.04) / 0.14);   // con l'occhio nel buio i titoli non si leggono
  // 18/12 («i titoli interferiscono con la visione»): meno titoli e piu' piccoli; mai sopra la stanza, che da fuori e'
  // cio' che si guarda; mentre l'ipersfera ruota o si cammina resta solo quello della sezione aperta
  const scala = Math.max(0.6, Math.min(1, 1.15 * Math.min(innerWidth / 1280, innerHeight / 720))), tetto = scala < 0.8 ? 3 : 4;   // telefono: piu' piccoli, meno
  const inMoto = !!st4.quarta || st4.modo === 'occhi';
  let sx = 0, sy = 0, sr = -1;                                          // il disco della stanza sullo schermo, da fuori
  if (c0 > 0) {
    _mq.copy(SCw).project(camera);
    if (_mq.z < 1) { sx = (_mq.x + 1) * innerWidth / 2; sy = (1 - _mq.y) * innerHeight / 2; const D = Math.sqrt(c0 + SR * SR);
      sr = innerHeight / 2 * Math.tan(Math.asin(Math.min(0.999, SR / D))) / tanM + 14; }
  }
  const suStanza = (r) => sr > 0 && Math.hypot(Math.max(r[0] - sx, 0, sx - r[2]), Math.max(r[1] - sy, 0, sy - r[3])) < sr;
  // ne' sul corridoio, che da fuori e' una gola buia: un titolo dietro ne usciva tagliato, uno davanti non si leggeva.
  // L'impronta del tubo sullo schermo: dischi lungo l'asse, col raggio che la carta da' al tubo in quel punto
  const gola = [];
  if (st4.modo === 'fuori') for (let i = 0; i <= 24; i++) {
    const s = 1.43 + 1.17 * i / 24; if (suCarta(asse(s), _mg) < 0.01) continue;
    const pr = -_mq.copy(_mg).applyMatrix4(camera.matrixWorldInverse).z; if (pr < 0.05) continue;
    const rad = SR * Math.sin(EPS_C) * (1 + _mg.distanceToSquared(SCw) / (SR * SR)) / 2;
    _mq.copy(_mg).project(camera); gola.push([(_mq.x + 1) * innerWidth / 2, (1 - _mq.y) * innerHeight / 2, 0.85 * rad / pr * innerHeight / 2 / tanM + 6]);
  }
  const suGola = (r) => gola.some(([gx, gy, gr]) => Math.hypot(Math.max(r[0] - gx, 0, gx - r[2]), Math.max(r[1] - gy, 0, gy - r[3])) < gr);
  // con i contatori accesi i titoli restano fra i due pannelli (larghi al piu' un quarto dello schermo, 3/10 sotto i 900 px)
  const bC = document.getElementById('contatori'), latoC = bC && !bC.classList.contains('spento') ? 20 + (innerWidth < 900 ? 0.3 : 0.25) * innerWidth : 10;
  for (const { z, den, d } of ord) {
    // profondita', non distanza: ai bordi il titolo misura sullo schermo esattamente il riquadro che si controlla
    const pr = Math.max(0.05, -_mq.copy(z.sp.position).applyMatrix4(camera.matrixWorldInverse).z);
    const px = (z.i === corrente ? 17 : 13) * scala, h = 1.6 * px * 2 * pr * tanM / innerHeight; z.sp.scale.set(h * z.asp, h, 1);
    _mq.copy(z.sp.position).project(camera); let r = null;
    if (den > 0.02 && d > 0.6 && _mq.z < 1 && Math.abs(_mq.x) < 1.1 && Math.abs(_mq.y) < 1.1 && d < 26 * SR && (z.i === corrente || (!inMoto && quanti < tetto)) && !nascosto(z.sp.position, d)) {
      const x = (_mq.x + 1) * innerWidth / 2, y = (1 - _mq.y) * innerHeight / 2;
      r = [x - px * 0.9, y - px * 0.8, x + 1.6 * px * z.asp * (1 - z.ax), y + px * 0.8];
      // un titolo si mostra solo intero: mai tagliato dal bordo o dalla scheda aperta
      const xMax = innerWidth - (scheda.classList.contains('aperta') ? scheda.getBoundingClientRect().width : 0) - 10;
      if (r[0] < latoC || r[1] < 10 || r[2] > Math.min(xMax, innerWidth - latoC) || r[3] > innerHeight - 10) r = null;
      else if (z.i !== corrente && (suStanza(r) || suGola(r))) r = null;
      else if (messi.some((m) => r[0] < m[2] + 4 && r[2] > m[0] - 4 && r[1] < m[3] + 2 && r[3] > m[1] - 2)) r = null; else { messi.push(r); quanti++; }
    }
    const op = !r ? 0 : (corrente >= 0 && z.i !== corrente ? 0.55 : 1) * liscio((26 * SR - d) / (8 * SR)) * chiaro;
    z.op += (op - z.op) * sm; z.sp.material.opacity = z.op; z.sp.visible = z.op > 0.01; z.r = r;
  }
}

// ------------------------------------------------------------------ suono: fuori il film arriva attraverso la parete
let AC = null, gSecco = null, gUmido = null;
function impulso(ac, dur, dec) {
  const n = Math.round(ac.sampleRate * dur), b = ac.createBuffer(2, n, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let s = 1234 + c * 77; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 1073741823.5 - 1) * Math.pow(1 - i / n, dec); } }
  return b;
}
function suono() {
  if (AC) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const src = AC.createMediaElementSource(video), filtro = AC.createBiquadFilter(), riv = AC.createConvolver();
    filtro.type = 'lowpass'; filtro.frequency.value = 1100; filtro.Q.value = 0.5; riv.buffer = impulso(AC, 3.4, 2.8);
    gSecco = AC.createGain(); gUmido = AC.createGain(); gUmido.gain.value = 0;
    src.connect(gSecco).connect(AC.destination); src.connect(filtro).connect(riv).connect(gUmido).connect(AC.destination);
  } catch (e) { console.warn('tu4: suono', e); AC = null; }
}
O.entra.addEventListener('click', suono);
function mescola(g) {
  if (!AC || !gSecco) return;
  const t = AC.currentTime; gSecco.gain.setTargetAtTime(1 - 0.78 * g, t, 0.25); gUmido.gain.setTargetAtTime(1.15 * g, t, 0.25);
}

// ------------------------------------------------------------------ istruzioni d'ingresso e «Come si guarda»
{
  const L = document.getElementById('legenda');
  if (L) {
    const c = document.createElement('div'); c.className = 'col'; c.innerHTML = '<h3>ipersfera</h3>'; L.appendChild(c);
    for (const [k, t] of [['scopri', "esci dall'ombra: attraverso il film, nella luce"], ['rovescia', 'rovescia dentro e fuori: un giro nella quarta dimensione'], ['attraversa', 'cammina dritto: attraverso la stanza e la luce, fino a rientrare']]) {
      const i = document.createElement('span'); i.className = 'ic'; i.innerHTML = document.querySelector(`#t4-passo .ic.${k} svg`).outerHTML;
      const s = document.createElement('span'); s.textContent = t; c.append(i, s);
    }
    const s = document.createElement('span'); s.className = 'chiosa'; s.textContent = 'un tasto in basso, un passo alla volta; accanto, «rientra»'; c.appendChild(s);
  }
  const p = [...document.querySelectorAll('#testo h2')].find((h) => h.textContent.trim() === 'Come si guarda');
  if (p) {
    let ult = p.nextElementSibling; while (ult && ult.nextElementSibling && ult.nextElementSibling.tagName === 'P') ult = ult.nextElementSibling;
    const n = document.createElement('p');
    n.textContent = "Si può uscire. Il tasto in basso al centro offre un passo alla volta. «Esci dall'ombra» (o la spinta contro la parete, verso la propria ombra) porta dritti attraverso il film, nella luce: di lì si vede la stanza dall'esterno. Si trascina per girarle attorno; la rotella, o due dita, avvicinano e allontanano; toccando un titolo se ne legge la sezione. «Rovescia dentro e fuori» fa ruotare l'ipersfera nella quarta dimensione, per un giro intero. «Cammina dritto» fa andare dritti dove si guarda: attraverso la stanza, la luce che sta oltre, finché la stanza torna davanti e vi si rientra, dalla parte opposta a quella da cui si era usciti; lungo il cammino si può guardare attorno trascinando. Accanto al tasto, «rientra» riporta dentro in ogni momento.";
    ult.after(n);
  }
}

// ------------------------------------------------------------------ a ogni quadro: prima del sito e dopo
let ultimo = performance.now(), gLuce = 0;
const _invPV = new THREE.Matrix4();
// 18/12: nel cammino, andando da dentro verso la parete opposta, la variante buia la lasciava nera per quasi due
// secondi (in quella direzione non cade nessuna copia del film): lo schermo restava vuoto fino al lampo della luce.
// Sulla soglia la parete mostra la memoria del film che la ricopre (i valori della variante chiara di app.js), e torna
// buia appena ci si allontana: la stanza resta quella scelta dall'autore
const MEMORIA_SOGLIA = (() => {
  let u = null; scene.traverse((o) => { const v = o.material && o.material.uniforms; if (!u && v && v.fos_lungo && v.kL && v.kF && v.kM && v.kA && v.ginocchio) u = v; });
  if (!u) { console.warn('tu4: parete del sito non trovata'); return null; }
  return { u, base: { kL: u.kL.value, kF: u.kF.value, kM: u.kM.value, kA: u.kA.value }, chiaro: { kL: 2.4, kF: 0.8, kM: 0.45, kA: 0.45 } };
})();
function memoriaSoglia(w) {
  if (!MEMORIA_SOGLIA) return;
  const k = st4.modo === 'occhi' ? liscio((w + 0.45) / 0.4) * (1 - liscio(w / 0.15)) : 0, { u, base, chiaro } = MEMORIA_SOGLIA;
  for (const c of ['kL', 'kF', 'kM', 'kA']) u[c].value = base[c] + (chiaro[c] - base[c]) * k;
  TU4.soglia = k;
}
let filoK = 1, sDK = 0;
function prima() {
  const ora = performance.now(), dt = Math.min(0.1, Math.max(0, (ora - ultimo) / 1000)); ultimo = ora;
  aggiornaTempo(); U.uOra.value = ora / 1000;
  soglia(dt);
  // nel quadro in cui si rientra il sito ha gia' messo la sua camera (quella di prima dell'uscita): si tiene la nostra,
  // che coincide con quella che il sito usera' dal quadro dopo (O.guarda)
  const eraFuori = st4.modo !== 'dentro';
  if (st4.modo === 'passa') { passoPassa(ora, dt); if (st4.modo === 'fuori' && st4.dopoPassa) { const f = st4.dopoPassa; st4.dopoPassa = null; f(); } }
  else if (st4.modo === 'fuori') {
    if (st4.verso) { const v = st4.verso, k = 1 - Math.exp(-dt / 0.6); st4.orb.az += angolo(v.az - st4.orb.az) * k; st4.orb.el += (v.el - st4.orb.el) * k; if (Math.abs(angolo(v.az - st4.orb.az)) < 0.01) st4.verso = null; }
    passoQuarta(dt); passoFuori(dt);
  } else if (st4.modo === 'torna') passoTorna(ora);
  else if (st4.modo === 'occhi') passoAttraversa(dt);
  const farV = st4.modo === 'dentro' ? farOrig : 3000;
  if (camera.far !== farV) { camera.far = farV; camera.updateProjectionMatrix(); }
  // con la scheda aperta (fuori, su schermo largo) il quadro si sposta nella parte libera, a sinistra
  const sw = scheda.classList.contains('aperta') && st4.modo === 'fuori' && innerWidth > 760 ? scheda.getBoundingClientRect().width : 0;
  st4.sposta = (st4.sposta || 0) + (sw / 2 - (st4.sposta || 0)) * (dt > 0 ? 1 - Math.exp(-dt / 0.35) : 1);
  if (st4.sposta > 0.5) camera.setViewOffset(innerWidth, innerHeight, st4.sposta, 0, innerWidth, innerHeight);
  else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  if (st4.modo !== 'dentro' || eraFuori) {
    camera.position.copy(camP); camera.quaternion.copy(camQ);
    const [, a0, e0] = onda();                                           // il colpo scuote anche chi guarda da fuori
    if (a0 > 0.01 && st4.modo !== 'occhi') {
      const s = a0 * 0.012 * SR * Math.sin(2 * Math.PI * 7 * e0) * Math.exp(-e0 / 0.25);
      camera.position.addScaledVector(_d.set(1, 0, 0).applyQuaternion(camQ), s).addScaledVector(_d.set(0, 1, 0).applyQuaternion(camQ), 0.6 * s);
    }
    camera.updateMatrixWorld();
  }
  // la luce: quanto chi guarda e' vicino alla parete o fuori (w originale), e la rotazione dell'ipersfera
  const e = IM.elements; U.uN.value.set(e[12], e[13], e[14], e[15]);
  { const Dc = camera.position.distanceTo(SCw); U.uProf.value.set(Math.max(0.3 * SR, Dc - 1.1 * SR), Dc + 1.6 * SR); }   // l'aria: vicino pieno, lontano trasparente
  PIEGA_U.tu4On.value = st4.modo === 'occhi' || st4.quarta ? 1 : 0;
  const w = st4.modo === 'dentro' ? -1 : quotaOcchio();
  memoriaSoglia(w);
  const g = st4.modo === 'dentro' ? 0 : st4.modo === 'fuori' ? 1 : liscio((w + 0.22) / 0.22);
  gLuce += (g - gLuce) * (dt > 0 ? 1 - Math.exp(-dt / 0.15) : 1); if (st4.modo === 'dentro') gLuce = 0;
  U.uG.value = gLuce; U.uVera.value = st4.modo === 'occhi' && st4.occhi && st4.occhi.s > 0.999 ? 1 : 0;
  pelle(dt); filtroSito(gLuce * (PELLE ? PELLE.k : 1));     // non durante la rotazione e il cammino: brucerebbe il film
  // contatori e frase: fuori non servono (la stanza si guarda da fuori); si spengono con la luce, non per scatto
  const B = document.body, vis = 1 - liscio(gLuce / 0.35), v = vis.toFixed(3);   // via prima che la luce li ingrigisca
  B.classList.toggle('t4v', gLuce > 0.001); if (B.style.getPropertyValue('--t4v') !== v) B.style.setProperty('--t4v', v);
  U_FR.tu4V.value = vis;
  mescola(gLuce);
  // la relazione adesso: anello vivo e punto
  const X = qRel(nRel, _q), c = cellaDi(nRel);
  vQ.array.set(X); vQ.needsUpdate = true; vF.array[0] = c; vF.needsUpdate = true; vT.array[0] = nRel; vT.needsUpdate = true;
  const p = _a; const den = suCarta(aY(X), p), r2 = p.distanceToSquared(SCw) / (SR * SR);
  const sz = SR * 0.2 * (1 + r2) / 2;
  for (const m of [puntoL, puntoS]) { m.position.copy(p); m.scale.set(sz * 1.42, sz, 1); m.quaternion.copy(camera.quaternion); m.material.uniforms.uF.value = c; }
  const buio = X[3] < 0;                                                // Re Q < 0: la relazione e' nella stanza
  // cio' che dell'ipersfera si vede nel buio (griglia, trama, la Σ seguente, rami, pellicole, fermo, filo) c'e' solo fuori
  // dalla stanza: uscendo si accende e rientrando si spegne in un secondo (18/12: prima compariva e spariva di scatto,
  // all'inizio dell'uscita e alla fine del rientro); a regime e' com'era
  sDK += ((st4.modo === 'dentro' ? 0 : 1) - sDK) * (dt > 0 ? 1 - Math.exp(-dt / 0.35) : 0);
  const sDentro = sDK < 0.002 ? 0 : sDK > 0.998 ? 1 : sDK;
  // nel buio della stanza vista da fuori il fermo e' sommesso: non deve bruciare la struttura ne' i fotogrammi delle pareti
  puntoL.visible = den > 0.01 && !buio; puntoS.material.uniforms.uK.value = buio && den > 0.01 ? 0.3 * sDentro : 0;
  tessi(nRel);
  GRIGLIA.S.uniforms.uK.value = 0.05 * sDentro; TRAMA.S.uniforms.uK.value = 0.09 * sDentro;
  SIGMA_D.S.uniforms.uK.value = 0.8 * sDentro; PELL.S.material.uniforms.uK.value = 0.4 * sDentro;
  if (RAMI) { RAMI.mat.uniforms.uK.value = sDentro; RAMI.mS.visible = RAMI.mC.visible = sDentro > 0; if (sDentro > 0) RAMI.segui(O.nodiData); }
  GRIGLIA.mS.visible = TRAMA.mS.visible = SIGMA_D.mS.visible = puntoS.visible = FILO.S.visible = PELL.S.visible = sDentro > 0;
  // 18/12 («una linea lilla attraversa il testo»): il filo arriva al «noi» scendendo dall'alto e il cammino punta sempre
  // al centro della stanza, nel piano verticale dello sguardo: quel tratto diventava una riga dritta al centro dello
  // schermo. Nel cammino il filo luminoso del buio si spegne (dentro la stanza non c'e' mai); resta l'inchiostro nella luce.
  // E il filo luminoso e la frase non stanno mai insieme: uscendo si accende quando la frase si spegne, rientrando si
  // spegne quando la frase torna (prima scendeva ancora sotto la frase e dietro il tasto). Torna per gradi, non di colpo
  const o4 = st4.occhi, filoMeta = st4.modo === 'occhi' ? (o4 && o4.fase === 'avvio' ? 1 - liscio(o4.t / 0.5) : 0) : 1 - vis;
  filoK = filoMeta < filoK ? filoMeta : filoK + (filoMeta - filoK) * (1 - Math.exp(-dt / 0.6));
  FILO.S.material.uniforms.uK.value = filoK; if (filoK <= 0.001) FILO.S.visible = false;
  const [fr, amp] = onda(); U.uOnda.value.set(fr, amp); U.uScossa.value = amp;
  U.uLuce.value.copy(LUCE).multiplyScalar(1 + 0.045 * amp);
  etichette(dt);
}
function dopo() {
  if (st4.modo === 'dentro' && gLuce <= 0.001) { if (!TU4.nero) { RL.setClearColor(0x000000, 1); RL.clear(); TU4.nero = true; } return; }
  TU4.nero = false;
  const dpr = renderer.getPixelRatio(); if (RL.getPixelRatio() !== dpr) RL.setPixelRatio(dpr);
  const sz = renderer.getSize(new THREE.Vector2()); if (cvL.width !== Math.round(sz.x * dpr) || cvL.height !== Math.round(sz.y * dpr)) RL.setSize(sz.x, sz.y, false);
  U.uPx.value = 1 / sz.y;
  camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); U.uInvPV.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
  RL.render(SL, camera);
  if (TU4.cattura) TU4.cattura();
}
const farOrig = camera.far;
// la frase al centro e' disegnata da app.js nella stessa tela, con una sua scena: la si riconosce dalla forma dei suoi
// uniformi e le si aggiunge un'intensita' che si spegne con la luce (app.js resta com'e')
const U_FR = { tu4V: { value: 1 } }, renderOrig = renderer.render.bind(renderer);
renderer.render = function (sc, cam) {
  if (!TU4.frase && cam && cam.isOrthographicCamera && sc && sc.isScene && sc.children.length === 1) {
    const m = sc.children[0].material, vecchio = 'gl_FragColor = vec4(vec3(a), a + o * (1.0 - a));';
    if (m && m.uniforms && m.uniforms.rA && m.uniforms.bl && m.uniforms.mg && m.fragmentShader.includes(vecchio)) {
      TU4.frase = sc; m.uniforms.tu4V = U_FR.tu4V;
      m.fragmentShader = 'uniform float tu4V;\n' + m.fragmentShader.replace(vecchio, 'gl_FragColor = vec4(vec3(a), a + o * (1.0 - a)) * tu4V;'); m.needsUpdate = true;
    }
  }
  if (sc === TU4.frase && U_FR.tu4V.value <= 0.002) return;
  return renderOrig(sc, cam);
};
const renderSito = composer.render.bind(composer);
composer.render = function (...a) { try { prima(); } catch (e) { console.error('tu4 prima', e); } renderSito(...a); try { dopo(); } catch (e) { console.error('tu4 dopo', e); } };

// niente scatti al primo uso: three compila uno shader e carica un'immagine sulla scheda la prima volta che serve, e la
// luce di fuori non si disegna finche' si sta dentro (l'atlante dei fermi, 6400 x 2520, arriverebbe sulla scheda al
// momento dell'uscita). Si prepara tutto subito, all'ingresso, e di nuovo quando arrivano l'atlante e le celle (le gia'
// pronte non si rifanno). Precauzione: uno scatto vero, prima, non e' stato misurato (la misura era falsata)
function preparaTutto() {
  const prep = (R, S) => {
    S.traverse((o) => {
      const ms = !o.material ? [] : Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) {
        const ts = []; if (m.map) ts.push(m.map);
        if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) ts.push(v); }
        for (const t of ts) if (!t.isVideoTexture && !t.isRenderTargetTexture && t.image && t.version > 0 && t.image.complete !== false) R.initTexture(t);
      }
    });
    return R.compileAsync ? R.compileAsync(S, camera) : Promise.resolve(R.compile(S, camera));
  };
  return Promise.all([prep(renderer, scene), prep(RL, SL)]).catch((e) => console.warn('tu4: preparazione', e));
}
preparaTutto();
Object.assign(TU4, { pronto: true, st4, IM, U, esci, rientra, quarta, attraversa, apriScheda, chiudiScheda, SEZ, piegati, graficiPatch, CENTRO, SCw, SR, RL, SL,
  celle: () => CELLE, nRel: () => nRel, luce: () => gLuce, giro: (g) => { if (g != null) giro = g; return giro; }, farOrig });
console.log(`tu4: pronto; piegati ${piegati} materiali del sito`);
