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
const [D, SEZJ, CTJ, CTB, SCARTO] = await Promise.all([
  fetch('iper_dati.json').then((r) => r.json()), fetch('fuori_sezioni.json').then((r) => r.json()),
  fetch('contatori.json').then((r) => r.json()), fetch('contatori.bin').then((r) => r.arrayBuffer()),
  fetch('scarto.json').then((r) => r.json())]);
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
// le stesse esposizioni, riga per riga com'erano nel film (montaggio.json, «lines»): il testo di Sinossi, nient'altro
const RIGHE = [['Tu,'], ['tu, Lud,', 'mi hai chiamato tu.'], ['Solo tu.'], ['Tu che nel parlare di certe cose'], ['hai sempre usato il', 'noi.'],
  ['Solo tu.'], ['Te ne stavi lì,'], ['gettato davanti,', 'tu,'], ['solo.'], ['Ludovico', 'e', 'Manfredi,'], ['due realtà', 'divise.'],
  ['Tu, che hai sempre vissuto', "l'unità."], ['Tu, per il quale'], ['non si dava', 'interno ed esterno.'], ['Tu, che avevi frantumato'],
  ['certe categorie.'], ['Tu,', 'mi hai ridotto'], ['a un', 'tu'], ['e quindi a un'], ['altro', 'io.']];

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
// fermi nella luce chi guarda sta al centro della carta (C0): la sua quota vera e' -IM[3][3], senza passare dalla camera
// (che fra un quadro e l'altro e' quella del sito)
const quotaFermo = () => -IM.elements[15];
const dentroFermo = () => quotaFermo() < -0.05;                          // fermi dentro la stanza (non sulla parete)

// ------------------------------------------------------------------ lo strato di luce
const cvL = document.getElementById('luce');
// NERA: la tela tiene l'alfa, che nella lettura scura porta la luce disponibile in ogni punto (vedi NERO)
const RL = new THREE.WebGLRenderer({ canvas: cvL, antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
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
  uG: { value: 0 }, uKappa: { value: 3.0 }, uOnda: { value: new THREE.Vector2(0, 0) }, uScarica: { value: new THREE.Vector2(-9, 0) }, uFp: { value: -1 }, uVera: { value: 0 }, uAlfa: { value: 2.0 }, uLuce: { value: LUCE.clone() },
  uCam: { value: new THREE.Vector3() }, uInvPV: { value: new THREE.Matrix4() }, uDentro: { value: 1 }, uScossa: { value: 0 }, uProf: { value: new THREE.Vector2(10, 60) },
  // 255.5 (dal nero ai grigi): la luce che arriva attraverso il buio passa per antracite, grafite, argento, perla e bianco
  // caldo; l'avorio resta alla luce quasi intera. ?grigi=0 la v67 (avorio), 1 grigi neutri, 2 grigi caldi (confronto)
  uGrigi: { value: (() => { const g = new URLSearchParams(location.search).get('grigi'); return g === null || Number.isNaN(Number(g)) ? 2 : Number(g); })() },
  // 255.6, gli echi (piu' avanti, ECO): la memoria del film in negativo nella luce piu' lontana (uEco), le parole di
  // Sinossi in riserva (uFr: le frasi; per ogni timbro centro, su, frase e forza). ?eco=0 li spegne (confronto)
  uEco: { value: null }, uFr: { value: null }, uEcoR: { value: new THREE.Matrix3() }, uLampoC: { value: new THREE.Vector3(1, 1, 1) },
  // 257: l'inchiostro ora s'imprime davvero (vedi ECO): al massimo toglie (allora) due terzi della luce, non tutta, perche' le
  // forme del possibile e le linee restino leggibili anche sotto l'eco piu' scura (a 0,85 vi perdevano meta' contrasto)
  // 259 («sviluppa gli echi»): senza piu' velature delle forme e senza code d'inchiostro, l'eco puo' tornare piena (0,8)
  uEcoK: { value: (() => { const g = new URLSearchParams(location.search).get('eco'); return g === null || Number.isNaN(Number(g)) ? 0.8 : Number(g); })() },
  uSc: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 1, 0)) }, uSu: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1, 0, 0)) },
  uSp: { value: Array.from({ length: 8 }, () => new THREE.Vector2(0, 0)) },
  // 276: di ogni parola la curvatura della riga e la mezza misura (tangenti), vedi curvaDi()
  uSk: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, 0.1, 0.03)) },
  // 256, la materia della luce: uNy e' l'asse y dei dati nella carta (con uN, l'asse w: il piano della fibra del «noi»);
  // uTor = (vicinanza all'asse a, salita b, buio nella meta' senza corridoio), uMat = (densita', curva, penombra)
  // 263 («rendi ancora l'insieme meno fumoso»): la penombra, il velo morbido che avvolgeva tutto, da 0,25 a 0,08; la
  // materia dei tori (il nero che esce dal collo e sale schiarendo) resta com'e'
  // NERA: 1 la lettura in campo scuro, 0 quella in campo chiaro (la v73, invariata); uRiv il riverbero della parete
  uNero: { value: 1 }, uForma: { value: 0.4 }, uOrlo: { value: 0.4 }, uParola: { value: 0.6 }, uAssi: { value: 0.2 }, uRiv: { value: null }, uTar: { value: new THREE.Vector4(0.4, 1.1, 1.15, 0.28) },
  uNy: { value: new THREE.Vector4(0, 1, 0, 0) }, uTor: { value: new THREE.Vector3(3.0, 1.0, 0.3) }, uMat: { value: new THREE.Vector3(1.6, 1.0, 0.08) },
};
const NM_MAT = innerWidth < 900 ? 20 : 40;                               // passi lungo il raggio per la materia della luce
const KW_ECO = 0.45;                                                    // mezza larghezza (tangente) del posto di una frase negli echi
const GLC = /* glsl */`
uniform mat4 uIM; uniform vec3 uC; uniform float uR;
vec4 qm(vec4 a, vec4 b){ return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
vec4 aY(vec4 X){ return vec4(X.x, X.z, X.y, X.w); }
vec3 carta(vec4 Y, out float den){ den = 1.0 - Y.w; vec3 v = Y.xyz / max(den, 2e-4); float l = length(v); if (l > 300.0) v *= 300.0 / l; return uC + uR * v; }
`;
const MOLT = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor };
const SOMMA = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };

// ================================================================== NERA: campo chiaro e campo scuro
// Brief dell'autore del 18/12 sera («il nero come condizione originaria ... la luce come conseguenza delle relazioni»).
// La scena, lo stato, la memoria, la camera, il film sono uno solo. Cambia la lettura, come al microscopio:
// - in campo chiaro (la v73) la luce del «solo» arriva agli occhi e ogni segno ne toglie una parte: pixel = L * prodotto(F);
// - in campo scuro la luce diretta non arriva: il fondo e' nero, e si vede solo cio' che i segni rendono: la stessa parte
//   che prima toglievano, L * (1 - F), con la loro tinta. Per un segno acromatico isolato chiaro + scuro = L: niente si
//   aggiunge, niente si perde.
// L, la luce che c'e' in ogni punto, e' quella della v73 (buio attraversato, materia dei tori, distanza dal «solo»): la
// progressione dalla sfera alla parete resta quella, ma ora la portano i segni e non il fondo. Lo sfondo la scrive
// nell'alfa della tela; ogni segno la legge dalla fusione (DST_ALPHA) e copre in parte cio' che gli sta dietro.
// La meta' buia assorbe senza rendere: la sfera e il corridoio restano neri.
const SEGNI = [];                                                        // i materiali che in campo chiaro sono inchiostro
const F_CHIARO = { blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: null, blendDstAlpha: null };
const F_SCURO = { blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const F_CAMPO = { blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const F_TUBO = { blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.DstAlphaFactor, blendDstAlpha: THREE.ZeroFactor };
// il segno: F = quanta luce lascia passare. La quantita' resa e' la luminanza tolta; la tinta e' quella dell'inchiostro
// (i canali che assorbe di piu' si abbassano), da pigmento e non da lampada: rosso e blu restano minerali
const SEGNO = /* glsl */`uniform float uNero;
vec4 rendi(vec3 F, float forza, float copre){
  vec3 D = -log(clamp(F, 0.02, 1.0)); float M = max(D.r, max(D.g, D.b)), m = min(D.r, min(D.g, D.b));
  // la luce entra nel segno e ne torna, come su una carta che riflette: due passaggi e un poco (2,4 tarato a occhio)
  float q = 1.0 - pow(dot(clamp(F, 0.0, 1.0), vec3(0.2126, 0.7152, 0.0722)), 2.6 + 2.0 * uNero);
  vec3 tin = vec3(1.0, 0.988, 0.965) * (vec3(1.0) - 0.53 * (D - vec3(m)) / max(M, 1e-4));
  return vec4(tin * q * forza, clamp(q * copre, 0.0, 1.0)); }
vec4 segno(vec3 F){ return uNero < 0.5 ? vec4(F, 1.0) : rendi(F, 0.86, 0.9); }
`;
const mio = (m) => { m.userData.tu4 = true; if (m.blending === THREE.CustomBlending && m.blendSrc === THREE.DstColorFactor && m.blendDst === THREE.ZeroFactor) SEGNI.push(m); return m; };

// lo sfondo: la luce che arriva da lontano, assorbita dalla meta' buia lungo il raggio (metrica di S3: ds = 2/(1+|p|^2) dl)
const sfondo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mio(new THREE.ShaderMaterial({
  uniforms: U, depthWrite: false, depthTest: false,
  vertexShader: `varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */`varying vec2 vN; uniform vec3 uCam, uC, uLuce, uMat, uTor; uniform vec4 uN, uNy; uniform float uKappa, uR, uVera, uAlfa, uG, uGrigi; uniform mat4 uInvPV, uIM;
    uniform sampler2D uEco, uFr, uRiv; uniform float uEcoK, uNero, uForma, uOrlo, uParola; uniform vec4 uTar; /* uTar: adattamento, luce dei segni, argento degli echi, memoria lunga */ uniform mat3 uEcoR; uniform vec3 uSc[8], uSu[8], uSk[8], uLampoC; uniform vec2 uSp[8], uOnda;
    // 276 («appiccicati, effetto etichetta ... piu' lisci sulla parete»): la riga di una parola non e' una retta tesa davanti
    // alla parete ma un arco di cerchio attorno alla stanza, come tutto cio' che la parete porta. Dal piano tangente alle
    // coordinate della riga distesa (K: curvatura, positiva se il centro sta sotto la parola)
    vec2 distesa(vec2 p, float K){ if (abs(K) < 0.02) return p; float R = 1.0 / K, sg = sign(K), y = p.y + R;
      return vec2(atan(p.x * sg, y * sg) * R, sg * length(vec2(p.x, y)) - R); }
    // 255.6, gli echi. L'infinito della carta ha le direzioni della parete: ogni direzione vista dal centro della stanza
    // e' un meridiano di S3 che va dal «noi» alla parete e da li' al «solo». Li' la luce porta la memoria del film (ECO):
    // per direzione (riportata ai dati con la rotazione della quarta), in negativo, assorbita dal buio come la luce
    // stessa. Le parole di Sinossi vi stanno in riserva: dove l'immagine ha lasciato inchiostro la lettera resta carta;
    // dove l'inchiostro manca la lettera si alza in biacca (269.2, vedi sotto: prima la parola li' non si vedeva)
    vec3 eco(vec3 d, vec3 luce){
      if (uEcoK <= 0.0) return luce;
      vec4 T = vec4(d, 0.0) * uIM; float wT = length(T.xyz); if (wT < 0.05) return luce;
      vec3 v = T.xyz / wT;
      // 257.3: la memoria scorre (uEcoR, dalla memoria alla parete: vedi scorriEco()): la si legge nel suo riferimento
      vec3 vm = v * uEcoR;
      vec3 I = texture2D(uEco, vec2(atan(vm.z, vm.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(vm.y, -1.0, 1.0)) / 3.14159265)).rgb;
      float ris = 0.0;
      for (int k = 0; k < 8; k++) {
        if (uSp[k].y < 0.004) continue;
        vec3 c = uSc[k], up = uSu[k]; float z = dot(v, c); if (z < 0.2) continue;
        vec2 s = distesa(vec2(dot(v, cross(c, up)), dot(v, up)) / z, uSk[k].x) / vec2(${KW_ECO.toFixed(3)}, ${(KW_ECO * 0.2).toFixed(4)});
        if (abs(s.x) >= 1.0 || abs(s.y) >= 1.0) continue;
        float col = mod(uSp[k].x, 2.0), row = floor(uSp[k].x / 2.0 + 0.01);
        vec2 uf = vec2((col + 0.5 + 0.5 * s.x) / 2.0, 1.0 - (row + 0.5 - 0.5 * s.y) / 10.0);
        ris = max(ris, (0.6 * texture2D(uFr, uf).r + 0.4 * texture2D(uFr, uf, 1.4).r) * uSp[k].y);
      }
      // 276: attorno alle lettere l'inchiostro si addensava (255.6, 256, 258) e dentro la carta restava intatta: un bordo e
      // un riempimento uguale dappertutto, cioe' un'etichetta. Ora la lettera e' solo un diradarsi dell'inchiostro che c'e'
      // 262, l'autore: «gli echi scorrono davanti al fruitore». La stanza (la sfera del film, che lo schermo somma alla
      // luce) sta davanti alla parete: l'eco vi trapelava nei bui del film e scorreva sulla sfera, davanti a chi guarda.
      // Ora dentro la sagoma della stanza l'eco non passa (da dentro la stanza, in nessuna direzione): resta sulla parete
      float vis = 1.0;
      { vec3 ac = (uCam - uC) / uR; float bc = dot(ac, d), aa = dot(ac, ac);
        vis = aa <= 1.0 ? 0.0 : (bc < 0.0 ? smoothstep(1.0, 1.06, aa - bc * bc) : 1.0); }
      // 263 («ancora meno fumoso»): un fermo di luce media diventava un campo scuro piatto, grande quanto l'eco: la nube.
      // Ora la memoria porta le forme del fermo (vedi copiaE: misurata, al piu' 0,38; tre quarti della parete sotto 0,1)
      // e l'inchiostro ne segue la gradazione su quell'intervallo (0,08-0,32): pieno sulle figure, carta nei campi e nel
      // poco che resta delle immagini passate (sotto 0,08: era la nebbia)
      // 269.2 («le parole ... si perdono sul fondo, evidente col «noi»»): la lettera in riserva si legge solo per
      // l'inchiostro attorno. Dove lo stacco e' sotto 0,22 di luminanza (inchiostro svanito, o poca luce) la lettera, e
      // solo lei, si alza di quel che manca, in biacca neutra: sempre piu' chiara del suo fondo, nessun alone attorno.
      // Dove l'inchiostro basta, tutto come prima
      float ecoV = vis * smoothstep(0.05, 0.4, wT);
      vec3 ecoI = uEcoK * ecoV * smoothstep(vec3(0.08), vec3(0.32), I), ecoF = luce * (vec3(1.0) - ecoI);
      // 276: un terzo dell'immagine resta nella lettera, e la biacca che manca allo stacco e' una velatura che la lascia vedere
      vec3 ecoL = luce * (vec3(1.0) - 0.34 * ecoI), LU = vec3(0.2126, 0.7152, 0.0722);
      float ecoA = max(0.0, 0.24 - dot(ecoL - ecoF, LU)) * ecoV;
      return mix(ecoF, ecoL + (max(vec3(1.0), ecoL) - ecoL) * min(1.0, ecoA / max(1.0 - dot(ecoL, LU), 0.04)), ris);
    }
    // 255.5: la stessa luce, secondo quanta ne arriva (dunque secondo il buio attraversato e la distanza dal «solo»), e'
    // una scala di grigi. 257, l'autore: «non voglio più per essa l'avorio. via quella tinta. usa la scala di grigi»: anche
    // al massimo della luce resta grigio perla; del colore della carta ne resta un ottavo (un grigio che non vira al freddo)
    vec3 scala(vec3 c){
      if (uGrigi < 0.5) return c;
      float yL = dot(uLuce, vec3(0.2126, 0.7152, 0.0722)), y = dot(c, vec3(0.2126, 0.7152, 0.0722));
      return (uGrigi < 1.5 ? vec3(1.0) : mix(vec3(1.0), uLuce / yL, 0.12)) * y;
    }
    // ---------------- NERA: la parete in campo scuro
    // la grana della parete: come la lastra della maniera nera, che stampa tutta nera e da cui si cavano le luci
    // brunendola. Sta nelle direzioni dei dati (gira con la parete), e dove sarebbe piu' fine del pixel si spegne
    float hg(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float vg(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hg(i), hg(i + vec3(1,0,0)), f.x), mix(hg(i + vec3(0,1,0)), hg(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hg(i + vec3(0,0,1)), hg(i + vec3(1,0,1)), f.x), mix(hg(i + vec3(0,1,1)), hg(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float grana(vec3 v, float fw){ return mix(0.5, 0.5 * vg(v * 263.0 + 3.0) + 0.5 * vg(v * 541.0 + 7.0), 1.0 - smoothstep(0.4, 1.2, fw * 263.0)); }
    float lum3(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    // rgb: cio' che la parete rende; alfa: la luce disponibile per i segni che le stanno davanti
    vec4 notte(vec3 d, vec3 Lv, float lampo){
      float L = lum3(Lv);
      vec4 T = vec4(d, 0.0) * uIM; float wT = length(T.xyz); vec3 v = T.xyz / max(wT, 1e-4); float kw = smoothstep(0.05, 0.4, wT);
      vec3 vm = v * uEcoR, fv = fwidth(v); float g = grana(v, max(fv.x, max(fv.y, fv.z)));
      vec2 uvm = vec2(atan(vm.z, vm.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(vm.y, -1.0, 1.0)) / 3.14159265);
      vec4 me = texture2D(uEco, uvm); float riv = texture2D(uRiv, uvm).r;
      float ris = 0.0, alo = 0.0;
      for (int k = 0; k < 8; k++) {
        if (uSp[k].y < 0.004) continue;
        vec3 c = uSc[k], up = uSu[k]; float z = dot(v, c); if (z < 0.2) continue;
        vec2 s = distesa(vec2(dot(v, cross(c, up)), dot(v, up)) / z, uSk[k].x) / vec2(${KW_ECO.toFixed(3)}, ${(KW_ECO * 0.2).toFixed(4)});
        if (abs(s.x) >= 1.0 || abs(s.y) >= 1.0) continue;
        float col = mod(uSp[k].x, 2.0), row = floor(uSp[k].x / 2.0 + 0.01);
        vec2 uf = vec2((col + 0.5 + 0.5 * s.x) / 2.0, 1.0 - (row + 0.5 - 0.5 * s.y) / 10.0);
        // il tratto entra un poco nella grana (niente bordo da stampatello); attorno, un campo largo piu' di una riga e senza bordo
        ris = max(ris, mix(textureLod(uFr, uf, 0.0).r, textureLod(uFr, uf, 1.6).r, 0.4) * uSp[k].y);
        vec2 o5 = vec2(24.0) / vec2(textureSize(uFr, 0)); float la = 0.0;
        for (int i = 0; i < 4; i++) la += textureLod(uFr, uf + o5 * vec2(i < 2 ? -0.5 : 0.5, (i == 0 || i == 2) ? -0.5 : 0.5), 5.0).r * 0.25;
        alo = max(alo, smoothstep(0.0, 0.3, la) * (1.0 - smoothstep(0.75, 1.0, max(abs(s.x), abs(s.y)))) * min(1.0, 1.6 * uSp[k].y));
      }
      // come nella v73 gli echi stanno sulla parete, mai davanti alla stanza
      float vis = 1.0;
      { vec3 ac = (uCam - uC) / uR; float bc = dot(ac, d), aa = dot(ac, ac);
        vis = aa <= 1.0 ? 0.0 : (bc < 0.0 ? smoothstep(1.0, 1.06, aa - bc * bc) : 1.0); }
      vis *= kw;
      // l'eco: la stessa traccia, con la stessa soglia. Dove in campo chiaro l'immagine lasciava inchiostro (le sue luci)
      // qui la lastra e' brunita e rende argento: il negativo del negativo e' di nuovo l'immagine
      vec3 E = max(me.rgb - 0.07, 0.0); E = 1.0 - exp(-E * E * 5.2 - E * 0.9); float M = max(E.r, max(E.g, E.b)), m = min(E.r, min(E.g, E.b));
      float q = uEcoK * vis * M; vec3 tin = vec3(1.0, 0.985, 0.955) * (vec3(1.0) - 0.7 * (E - vec3(m)) / max(M, 1e-3));
      float qs = pow(q, 0.9), brun = qs * mix(1.0, smoothstep(0.8 * g - 0.42, 0.8 * g + 0.36, qs), 0.5);
      // un campo uniforme del film non e' una forma (263): largo e tutto argento diventava una fascia piatta. La lastra vi e'
      // brunita a meta'; piena dove l'immagine si stacca dal suo intorno (la media su un cerchio di 7 gradi nella memoria)
      vec3 ta = normalize(cross(vm, abs(vm.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), tb = cross(vm, ta); float med = 0.0;
      for (int k = 0; k < 12; k++) { float an = 2.39996323 * float(k), rg = 0.125 * sqrt((float(k) + 0.5) / 12.0);
        vec3 w = normalize(vm + (ta * cos(an) + tb * sin(an)) * rg), Iw = textureLod(uEco, vec2(atan(w.z, w.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(w.y, -1.0, 1.0)) / 3.14159265), 0.0).rgb;
        med += max(Iw.r, max(Iw.g, Iw.b)) / 12.0; }
      float forma = smoothstep(-0.02, 0.16, max(me.r, max(me.g, me.b)) - med);
      vec3 c = tin * min(1.0, uTar.z * brun) * mix(uForma, 1.0, forma) * mix(1.0, 0.72 + 0.5 * g, 0.5);
      // la memoria lunga (alfa della stessa tessitura): dove una traccia e' durata o due si sono sovrapposte la lastra
      // resta un poco consumata: rende appena, e solo dove l eco di adesso tace
      c += vec3(1.0, 0.985, 0.96) * uTar.w * vis * (1.0 - min(1.0, uTar.z * brun)) * (1.0 - exp(-20.0 * me.a)) * (0.35 + 0.4 * g);   // misurata: in un minuto di film me.a sta fra 0,01 e 0,12
      // la parola («appiccicati, effetto etichetta»: prima biacca coprente dentro un alone nero stretto). Ora e' la stessa
      // lastra: brunita con la stessa legge e la stessa grana degli echi, nella tinta che la parete ha li'. Dove passa,
      // l'immagine si abbassa piano su un campo largo, senza un contorno che si veda
      c *= 1.0 - uParola * vis * alo;
      float rs = pow(ris, 0.8); rs *= mix(1.0, smoothstep(0.8 * g - 0.42, 0.8 * g + 0.36, rs), 0.5) * mix(1.0, 0.72 + 0.5 * g, 0.5);
      c = mix(c, max(c, mix(vec3(1.0, 0.988, 0.96), tin, 0.5 * min(1.0, 2.0 * M)) * mix(0.84, 1.0, riv)), vis * min(1.0, 1.08 * rs));
      // il lampo: cio' che il colpo aggiungeva alla luce. Per un istante mostra la materia: la grana, e cio che la parete ricorda; il fondo resta nero
      c += 0.42 * lampo * uLampoC * (0.1 + 1.1 * riv + 0.16 * g);
      // l occhio si adatta: dove di luce ce n e poca un segno chiaro sul nero si legge ancora (potenza 0,6: l ordine dei toni,
      // dalla stanza al solo, resta). Sotto l uno per cento e il buio della stanza, e li non si vede nulla
      float ad = pow(max(L, 1e-5), uTar.x) * smoothstep(0.006, 0.05, L); c *= Lv / max(L, 1e-5) * mix(L, ad, 0.6);
      c += vec3(1.0, 0.988, 0.96) * vis * rs * max(0.0, 0.4 - lum3(c)) * uG;   // 276: la parola si legge anche nel buio
      // la luce per i segni: quella del luogo, piu' il riverbero di cio' che la parete ricorda da quella parte
      float a = ad * (uTar.y + 0.55 * riv) * (1.0 + 0.9 * lampo);
      // l'orlo della stanza: un corpo nero e levigato, visto di taglio, riflette cio' che ha attorno (Fresnel, (1 - cos)^5:
      // due o tre centesimi di raggio). Riflette la parete nella direzione calcolata: dove la parete ricorda l'orlo si
      // accende, dove tace resta un filo; il corpo della sfera non si vela
      { vec3 ac = (uCam - uC) / uR; float bc = dot(ac, d), aa = dot(ac, ac), p2 = aa - bc * bc, ep = max(fwidth(p2), 1e-5);
        if (aa > 1.0 && bc < 0.0 && p2 < 1.0) { float co = sqrt(1.0 - p2); vec3 n = normalize(ac + d * (-bc - co)), r = d - 2.0 * dot(d, n) * n;
          vec3 vr = normalize((vec4(r, 0.0) * uIM).xyz + 1e-5) * uEcoR; vec2 uvr = vec2(atan(vr.z, vr.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(vr.y, -1.0, 1.0)) / 3.14159265);
          vec3 Ir = clamp((textureLod(uEco, uvr, 0.0).rgb - 0.04) / 0.46, 0.0, 1.0); float rr = textureLod(uRiv, uvr, 0.0).r, co1 = 1.0 - co;
          c += co1 * co1 * co1 * co1 * co1 * min(1.0, (1.0 - p2) / ep) * vec3(1.0, 0.988, 0.965) * (uOrlo + 0.3 * rr + 0.4 * lum3(Ir) + 0.4 * lampo) * uG; } }
      // i neri scendono per gradi piu' fini di quelli dello schermo
      c += (hg(vec3(gl_FragCoord.xy, 3.0)) - 0.5) / 255.0 * step(1e-4, lum3(c));
      return vec4(max(c, 0.0), clamp(a, 0.0, 1.0));
    }
    float G(float t, float b, float s){ return 2.0 / s * atan((t + b) / s); }
    float tratto(float t0, float t1, float b, float s){ return t1 <= t0 ? 0.0 : G(t1, b, s) - G(t0, b, s); }
    // 256, la materia della luce. Il tono di un luogo e' una coordinata della geometria che c'e' gia': i cerchi di Hopf
    // (gli anelli, la trama, il corridoio) passano tutti per la stanza e ne escono verso il «solo». Per ogni luogo:
    // A = cos(eta), l'altezza piu' grande che raggiunge il suo cerchio (1 sulla fibra del «noi», 0 sull'equatore della
    // stanza), e h = w / A, il punto del cerchio in cui sta (0 sulla parete, 1 in cima). Il nero della sfera esce dove
    // escono i tori vicini all'asse del corridoio e sale lungo di essi schiarendo: buio = A^a (1 - h)^b, piu' tenue nella
    // meta' dove il corridoio non c'e'. All'equatore della stanza il bordo resta netto. Nella stanza tutto nero; al «solo»
    // e in cima a ogni cerchio nessun buio. Coordinate dei dati: segue la rotazione nella quarta dimensione
    float buioDi(vec4 Y){                     // 1 - tono: quanto del nero della sfera e' salito fin qui lungo il suo toro
      float w = dot(uN, Y); if (w <= 0.0) return 1.0;
      float y = dot(uNy, Y), A = sqrt(w * w + y * y), h = clamp(w / max(A, 1e-4), 0.0, 1.0);
      return pow(A, uTor.x) * pow(1.0 - h, uTor.y) * mix(uTor.z, 1.0, smoothstep(-0.3, 0.3, y / max(A, 1e-4)));
    }
    // una sola materia: piu' scuro il tono, piu' densa. Chi guarda riceve la luce del «solo» che ne resta dopo averla
    // attraversata: il tono di un luogo si riconosce da ogni posizione e cambia con quanta materia c'e' in mezzo.
    // La penombra di prima resta come la parte lieve della stessa materia, che si dirada verso il «solo» (1 - w)^2: la
    // luce che rasenta la stanza ne attraversa di piu'
    float materia(vec4 Y){ float w = dot(uN, Y); return w <= 0.0 ? 0.0 : uMat.x * pow(buioDi(Y), uMat.y) + uMat.z * (1.0 - w) * (1.0 - w); }
    // quanta materia (metrica di S3) il raggio attraversa dall'occhio (angolo p0 del suo cerchio) fino a p1
    float materiaRaggio(vec3 a, vec3 d, float b, float s, float p0, float p1){
      if (uGrigi < 0.5 || p1 <= p0) return 0.0;
      float dp = (p1 - p0) / ${NM_MAT}.0, m = 0.0;
      for (int i = 0; i < ${NM_MAT}; i++) {
        float t = s * tan(0.5 * (p0 + (float(i) + 0.5) * dp)) - b; if (t < 0.0) continue;
        vec3 p = a + d * t; float q = dot(p, p);
        m += materia(vec4(2.0 * p, q - 1.0) / (q + 1.0));
      }
      return m * dp / s;
    }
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
        float sw = 2.0 * atan(tp), e = exp(-uAlfa * sw), mtv = materiaRaggio(a, d, b, s, 2.0 * atan(b / s), 3.1406);
        vec3 Lv = scotopica(scala(uLuce * (e * exp(-uKappa * 3.14159 * tinta) + (1.0 - e)) * exp(-mtv)), 0.0);
        gl_FragColor = uNero > 0.5 ? notte(d, Lv * uG, 0.0) : vec4(eco(d, Lv) * uG, 1.0); return;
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
      // 255.5 e 256: la materia che il raggio attraversa fino al punto da cui gli viene la luce (la penombra di prima,
      // che stava solo attorno alla stanza, ora e' la stessa materia, del luogo: vedi materia())
      float pen3 = exp(-materiaRaggio(a, d, b, s, p0, ps >= PI - 1e-4 ? PI - 1e-3 : ps));
      // 260, i lampi della sfera nell'ipersfera: l'onda di un colpo vero (tamburo, tuono: onda(), la stessa che corre sulle
      // linee dal «noi» al «solo») quando passa la parete accende tutta la luce lontana, e si spegne con lei (tau 1,1 s).
      // L'inchiostro degli echi resta: nel lampo le immagini si staccano. 261: il lampo ha il colore del film in
      // quell'istante (uLampoC), cioe' i colori della sfera portati nella luce lontana
      float lampo = uOnda.y * smoothstep(1.3, 1.7, uOnda.x);
      vec3 Lv = scotopica(scala(uLuce * min(vec3(1.0), glow * ex * pen3 * exp(-uKappa * L * tinta))), smoothstep(1.5, 8.0, ex));
      if (uNero > 0.5) { gl_FragColor = notte(d, Lv * uG, lampo); return; }
      gl_FragColor = vec4(eco(d, Lv * (vec3(1.0) + 0.9 * lampo * uLampoC)) * uG, 1.0);
      // 250 («stesso universo»): vista dalla luce, la stanza non e' un vuoto nero ma l'inchiostro piu' denso della stessa
      // carta: il suo cuore e' bistro, non zero. Da dentro non cambia nulla
      // 257: nella scala di grigi anche quel cuore e' grigio (prima bistro)
      gl_FragColor.rgb = max(gl_FragColor.rgb, (uGrigi > 0.5 ? vec3(0.047) : vec3(0.056, 0.045, 0.036)) * smoothstep(0.0, 0.2, wOcchio) * uG);
    }`,
})));
sfondo.frustumCulled = false; sfondo.renderOrder = -10; SL.add(sfondo);

// ------------------------------------------------------------------ l'avorio: la piega che avrebbe potuto prendere
// Proposta dell'autore del 18/12 («l'avorio come quinta dimensione»); costruzione di Codex, verificata in
// VERIFICHE_2026-12-18/avorio.
// - Il controfattuale del modello azzera la sola traccia del «noi» a f417. Dal secondo «Solo tu» (f422) le due corse
//   divergono: d(f) = D(f) / D_max, con D = ||E - E_cf|| / ||E|| sulle 82 regioni e il massimo a f449.
// - I dati esistono solo fino a f549; dopo sono NaN, mai inventati.
// - Per ogni giro: l'anello di Hopf del secondo «Solo tu» (n = 1750 g + 48), percorso in theta(f). La piega e' l'arco di
//   cerchio massimo verso P i, d'ampiezza alpha = alpha_max d(f).
// - S3 come equatore di S4 e' una coordinata matematica, non la prova di una quinta dimensione fisica. alpha e' guidata
//   dalla serie: non e' un grado di liberta'.
// - Resa: non un nastro, ma la luce che si addensa nella piega (qui sotto, com'e' diventata dopo le prove).
// - ?avorio=0 la toglie (confronto col prima); ?avorio=A|B|C gli studi: alabastro, filigrana, madreperla. Senza
//   parametro: la miscela scelta (F), accesa.
// Resa (18/12 all'alba). Le prove 63e-63h non reggevano: quasi invisibile, una lama chiara sul corridoio, filamenti
// grigi; poi un nastro bordato e a pioli, che il brief esclude («non un nastro, non una striscia»). Ora la luce,
// addensandosi nella piega, si fa piu' chiara e piu' bianca (l'alabastro del brief: piu' luminosa, meno satura), con un
// alone morbido largo una volta e mezza la piega (scelta di resa, dichiarata); sul nero della stanza appena un velo.
// Una sola nervatura, sottile e calda, segna il margine del possibile (s = 1); dove il foglio si volta s'addensa appena;
// il presente del film la percorre. Il velo si stende prima dell'inchiostro: griglia, anelli e celle restano leggibili.
// La piega sta vicino alla stanza (w 0,04-0,56): le vele da sole restavano discrete (il 6% della prima veduta). Il campo
// che la piega genera (qui sotto) porta l'avorio nel cielo attorno alla stanza: quasi meta' della veduta, a toni bassi.
const AVORIO = (new URLSearchParams(location.search).get('avorio') || 'F').toUpperCase();
const BUIO_GLSL = /* glsl */`
    float G(float t, float b, float s){ return 2.0 / s * atan((t + b) / s); }
    float tratto(float t0, float t1, float b, float s){ return t1 <= t0 ? 0.0 : G(t1, b, s) - G(t0, b, s); }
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
    }`;
if (AVORIO !== '0') {
  const CFD = leggiC('cfd_raw'); let dMax = 0; for (let f = 0; f < CFD.length; f++) if (CFD[f] > dMax) dMax = CFD[f];
  const dAv = (f) => (Number.isFinite(CFD[f]) ? CFD[f] / dMax : 0);
  const SV = []; for (let s = -4; s <= 5.0001; s += 0.25) SV.push(s);
  const NFa = 133, NSa = SV.length, gAv = new THREE.InstancedBufferGeometry();
  const fs = new Float32Array(NFa * NSa * 2), dd = new Float32Array(NFa * NSa), idx = [];
  for (let i = 0; i < NFa; i++) for (let j = 0; j < NSa; j++) { const k = i * NSa + j; fs[2 * k] = 417 + i; fs[2 * k + 1] = SV[j]; dd[k] = dAv(417 + i); }
  for (let i = 0; i < NFa - 1; i++) for (let j = 0; j < NSa - 1; j++) { const a = i * NSa + j, b = a + NSa; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  gAv.setIndex(idx); gAv.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NFa * NSa * 3), 3));
  gAv.setAttribute('aFS', new THREE.BufferAttribute(fs, 2)); gAv.setAttribute('aD', new THREE.BufferAttribute(dd, 1));
  const LAM = [-1, 0, 1], nI = 6 * LAM.length, iQ = new Float32Array(nI * 4), iT = new Float32Array(nI), iG = new Float32Array(nI), iL = new Float32Array(nI), q = [0, 0, 0, 0];
  const QG = [], TH = [];
  for (let gi = 0; gi < 6; gi++) {
    qRel(1750 * gi + 464 - INIZIO, q); const kq = perK(q), th0 = Math.atan2(kq[3], q[3]);
    QG.push(new THREE.Vector4(q[0], q[1], q[2], q[3])); TH.push(th0);
    LAM.forEach((l, li) => { const k = gi * LAM.length + li; iQ.set(q, k * 4); iT[k] = th0; iG[k] = gi; iL[k] = l; });
  }
  gAv.setAttribute('aQg', new THREE.InstancedBufferAttribute(iQ, 4)); gAv.setAttribute('aTh0', new THREE.InstancedBufferAttribute(iT, 1));
  gAv.setAttribute('aG', new THREE.InstancedBufferAttribute(iG, 1)); gAv.setAttribute('aLam', new THREE.InstancedBufferAttribute(iL, 1));
  gAv.instanceCount = nI;
  // [alabastro (le masse), filigrana (le nervature; oltre 1 anche la linea di riferimento e il filo dei fermi),
  //  madreperla (la temperatura secondo lo sguardo), distanza fra le tre lamelle]: tre modi di far materia
  const ST = { A: [1, 0.35, 0, 0.004], B: [0.45, 1.6, 0, 0.003], C: [0.8, 0.6, 1, 0.022] }[AVORIO] || [1, 1, 0.4, 0.009];
  const UA = { uStudio: { value: new THREE.Vector3(ST[0], ST[1], ST[2]) }, uEps: { value: ST[3] }, uAmax: { value: 16 * Math.PI / 180 }, uForza: { value: 1 } };
  const VS_AV = /* glsl */`${GLC}
attribute vec2 aFS; attribute float aD, aTh0, aG, aLam; attribute vec4 aQg;
uniform float uAmax, uEps;
varying float vF, vS, vD, vG, vDen, vL; varying vec3 vPos, vNor;
vec3 punto(float f, float s, out float den){
  float th = aTh0 + 1.0471976 * (2.0 * (f - 417.0) / 132.0 - 1.0);
  vec4 P = cos(th) * aQg + sin(th) * qm(aQg, vec4(0.0, 0.0, 1.0, 0.0));
  float al = uAmax * aD * s;
  vec4 Y = normalize(cos(al) * P + sin(al) * qm(P, vec4(1.0, 0.0, 0.0, 0.0)) + uEps * aLam * qm(P, vec4(0.0, 1.0, 0.0, 0.0)));
  return carta(uIM * aY(Y), den);
}
void main(){
  float den, d1, d2; vec3 x = punto(aFS.x, aFS.y, den);
  vNor = cross(punto(aFS.x + 0.5, aFS.y, d1) - x, punto(aFS.x, aFS.y + 0.1, d2) - x);
  vF = aFS.x; vS = aFS.y; vD = aD; vG = aG; vDen = den; vPos = x; vL = aLam;
  gl_Position = projectionMatrix * viewMatrix * vec4(x, 1.0);
}`;
  // Due passate. 0 (schermo, prima dell'inchiostro): la luce addensata, piu' chiara e piu' bianca; dove dietro c'e' la
  // stanza buia resta appena un velo (0,07: a 0,18 la stanza nera ingrigiva). 1 (moltiplica): la nervatura del margine possibile, il foglio che si volta, il
  // presente; gli studi B e C aggiungono la linea di riferimento, il filo dei fermi, la temperatura della madreperla
  const FS_AV = /* glsl */`uniform vec3 uCam, uC, uStudio; uniform vec4 uN; uniform float uR, uKappa, uT, uForza, uPasso;
varying float vF, vS, vD, vG, vDen, vL; varying vec3 vPos, vNor;
${BUIO_GLSL}
void main(){
  if (vD < 0.002 || vDen < 0.003) discard;
  vec3 vv = uCam - vPos; float dist = max(length(vv), 1e-4); vv /= dist; vec3 d = -vv;
  float mu = abs(dot(vNor / max(length(vNor), 1e-12), vv));
  float fs = max(fwidth(vS), 1e-4);
  float core = smoothstep(-fs, fs, vS) * (1.0 - smoothstep(1.0 - fs, 1.0 + fs, vS));
  float x = max(max(-vS, vS - 1.0), 0.0), halo = exp(-0.5 * x * x / 2.25) * (1.0 - core);
  float wn = max(0.02, 1.1 * fs), n0 = exp(-0.5 * vS * vS / (wn * wn)), n1 = exp(-0.5 * (vS - 1.0) * (vS - 1.0) / (wn * wn));
  if (core < 0.001 && halo < 0.004 && n1 < 0.004) discard;
  float dd = pow(vD, 0.6), lam = abs(vL) < 0.5 ? 0.5 : 0.25;
  float u = (vF - 417.0) / 5.0, fu = max(fwidth(u), 1e-4);
  float filo = (1.0 - smoothstep(0.0, 1.2 * fu + 0.015, abs(fract(u + 0.5) - 0.5))) * core;
  float ora = mod(uT + 416.0, 10500.0), fN = mod(ora, 1750.0), gN = floor(ora / 1750.0);
  float act = abs(vG - gN) < 0.5 ? exp(-0.5 * (vF - fN) * (vF - fN) / 16.0) : 0.0;
  vec3 a = (uCam - uC) / uR; float b = dot(a, d), s = sqrt(max(1.0 + dot(a, a) - b * b, 1e-6));
  float A = uN.w, B = 2.0 * (uN.w * b + dot(uN.xyz, d)), C = uN.w * (dot(a, a) - 1.0) + 2.0 * dot(uN.xyz, a);
  float Lv = buio(A, B, C, b, s, dist / uR);
  float att = exp(-uKappa * Lv) * smoothstep(0.04 * uR, 0.3 * uR, dist) * lam;
  float dietro = exp(-uKappa * max(buio(A, B, C, b, s, 1e6) - Lv, 0.0));
  float graz = clamp(1.0 / max(mu, 0.05), 1.0, 3.0), lontano = smoothstep(2.0 * uR, 9.0 * uR, dist);
  if (uPasso < 0.5) {
    float V = uForza * (uStudio.x * (core + 0.45 * halo) * dd * (1.0 - 0.3 * lontano) + 0.3 * act * vD * (core + 0.4 * halo));
    vec3 col = mix(vec3(1.0, 0.99, 0.965), vec3(0.97, 0.985, 1.0), lontano);
    gl_FragColor = vec4(col * clamp(V * att * mix(0.07, 1.0, dietro), 0.0, 0.9), 1.0);
  } else {
    float tau = uForza * (uStudio.y * ((abs(vL) < 0.5 ? 0.5 * n1 : 0.0) * sqrt(vD) + max(uStudio.y - 1.0, 0.0) * (0.3 * n0 * sqrt(vD) + 0.12 * filo * dd))
                        + uStudio.x * 0.03 * (graz - 1.0) * (core + 0.5 * halo) * dd + 0.15 * act * vD * (n1 + 0.5 * core));
    vec3 ext = mix(vec3(0.86, 1.0, 1.22), vec3(1.0), 0.5 * lontano);
    ext = mix(ext, ext * mix(vec3(1.06, 1.0, 0.92), vec3(0.95, 1.0, 1.07), smoothstep(0.2, 0.9, mu)), uStudio.z);
    gl_FragColor = vec4(exp(-ext * min(tau, 2.0) * att), 1.0);
  }
}`;
  const SCHERMO = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneFactor };
  const matAv = (p, bl) => mio(new THREE.ShaderMaterial({ uniforms: { ...U, ...UA, uPasso: { value: p } }, vertexShader: VS_AV, fragmentShader: FS_AV, side: THREE.DoubleSide, ...bl }));
  const avA = new THREE.Mesh(gAv, matAv(0, SCHERMO)), avB = new THREE.Mesh(gAv, matAv(1, MOLT));
  avA.frustumCulled = false; avB.frustumCulled = false; avA.renderOrder = -5; avB.renderOrder = 7.5;
  // 257.1: la piega non si disegna piu' nello spazio, dove era un foglio sospeso vicino alla stanza: il suo disegno sta
  // sulla parete esternissima, col campo e i gusci (qui sotto). La costruzione resta; ?piega3d=1 la rimette (confronto)
  if (new URLSearchParams(location.search).get('piega3d') === '1') SL.add(avA, avB);
  // Il campo (la forma facoltativa del brief, §11): la piega genera attorno a se' una densita' rho = d(f) exp(-delta^2 / 2
  // sigma^2), con delta la distanza in S3 dalla piega e sigma 20 gradi; lo sguardo ne accumula tau = int rho ds lungo il suo
  // raggio (un cerchio di S3, con la sua metrica), solo nella meta' di luce e smorzato dal buio come lo sfondo. Dove la carta
  // e' piu' spessa la luce cala (al piu' del 15% circa: le «grandi masse» del brief) e si fa appena piu' calda. E' la parte
  // monumentale: occupa il cielo attorno alla stanza senza aggiungere un oggetto. d(f) e' la stessa serie: zero prima di
  // f422, nulla dopo f549. Il campo e' liscio: basta calcolarlo sui vertici di una griglia (128 x 80), costa poco.
  // ?campo=0 lo toglie (confronto). Provato e scartato: un rilievo calcolato sullo schermo (al bordo della stanza faceva raggi)
  // 18/12 mattina, l'autore: «le forme del possibile non dovevano stare anche sullo sfondo avorio?». Il campo era un velo
  // liscio, senza forme. Ora la carta ha i suoi strati: tre fogli traslucidi avvolgono la piega a distanze fisse in S3
  // (9, 24 e 48 gradi: i gusci della distanza dalla piega, la stessa che fa il campo). Un foglio traslucido visto di
  // fronte vela appena; visto di taglio, dove lo sguardo lo rasenta, si addensa in un bordo netto: sono le nervature
  // (§11 del brief: «nervature secondarie che seguano realmente la superficie calcolata»; §2: «strati traslucidi»,
  // «curvature che proseguono oltre l'inquadratura»). Per ogni direzione basta un numero, la distanza piu' corta fra lo
  // sguardo e la piega (b): un foglio di raggio r vela dentro b < r, con lo spessore attraversato r / sqrt(r^2 - b^2), e
  // fa il bordo a b = r. b e' liscio: lo si calcola sui vertici della griglia; il profilo del foglio, al pixel. I fogli
  // stanno dove sta la piega (pesati con d(f) e col buio come il campo): si spostano con chi guarda, ognuno alla sua
  // distanza (la parallasse vera del §14). Nessun foglio nuovo: sono i gusci della stessa piega. ?forme=0 li toglie.
  // Il campo liscio scende da 0,12 a 0,09: le masse larghe restano entro il 15% anche dove i fogli si sommano.
  let campo = null;
  if (new URLSearchParams(location.search).get('campo') !== '0') {
    // la caduta del 505 (da 0,92 a 0,12 in un fotogramma: meno di un grado di fase) cadeva fra i vertici della griglia e
    // faceva un bordo dentellato: per il campo la si distende su cinque fotogrammi (dal 425; prima, i valori restano quelli
    // della serie: zero fino al 421, 0,36 al 422). Resta riconoscibile
    const dS = (f) => { if (f < 425) return dAv(f); let s = 0, n = 0; for (let j = f - 2; j <= f + 2; j++) if (j >= 422 && j <= 549) { s += dAv(j); n++; } return s / n; };
    const dat = new Uint8Array(133 * 4); for (let i = 0; i < 133; i++) { dat[4 * i] = Math.round(255 * dS(417 + i)); dat[4 * i + 3] = 255; }
    const tex = new THREE.DataTexture(dat, 133, 1, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const sig = 20 * Math.PI / 180, forme = new URLSearchParams(location.search).get('forme') !== '0';
    const UC = { uIM: U.uIM, uN: U.uN, uC: U.uC, uR: U.uR, uKappa: U.uKappa, uCam: U.uCam, uInvPV: U.uInvPV, uG: U.uG, uLuce: U.uLuce, uFp: U.uFp,
      uQg: { value: QG }, uTh0: { value: TH }, uDt: { value: tex }, uSig: { value: sig }, uAmaxV: { value: UA.uAmax.value },
      // 257.1 («gli aloni bruni ... cromaticamente estranei alla nuova scala di grigi»): il bagliore della carta che si
      // addensa, la carta che trattiene piu' blu (uKc) e l'inchiostro bruno (uKi) diventano neutri: grafite sul grigio locale
      uKt: { value: forme ? 0.09 : 0.12 }, uCosCut: { value: Math.max(0, Math.cos(3 * sig + UA.uAmax.value)) }, uCaldo: { value: new THREE.Vector3(0.6, 0.6, 0.6) },
      // tre fogli a 9, 24 e 48 gradi dalla piega: l'ultimo avvolge mezzo cielo (v65: 6, 13 e 22 gradi, nella veduta intera
      // coperti dalle reti: −0,6% in media; ora −3,7%, i bordi fino a −20%)
      uRf: { value: new THREE.Vector3(0.16, 0.42, 0.84) }, uAf: { value: forme ? new THREE.Vector3(0.06, 0.045, 0.035) : new THREE.Vector3() }, uCapF: { value: 6 },
      // le pieghe dei sei giri stanno in due gruppi di tre, a 2-4 gradi l'una dall'altra; fra i gruppi almeno 58 gradi (allo
      // stesso fotogramma 127: non sono antipodi, ne distano 50). I fogli sono i gusci dell'unione: il raccordo uKu (4,6
      // gradi) fonde in un solo involucro i tre giri di un gruppo; i fogli a 9 e 24 gradi restano due, uno per gruppo,
      // quello a 48 li avvolge entrambi (si fondono da circa 30 gradi in su).
      // Il colore: la carta piu' spessa trattiene un poco piu' di blu (uKc)
      uKu: { value: 0.08 }, uDbg: { value: 0 }, uKc: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
      // 251.1, l'autore: «dove noto effettivamente e concretamente le forme del possibile sulla parete esternissima? i bozzetti
      // rinascimentali?». Il brief 224 chiedeva «la qualità materiale di una tavola anatomica rinascimentale», «una presenza
      // inequivocabile già da fermi», «contrasti locali … anche del 20–25% nelle nervature principali», «nervature secondarie
      // che seguano realmente la superficie calcolata». I gusci restavano un velo (−3,9%). Ora sono disegnati come si
      // disegnava su carta preparata: inchiostro bruno e biacca, nei soli toni dell'avorio (il rosso e il blu restano agli
      // elementi che li hanno). La luce viene dal «solo», l'ombra dalla stanza: per ogni passaggio dello sguardo si sa da che
      // parte della piega si passa (vL4). Il contorno di ogni foglio s'ingrossa in ombra e si perde nella luce; in ombra,
      // vicino al contorno, le sezioni della piega (un fotogramma ogni tre: la superficie calcolata, non un tratteggio
      // qualunque) modellano il volume; dalla parte della luce una lumeggiatura di biacca; qua e la' un pentimento, la linea
      // cercata accanto a quella trovata. Il peso del segno e' quello dei dati: d(f), come per i fogli.
      // [contorno, sezioni, biacca, pentimenti]. ?disegno=0 li toglie (confronto)
      uDis: { value: new URLSearchParams(location.search).get('disegno') === '0' ? new THREE.Vector4() : new THREE.Vector4(0.55, 0.7, 0.14, 0.14) },
      uKi: { value: new THREE.Vector3(0.97, 1.0, 1.03) } };
    const VS_C = /* glsl */`#define NPASSI 20
uniform mat4 uIM, uInvPV; uniform vec3 uCam, uC, uLuce, uCaldo; uniform vec4 uN; uniform float uR, uKappa, uG;
uniform vec4 uQg[6]; uniform float uTh0[6]; uniform sampler2D uDt; uniform float uSig, uAmaxV, uKt, uCosCut;
uniform float uKu;
varying float vT, vX; varying vec3 vS; varying vec4 vB4, vW4, vF4, vL4, vQ4;
vec4 qm(vec4 a, vec4 b){ return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
vec4 aY(vec4 X){ return vec4(X.x, X.z, X.y, X.w); }
${BUIO_GLSL}
float dOf(float f){ float u = (f - 417.0 + 0.5) / 133.0; if (u < 0.0 || u > 1.0) return 0.0; return texture2D(uDt, vec2(u, 0.5)).r; }
// la piega del giro g, vista da Y: il punto piu' vicino del suo anello (fase phi -> fotogramma f), poi la distanza dalla
// piega, che da quel punto va verso P i per alpha = alpha_max d(f). Oltre i capi della piega (f421,5 e f549) conta il capo:
// la distanza resta continua (prima la piega si troncava di netto a f422, dove d salta da 0 a 0,36). Rende il quadrato
// della distanza (100: lontana) e d(f)
float q2g(vec4 Y, int g, out float dv){
  dv = 0.0;
  vec4 Q = uQg[g], Qk = qm(Q, vec4(0.0, 0.0, 1.0, 0.0));
  float c1 = dot(Y, Q), c2 = dot(Y, Qk), n = sqrt(c1 * c1 + c2 * c2);
  if (n < uCosCut) return 100.0;
  float dth = mod(atan(c2, c1) - uTh0[g] + 3.14159265, 6.2831853) - 3.14159265, dthc = clamp(dth, -0.9758, 1.0471976);
  dv = dOf(417.0 + 66.0 * (dthc / 1.0471976 + 1.0)); if (dv < 0.002) return 100.0;
  float ph = uTh0[g] + dthc;
  vec4 P = cos(ph) * Q + sin(ph) * Qk, E = qm(P, vec4(1.0, 0.0, 0.0, 0.0));
  float yP = dot(Y, P), yE = dot(Y, E), dpl = acos(clamp(sqrt(yP * yP + yE * yE), 0.0, 1.0)), psi = atan(yE, yP);
  float din = max(psi - uAmaxV * dv, 0.0) + max(-psi, 0.0);
  return dpl * dpl + din * din;
}
// 257.1, l'autore: «distingui la geometria generatrice dal luogo della sua manifestazione. Il loro disegno deve emergere
// sulla parete esternissima dell'ipersfera, insieme agli echi [...], senza dare l'impressione di ulteriori fogli sospesi
// nello spazio». Le pieghe e i gusci restano dove sono e si calcolano come prima: e' la geometria che genera. Il loro
// disegno non si cerca piu' lungo lo sguardo di chi guarda (dava fogli sospesi, con la loro parallasse) ma sulla parete
// esternissima, nella carta degli echi: ogni sua direzione e' un meridiano di S3 che va dal «noi» alla parete e da li'
// al «solo». Il disegno di una direzione e' cio' che quel meridiano incontra nella luce: i gusci che attraversa, la piega
// che tocca. Chi si muove vede la stessa parete; la rotazione nella quarta la porta con i dati, come gli echi
vec3 mV; const float TH_A = 1.5207963;            // pi/2 - 0,05: appena prima della parete, dove il meridiano entra nella luce
vec4 meridiano(float u){ float th = TH_A + u; return vec4(sin(th) * mV, -cos(th)); }
// l'unione morbida delle sei pieghe vista da Y: la distanza dalla piu' vicina, con un raccordo di uKu dove due si
// equivalgono (i gusci di due pieghe vicine si fondono in uno); dv e' il d(f) pesato allo stesso modo
float bUnione(vec4 Y, out float dv){
  float m = 10.0, S = 0.0, D = 0.0;
  for (int g = 0; g < 6; g++) {
    float dg; float bg = sqrt(q2g(Y, g, dg));
    if (bg < m) { float e = exp((bg - m) / uKu); S = S * e + 1.0; D = D * e + dg; m = bg; }
    else { float e = exp((m - bg) / uKu); S += e; D += e * dg; }
  }
  dv = D / max(S, 1e-6);
  return m - uKu * log(max(S, 1.0));
}
// 251.1: come q2g, ma rende anche il fotogramma del punto della piega piu' vicino (fr) e da che parte della piega sta Y
// rispetto alla luce (lg: +1 dalla parte del «solo», -1 dalla parte della stanza)
float q2gX(vec4 Y, vec4 NY, int g, out float dv, out float fr, out float lg, out float xs){
  dv = 0.0; fr = 483.0; lg = 0.0; xs = 0.5;
  vec4 Q = uQg[g], Qk = qm(Q, vec4(0.0, 0.0, 1.0, 0.0));
  float c1 = dot(Y, Q), c2 = dot(Y, Qk), n = sqrt(c1 * c1 + c2 * c2);
  if (n < uCosCut) return 100.0;
  float dth = mod(atan(c2, c1) - uTh0[g] + 3.14159265, 6.2831853) - 3.14159265, dthc = clamp(dth, -0.9758, 1.0471976);
  fr = 417.0 + 66.0 * (dthc / 1.0471976 + 1.0);
  dv = dOf(fr); if (dv < 0.002) return 100.0;
  float ph = uTh0[g] + dthc;
  vec4 P = cos(ph) * Q + sin(ph) * Qk, E = qm(P, vec4(1.0, 0.0, 0.0, 0.0));
  float yP = dot(Y, P), yE = dot(Y, E), dpl = acos(clamp(sqrt(yP * yP + yE * yE), 0.0, 1.0)), psi = atan(yE, yP);
  float din = max(psi - uAmaxV * dv, 0.0) + max(-psi, 0.0);
  xs = clamp(psi / max(uAmaxV * dv, 1e-3), -1.0, 2.0);   // 257: dove si sta nella larghezza della piega: 0 l'accaduto, 1 il possibile
  float pc = clamp(psi, 0.0, uAmaxV * dv); vec4 Sp = cos(pc) * P + sin(pc) * E;
  vec4 T = Y - dot(Y, Sp) * Sp, L = NY - dot(NY, Sp) * Sp;
  lg = dot(T, L) / max(length(T) * length(L), 1e-6);
  return dpl * dpl + din * din;
}
// sd: quanto discordano i fotogrammi delle pieghe che contano (pesate come nell'unione). Dentro un gruppo i tre giri
// corrono quasi paralleli e concordano; dove lo sguardo e' quasi equidistante dai due gruppi il fotogramma passa dall'uno
// all'altro in pochi pixel: li' le sezioni non si disegnano
void bUnioneX(vec4 Y, vec4 NY, out float fr, out float lg, out float sd, out float xs){
  float m = 10.0, S = 0.0, F = 0.0, F2 = 0.0, Lg = 0.0, Xs = 0.0;
  for (int g = 0; g < 6; g++) {
    float dg, fg, lgg, xg; float bg = sqrt(q2gX(Y, NY, g, dg, fg, lgg, xg));
    if (bg < m) { float e = exp((bg - m) / uKu); S = S * e + 1.0; F = F * e + fg; F2 = F2 * e + fg * fg; Lg = Lg * e + lgg; Xs = Xs * e + xg; m = bg; }
    else { float e = exp((m - bg) / uKu); S += e; F += e * fg; F2 += e * fg * fg; Lg += e * lgg; Xs += e * xg; }
  }
  fr = F / max(S, 1e-6); lg = Lg / max(S, 1e-6); sd = sqrt(max(F2 / max(S, 1e-6) - fr * fr, 0.0)); xs = Xs / max(S, 1e-6);
}
float bIn(float u, out float wq){                  // al punto u del meridiano: la distanza dall'unione e il peso (solo nella luce)
  float dv; vec4 M = meridiano(u); float bu = bUnione(aY(M), dv);
  wq = dv * smoothstep(-0.05, 0.15, M.w);
  return bu;
}
// la distanza minima vera di un passaggio: parabola sui campioni vicini (in b^2), poi un'altra a un quarto di passo, e il
// migliore dei punti provati (col solo campione i bordi dei fogli facevano scalini dove il campione minimo cambiava)
float rifinisci(float u0, float ql, float q0, float qr, float w0, float du, float Ut, out float wb, out float ub){
  if (ql > 80.0) ql = qr; if (qr > 80.0) qr = ql;  // un vicino oltre il taglio (b = 10): parabola simmetrica
  float den = ql - 2.0 * q0 + qr, ua = clamp(u0 + (den > 1e-7 ? clamp(0.5 * du * (ql - qr) / den, -du, du) : 0.0), 0.0, Ut);
  float h = 0.25 * du, wa, wl, wr, wc, ul = max(ua - h, 0.0), ur = min(ua + h, Ut);
  float fa = bIn(ua, wa), fl = bIn(ul, wl), fr = bIn(ur, wr);
  float qa = fa * fa, qL = fl * fl, qR = fr * fr, den2 = qL - 2.0 * qa + qR;
  float uc = clamp(ua + (den2 > 1e-9 ? clamp(0.5 * h * (qL - qR) / den2, -h, h) : 0.0), 0.0, Ut), fc = bIn(uc, wc);
  float fb = sqrt(q0); wb = w0; ub = u0;           // il campione di partenza resta in gara
  if (fa < fb) { fb = fa; wb = wa; ub = ua; } if (fl < fb) { fb = fl; wb = wl; ub = ul; } if (fr < fb) { fb = fr; wb = wr; ub = ur; } if (fc < fb) { fb = fc; wb = wc; ub = uc; }
  return fb;
}
void main(){
  gl_Position = vec4(position.xy, 0.0, 1.0);
  vec4 w = uInvPV * vec4(position.xy, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w - uCam);
  vec4 T = vec4(d, 0.0) * uIM; mV = T.xyz / max(length(T.xyz), 1e-4);      // la direzione nei dati, come per gli echi
  float Ut = 3.1405927 - TH_A, du = Ut / float(NPASSI);
  // i fogli sono i gusci della distanza dall'unione delle pieghe: vicino alle pieghe ce ne sono due (i due gruppi di giri),
  // da circa 30 gradi in su uno solo che le avvolge entrambe. Lo sguardo, lungo il suo cerchio di S3, puo' passare
  // accanto all'unione due volte: si tengono i due passaggi piu' vicini (i due minimi locali), ognuno coi suoi fogli; col
  // solo minimo, dove i due passaggi si equivalevano, la distanza saltava dall'uno all'altro e i fogli facevano gradini
  float tau = 0.0; float qs[NPASSI]; float ws[NPASSI];
  for (int k = 0; k < NPASSI; k++) {               // passi uguali nella metrica di S3, dalla parete al «solo»
    float u = (float(k) + 0.5) * du; vec4 M = meridiano(u);
    float lum = smoothstep(-0.05, 0.15, M.w);
    vec4 Y = aY(M); float rh = 0.0, m = 10.0, S = 0.0, D = 0.0;
    for (int g = 0; g < 6; g++) {
      float dv; float q2 = q2g(Y, g, dv), bg = sqrt(q2);
      rh += dv * exp(-0.5 * q2 / (uSig * uSig));
      if (bg < m) { float e = exp((bg - m) / uKu); S = S * e + 1.0; D = D * e + dv; m = bg; } else { float e = exp((m - bg) / uKu); S += e; D += e * dv; }
    }
    float bu = m - uKu * log(max(S, 1.0)); qs[k] = bu * bu;
    tau += rh * lum; ws[k] = D / max(S, 1e-6) * lum;
  }
  // i minimi locali della distanza lungo il raggio (anche ai capi), ognuno con la profondita' della sua conca: quanto la
  // distanza risale dal minimo fino al piu' basso dei due crinali che lo separano dai minimi vicini (dalla parte di un
  // capo del raggio la conca non si svuota). Le increspature poco profonde, che coi campioni si accendono e si spengono da
  // un vertice all'altro, non rubano piu' il posto al secondo passaggio vero: prima facevano strisce e blocchi
  float lmx[NPASSI]; float dep[NPASSI];
  float qPrev = 1e4, corsa = -1.0, nmin = 0.0; int ult = -1;
  for (int k = 0; k < NPASSI; k++) {
    // 257: tutti i meridiani finiscono nel «solo»: li' la distanza e' la stessa per ogni direzione e, se scende ancora, la
    // conca vera sta sul meridiano opposto. Quel capo non e' un passaggio (faceva zone piatte dai bordi a gradini)
    float qn = k < NPASSI - 1 ? qs[k + 1 < NPASSI ? k + 1 : k] : -1.0;
    lmx[k] = -1.0; dep[k] = -1.0;
    if (qs[k] < qPrev && qs[k] <= qn) {
      nmin += 1.0;
      if (ult >= 0) dep[ult] = sqrt(min(lmx[ult], corsa)) - sqrt(qs[ult]);
      lmx[k] = ult < 0 ? 1e4 : corsa; ult = k; corsa = -1.0;
    } else corsa = max(corsa, qs[k]);
    qPrev = qs[k];
  }
  if (ult >= 0) dep[ult] = sqrt(lmx[ult]) - sqrt(qs[ult]);
  // lo sguardo puo' passare accanto a ciascuno dei due gruppi di pieghe due volte: fino a quattro conche vere. Si tengono
  // tutte: il minimo piu' basso e, fra gli altri, le tre conche piu' profonde. Ognuna sfuma se si appiattisce (sta per
  // sparire); la terza anche se una quarta le contende il posto: lo scambio avviene a peso nullo. Con due soli posti,
  // dove il minimo piu' basso passava da una conca all'altra, una conca vera usciva di colpo (gradini lungo i triangoli)
  int k1 = -1, ka = -1, kb = -1, kc = -1; float c1m = 1e4, da = -1.0, db = -1.0, dc = -1.0, d4 = -1.0;
  for (int k = 0; k < NPASSI; k++) if (lmx[k] > -0.5 && qs[k] < c1m) { c1m = qs[k]; k1 = k; }
  for (int k = 0; k < NPASSI; k++) if (lmx[k] > -0.5 && k != k1) {
    float dk = dep[k];
    if (dk > da) { d4 = dc; dc = db; kc = kb; db = da; kb = ka; da = dk; ka = k; }
    else if (dk > db) { d4 = dc; dc = db; kc = kb; db = dk; kb = k; }
    else if (dk > dc) { d4 = dc; dc = dk; kc = k; }
    else d4 = max(d4, dk);
  }
  int kk[4]; kk[0] = k1; kk[1] = ka; kk[2] = kb; kk[3] = kc;
  float sf[4]; sf[0] = 1.0; sf[1] = smoothstep(0.02, 0.1, da); sf[2] = smoothstep(0.02, 0.1, db);
  sf[3] = smoothstep(0.02, 0.1, dc) * smoothstep(0.0, 0.06, dc - d4);
  float pb[4]; float pw[4]; float pf[4]; float pl[4]; float pq[4]; float px[4];
  vec4 NY = aY(uN * uIM);                          // il «solo» (il centro della luce), nelle coordinate delle pieghe
  for (int i = 0; i < 4; i++) {
    int ki = kk[i]; pb[i] = 10.0; pw[i] = 0.0; pf[i] = 483.0; pl[i] = 0.0; pq[i] = 1.0; px[i] = 0.5;
    if (ki >= 0) {
      float ql = ki > 0 ? qs[ki > 0 ? ki - 1 : 0] : 1e4, qr = ki < NPASSI - 1 ? qs[ki < NPASSI - 1 ? ki + 1 : ki] : 1e4, wb, ub;
      pb[i] = rifinisci((float(ki) + 0.5) * du, ql, qs[ki], qr, ws[ki], du, Ut, wb, ub); pw[i] = wb * sf[i];
      float sd; bUnioneX(aY(meridiano(ub)), NY, pf[i], pl[i], sd, px[i]); pq[i] = 1.0 - smoothstep(2.5, 8.0, sd);
    }
  }
  // in ordine di distanza, non di passaggio: dove due passaggi si scambiano il posto i quattro valori restano continui da
  // un vertice all'altro (a distanze quasi uguali i pesi si mediano)
  for (int s = 0; s < 3; s++) for (int i = 0; i < 3; i++) if (pb[i] > pb[i + 1]) {
    float t1 = pb[i]; pb[i] = pb[i + 1]; pb[i + 1] = t1; float t2 = pw[i]; pw[i] = pw[i + 1]; pw[i + 1] = t2;
    float t3 = pf[i]; pf[i] = pf[i + 1]; pf[i + 1] = t3; float t4 = pl[i]; pl[i] = pl[i + 1]; pl[i + 1] = t4; float t5 = pq[i]; pq[i] = pq[i + 1]; pq[i + 1] = t5;
    float t6 = px[i]; px[i] = px[i + 1]; px[i + 1] = t6; }
  // dove due passaggi stanno quasi alla stessa distanza, il fotogramma e il lato appartengono ora all'uno ora all'altro:
  // le sezioni li' si spengono (pq), il contorno no
  for (int i = 0; i < 3; i++) { float e = smoothstep(0.0, 0.05, pb[i + 1] - pb[i]); pq[i] = min(pq[i], e); pq[i + 1] = min(pq[i + 1], e); }
  for (int i = 0; i < 3; i++) { float e = 1.0 - smoothstep(0.0, 0.03, pb[i + 1] - pb[i]), m = 0.5 * (pw[i] + pw[i + 1]); pw[i] = mix(pw[i], m, e); pw[i + 1] = mix(pw[i + 1], m, e); }
  vB4 = vec4(pb[0], pb[1], pb[2], pb[3]); vW4 = vec4(pw[0], pw[1], pw[2], pw[3]) * uG;
  vF4 = vec4(pf[0], pf[1], pf[2], pf[3]); vL4 = vec4(pl[0], pl[1], pl[2], pl[3]); vQ4 = vec4(pq[0], pq[1], pq[2], pq[3]);
  vX = px[0];
  vT = mix(1.0, exp(-uKt * tau * du), uG);
  vS = (1.0 - exp(-uKt * tau * du)) * uCaldo * uG;  // fattore sul fondo: nella luce come prima, sul nero nulla
}`;
    // il foglio di raggio r, attraversato dallo sguardo che passa a distanza b dalla piega: dentro, r / sqrt(r^2 - b^2) (1 di
    // fronte, cresce verso il bordo); il bordo non e' piu' denso di uCapF volte il velo, ne' piu' sottile di un pixel. Due
    // passaggi dello sguardo, ognuno coi suoi tre fogli
    const FS_C = /* glsl */`uniform vec3 uRf, uAf, uKc, uKi; uniform float uCapF, uDbg, uFp; uniform vec4 uDis;
uniform sampler2D uP0, uP1, uP2, uP3; uniform mat4 uIM, uInvPV; uniform vec3 uCam, uC, uCaldo; uniform vec4 uN; uniform float uG, uR, uKappa, uPronto, uNero;
varying vec2 vN;
float vT, vX; vec3 vS; vec4 vB4, vW4, vF4, vL4, vQ4;
${BUIO_GLSL}
float foglio(float b, float r, float fw){
  float cap = min(uCapF, sqrt(r / (2.0 * fw)));
  if (b < r) return min(r / sqrt(max(r * r - b * b, 1e-12)), cap);
  float x = (b - r) / max(0.8 * fw, 1e-5); return cap * exp(-0.5 * x * x);
}
float fogli(float b, float w){
  float fw = max(fwidth(b), 1e-5);
  return w * (uAf.x * foglio(b, uRf.x, fw) + uAf.y * foglio(b, uRf.y, fw) + uAf.z * foglio(b, uRf.z, fw));
}
float hg(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vg(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hg(i), hg(i + vec3(1,0,0)), f.x), mix(hg(i + vec3(0,1,0)), hg(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hg(i + vec3(0,0,1)), hg(i + vec3(1,0,1)), f.x), mix(hg(i + vec3(0,1,1)), hg(i + vec3(1,1,1)), f.x), f.y), f.z); }
float h1(float i){ return fract(sin(i * 127.1 + 311.7) * 43758.5453); }
float rum1(float x){ float i = floor(x), t = fract(x); return mix(h1(i), h1(i + 1.0), t * t * (3.0 - 2.0 * t)); }
// il disegno di un passaggio: l'inchiostro (spessore ottico in piu', bruno) e la biacca (luce in piu', bianca)
float lipV, okS = 1.0;                                          // NERA: quanto ruota la direzione della parete in un pixel; e il salto
// NERA: fra un texel e l altro della carta una distanza vera ha la stessa pendenza che ha accanto. Dove la pendenza al
// centro e un altra, li la carta salta da un passaggio all altro, e il contorno seguirebbe i lati dei texel (scalini)
float salto(sampler2D t, vec2 uv, float b){ vec2 n = vec2(textureSize(t, 0)), e = 1.0 / n; float j = 0.0;
  for (int k = 0; k < 2; k++) { vec2 a = k == 0 ? vec2(e.x, 0.0) : vec2(0.0, e.y);
    float m2 = textureLod(t, uv - 2.0 * a, 0.0).x, m1 = textureLod(t, uv - a, 0.0).x, q1 = textureLod(t, uv + a, 0.0).x, q2 = textureLod(t, uv + 2.0 * a, 0.0).x;
    j = max(j, abs((q1 - m1) - (q2 - q1) - (m1 - m2))); }
  float s = b > 0.5 ? 0.5 : 0.32; return 1.0 - smoothstep(s, s + 0.35, j * n.y / 3.14159265); }
void disegna(float b, float w, float f, float lg, float q, inout float ink, inout float bia){
  float fw = max(fwidth(b), 1e-5), ff = max(fwidth(f), 1e-4);    // prima di ogni ramo: le derivate valgono per tutti
  if (w < 1e-4 || b > 1.1) return;
  // dove la distanza salta da un vertice all'altro (un passaggio che compare o sparisce) il segno seguirebbe i lati della
  // griglia: li' non si disegna (ok). Le sezioni solo dove il fotogramma scorre continuo (sc)
  float ok = 1.0 - smoothstep(0.015, 0.05, fw);
  // NERA: b e una distanza, e non puo crescere piu in fretta di quanto ci si sposta: dove lo fa e il salto fra due
  // passaggi (la seghettatura), non un contorno
  if (uNero > 0.5) ok *= okS * (1.0 - smoothstep(1.15, 1.7, fw / max(lipV, 1e-6)));
  float sc = ok * q * (1.0 - smoothstep(0.3, 0.75, ff));
  // vista dalla luce, quasi ogni passaggio cade dalla parte del «solo» (lg da 0,4 a 1): l'ombra e' relativa
  // NERA: su carta preparata scura si disegnano le luci, non le ombre: contorno e sezioni si caricano dalla parte del «solo»
  float ombra = uNero < 0.5 ? smoothstep(0.95, 0.35, lg) : smoothstep(0.35, 0.95, lg), luce = smoothstep(0.75, 1.0, lg);
  float pre = mix(0.8, 0.45 + 0.55 * rum1(f / 9.0), sc);         // la pressione della penna lungo la piega
  float pen = sc * smoothstep(0.62, 0.86, rum1(f / 14.0 + 7.3));  // dove la linea e' stata cercata due volte
  // un fotogramma ogni tre, col passo appena irregolare della mano
  // NERA: sulla carta scura le sezioni sono piu fitte e ognuna ha la sua lunghezza: un tratteggio, non una scala a pioli
  float pf = uNero > 0.5 ? 1.25 : 3.0, fj = f / pf + 0.22 * (rum1(f / 2.1 + 1.3) - 0.5), hj = h1(floor(fj + 0.5) + 17.0);
  float sez = 1.0 - smoothstep(0.35, 1.0, abs(fract(fj + 0.5) - 0.5) * pf / ((uNero > 0.5 ? 0.75 : 1.2) * ff));
  if (uNero > 0.5) sez *= (1.0 - smoothstep(0.28, 0.6, ff / pf)) * (0.08 + 0.5 * h1(floor(fj + 0.5) + 3.0));
  for (int j = 0; j < 3; j++) {
    float r = j == 0 ? uRf.x : (j == 1 ? uRf.y : uRf.z);
    float lw = fw * mix(1.0, 2.2, ombra) * pre, x = (b - r) / lw;
    ink += w * uDis.x * exp(-0.5 * x * x) * mix(0.6, 1.0, ombra) * pre * ok;
    float xp = (b - 0.95 * r) / (0.7 * fw);
    ink += w * uDis.w * pen * exp(-0.5 * xp * xp) * ok;
    float dentro = smoothstep((uNero > 0.5 ? 0.5 + 0.42 * hj : 0.6) * r, 0.97 * r, b) * (1.0 - smoothstep(r - 0.5 * fw, r + 1.5 * fw, b));
    if (uNero > 0.5) dentro *= dentro;
    ink += w * uDis.y * sez * dentro * mix(0.45, 1.0, ombra) * sc * pre;
    bia += ok * w * uDis.z * luce * smoothstep(0.75 * r, r, b) * (1.0 - smoothstep(r - fw, r + fw, b));
  }
  // 255.7, l'accaduto e il possibile: la sezione del fotogramma presente, dall'anello del secondo «Solo tu» (cio' che e'
  // accaduto, al centro della piega) al margine (cio' che avrebbe potuto accadere senza la traccia del «noi»). E' lunga
  // quanto la divergenza d(f) di quell'istante: il film la fa scorrere da f422 a f549, si allunga fino a f449 e si
  // accorcia; fuori da li' non c'e', come i dati. Nel foglio piu' vicino alla piega (9 gradi), lo stesso inchiostro bruno
  if (uFp > 0.0) {
    float xs = (f - uFp) / max(1.2 * ff, 0.6), mar = (1.0 - smoothstep(0.55 * uRf.x, uRf.x, b)) * sc;
    ink += w * 1.4 * exp(-0.5 * xs * xs) * mar;
    // 269.1: la sezione presente corre lungo la parete e dopo il secondo «Solo tu» esce dall'inquadratura (misurato: da
    // 19,5 a 21,8 s nessun pixel). Cio' che il possibile ha gia' percorso, da f422, resta disegnato: le sue sezioni, un
    // fotogramma ogni tre, dall'accaduto al margine, piu' tenui quanto piu' lontane dal presente. A tratto, nessun velo
    float eta = uFp - f; if (eta > 0.0 && f > 421.5) ink += w * 1.1 * sez * mar * exp(-eta / 60.0) * (1.0 - smoothstep(535.0, 549.0, uFp));
  }
}
void main(){
  // la direzione della parete che questo pixel vede (come per gli echi) e cio' che vi e' disegnato (la carta della parete,
  // calcolata una volta). Dietro la stanza il disegno si spegne col buio che lo sguardo attraversa: la stanza lo copre
  vec4 wv = uInvPV * vec4(vN, 1.0, 1.0); vec3 d = normalize(wv.xyz / wv.w - uCam);
  vec4 T = vec4(d, 0.0) * uIM; float nT = length(T.xyz); vec3 v = T.xyz / max(nT, 1e-4);
  vec2 uv = vec2(atan(v.z, v.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(v.y, -1.0, 1.0)) / 3.14159265);
  vec4 p0 = texture2D(uP0, uv), p1 = texture2D(uP1, uv), p2 = texture2D(uP2, uv), p3 = texture2D(uP3, uv);
  vec3 ra = (uCam - uC) / uR; float rb = dot(ra, d), rs = sqrt(max(1.0 + dot(ra, ra) - rb * rb, 1e-6));
  float Lb = buio(uN.w, 2.0 * (uN.w * rb + dot(uN.xyz, d)), uN.w * (dot(ra, ra) - 1.0) + 2.0 * dot(uN.xyz, ra), rb, rs, 1e6);
  float gw = uG * uPronto * smoothstep(0.05, 0.4, nT) * exp(-uKappa * Lb);
  vB4 = vec4(p0.x, p1.x, p2.x, p2.z); vW4 = vec4(p0.y, p1.y, p2.y, p2.w) * gw;
  vF4 = vec4(p0.z + 483.0, p1.z + 483.0, 483.0, 483.0); vL4 = vec4(p0.w, p1.w, 0.5, 0.5); vQ4 = vec4(p3.x, p3.y, 0.0, 0.0);
  vX = p3.z; vT = mix(1.0, p3.w, gw); vS = (1.0 - p3.w) * uCaldo * gw;
  lipV = length(dFdx(v)) + length(dFdy(v));
  float tau = fogli(vB4.x, vW4.x) + fogli(vB4.y, vW4.y) + fogli(vB4.z, vW4.z) + fogli(vB4.w, vW4.w);
  float ink = 0.0, bia = 0.0;
  vec3 sa = vec3(1.0); if (uNero > 0.5 && gw > 0.004) sa = vec3(salto(uP0, uv, vB4.x), salto(uP1, uv, vB4.y), salto(uP2, uv, vB4.z));
  okS = sa.x; disegna(vB4.x, vW4.x, vF4.x, vL4.x, vQ4.x, ink, bia); okS = sa.y; disegna(vB4.y, vW4.y, vF4.y, vL4.y, vQ4.y, ink, bia); okS = sa.z;
  disegna(vB4.z, vW4.z, vF4.z, vL4.z, vQ4.z, ink, bia); disegna(vB4.w, vW4.w, vF4.w, vL4.w, vQ4.w, ink, bia);
  // 257.1: la piega stessa, sulla parete, dove il meridiano la tocca (b ~ 0): vi si addensa la luce (biacca, come la luce
  // che si addensava nella piega). Il suo margine dalla parte dell'accaduto (l'anello del secondo «Solo tu») e' un tratto di
  // grafite; dalla parte del possibile (il controfattuale senza la traccia del «noi») un filo di biacca. Peso d(f), come
  // tutto il disegno; dove il passaggio piu' vicino salta da un vertice all'altro non si disegna
  { float fb = max(fwidth(vB4.x), 1e-5), okp = sa.x * (1.0 - smoothstep(0.015, 0.05, fb)), w0 = min(vW4.x, 1.2);
    float pie = 1.0 - smoothstep(0.012, 0.04, vB4.x), vic = 1.0 - smoothstep(0.025, 0.08, vB4.x);
    // NERA: il margine e un tratto, largo quanto la punta e non quanto la piega (in chiaro, dove la piega e piatta, una banda)
    float fx = uNero > 0.5 ? max(1.3 * fwidth(vX), 1e-5) : max(1.4 * fwidth(vX), 0.012), xa = vX / fx, xp = (vX - 1.0) / fx;
    bia += w0 * okp * (0.28 * pie + 0.5 * exp(-0.5 * xp * xp) * vic);
    ink += w0 * okp * 0.85 * exp(-0.5 * xa * xa) * vic; }
  // 257.1, l'autore: «Gli aloni bruni, ereditati dal precedente fondo avorio, risultano cromaticamente estranei alla nuova
  // scala di grigi»: la carta che si addensa non si scalda piu' (uKc neutro), l'inchiostro e' grafite (uKi quasi neutro,
  // appena il lucido freddo della mina), la biacca e' bianca. Tutto moltiplica il grigio del luogo: la grafite ne prende
  // il tono (sul perla e' scura, sul grigio medio piu' leggera), la biacca lo schiarisce
  // 258-259, l'autore: «l'insieme nell'iper è ancora troppo fumoso, offuscato»; «togli le forme del possibile o trova un
  // modo non fumoso di metterle». Il fumo erano le velature: la luce trasmessa dai gusci (vT, vS) e lo spessore dei fogli
  // (tau), grandi campiture morbide sulla parete. Restano solo i segni, come in un disegno a punta: contorni, sezioni,
  // margini della piega in grafite, lumi in biacca. La costruzione e' la stessa (tau, vT restano calcolati, per il controllo)
  if (uNero > 0.5) {                                          // grafite che rende argento, biacca piena nei lumi
    // la biacca non e' una campitura: e' stesa a tratti che seguono il guscio (le curve di livello della distanza dalla
    // piega, la superficie calcolata), spezzati e di pressione diversa, e prende sulla grana della carta
    float hb = vB4.x * 92.0 + 0.9 * rum1(vF4.x / 11.0) + 0.35 * rum1(vF4.x / 3.7 + 5.0), wb = max(fwidth(hb), 1e-4), ib = floor(hb + 0.5);
    float lun = smoothstep(0.3, 0.62, rum1(vF4.x / (5.0 + 5.0 * h1(ib)) + 31.0 * h1(ib + 9.0)));
    float lum = (1.0 - smoothstep(0.25, 1.15, abs(hb - ib) / (wb * (0.7 + 0.7 * lun)))) * lun * (1.0 - smoothstep(0.18, 0.4, wb)) * (1.0 - smoothstep(1.15, 1.7, fwidth(vB4.x) / max(lipV, 1e-6)));
    float gr = 1.0 - exp(-1.7 * min(ink, 2.0)), bi = min(1.0, min(bia, 0.6) / 0.3) * lum * mix(0.6, 1.0, smoothstep(0.2, 0.7, vg(v * 420.0)));
    gl_FragColor = vec4(mix(vec3(1.0, 0.988, 0.965) * 0.74 * gr, vec3(1.0, 0.99, 0.965), 0.85 * bi), clamp(0.85 * gr + 0.6 * bi, 0.0, 1.0)); return;
  }
  vec3 F = exp(-min(ink, 2.0) * uKi);
  F *= 1.0 + min(bia, 0.6) * vec3(0.85);
  float a = min(1.0, min(F.r, min(F.g, F.b)));
  gl_FragColor = vec4(F - a, a);
  if (uDbg > 0.5) gl_FragColor = vec4(fract(vB4.x * 12.0) * step(vB4.x, 0.95), fract(min(vB4.y, 3.0) * 12.0) * 0.7 * step(vB4.y, 0.95), clamp(vW4.x, 0.0, 1.0), 0.0);
  if (uDbg > 1.5) gl_FragColor = vec4(vec3(clamp(1.0 - 5.0 * (1.0 - exp(-tau)), 0.0, 1.0)), 0.0);  // controllo: solo i fogli, x5
}`;
    // dst * (src.rgb + src.a): la carta trattiene un poco di luce, piu' blu che rosso, e ne rende una parte, piu' calda;
    // l'alfa della tela resta. Il campo e' disegnato subito dopo il fondo (avorio nella luce, nero nella stanza)
    // 257.1: il disegno sta sulla parete esternissima, dunque dipende solo dalla direzione della parete (nei dati), non da
    // dove sta chi guarda: lo si calcola una volta per ogni direzione, in una carta della parete come quella degli echi
    // (2048 x 1024; 1024 x 512 sui telefoni), a strisce, una per fotogramma. Poi ogni pixel vi legge la sua direzione:
    // niente piu' griglia di vertici (i suoi gradini, la dentellatura dei bordi), niente parallasse. La geometria che
    // genera (VS_C qui sopra: pieghe, gusci, passaggi del meridiano) e' la stessa, riga per riga
    const PW = innerWidth < 900 ? 1024 : 2048, PH = PW / 2, STRISCE = 32;
    const rtP = new THREE.WebGLRenderTarget(PW, PH, { count: 4, type: THREE.HalfFloatType, format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
    for (const t of rtP.textures) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.colorSpace = THREE.NoColorSpace; }
    const FS_PRE = VS_C.replace('#define NPASSI 20', '#define NPASSI 48')            // calcolata una volta: piu' fitta
      .replace('varying float vT, vX; varying vec3 vS; varying vec4 vB4, vW4, vF4, vL4, vQ4;',
        'float vT, vX; vec3 vS; vec4 vB4, vW4, vF4, vL4, vQ4; varying vec2 vUv;\nlayout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;')
      .replace(/ {2}gl_Position = vec4\(position\.xy, 0\.0, 1\.0\);\r?\n {2}vec4 w = uInvPV[^\n]*\n {2}vec4 T = vec4\(d, 0\.0\) \* uIM; mV = [^\n]*\n/,
        '  float ph = (vUv.x * 2.0 - 1.0) * 3.14159265, th = (1.0 - vUv.y) * 3.14159265;\n  mV = vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph));\n')
      .replace(/\r?\n}\s*$/, '\n  o0 = vec4(vB4.x, vW4.x, vF4.x - 483.0, vL4.x); o1 = vec4(vB4.y, vW4.y, vF4.y - 483.0, vL4.y);\n  o2 = vec4(vB4.z, vW4.z, vB4.w, vW4.w); o3 = vec4(vQ4.x, vQ4.y, vX, vT);\n}\n');
    if (FS_PRE.includes('gl_Position') || !FS_PRE.includes('o3 = vec4') || !FS_PRE.includes('varying vec2 vUv')) console.warn('tu4: carta della parete non costruita');
    const PS = new THREE.Scene(), PC = new THREE.Camera();
    const pq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...UC, uG: { value: 1 } }, glslVersion: THREE.GLSL3,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FS_PRE,
      depthTest: false, depthWrite: false }));
    pq.frustumCulled = false; PS.add(pq);
    const UCd = { uIM: U.uIM, uInvPV: U.uInvPV, uCam: U.uCam, uC: U.uC, uR: U.uR, uN: U.uN, uKappa: U.uKappa, uG: U.uG, uFp: U.uFp,
      uCaldo: UC.uCaldo, uRf: UC.uRf, uAf: UC.uAf, uCapF: UC.uCapF, uDbg: UC.uDbg, uKc: UC.uKc, uKi: UC.uKi, uDis: UC.uDis, uPronto: { value: 0 }, uNero: U.uNero,
      uP0: { value: rtP.textures[0] }, uP1: { value: rtP.textures[1] }, uP2: { value: rtP.textures[2] }, uP3: { value: rtP.textures[3] } };
    TU4.parete = { fatto: 0, rt: rtP, passo() {
      if (this.fatto >= STRISCE) return;
      const rp = RL.getRenderTarget(), ac = RL.autoClear, h = PH / STRISCE;
      rtP.viewport.set(0, 0, PW, PH); rtP.scissor.set(0, this.fatto * h, PW, h); rtP.scissorTest = true;
      RL.autoClear = false; RL.setRenderTarget(rtP); RL.render(PS, PC); RL.setRenderTarget(rp); RL.autoClear = ac;
      if (++this.fatto >= STRISCE) UCd.uPronto.value = 1;
    } };
    campo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mio(new THREE.ShaderMaterial({ uniforms: UCd,
      vertexShader: 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FS_C,
      depthWrite: false, depthTest: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })));
    campo.frustumCulled = false; campo.renderOrder = -9; SL.add(campo);
  }
  TU4.avorio = { studio: AVORIO, UA, avA, avB, campo };
}

// ------------------------------------------------------------------ atlante dei fermi (un fermo ogni 5 fotogrammi)
const atl = new THREE.TextureLoader().load('fermi_hd.jpg', () => preparaTutto());   // subito sulla scheda: niente scatto dopo
atl.generateMipmaps = true; atl.minFilter = THREE.LinearMipmapLinearFilter; atl.anisotropy = 8; atl.colorSpace = THREE.NoColorSpace;
const U_ATL = { uAtl: { value: atl }, uNero: U.uNero };

// ------------------------------------------------------------------ 255.6: gli echi del film e di Sinossi nella luce
// La memoria degli echi e' la traccia della relazione del modello (app.js, FOS medio: tau 6 s, ingresso pesato da
// 0,3 + 0,7 rel), rifatta qui perche' le tessiture di app.js stanno su un'altra scheda; 257: l'inchiostro vi s'imprime
// con il consolidamento (tau 1,5 s) e svanisce con la traccia (tau 6 s). Vi si posano i fermi del film
// nelle direzioni delle due immagini grandi (cA, cB, che si sdoppiano con lo scarto delle bobine), dilatati e senza
// rettangolo, in negativo: dove il film e' luce, nella luce lontana e' inchiostro, a grafite. Equirettangolare per
// direzione, come la memoria di app.js. Le parole di Sinossi non vi si scrivono: sono timbri in riserva (vedi eco() nello
// sfondo). Come un'eco vengono dopo la voce: quando la frase finisce si stampano nella loro immagine, emergono con il
// consolidamento del modello (tau 1,5 s, la memoria breve), restano leggibili finche' resta l'inchiostro attorno a loro e
// le riempie l'inchiostro delle immagini che passano dopo (tau 6 s). Il suono ha la sua coda (3,4 s di riverbero).
// Tre persistenze legate: il suono per conto suo, l'immagine con la traccia del modello, la parola solo dentro l'immagine
// 263: sul computer la memoria a 1024 (era 512: 0,7 gradi per punto, piu' grossolana dei fermi, 0,5 gradi per pixel)
const ECO = { K: 2.2, W: innerWidth < 900 ? 256 : 1024, cur: 0, n: -1, timbri: [], nati: 0, voce: FRASI.map(() => false),
  ult: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)] }, FONTE_ECO = 'Georgia, "Times New Roman", serif';
{
  const rt = () => { const r = new THREE.WebGLRenderTarget(ECO.W, ECO.W / 2, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
    r.texture.colorSpace = THREE.NoColorSpace; return r; };
  ECO.rt = [rt(), rt()];
  ECO.dep = new THREE.ShaderMaterial({
    uniforms: { prev: { value: null }, a: { value: 0 }, aS: { value: 0 }, aM: { value: new THREE.Vector2() }, g: { value: 0 }, cel: { value: 0 }, rot: U.uEcoR, uAtl: { value: atl },
      cA: { value: new THREE.Vector3(0, 1, 0) }, uA: { value: new THREE.Vector3(1, 0, 0) }, cB: { value: new THREE.Vector3(0, 1, 0) }, uB: { value: new THREE.Vector3(1, 0, 0) } },
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`uniform sampler2D prev, uAtl; uniform float a, aS, g, cel; uniform vec2 aM; uniform mat3 rot; uniform vec3 cA, uA, cB, uB; varying vec2 vUv;
    const vec2 KE = vec2(${ECO.K.toFixed(3)}, ${(ECO.K * 1102 / 1572).toFixed(4)});
    // come copia() di app.js (proiezione dal centro attorno all'immagine), ma dilatata e con un'ellisse sfumata al posto
    // del rettangolo; il fermo e' preso sfocato (un riverbero non ha i dettagli del suono diretto)
    float copiaE(vec3 d, vec3 c, vec3 up, out vec3 A){
      A = vec3(0.0); float z = dot(d, c); if (z <= 0.05) return 0.0;
      // 257.3 («troppo piccoli e insignificanti»): l'immagine piena fino a meta' raggio (prima sfumava gia' da 0,3) e meno
      // sfocata (lod 1 invece di 2,5): restano riverberi, ma si riconoscono
      // 259: piena fino a 0,62 del raggio (prima 0,5): piu' immagine, meno alone
      vec2 s = vec2(dot(d, cross(c, up)), dot(d, up)) / z / KE; float w = 1.0 - smoothstep(0.62, 1.0, length(s)); if (w <= 0.0) return 0.0;
      vec2 t = clamp(0.5 + 0.5 * s, 0.03, 0.97); float col = mod(cel, 25.0), row = floor(cel / 25.0 + 0.001);
      vec2 uvF = vec2((col + t.x) / 25.0, 1.0 - (row + 1.0 - t.y) / 14.0);
      vec3 img = textureLod(uAtl, uvF, 0.4).rgb;   // 258: piu' netto
      // 263 («ancora meno fumoso»): dilatato sulla parete, un fermo di luce media diventava un campo uniforme (scuro, o un
      // velo): la nube. L'inchiostro ora segue le forme del fermo: quanto un punto e' piu' chiaro del suo intorno (la media
      // su circa un sesto del fermo, lod 5,5). Le figure e i loro margini lasciano segno, i campi uniformi (anche chiari) nulla
      float Lm = dot(textureLod(uAtl, uvF, 5.5).rgb, vec3(0.3, 0.55, 0.15));
      // il negativo, a grafite. 257 («usa la scala di grigi») l'aveva fatta tutta grafite; 260 («sfrutta meglio ... i colori
      // della sfera nell'ipersfera») le rende il rosso e il blu del film dove il film e' colore (piu' sotto). Il film e' quasi tutto buio (meta' dei pixel sotto 0,03, tre quarti sotto 0,15, misurato sull'atlante):
      // la curva di prima (radice, x 2,8) dava mezzo inchiostro gia' al nero e saturava da 0,13, e l'eco era una macchia.
      // Ora il buio del film resta carta e l'inchiostro sale con le figure chiare fino a 0,44: l'immagine si riconosce.
      // (263: non piu' la luce del fermo ma le sue forme, vedi sopra)
      float L = dot(img, vec3(0.3, 0.55, 0.15)), tono = pow(clamp((L - Lm - 0.01) / 0.2, 0.0, 1.0), 0.75);
      // 260, l'autore: «sfrutta meglio le forme, i lampi, i colori della sfera nell'ipersfera». Dove il film e' colore (il
      // rosso e il blu della stanza) l'eco ne porta il colore, vivo; dove e' acromatico resta grafite
      float mx = max(img.r, max(img.g, img.b)); vec3 cn = img / max(mx, 0.03);
      float cr = smoothstep(0.05, 0.28, 1.0 - min(cn.r, min(cn.g, cn.b))) * step(0.06, mx);
      float lc = dot(cn, vec3(0.3333)); vec3 viva = clamp(vec3(lc) + (cn - vec3(lc)) * 3.2, 0.0, 1.0);
      A = tono * (1.0 - mix(vec3(0.23), viva * 0.72, cr)); return w;
    }
    void main(){
      // il texel sta nel riferimento della memoria, che scorre (rot, vedi scorriEco()): nella parete e' girato di rot
      float ph = (vUv.x * 2.0 - 1.0) * 3.14159265, th = (1.0 - vUv.y) * 3.14159265;
      vec3 d = rot * vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph));
      vec3 Aa, Ab; float wa = copiaE(d, cA, uA, Aa), wb = copiaE(d, cB, uB, Ab);
      vec3 F = (Aa * wa + Ab * wb) / max(wa + wb, 1e-5) * max(wa, wb) * g;      // le due bobine come in app.js
      // 257.3: l'inchiostro s'imprime con il consolidamento del modello (aS, tau 1,5 s) e svanisce con la sua traccia (a,
      // tau 6 s), come un riverbero: l'immagine che passa si legge, le precedenti restano come code che si spengono.
      // Prima saliva lento quanto svaniva, e sei secondi di film diversi si mescolavano in una poltiglia
      vec4 P4 = texture2D(prev, vUv); vec3 P = P4.rgb;
      // NERA: l'alfa (prima inutilizzata) ricorda dove una traccia e' durata o due si sono incontrate: cresce col prodotto
      // fra cio' che la parete ricorda e cio' che vi arriva, e si perde in un giro di film (70 s, come le membrane vive)
      float inc = smoothstep(0.02, 0.2, max(P.r, max(P.g, P.b)) * max(F.r, max(F.g, F.b)));
      float me = P4.a + (1.0 - P4.a) * inc * aM.x - P4.a * aM.y;
      gl_FragColor = vec4(P + (F - P) * mix(vec3(a), vec3(aS), step(P, F)), clamp(me, 0.0, 1.0));
    }`,
  });
  ECO.S = new THREE.Scene(); ECO.C = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ECO.dep); q.frustumCulled = false; ECO.S.add(q);
  // le frasi, bianche su nero, due colonne per dieci righe: il corsivo del sito, una sola misura per tutte (come nel film)
  const cv = document.createElement('canvas'); cv.width = cv.height = ECO.W < 512 ? 1024 : 2048;
  const x = cv.getContext('2d'), cw = cv.width / 2, ch = cv.height / 10, px = Math.round(ch * 0.27);
  x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  ECO.hw = []; ECO.hh = [];                                             // mezza larghezza e mezza altezza (tangente) di ogni frase
  ECO.punti = [];                                                       // e dove stanno le sue lettere: (lungo la riga, sopra la riga)
  RIGHE.forEach((righe, j) => {
    x.font = `italic ${px}px ${FONTE_ECO}`; let k = 1; for (const t of righe) k = Math.min(k, (cw * 0.94) / x.measureText(t).width);
    const p = Math.floor(px * k); x.font = `italic ${p}px ${FONTE_ECO}`;
    const lh = p * 1.12, y0 = Math.floor(j / 2) * ch + ch / 2 - ((righe.length - 1) * lh) / 2;
    righe.forEach((t, i) => x.fillText(t, (j % 2) * cw + cw / 2, y0 + i * lh));
    ECO.hw[j] = KW_ECO * Math.max(...righe.map((t) => x.measureText(t).width)) / cw; ECO.hh[j] = KW_ECO * 0.2 * (righe.length * lh) / ch;
    const pt = ECO.punti[j] = []; righe.forEach((t, i) => { const w = x.measureText(t).width, n = Math.max(2, Math.round(w / p));
      for (let c = 0; c < n; c++) pt.push(KW_ECO * 2 * w * ((c + 0.5) / n - 0.5) * (n > 2 ? n / (n - 0.6) : 1) / cw, KW_ECO * 0.4 * ((righe.length - 1) / 2 - i) * lh / ch); });
  });
  const T = new THREE.CanvasTexture(cv); T.colorSpace = THREE.NoColorSpace; T.anisotropy = 4; T.minFilter = THREE.LinearMipmapLinearFilter;
  U.uFr.value = T; U.uEco.value = ECO.rt[0].texture;
  // NERA, il riverbero: quanta luce la parete, cosi' come ricorda adesso, manda verso ogni direzione (la media della
  // memoria su un lobo di coseno): 64 x 32 bastano, e' liscio. I segni davanti a una parete che splende ne prendono
  const rv = new THREE.WebGLRenderTarget(64, 32, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }); rv.texture.colorSpace = THREE.NoColorSpace;
  ECO.riv = rv; U.uRiv.value = rv.texture;
  ECO.mRiv = new THREE.ShaderMaterial({ uniforms: { uMemo: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`uniform sampler2D uMemo; varying vec2 vUv;
    void main(){ float ph = (vUv.x * 2.0 - 1.0) * 3.14159265, th = (1.0 - vUv.y) * 3.14159265;
      vec3 n = vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph)), t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), b = cross(n, t);
      float s = 0.0;
      for (int i = 0; i < 64; i++) { float u = (float(i) + 0.5) / 64.0, r = sqrt(u) * 0.8, a = 2.39996323 * float(i);
        vec3 d = n * sqrt(1.0 - r * r) + (t * cos(a) + b * sin(a)) * r;
        vec3 I = textureLod(uMemo, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) / 3.14159265), 0.0).rgb;
        s += smoothstep(0.08, 0.32, max(I.r, max(I.g, I.b))); }
      gl_FragColor = vec4(min(1.0, 2.2 * s / 64.0), 0.0, 0.0, 1.0); }` });
  ECO.SR = new THREE.Scene(); { const qr = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ECO.mRiv); qr.frustumCulled = false; ECO.SR.add(qr); }
}
TU4.ECO = ECO;
const REL_ECO = leggiC('rel'), _eu = new THREE.Vector3(), _e4b = new THREE.Vector4();
const ecoBob = () => [O.UF.cA.value, O.UF.uA.value, O.UF.cB.value, O.UF.uB.value];
function copertura(c) {                                                 // quanto le immagini di adesso coprono la direzione c
  const [a, ua, b, ub] = ecoBob(), K = ECO.K, Ky = ECO.K * 1102 / 1572;
  let w = 0;
  for (const [cc, uu] of [[a, ua], [b, ub]]) {
    const z = c.dot(cc); if (z <= 0.05) continue;
    const sx = _eu.copy(cc).cross(uu).dot(c) / z / K, sy = uu.dot(c) / z / Ky;
    w = Math.max(w, 1 - liscio((Math.hypot(sx, sy) - 0.62) / 0.38));     // come copiaE
  }
  return w;
}
// la frase si legge dritta: il suo 'su' si volge verso l'alto di chi guarda, nei dati (come le bobine piccole di app.js)
function suDi(t, dt) {
  _eu.set(0, 1, 0).applyQuaternion(camera.quaternion); _e4b.set(_eu.x, _eu.y, _eu.z, 0).applyMatrix4(_Mt.copy(IM).transpose());
  _eu.set(_e4b.x, _e4b.y, _e4b.z); _eu.addScaledVector(t.c, -_eu.dot(t.c));
  if (_eu.lengthSq() < 0.02) return;
  _eu.normalize(); t.u.addScaledVector(t.c, -t.u.dot(t.c));
  if (t.u.lengthSq() < 1e-6) t.u.copy(_eu); else t.u.normalize().lerp(_eu, dt > 0 ? 1 - Math.exp(-dt / 0.35) : 1).normalize();
}
// 276: la riga segue il cerchio che passa per la parola attorno alla stanza, vista da chi guarda: sopra la stanza e' un
// arco, sotto una conca, di lato quasi diritta (la parola resta dritta per chi legge: di quel cerchio si prende la parte che
// la piega). Da dentro la stanza e' diritta
function curvaDi(t) {
  if (camera.position.distanceTo(SCw) < SR * 1.02) return 0;
  _eu.copy(SCw).sub(camera.position).normalize(); _e4b.set(_eu.x, _eu.y, _eu.z, 0).applyMatrix4(_Mt.copy(IM).transpose());
  _eu.set(_e4b.x, _e4b.y, _e4b.z); if (_eu.lengthSq() < 0.02) return 0; _eu.normalize();
  const co = _eu.dot(t.c), si = Math.sqrt(Math.max(1 - co * co, 1e-6)), su = _eu.dot(t.u) / si;
  return Math.max(-1.1, Math.min(1.1, -su * Math.max(co, 0) / Math.max(si, 0.2)));
}
const _cu = [0, 0];
function piegata(k, u, v) {                                                // (lungo la riga, sopra la riga) -> piano tangente
  if (Math.abs(k) < 0.02) { _cu[0] = u; _cu[1] = v; } else { const R = 1 / k, a = u / R; _cu[0] = (R + v) * Math.sin(a); _cu[1] = (R + v) * Math.cos(a) - R; }
  return _cu;
}
function distesa(k, x, y) {                                                // e ritorno (come distesa() nello sfondo)
  if (Math.abs(k) < 0.02) { _cu[0] = x; _cu[1] = y; } else { const R = 1 / k, s = Math.sign(k), b = y + R; _cu[0] = Math.atan2(x * s, b * s) * R; _cu[1] = s * Math.hypot(x, b) - R; }
  return _cu;
}
// la luce dei fermi a grana grossa (16 x 12 per fermo), letta una volta dall'atlante: dove l'immagine lascera' inchiostro
let LUMF = null;
const LGX = 16, LGY = 12;
function lumFermi() {
  if (LUMF || !atl.image || !atl.image.complete || !atl.image.naturalWidth) return LUMF;
  const a = document.createElement('canvas'); a.width = 1600; a.height = 672; a.getContext('2d').drawImage(atl.image, 0, 0, 1600, 672);
  const b = document.createElement('canvas'); b.width = 25 * LGX; b.height = 14 * LGY; const x = b.getContext('2d'); x.drawImage(a, 0, 0, b.width, b.height);
  const px = x.getImageData(0, 0, b.width, b.height).data; LUMF = new Float32Array(b.width * b.height);
  for (let i = 0; i < LUMF.length; i++) LUMF[i] = (0.3 * px[4 * i] + 0.55 * px[4 * i + 1] + 0.15 * px[4 * i + 2]) / 255;
  // 261: il colore di ogni fermo, quello delle sue luci (pesato dalla luce al quadrato), reso vivo: e' il colore del lampo
  COLF = new Float32Array(350 * 3);
  for (let f = 0; f < 350; f++) {
    const col = f % 25, row = Math.floor(f / 25); let r = 0, g = 0, bl = 0;
    for (let gy = 0; gy < LGY; gy++) for (let gx = 0; gx < LGX; gx++) {
      const i = (row * LGY + gy) * 25 * LGX + col * LGX + gx, w = LUMF[i] * LUMF[i];
      r += px[4 * i] * w; g += px[4 * i + 1] * w; bl += px[4 * i + 2] * w;
    }
    const m = Math.max(r, g, bl, 1e-6), c = [r / m, g / m, bl / m], lc = (c[0] + c[1] + c[2]) / 3;
    const v = c.map((x) => Math.min(1, Math.max(0, lc + (x - lc) * 2.2))), mm = Math.max(v[0], v[1], v[2], 1e-6);
    COLF[3 * f] = v[0] / mm; COLF[3 * f + 1] = v[1] / mm; COLF[3 * f + 2] = v[2] / mm;
  }
  return LUMF;
}
let COLF = null;
const _r3 = new THREE.Vector3(), _cand = new THREE.Vector3();
function dirImg(c, up, sx, sy, out) {                                     // punto (sx, sy) dell'immagine dilatata -> direzione
  _r3.copy(c).cross(up);
  return out.copy(c).addScaledVector(_r3, sx * ECO.K).addScaledVector(up, sy * ECO.K * 1102 / 1572).normalize();
}
// 285 («controlla se ci sono difetti su tutto il lavoro»): lungo il percorso di chi non tocca nulla molte frasi si vedevano
// solo tagliate dalla stanza, dal bordo dello schermo o dai tasti, e sei non entravano mai in vista. Il posto si sceglieva
// guardando cinque punti della frase e supponendo che la parete continuasse a girare come negli ultimi sei decimi (269.2).
// Ma la parete gira con le immagini del film, e le immagini seguono il solo tempo (l'elica e lo scarto di app.js): dove
// sara' fra otto secondi si sa gia' (confrontato col moto vero: 83 gradi in 8 s, scarto nullo). Qui si provano tutti i
// posti dentro l'immagine, lettera per lettera, lungo gli otto secondi in cui la frase e' piena, e si prende quello in cui
// resta intera piu' a lungo. Il moto non cambia, e la parola resta solidale con la sua parete (258)
const PASSI_P = [0.4, 1.2, 2, 2.8, 3.6, 4.4, 5.2, 6, 6.8, 7.6], PESO_P = PASSI_P.map((x) => 1 - Math.exp(-x / 1.5)), PESO_T = PESO_P.reduce((a, b) => a + b, 0);
const _fP = new THREE.Vector3(), _fU = new THREE.Vector3(), _fN = new THREE.Vector3(), _fu = new THREE.Vector3(), _fx = new THREE.Vector3(), _fp = new THREE.Vector3(),
  _fm = new THREE.Matrix4(), _fq = new THREE.Quaternion(), _fr = new THREE.Vector3();
function elicaP(s, out) {                                                 // come puntoElica() di app.js
  const q = s - Math.floor(s), u = q < 0.5 ? 2 * q : 2 - 2 * q, th = Math.acos(1 - 2 * u), ph = 3 * th + (q < 0.5 ? 0 : 5 * Math.PI / 6);
  return out.set(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
}
function frameMedio(P, V, n, out) {                                       // il riferimento medio delle due immagini (come in scorriEco)
  const k = Math.min(Math.max(O.M.F0 + n, 0), SCARTO.dx.length - 1), dx = SCARTO.dx[k], dy = SCARTO.dy[k], m = Math.hypot(dx, dy); _fu.copy(V);
  if (m > 1e-6) {
    _fx.copy(P).cross(V).multiplyScalar(dx / m).addScaledVector(V, -dy / m); _fp.copy(P).cross(_fx).normalize();
    const c = Math.cos(Math.PI * m / SCARTO.max / 2), xu = _fp.dot(V); _fu.multiplyScalar(c).addScaledVector(_fp, (1 - c) * xu);
  }
  _fu.addScaledVector(P, -_fu.dot(P)).normalize(); _fx.crossVectors(_fu, P);
  return out.setFromRotationMatrix(_fm.makeBasis(_fx, _fu, P));
}
// per ognuno dei passi: come si passera' dai dati (adesso) alla camera (allora), dove staranno la stanza e la gola del
// corridoio, quanto conta. Fuori la veduta, se non la si tocca, gira piano (passoFuori); chi sta uscendo arrivera' in H
function veduteFra() {
  const r = [], o = st4.orb, quieta = st4.modo === 'fuori' && !st4.ritorno && !st4.quarta && !st4.hopf && !st4.verso, passa = st4.modo === 'passa' && st4.dir > 0;
  let az = o.az, el = o.el, di = o.dist, vaz = o.vaz, ina = st4.inattivo, mano = st4.inMano, arrivo = 0, t = 0, s = O.pres.s;
  if (passa) { _fr.copy(st4.H).sub(MIRA); di = _fr.length(); az = Math.atan2(_fr.x, _fr.z); el = Math.asin(_fr.y / di); vaz = 0; ina = 0; mano = false; arrivo = (1 - st4.pu) * st4.dur / 1000; }
  _fP.copy(O.pres.P); _fU.copy(O.pres.U); const s0 = s, TF = NF / FPS, q0 = frameMedio(_fP, _fU, Math.round((s - Math.floor(s)) * NF) % NF, new THREE.Quaternion()).invert();
  const pe = camera.projectionMatrix.elements, M = new THREE.Matrix4(), R3 = new THREE.Matrix4();
  PASSI_P.forEach((tau, i) => {
    const s1 = s0 + tau / TF, k = Math.max(1, Math.ceil((s1 - s) * 900));   // il trasporto parallelo, coi passi di app.js
    for (let h = 1; h <= k; h++) { elicaP(s + (s1 - s) * h / k, _fN); _fU.addScaledVector(_fN, -_fU.dot(_fN)).normalize(); _fP.copy(_fN); } s = s1;
    let w = PESO_P[i], px = camera.position, qc = camera.quaternion;
    if (quieta || passa) {
      for (; t < tau; t += 0.1) { if (t < arrivo) continue; ina += 0.1; vaz += ((mano ? 0 : 0.045 * liscio((ina - 3) / 3)) - vaz) * 0.25; az += vaz * 0.1; }
      px = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(di).add(MIRA); qc = guardaVerso(px, MIRA, new THREE.Quaternion());
      if (passa) w *= liscio(tau - arrivo + 1);
    } else w *= Math.exp(-tau / 2);                                         // in viaggio la veduta cambia: conta solo il poco dopo
    if (w < 0.01) return;
    const V = new THREE.Matrix4().makeRotationFromQuaternion(qc.clone().invert());
    M.copy(IM); for (const z of [3, 7, 11, 12, 13, 14]) M.elements[z] = 0; M.elements[15] = 1;    // la parete esternissima: le direzioni
    frameMedio(_fP, _fU, Math.round((s - Math.floor(s)) * NF) % NF, _fq).multiply(q0);
    M.premultiply(V).multiply(R3.makeRotationFromQuaternion(_fq)); const a = M.elements;
    _fr.copy(SCw).sub(px); const dC = _fr.length(); _fr.divideScalar(dC).applyMatrix4(V);
    const gola = []; for (let g = 0; g <= 12; g++) {                        // come per i titoli: dischi lungo l'asse del corridoio
      if (suCarta(asse(1.43 + 0.9 * g / 12), _fp) < 0.01) continue; const rad = SR * Math.sin(EPS_C) * (1 + _fp.distanceToSquared(SCw) / (SR * SR)) / 2;
      _fp.sub(px).applyMatrix4(V); if (_fp.z > -0.05) continue; gola.push((pe[0] * _fp.x + pe[8] * _fp.z) / -_fp.z, (pe[5] * _fp.y + pe[9] * _fp.z) / -_fp.z, 0.85 * rad / -_fp.z * pe[5]);
    }
    r.push({ w, tau, a: [a[0], a[4], a[8], a[1], a[5], a[9], a[2], a[6], a[10]], sx: _fr.x, sy: _fr.y, sz: _fr.z, cs: dC > SR * 1.02 ? Math.sqrt(1 - (SR / dC) ** 2) : 2, gola, px: pe[0], py: pe[5], ox: pe[8], oy: pe[9] });
  });
  return r;
}
// 285: la parola e' solidale con la parete, che in otto secondi gira di 60-80 gradi: nata diritta, finiva quasi in verticale.
// Nasce invece un poco inclinata, quanto basta perche' sia diritta nel mezzo della sua vita. Qui l'alto di chi guardera',
// in media, nei dati; null: non si sa (da dentro la stanza), e vale l'alto di adesso
function altoMedio(VE) {
  if (!VE.length) return null; const v = new THREE.Vector3();
  VE.forEach((e) => { const l = Math.hypot(e.a[3], e.a[4], e.a[5]) || 1, w = e.w * Math.exp(-e.tau / 5) / l; v.x += e.a[3] * w; v.y += e.a[4] * w; v.z += e.a[5] * w; });
  return v.lengthSq() > 1e-8 ? v : null;
}
const GIRI_P = [0, -0.5, 0.5];                                           // le inclinazioni che si provano, attorno a quella (radianti)
function alza(t, alto, g = 0) {                                           // il su della parola
  if (alto) { _fr.copy(alto).addScaledVector(t.c, -alto.dot(t.c)); if (_fr.lengthSq() > 0.02 * alto.lengthSq()) t.u.copy(_fr).normalize(); else suDi(t, 0); } else suDi(t, 0);
  if (g) { _fr.copy(t.c).cross(t.u); t.u.multiplyScalar(Math.cos(g)).addScaledVector(_fr, Math.sin(g)).normalize(); }
}
const _PT = new Float64Array(3 * 64), FRA = [];
// quanto la parola t si leggera' intera (0..1, pesata con la sua forza), meno quanto la si vedra' soltanto tagliata
function siLeggera(t, VE, Q) {
  const pt = ECO.punti[t.j], n = Math.min(64, pt.length / 2); _fr.copy(t.c).cross(t.u); let v = 0; FRA.length = 0;
  for (let i = 0; i < n; i++) { const q = piegata(t.k || 0, pt[2 * i], pt[2 * i + 1]);
    _PT[3 * i] = t.c.x + _fr.x * q[0] + t.u.x * q[1]; _PT[3 * i + 1] = t.c.y + _fr.y * q[0] + t.u.y * q[1]; _PT[3 * i + 2] = t.c.z + _fr.z * q[0] + t.u.z * q[1]; }
  const asp = innerWidth / innerHeight;
  for (const e of VE) {
    const a = e.a, g = e.gola; let lib = 0, occ = 0, sciolta = false;
    for (let i = 0; i < n; i++) {
      const x = _PT[3 * i], y = _PT[3 * i + 1], z = _PT[3 * i + 2], X = a[0] * x + a[1] * y + a[2] * z, Y = a[3] * x + a[4] * y + a[5] * z, Z = a[6] * x + a[7] * y + a[8] * z;
      if (Z > -1e-3) continue; const nx = (e.px * X + e.ox * Z) / -Z, ny = (e.py * Y + e.oy * Z) / -Z; if (Math.abs(nx) > 0.965 || Math.abs(ny) > 0.955) continue;
      if (X * e.sx + Y * e.sy + Z * e.sz > (e.cs - 0.012) * Math.sqrt(X * X + Y * Y + Z * Z)) continue;   // dietro la stanza
      const sx = (nx + 1) / 2 * innerWidth, sy = (1 - ny) / 2 * innerHeight; let sotto = false;
      for (const m of UI_R) if (sx > m[0] && sx < m[2] && sy > m[1] && sy < m[3]) { sciolta = true; break; }   // sotto un tasto si scioglie intera
      if (sciolta) break;
      for (let h = 0; h < g.length && !sotto; h += 3) if (((nx - g[h]) * asp) ** 2 + (ny - g[h + 1]) ** 2 < g[h + 2] ** 2) sotto = true;
      if (sotto) continue; lib++; if (Q) occ += Math.abs(Q.lum[Math.min(QH - 1, Math.floor((ny + 1) / 2 * QH)) * QW + Math.min(QW - 1, Math.floor((nx + 1) / 2 * QW))] - Q.med) / 128;
    }
    const f = sciolta ? 0 : lib / n; FRA.push(f); if (f === 0) continue;
    const c = t.c, u = t.u, X = a[0] * c.x + a[1] * c.y + a[2] * c.z, Y = a[3] * c.x + a[4] * c.y + a[5] * c.z, Z = a[6] * c.x + a[7] * c.y + a[8] * c.z, Zu = a[6] * u.x + a[7] * u.y + a[8] * u.z,
      dx = X * Zu - Z * (a[0] * u.x + a[1] * u.y + a[2] * u.z), dy = Y * Zu - Z * (a[3] * u.x + a[4] * u.y + a[5] * u.z), dritta = liscio((dy / Math.max(1e-9, Math.hypot(dx, dy)) - 0.3) / 0.55);
    v += e.w * (f > 0.985 ? (0.3 + 0.7 * dritta) * (1 - 0.6 * Math.min(1, 1.6 * occ / lib)) : 0.3 * f ** 4 - 0.2);
  }
  return v / PESO_T;
}
// 264: dove stanno i tasti (la griglia dei numeri, il percorso, i comandi): una parola che vi nasce sotto non si legge
const UI_R = [];
function rettangoliUI() {
  UI_R.length = 0;
  for (const id of ['t4-indice', 't4-percorso', 'tasti', 'musica', 'guida', 'modi', 't4-passo', 't4-indietro', 't4-rientra']) {
    const el = document.getElementById(id); if (!el) continue;
    const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) continue;
    const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) UI_R.push([r.left - 14, r.top - 14, r.right + 14, r.bottom + 14]);
  }
}
// Le zone di quiete: quando un'eco nasce, i piani davanti alla luce (tutto tranne lo sfondo) si disegnano una volta in
// piccolo su un grigio medio; quanto un punto se ne scosta (inchiostro, biacca, buio del corridoio) dice quanto e' occupato.
// La frase va dove l'architettura lascia luce: non sulla piega del possibile, non sul corridoio, non in un fitto di linee
const QW = 160, QH = 96, QB = new Uint8Array(QW * QH * 4), _qc = new THREE.Color();
let QRT = null;
function mappaQuiete() {
  const otN = U.uNero.value; leggiIn(0);   // NERA: sempre come nella v73, cosi' la parola nasce nello stesso posto nelle due letture
  if (!QRT) QRT = new THREE.WebGLRenderTarget(QW, QH, { depthBuffer: true, generateMipmaps: false });
  const sf = SL.children[0], v0 = sf.visible, rp = RL.getRenderTarget(), a0 = RL.getClearAlpha(); RL.getClearColor(_qc);
  sf.visible = false; RL.setRenderTarget(QRT); RL.setClearColor(0x808080, 1); RL.clear(); RL.render(SL, camera);
  RL.readRenderTargetPixels(QRT, 0, 0, QW, QH, QB);
  RL.setRenderTarget(rp); RL.setClearColor(_qc, a0); sf.visible = v0; leggiIn(otN);
  // il livello tipico della veduta (la mediana): il campo d'avorio, largo e liscio, e' l'aria della tavola, non un ingombro
  const lum = new Uint8Array(QW * QH); for (let i = 0; i < lum.length; i++) lum[i] = 0.2126 * QB[4 * i] + 0.7152 * QB[4 * i + 1] + 0.0722 * QB[4 * i + 2];
  const h = new Uint32Array(256); for (const l of lum) h[l]++;
  let k = 0, c = 0; while (k < 255 && c + h[k] < lum.length / 2) c += h[k++];
  QB.med = k; QB.lum = lum;
  return QB;
}
ECO.mappa = mappaQuiete;                                                 // (per le prove)
// 274: due parole non si stampano l'una sull'altra. Le due copie di una frase (una per bobina) nascono nello stesso punto
// delle due immagini: quando le bobine sono vicine senza coincidere si accavallavano, e non si leggeva ne' l'una ne'
// l'altra («hai sempre usato il noi», per chi entra con «deiscere»: in vista 2,4 s, coperta per tutti e 2,4). La regola era
// gia' «dove le bobine coincidono, una parola sola»: vale anche dove le due copie si coprirebbero. E una parola nuova non
// nasce sopra una che si legge ancora
const _prD = new THREE.Vector3(), _prP = new THREE.Vector3(), _prT = { c: new THREE.Vector3(), u: new THREE.Vector3(), j: 0 };
const siLegge = (t) => t.r * (t.ui === undefined ? 1 : t.ui) > 0.12;
const nellaParola = (p, t) => { const z = p.dot(t.c); if (z < 0.2) return false; _prD.copy(t.c).cross(t.u);
  const q = distesa(t.k || 0, p.dot(_prD) / z, p.dot(t.u) / z); return Math.abs(q[0]) < ECO.hw[t.j] * 1.04 && Math.abs(q[1]) < ECO.hh[t.j] * 1.15; };
function siCoprono(a, b) {
  if (a.c.dot(b.c) < Math.cos(Math.min(3, 1.1 * (Math.hypot(ECO.hw[a.j], ECO.hh[a.j]) + Math.hypot(ECO.hw[b.j], ECO.hh[b.j]))))) return false;   // lontane
  for (const [x, y] of [[a, b], [b, a]]) for (let i = -8; i <= 8; i++) for (const k of [-1, 0, 1]) {
    const q = piegata(x.k || 0, (i / 8) * ECO.hw[x.j], k * ECO.hh[x.j]), qx = q[0], qy = q[1];
    _prP.copy(x.c).cross(x.u).multiplyScalar(qx).add(x.c).addScaledVector(x.u, qy).normalize();
    if (nellaParola(_prP, y)) return true;
  }
  return false;
}
// Nel film la frase non sta in un punto dell'immagine: e' sovrimpressa allo schermo. Qui si stampa una volta, quando la
// voce finisce, dentro la sua immagine: nel punto piu' chiaro del fermo (dove l'immagine lascera' piu' inchiostro),
// preferendo i posti in cui restera' intera per chi guarda (285, siLeggera). Poi resta li': l'immagine
// passa oltre, e la frase resta leggibile finche' dura la sua impressione. Lo stesso punto dell'immagine per le due
// copie: dove le bobine coincidono, coincidono anche le due parole. 274: rende anche quale delle due copie si vede meglio
let ALTO = null;
const _gi = [0, 0];
function scegli(bob, n, j) {
  let sx = 0, sy = 0, meglio = 0, giri = [0, 0]; ALTO = null;
  const L = lumFermi(), vive = ECO.timbri.filter(siLegge);
  if (L) {
    const fuori = st4.modo !== 'dentro', cel = Math.floor(n / 5), col = cel % 25, row = Math.floor(cel / 25);
    const Q = fuori ? mappaQuiete() : null, VE = fuori ? veduteFra() : []; if (fuori) rettangoliUI(); ALTO = altoMedio(VE);
    let best = -Infinity;
    for (let gy = 0; gy < LGY; gy++) for (let gx = 0; gx < LGX; gx++) {
      const x = ((gx + 0.5) / LGX) * 2 - 1, y = 1 - ((gy + 0.5) / LGY) * 2, e = Math.hypot(x, y); if (e > 0.9) continue;
      let vis = 0, altra = 0, qui = -1; _gi[0] = _gi[1] = 0;
      for (let bo = 0; bo < 2; bo++) {
        const [c, up] = bob[bo]; dirImg(c, up, x, y, _cand);
        let v = -Infinity; _prT.j = j; _prT.c.copy(_cand);
        for (const g of GIRI_P) {
          _prT.u.copy(up).addScaledVector(_cand, -up.dot(_cand)).normalize(); alza(_prT, ALTO, g); _prT.k = curvaDi(_prT);
          if (vive.length && vive.some((o) => siCoprono(_prT, o))) continue;
          const z = VE.length ? siLeggera(_prT, VE, Q) - 0.002 * Math.abs(g) : 0; if (z > v) { v = z; _gi[bo] = g; }
          if (!VE.length) break;
        }
        if (v === -Infinity) continue; if (qui < 0 || v > vis) { altra = qui < 0 ? 0 : vis; vis = v; qui = bo; } else altra = v;
      }
      // inchiostro che il fermo lascera' li' (la sua luce per l'ellisse sfumata dell'eco, come copiaE), in vista, in quiete
      let sm = 0, nm = 0;                                                  // 263: l'intorno (3 x 3 celle, come il lod 5,5 di copiaE)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = gy + dy, xx = gx + dx; if (yy < 0 || xx < 0 || yy >= LGY || xx >= LGX) continue;
        sm += L[(row * LGY + yy) * 25 * LGX + col * LGX + xx]; nm++;
      }
      const tono = Math.pow(Math.min(1, Math.max(0, (L[(row * LGY + gy) * 25 * LGX + col * LGX + gx] - sm / nm - 0.01) / 0.2)), 0.75);   // come in copiaE
      const ink = 0.55 + 0.45 * tono * (1 - liscio((e - 0.62) / 0.38)), v = vis + 0.6 * Math.min(0, altra), s = qui < 0 ? -9 : v > 0 ? (0.01 + v) * ink : 0.01 * ink + v;
      if (s > best) { best = s; sx = x; sy = y; meglio = Math.max(qui, 0); giri = [_gi[0], _gi[1]]; ECO.scelta = { x, y, vis, altra, s, bo: qui, giri }; }
    }
  }
  return [sx, sy, meglio, giri];
}
const btFilm = document.getElementById('film'), btFrase = document.getElementById('tasto-frase');
// 255.3/255.6: dove stanno sullo schermo le parole degli echi che si leggono. Le cifre (DOM, sopra la scena) ne lasciano
// libero il posto: prima un «9» poteva cadere sopra «noi.»
const ECO_R = [], _sr = new THREE.Vector3(), _sp4 = new THREE.Vector4(), _spp = new THREE.Vector3();
function riquadroEco(t) {                                                 // il riquadro di una parola sullo schermo (null: dietro)
  _sr.copy(t.c).cross(t.u); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) {
    const q = piegata(t.k || 0, a * ECO.hw[t.j] * 1.1, b * ECO.hh[t.j] * 1.4);
    _spp.copy(t.c).addScaledVector(_sr, q[0]).addScaledVector(t.u, q[1]).normalize();
    _sp4.set(_spp.x, _spp.y, _spp.z, 0).applyMatrix4(IM);
    _spp.set(_sp4.x, _sp4.y, _sp4.z).normalize().multiplyScalar(1000).add(camera.position).project(camera);
    if (_spp.z > 1) return null;
    const x = (_spp.x + 1) * innerWidth / 2, y = (1 - _spp.y) * innerHeight / 2;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}
function rettangoliEco() {
  ECO_R.length = 0;
  if (st4.modo === 'dentro' || (btFrase && btFrase.classList.contains('spento'))) return;
  for (const t of ECO.timbri) {
    if (t.r * (t.ui === undefined ? 1 : t.ui) < 0.12) continue;
    const q = riquadroEco(t); if (q && q[2] > 0 && q[0] < innerWidth && q[3] > 0 && q[1] < innerHeight) ECO_R.push(q);
  }
}
// 269.2 («talvolta le parole finiscono sotto l'indice numerico»): alla nascita gia' li evitavano (264), ma poi scorrono con
// la parete. Ora la parola che passa sotto un tasto vi si dissolve, per tutta la sua vita, e ne riesce leggibile
let uiEcoT = -Infinity;
// 285: le sue lettere, non il riquadro che la contiene (di una riga lunga e inclinata era mezzo schermo)
function sottoTasti(t) {
  const pt = ECO.punti[t.j]; _sr.copy(t.c).cross(t.u);
  for (let i = 0; i < pt.length; i += 2) {
    const q = piegata(t.k || 0, pt[i], pt[i + 1]); _spp.copy(t.c).addScaledVector(_sr, q[0]).addScaledVector(t.u, q[1]);
    _sp4.set(_spp.x, _spp.y, _spp.z, 0).applyMatrix4(IM); _spp.set(_sp4.x, _sp4.y, _sp4.z).normalize().multiplyScalar(1000).add(camera.position).project(camera);
    if (_spp.z > 1) continue; const x = (_spp.x + 1) * innerWidth / 2, y = (1 - _spp.y) * innerHeight / 2;
    if (UI_R.some((m) => x > m[0] && x < m[2] && y > m[1] && y < m[3])) return true;
  }
  return false;
}
const suEco = (r) => ECO_R.some((m) => r[0] < m[2] && r[2] > m[0] && r[1] < m[3] && r[3] > m[1]);
// 257.3, l'autore: gli echi dei filmati «devono scorrere sulla parte esternissima in modo coerente col resto», e le parole
// di Sinossi, «così fisse», vanno mosse di piu', «in sintonia con ciò che accade nella sfera». La memoria della parete
// esternissima e' trascinata dalle immagini del film: ruota, fotogramma per fotogramma (258: di tutto, non piu' di meta'), di quanto ruota il
// riferimento medio delle due immagini grandi nella stanza (la direzione media e il loro «su» medio: anche il loro girare
// su se stesse). Ferme le immagini, ferma la parete; quando corrono, la memoria corre con loro: l'eco di un'immagine le
// resta dietro e vi si imprime (prima la memoria stava ferma e ogni immagine in moto vi lasciava una lunga scia), e tutto
// quel che la parete ricorda, le parole stampate comprese, scorre insieme. Un salto nel film (piu' di 20 gradi) non trascina
const _ecoM = new THREE.Vector3(), _ecoU = new THREE.Vector3(), _ecoX = new THREE.Vector3(), _ecoF = new THREE.Matrix4(), _ecoQf = new THREE.Quaternion(),
  _ecoQ = new THREE.Quaternion(), _ecoQ2 = new THREE.Quaternion(), _ecoM4 = new THREE.Matrix4(), _ecoMt = new THREE.Matrix3();
Object.assign(ECO, { Rq: new THREE.Quaternion(), Rm: U.uEcoR.value, qP: null });
function scorriEco(a0, ua0, b0, ub0) {
  _ecoM.copy(a0).add(b0); if (_ecoM.lengthSq() < 1e-6) return; _ecoM.normalize();
  _ecoU.copy(ua0).add(ub0); _ecoU.addScaledVector(_ecoM, -_ecoU.dot(_ecoM)); if (_ecoU.lengthSq() < 1e-6) return; _ecoU.normalize();
  _ecoX.crossVectors(_ecoU, _ecoM);
  _ecoQf.setFromRotationMatrix(_ecoF.makeBasis(_ecoX, _ecoU, _ecoM));      // il riferimento medio delle immagini, ora
  if (ECO.qP) {
    _ecoQ.copy(ECO.qP).invert().premultiply(_ecoQf);                       // il passo: dal riferimento di prima a questo
    // 258: tutto il passo (in v69 la meta': le parole restavano piu' a lungo in vista, ma sembravano ferme e l'eco
    // lasciava una scia, cioe' fumo). Cosi' l'eco di un'immagine resta sotto di lei, netta, e le parole corrono con lei
    if (2 * Math.acos(Math.min(1, Math.abs(_ecoQ.w))) < 0.35) ECO.Rq.premultiply(_ecoQ).normalize();
  } else ECO.qP = new THREE.Quaternion();
  ECO.qP.copy(_ecoQf);
  ECO.Rm.setFromMatrix4(_ecoM4.makeRotationFromQuaternion(ECO.Rq));       // dalla memoria alla parete
}
const versoMemoria = (c) => c.clone().applyMatrix3(_ecoMt.copy(ECO.Rm).transpose());
function eco(dt) {
  if (U.uEcoK.value <= 0) return;
  const n = ((Math.round(video.currentTime * FPS) % NF) + NF) % NF, gira = !video.paused && dt > 0;
  const [a0, ua0, b0, ub0] = ecoBob();
  if (gira) {
    scorriEco(a0, ua0, b0, ub0);
    // 264 («risolvi tutto»: echi piu' netti senza rimpicciolirli): l'impronta sale in 0,7 s (era 1,5: un secondo e mezzo
    // di film in moto vi si sovrapponeva) e svanisce in 4 s (era 6: le inquadrature passate restavano sotto le nuove)
    const x = ECO.rt[ECO.cur], y = ECO.rt[1 - ECO.cur], u = ECO.dep.uniforms, a = 1 - Math.exp(-dt / 4);
    u.prev.value = x.texture; u.a.value = a; u.aS.value = 1 - Math.exp(-dt / 0.7); u.aM.value.set(1 - Math.exp(-dt / 25), 1 - Math.exp(-dt / 70)); u.cel.value = Math.floor(n / 5);
    u.g.value = btFilm && btFilm.classList.contains('spento') ? 0 : 0.3 + 0.7 * REL_ECO[n];   // film spento: lo togli a te
    u.cA.value.copy(a0); u.uA.value.copy(ua0); u.cB.value.copy(b0); u.uB.value.copy(ub0);
    const rp = RL.getRenderTarget(); RL.setRenderTarget(y); RL.render(ECO.S, ECO.C);
    if (OTT.modo !== 'chiara') { ECO.mRiv.uniforms.uMemo.value = y.texture; RL.setRenderTarget(ECO.riv); RL.render(ECO.SR, ECO.C); }
    RL.setRenderTarget(rp);
    ECO.cur = 1 - ECO.cur; U.uEco.value = y.texture;
    // le frasi: quando la voce finisce, l'eco della frase si stampa nella sua immagine, una copia per bobina (dove le
    // bobine coincidono, o le due copie si coprirebbero, una parola sola: 274). Emerge con il consolidamento del modello (tau 1,5 s); dopo 8 s l'inchiostro
    // delle immagini che le passano sopra la riempie e si spegne (269.2: prima la riempiva subito, e non si leggeva)
    for (let j = 0; j < FRASI.length; j++) {
      const [s0, s1] = FRASI[j], ora = n >= s0 && n <= s1;
      if (ECO.voce[j] && !ora && n > s1 && n <= s1 + 12) {                 // solo una voce finita (non un salto nel film)
        const U4 = ECO.ult, bob = [[U4[0], U4[1]], [U4[2], U4[3]]], [sx, sy, meglio, giri] = scegli(bob, s1, j);   // dove erano all'ultimo fotogramma della voce
        const vive = ECO.timbri.filter(siLegge), nate = bob.map(([c, up], bo) => {
          const t = { j, bo, eta: 0, r: 0, c: dirImg(c, up, sx, sy, new THREE.Vector3()), u: new THREE.Vector3() };
          t.u.copy(up).addScaledVector(t.c, -up.dot(t.c)).normalize(); alza(t, ALTO, giri[bo]); t.k = curvaDi(t); t.cr = versoMemoria(t.c); t.ur = versoMemoria(t.u); return t;
        }), prima = nate[meglio], altra = nate[1 - meglio];
        prima.nato = ++ECO.nati; ECO.timbri.push(prima);
        if (!siCoprono(altra, prima) && !vive.some((o) => siCoprono(altra, o))) { altra.nato = ++ECO.nati; ECO.timbri.push(altra); }
      }
      ECO.voce[j] = ora;
    }
    for (const t of ECO.timbri) {
      if (t.cr) t.c.copy(t.cr).applyMatrix3(ECO.Rm);                      // la parola scorre con la sua parete
      // 269.2: la parola scorre con le immagini, che dunque le stanno sopra gia' dalla nascita: salendo per soli 2 s e
      // riempita subito non passava 0,61, e a 8 s era a 0,14. Ora sale fino in cima, resta fino a 8 s, poi la riempiono
      t.eta += dt; if (t.eta < 6) t.r += (1 - t.r) * (1 - Math.exp(-dt / 1.5));
      if (t.eta > 8) t.r *= Math.exp(-dt / 2.5) * (1 - a * copertura(t.c));
    }
    ECO.timbri = ECO.timbri.filter((t) => t.eta < 2 || t.r > 0.01);
    if (ECO.timbri.length > 8) { ECO.timbri.sort((p, q) => q.nato - p.nato); ECO.timbri.length = 8; }
    ECO.ult[0].copy(a0); ECO.ult[1].copy(ua0); ECO.ult[2].copy(b0); ECO.ult[3].copy(ub0);
  }
  ECO.n = n;
  rettangoliEco();
  const muta = btFrase && btFrase.classList.contains('spento');
  { const ora = performance.now(); if (ora - uiEcoT > 250) { uiEcoT = ora; rettangoliUI(); } }   // i tasti, quattro volte al secondo
  for (let k = 0; k < 8; k++) {
    const t = ECO.timbri[k];
    if (!t) { U.uSp.value[k].set(0, 0); continue; }
    // 258 («sembrano appiccicate, non scorre sull'esterno»): la parola nasce per chi guarda (285: alza()), poi e' solidale con
    // la sua parete: gira e scorre con lei (prima si raddrizzava di continuo verso l'alto di chi guarda: un cartello)
    if (!t.ur) { suDi(t, 0); t.ur = versoMemoria(t.u); }
    t.u.copy(t.ur).applyMatrix3(ECO.Rm); if (t.cr) t.c.copy(t.cr).applyMatrix3(ECO.Rm);
    const libera = sottoTasti(t) ? 0 : 1; t.ui = t.ui === undefined ? libera : t.ui + (libera - t.ui) * (1 - Math.exp(-Math.max(dt, 0) / 0.25));
    U.uSc.value[k].copy(t.c); U.uSu.value[k].copy(t.u); U.uSp.value[k].set(t.j, muta ? 0 : t.r * t.ui);
    U.uSk.value[k].set(t.k || 0, ECO.hw[t.j], ECO.hh[t.j]);
  }
}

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
const NEGATIVO = /* glsl */`${SEGNO}float lumN(vec3 c){ return dot(c, vec3(0.3, 0.55, 0.15)); }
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
  vec3 ink = mix(vec3(0.23), viva * 0.72, cr);                       // 257: la grafite e' grafite (sulla carta calda era bistro)
  // il tono pesa piu' dei contorni: il fotogramma si stampa come immagine (si riconosce), non come puntinato di bordi.
  // 251.5 (l'autore: «quelle nuove nubi nere intorno alla sfera che sono?»): erano questi fotogrammi, stampati fino al 94%
  // d'inchiostro dove il film e' chiaro. Ora un'acquarellatura di bistro (al piu' il 70%): restano immagini, non nubi
  // NERA: in campo scuro il fotogramma torna positivo; i contorni (che valgono per i due lati del margine) pesano meno
  if (uNero > 0.5) return mix(vec3(1.0), mix(vec3(0.1), viva * 0.8, cr), (1.0 - pow(1.0 - min(0.84, 0.95 * pow(L, 0.85) + 0.05 * tratto), 0.4167)) / 0.9);   // la luminanza del film, resa tale e quale
  return mix(vec3(1.0), ink, clamp((0.4 + 0.2 * cr) * tono + 0.42 * tratto, 0.0, 0.7));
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
  // 255.3, gerarchia per memoria: i fermi recenti pieni, i vecchi (quasi un giro fa) si ritirano, nell'inchiostro oltre
  // che nella grandezza (prima restavano al 62%: tutti i tondi chiedevano lo sguardo insieme)
  float k = (0.36 + 0.64 * vA) * m * vVicino * smoothstep(0.1, 0.32, abs(dot(nn, vv))) * exp(-max(length(vPos - uC) - 2.0 * uR, 0.0) / uLontano) * uDens;
  // NERA: il tondo prende luce come un corpo, pieno al centro e in calo verso l orlo: un fermo chiaro non e una moneta piatta
  if (uNero > 0.5) k *= 0.3 + 0.6 * sqrt(max(0.0, 1.0 - r * r));
  gl_FragColor = segno(mix(vec3(1.0), T, clamp(k, 0.0, 1.0)));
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
uniform float uT, uNT, uPx, uTauF, uLontano, uFilm, uAdd, uMondo, uAlone, uSegno, uGrigi; uniform vec2 uOnda, uProf; uniform vec3 uTor;
varying vec4 vCol, vPar; varying float vS, vSide, vW0, vY0, vRho0, vOk, vAge, vFade, vOnda, vFase, vSeme, vAria, vSott, vBer, vLuce, vVic, vNero;
varying vec3 vPs;
vec4 cerchio(float s){ float t = 6.2831853 * s; return normalize(c4 + a4 * cos(t) + b4 * sin(t)); }
vec3 puntoC(float s){ float dd; return carta(uIM * cerchio(s), dd); }
void main(){
  vec4 X = cerchio(st.x), X2 = cerchio(st.x + 0.0012);
  vW0 = X.w; vY0 = X.y; vRho0 = length(X.xyz) / max(1.0 - X.w, 1e-4);
  // 256: il tono del luogo in cui passa il tratto (lo stesso buio salito lungo i tori che fa lo sfondo, vedi buioDi):
  // dove il luogo e' scuro l'inchiostro non si legge piu', e la linea si fa luce, come nella stanza
  if (uGrigi > 0.5 && X.w > 0.0) {
    float Ab = sqrt(X.w * X.w + X.y * X.y), hb = clamp(X.w / max(Ab, 1e-4), 0.0, 1.0);
    vNero = pow(Ab, uTor.x) * pow(1.0 - hb, uTor.y) * mix(uTor.z, 1.0, smoothstep(-0.3, 0.3, X.y / max(Ab, 1e-4)));
  } else vNero = 0.0;
  float den, den2; vec3 P = carta(uIM * X, den), P2 = carta(uIM * X2, den2);
  vec4 cA = projectionMatrix * viewMatrix * vec4(P, 1.0), cB = projectionMatrix * viewMatrix * vec4(P2, 1.0);
  vOk = (den < 0.004 || den2 < 0.004 || cA.w < 0.03 || cB.w < 0.03) ? 0.0 : 1.0;
  float age = par.z < 0.0 ? 0.0 : mod(uT - par.z + uNT, uNT);
  vAge = par.z < 0.0 ? 1.0 : exp(-age / uTauF);
  float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
  vec2 d = (cB.xy / cB.w - cA.xy / cA.w) * vec2(asp, 1.0); float l = length(d); d = l > 1e-9 ? d / l : vec2(1.0, 0.0);
  float dO = (par.w - 2.0 - uOnda.x) / 0.24; vOnda = par.w > 1.5 ? uOnda.y * exp(-dO * dO) : 0.0;   // l'onda di un colpo
  vS = st.x; vSide = st.y; vCol = col; vPar = par; vFade = exp(-max(length(P - uC) - 2.0 * uR, 0.0) / uLontano); vPs = P;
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
const FS_CERCHIO = /* glsl */`uniform float uFitta, uAssi, uLato, uAdd, uK, uKN, uRhoMax, uOra, uFilm, uIni, uMondo, uAlone, uSegno, uDentro; uniform sampler2D uAtl; uniform vec2 uScarica;
varying vec4 vCol, vPar; varying float vS, vSide, vW0, vY0, vRho0, vOk, vAge, vFade, vOnda, vFase, vSeme, vAria, vSott, vBer, vLuce, vVic, vNero;
varying vec3 vPs; uniform vec3 uC; uniform float uR, uDavanti;
${NEGATIVO}
float rumH(float n){ return fract(sin(n * 127.1 + 0.37) * 43758.5453); }
float rum(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return 2.0 * mix(rumH(i), rumH(i + 1.0), f) - 1.0; }   // rumore liscio in [-1, 1]
// 250 («dentro e fuori come stesso universo»): una linea della luce che passa davanti alla stanza vi spariva (inchiostro
// sul nero), e la stanza restava un buco nella trama. Ora, dove la stanza le fa da fondo, la stessa linea e' luce, come le
// linee di dentro: la trama del fuori continua sopra il buio. Quanto: lo spessore di stanza che le sta dietro
float davanti(vec3 P){
  vec3 rd = P - cameraPosition; float dv = length(rd); rd /= max(dv, 1e-4);
  vec3 oc = cameraPosition - uC; float bb = dot(oc, rd), cc = dot(oc, oc) - uR * uR, hh = bb * bb - cc;
  if (cc <= 0.0 || hh <= 0.0 || dv > -bb - sqrt(hh)) return 0.0;
  return smoothstep(0.08 * uR, 0.5 * uR, sqrt(hh));
}
void main(){
  if (vOk < 0.5) discard;
  if (uLato > 0.5 && vW0 < 0.0) discard;
  float lumeF = 1.0, nl = smoothstep(0.3, 0.75, vNero);   // 256: nel luogo scuro l'inchiostro cede alla luce
  if (uLato < -0.5 && vW0 > 0.0) {
    lumeF = uAdd > 0.5 && uFilm < 0.5 && uAlone < 1.01 ? max(0.7 * uDavanti * davanti(vPs), nl * uKN / max(uK, 1e-3)) : 0.0;
    if (lumeF < 0.01) discard;
  }
  float inch = 1.0 - 0.8 * nl;
  float a = vCol.a, o = vOnda; vec3 tinta = vCol.rgb;      // griglia: l'onda di un colpo corre dal «noi» al «solo»
  tinta = mix(tinta, uAdd > 0.5 ? vec3(1.0, 0.97, 0.94) : vec3(0.1, 0.07, 0.05), min(1.0, 1.5 * o));
  if (vPar.w > 0.5 && vPar.w < 1.5) {                         // corridoio: solo il tratto fra la parete e le Σ successive
    if (vW0 < -0.02 || vY0 < 0.0 || vRho0 > uRhoMax) discard;
    a *= (1.0 - smoothstep(0.55 * uRhoMax, uRhoMax, vRho0)) * smoothstep(0.96, 1.08, vRho0);
    // 255.4 («niente animazione generica, pulsazione decorativa»): qui salivano impulsi a passo fisso, un orologio. Ora
    // sale la scarica dei colpi veri del suono: nella stanza corre lungo i neuriti fino ai terminali in 0,28 s; questi
    // neuriti portano un terminale, e la scarica prosegue lungo di loro verso le Σ, a passo costante sulla sfera (il
    // fronte e' un arco di S3, asin w dalla parete), e si spegne salendo. Fra un colpo e l'altro il corridoio sta fermo
    float dq = (asin(clamp(vW0, -1.0, 1.0)) - uScarica.x) / 0.11;
    a *= 0.66 + 1.3 * uScarica.y * exp(-dq * dq);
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
      if (uNero > 0.5) { af = exp(-pow(vSide / 0.62, 2.0)) * clamp(al * 1.6, 0.0, 0.62) * (0.3 + 0.7 * sc) * mix(1.0, uFitta > 0.5 ? 0.45 : 0.4, vAria) * vSott; if (uFitta > 0.5) af = min(0.6, af * uFitta); col = mix(tinta, vec3(0.3), uFitta > 0.5 ? 0.45 + 0.35 * vAria : 0.5 * vAria); }
    } else if (vPar.w > 1.5) {
      // le linee rosse e blu: stesso asse, stessa curva, stesso colore. Nello spessore, un fascio di fibre sottilissime
      // che si separano, si addensano e si sfiorano, con piccoli rigonfiamenti (come i bottoni lungo un assone). Nessuna
      // fibra esce dal tratto. Il fascio ha un lato in luce e uno in ombra (luce dall'alto a sinistra): ha volume.
      // 250 («da vicino sembra ancora un'incisione tecnica»): le fibre ondeggiavano su seni regolari, a passo fisso, come
      // le righe di una macchina da incisione. Ora vagano su un rumore liscio lungo il tratto: il fascio si stringe e si
      // allarga tutto insieme, ogni fibra ha il suo spessore, affiora e si perde nello spessore, i bottoni cadono dove
      // capita. Stesso asse, stessa curva, stesso colore; nessuna fibra esce dal tratto, nessun ramo
      float px = max(vBer, 0.8), kov = clamp(px / 9.0, 0.22, 1.0);
      // (le frequenze sono per giro intero del cerchio: da vicino se ne vede un tratto breve, e prima le fibre vi
      // correvano diritte e parallele, a binario)
      float sp = mix(0.24, 0.94, smoothstep(-0.55, 0.75, 0.7 * rum(14.0 * vS + 31.0 * vSeme) + 0.3 * rum(37.0 * vS + 17.0 * vSeme)));
      float st = 0.5 + 0.5 * rum(9.0 * vS + 5.0 * vSeme);                                     // il fascio respira
      vec3 ink = mix(vec3(1.0), mix(tinta, vec3(1.0), 0.55), (uNero > 0.5 ? 0.34 : 0.14) * (1.0 - smoothstep(sp, sp + 0.12, lat)));   // la guaina
      for (int i = 0; i < 9; i++) {
        float fi = float(i), h = fract(sin(fi * 91.17 + vSeme * 317.3) * 43758.5453), h2 = fract(h * 13.37 + 0.21), h3 = fract(h * 7.11 + 0.63);
        float y = clamp((-1.0 + 2.0 * (fi + 0.5 + 0.8 * (h - 0.5)) / 9.0) * sp * st
                        + sp * (0.5 * rum((28.0 + 30.0 * h) * vS + 37.0 * h) + 0.12 * rum((110.0 + 60.0 * h2) * vS + 91.0 * h2)), -0.95, 0.95);
        float bot = h > 0.35 ? smoothstep(0.72, 0.96, rum((150.0 + 90.0 * h3) * vS + 7.0 * h)) : 0.0;
        float sig = (0.3 + 0.6 * h2 * h2) * (1.0 + 1.1 * bot) / px;
        float ai = exp(-0.5 * pow((vSide - y) / sig, 2.0)) * smoothstep(-0.45, 0.55, rum((10.0 + 12.0 * h3) * vS + 53.0 * h3))
                   * (0.6 + 0.4 * rum((60.0 + 40.0 * h2) * vS + 3.0 * h));                   // la pressione cambia lungo la fibra
        ai = clamp(ai * (0.85 + 0.4 * bot) * kov, 0.0, 1.0);
        ink *= mix(vec3(1.0), mix(mix(tinta, vec3(1.0), 0.3), tinta * (0.3 + 0.25 * h2), 0.5 - 0.5 * y * vLuce), ai);
      }
      af = clamp(al * 3.4, 0.0, 1.0) * mix(1.0, 0.1, vAria) * vSott;
      col = mix(ink, vec3(dot(ink, vec3(0.3333))), 0.55 * vAria);
    } else {
      // gli assi grigi: tratto inciso e fine. Vicino pieno, col nero d'inchiostro al centro; grana della carta
      // revisione 18/12 («incisione tecnica»): stessa retta, ma tirata a mano: la pressione cambia lungo il tratto
      // (si allarga e si carica, poi si alleggerisce fin quasi a staccarsi), e il nero pieno lascia il posto al bistro
      float gr = 0.84 + 0.16 * fract(sin(floor(vS * 900.0) * 12.9898 + vSeme * 78.233) * 43758.5453);
      float pres = clamp(0.6 + 0.4 * sin(6.2831853 * (3.0 * vS + vSeme)) * sin(6.2831853 * (7.0 * vS + 2.1 * vSeme) + 0.7)
                         + 0.18 * sin(6.2831853 * (23.0 * vS + 5.3 * vSeme)), 0.16, 1.0);
      af = (1.0 - smoothstep(0.25 + 0.3 * pres, 0.6 + 0.4 * pres, lat)) * clamp(al * 3.2, 0.0, 0.92) * gr * (0.3 + 0.7 * pres) * mix(1.0, 0.09, vAria) * vSott;
      col = mix(mix(tinta * 0.66, tinta, smoothstep(0.0, 0.6, lat)), vec3(0.8, 0.77, 0.71), 0.65 * vAria);
      // NERA: l'inchiostro pieno di questi assi renderebbe biacca piena, e una retta bianca e' un ago. Qui sono punta
      // d'argento: la pressione della mano, la stessa, li porta dal filo appena visibile all'argento
      if (uNero > 0.5) af *= uAssi * (0.25 + 0.75 * pres * pres);
    }
    af = clamp(af + 0.6 * o * vFade * (1.0 - smoothstep(0.5, 1.0, lat)), 0.0, 1.0) * vVic * inch;
    if (af < 0.003) discard;
    gl_FragColor = segno(mix(vec3(1.0), col, af)); return;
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
    float af = clamp(vCol.a * 2.6 * vAge * vFade * uK, 0.0, 1.0) * tela * mix(1.0, 0.16, vAria) * vSott * inch;
    if (af < 0.003) discard;
    gl_FragColor = segno(mix(vec3(1.0), C, af)); return;
  }
  float aa = 1.0 - smoothstep(0.3, 1.0, abs(vSide));
  if (vPar.x > 0.5) { float q = fract(vS * vPar.x); aa *= 1.0 - smoothstep(0.42, 0.52, q) + smoothstep(0.92, 1.0, q); }
  // revisione 18/12: nel buio l'onda di un colpo si spegne con tutto il resto (uDentro). Prima restava piena finche' uK
  // non era zero: all'arrivo dell'ingresso, col tuono del primo «Tu», la griglia lampeggiava bianca dentro la stanza
  a = clamp(a * aa * vAge * vFade * uK + (uK > 0.0 ? 0.85 * o * aa * vFade * (uAdd > 0.5 ? uDentro : 1.0) : 0.0), 0.0, 1.0) * lumeF * (uAdd > 0.5 ? 1.0 : inch);
  if (a < 0.003) discard;
  // nel buio la stessa linea e' luce: il colore d'inchiostro torna al colore del film da cui era stato scurito
  gl_FragColor = uAdd > 0.5 ? vec4((vec3(1.0) - (vec3(1.0) - tinta) / 2.5) * a, 1.0) : segno(mix(vec3(1.0), tinta, a));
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
  const u = { ...U, ...U_ATL, uFilm: { value: 0 }, uIni: { value: INIZIO }, uMondo: { value: 0 }, uAlone: { value: 1 }, uSegno: { value: 0 }, uLato: { value: lato }, uAdd: { value: add ? 1 : 0 }, uK: { value: k }, uKN: { value: 0 }, uRhoMax: { value: 4 }, uFitta: { value: 0 }, uTauF: { value: 600 }, uDavanti: { value: 1 }, ...extra };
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
// uKN: quanta luce fa la linea nel luogo scuro del fuori (256), indipendente da quanto e' sommessa dentro la stanza
const GRIGLIA = doppio(gGriglia, 1.0, 0.05, 3, { uMondo: { value: W_GRIGLIA }, uSegno: { value: 1 }, uKN: { value: 0.32 } });   // le sfere annidate

// la tessitura: la superficie che gli anelli campionano. Ogni 20 fotogrammi (PASSO_T) la fibra di Hopf per la relazione di quel
// momento, nel colore del film di quel fotogramma; un giro di film, poi svanisce (l'immagine 4 dell'autore, dai dati).
const KT = 90, PASSO_T = 20;                                             // un giro di film in 90 fili
const gTrama = geoCerchi(KT, 200);
const TRAMA = doppio(gTrama, 1.0, 0.09, 2, { uTauF: { value: 720 }, uMondo: { value: W_TRAMA }, uSegno: { value: 2 }, uKN: { value: 0.5 } });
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

// NERA: la massa grigia dei tori, che in campo chiaro era un tono continuo del fondo, qui la fanno le fibre. Stessa regola
// della tessitura (la fibra di Hopf della relazione di un fotogramma, nel colore di quel fotogramma, un giro di film),
// campionata ogni 5 fotogrammi invece che ogni 20: e la stessa superficie, risolta nei suoi fili. Ogni fibra rende quanto
// la relazione del modello era forte in quel fotogramma: 0,3 + 0,7 rel, la legge con cui si depositano gli echi
const P_FITTA = innerWidth < 900 ? 10 : 5, K_FITTA = NF / P_FITTA, gFitta = geoCerchi(K_FITTA, 140);
const FITTA = (() => { const m = matCerchio(false, 1, 1, { uTauF: { value: 900 }, uMondo: { value: 0.55 * W_TRAMA }, uSegno: { value: 2 }, uFitta: { value: 2.0 } });
  m.depthTest = true; m.depthFunc = THREE.LessEqualDepth;
  const me = new THREE.Mesh(gFitta, m); me.frustumCulled = false; me.renderOrder = 1.5; me.visible = false; SL.add(me); TU4.FITTA = me; return me; })();
let fittaN = null;
function tessiFitta(n) {
  const scrivi = (k) => { const X = qRel(k, _q), f = fotoDi(k); mettiCerchio(gFitta, ((Math.round(k / P_FITTA) % K_FITTA) + K_FITTA) % K_FITTA, [0, 0, 0, 0], aY(X), aY(perK(X)), [...inchiostro(f), 0.34 * (0.3 + 0.7 * REL_ECO[f])], [0, 10, k, 0]); };
  const ultimo = Math.floor(n / P_FITTA) * P_FITTA;
  if (fittaN == null || ultimo < fittaN - 1 || ultimo - fittaN > NF) { for (let j = 0; j < K_FITTA; j++) scrivi(ultimo - j * P_FITTA); fittaN = ultimo; gFitta.instanceCount = K_FITTA; tocca(gFitta); return; }
  let c = false; while (fittaN < ultimo) { fittaN += P_FITTA; scrivi(fittaN); c = true; } if (c) tocca(gFitta);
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
    vertexShader: `${GLC} attribute vec4 aX4; attribute float aS; varying vec3 vP; varying float vS, vDen, vW;
      void main(){ float den; vP = carta(uIM * aX4, den); vDen = den; vS = aS; vW = aX4.w; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    fragmentShader: `uniform float uKc, uNero; varying vec3 vP; varying float vS, vDen, vW;
      void main(){ if (vDen < 0.004) discard;
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(cameraPosition - vP);
        // 256: il buio del toro e' quello della sua quota (la materia della luce): antracite alla base, poi grafite, e si
        // dirada salendo verso il «solo», fino a confondersi con la luce
        float c = abs(dot(n, v)), k = uKc * smoothstep(0.0, 0.75, c) * smoothstep(0.0, 0.2, vS) * pow(1.0 - clamp(vW, 0.0, 1.0), 1.6) * (1.0 - smoothstep(0.88, 1.0, vS));   // bordi sfumati, non un camino
        gl_FragColor = vec4(exp(-k * vec3(1.0, 0.985, 0.94)), uNero < 0.5 ? 1.0 : exp(-k)); }` }));
  m.userData.tubo = true;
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
    : 'gl_FragColor = segno(mix(vec3(1.0), negativo(uAtl, at, img) * 0.93, uK * bordo));'} }`;
const puntoL = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mio(new THREE.ShaderMaterial({ uniforms: { ...U_ATL, uF: { value: 0 }, uK: { value: 1 } }, vertexShader: VS_PUNTO, fragmentShader: FS_PUNTO(false), ...MOLT })));
const puntoS = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mio(new THREE.ShaderMaterial({ uniforms: { ...U_ATL, uF: { value: 0 }, uK: { value: 0 } }, vertexShader: VS_PUNTO, fragmentShader: FS_PUNTO(true), ...SOMMA })));
puntoL.renderOrder = 8; SL.add(puntoL); puntoS.renderOrder = 8; puntoS.layers.set(L_PAGINA); puntoS.frustumCulled = false; scene.add(puntoS);

// ------------------------------------------------------------------ il filo della relazione e la pellicola
// Il filo: Q(t) passo per passo sui sei giri, nel colore del film; nei tagli di montaggio (salti di oltre 0,3 rad in
// un passo) il filo non si ricuce: resta lo strappo. Si vede l'ultimo giro e mezzo, che si assottiglia con l'eta'.
// La pellicola: un fermo ogni 10 fotogrammi, posato nel punto della relazione di quel fotogramma, sempre rivolto a chi
// guarda; con l'eta' si rimpicciolisce. Fotogramma, frase (anelli), giro (tessitura), ciclo: la stessa relazione a
// quattro scale di tempo.
// 18/12 notte («i fermi del filmato si capiscono poco»): la pellicola dura mezzo giro, non uno, e i fermi vecchi si
// stringono prima; il presente e' piu' grande. Restano piu' leggibili quelli vicini all'adesso, cioe' quelli che hanno un senso
const TAU_FILO = 1.5 * NF, TAU_PELL = 0.5 * NF;
const FILO = (() => {
  // 268 (18/12 notte, l'autore, sui tubi viola, blu e rosa della luce: «questi nastri vanno migliorati. troppo rigidi e non
  // organici al resto»). Erano il filo: 5232 rettangoli separati, uno ogni due fotogrammi, ognuno col suo spessore. Alle
  // pieghe (misurate: il 10% oltre 19 gradi, l'1% oltre 71) restavano cunei bianchi fra un pezzo e l'altro, e l'inchiostro
  // raccolto ai bordi («col pennello») ne faceva tubi. Ora il filo e' un tratto solo: passa per gli stessi punti della
  // relazione (i campioni dei dati, uno ogni due fotogrammi) e fra l'uno e l'altro, dove i dati non dicono nulla, curva
  // invece di spezzarsi (Catmull-Rom centripeta sui quaternioni, normalizzata: attraversa esattamente i campioni, non li
  // sposta; gli strappi del montaggio restano strappi). Nella luce e' un filo di fibre nel colore del film, come le linee
  // rosse e blu della griglia: si separano, si stringono, si sfiorano. Largo al presente, sottile nel passato, ma non oltre
  // i 30 px delle linee rosse e blu (prima 40). Nel buio resta la linea di luce di prima
  const KS = 3, punti = [], q = [0, 0, 0, 0];
  for (let i = 0; i <= NQ; i++) { qRel(i === NQ ? NTOT : i * PQ, q); punti.push({ p: aY(q), n: i * PQ }); }
  const dot4 = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2] + u[3] * v[3];
  const dist4 = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2], u[3] - v[3]);
  let catene = [], cur = [punti[0]];
  for (let i = 1; i < punti.length; i++) {
    const d = Math.acos(Math.min(1, Math.abs(dot4(punti[i - 1].p, punti[i].p))));
    if (d > 0.3) { catene.push(cur); cur = [punti[i]]; continue; }              // strappo del montaggio
    if (dist4(punti[i].p, cur[cur.length - 1].p) > 1e-6) cur.push(punti[i]);    // fermo: lo stesso punto non si ripete
  }
  catene.push(cur);
  // l'ultimo campione (n = NTOT) e' il primo: se li' non c'e' strappo, l'ultima catena prosegue nella prima
  if (catene.length > 1) { const ult = catene[catene.length - 1], pri = catene[0];
    if (dist4(ult[ult.length - 1].p, pri[0].p) < 1e-6) { catene.pop(); catene[0] = ult.concat(pri.slice(1)); } }
  // Catmull-Rom centripeta (alfa 0,5): passa per P1 e P2, non fa cuspidi ne' anelli dove i passi sono diseguali
  const cr = (P0, P1, P2, P3, s, out) => {
    const t1 = Math.max(Math.sqrt(dist4(P0, P1)), 1e-4), t2 = t1 + Math.max(Math.sqrt(dist4(P1, P2)), 1e-4), t3 = t2 + Math.max(Math.sqrt(dist4(P2, P3)), 1e-4);
    const t = t1 + (t2 - t1) * s;
    for (let r = 0; r < 4; r++) {
      const A1 = ((t1 - t) * P0[r] + t * P1[r]) / t1, A2 = ((t2 - t) * P1[r] + (t - t1) * P2[r]) / (t2 - t1), A3 = ((t3 - t) * P2[r] + (t - t2) * P3[r]) / (t3 - t2);
      const B1 = ((t2 - t) * A1 + t * A2) / t2, B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
      out[r] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
    }
    const l = Math.hypot(out[0], out[1], out[2], out[3]); for (let r = 0; r < 4; r++) out[r] /= l; return out;
  };
  const rifl = (A, B) => A.map((x, r) => 2 * x - B[r]);
  const fuori = []; let uAcc = 0;
  for (const c of catene) {
    const m = c.length; if (m < 2) continue;
    const o = [];
    for (let j = 0; j < m - 1; j++) {
      const P1 = c[j].p, P2 = c[j + 1].p, P0 = j > 0 ? c[j - 1].p : rifl(P1, P2), P3 = j + 2 < m ? c[j + 2].p : rifl(P2, P1);
      let n1 = c[j].n, n2 = c[j + 1].n; if (n2 < n1 - NTOT / 2) n2 += NTOT;
      for (let k = 0; k < KS; k++) { const s = k / KS; o.push({ p: k ? cr(P0, P1, P2, P3, s, [0, 0, 0, 0]) : P1.slice(), n: n1 + (n2 - n1) * s }); }
    }
    o.push({ p: c[m - 1].p.slice(), n: c[m - 1].n });
    for (let k = 0; k < o.length; k++) { if (k) uAcc += dist4(o[k].p, o[k - 1].p); o[k].u = uAcc; o[k].col = inchiostro(fotoDi(Math.round(o[k].n))); }
    fuori.push(o);
  }
  let nv = 0, ns = 0; for (const o of fuori) { nv += 2 * o.length; ns += o.length - 1; }
  const Y = new Float32Array(nv * 4), Yp = new Float32Array(nv * 4), Yn = new Float32Array(nv * 4), N = new Float32Array(nv), S = new Float32Array(nv),
    Uu = new Float32Array(nv), C = new Float32Array(nv * 3), idx = new Uint32Array(ns * 6);
  let v = 0, ii = 0;
  for (const o of fuori) {
    const m = o.length, base = v;
    for (let k = 0; k < m; k++) {
      const P = o[k], Pp = o[Math.max(0, k - 1)], Pn = o[Math.min(m - 1, k + 1)];
      for (let j = 0; j < 2; j++) { Y.set(P.p, v * 4); Yp.set(Pp.p, v * 4); Yn.set(Pn.p, v * 4); N[v] = P.n; S[v] = j ? 1 : -1; Uu[v] = P.u; C.set(P.col, v * 3); v++; }
    }
    for (let k = 0; k < m - 1; k++) { const b = base + 2 * k; idx.set([b, b + 1, b + 3, b, b + 3, b + 2], ii); ii += 6; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  for (const [k, arr, d] of [['aY4', Y, 4], ['aYp', Yp, 4], ['aYn', Yn, 4], ['aN', N, 1], ['aS', S, 1], ['aU', Uu, 1], ['aCol', C, 3]]) g.setAttribute(k, new THREE.BufferAttribute(arr, d));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const mat = (add) => mio(new THREE.ShaderMaterial({ uniforms: { ...U, uTauF: { value: TAU_FILO }, uK: { value: 1 }, uLato: { value: add ? -1 : 1 } }, side: THREE.DoubleSide, ...(add ? SOMMA : MOLT),
    vertexShader: `${GLC} uniform float uPx, uT, uNT, uTauF, uLato; uniform vec2 uProf; attribute vec4 aY4, aYp, aYn; attribute float aN, aS, aU; attribute vec3 aCol;
      varying float vS, vOk, vA, vW, vAria, vVic, vU, vPx; varying vec3 vCol, vP;
      void main(){
        float age = mod(uT - aN + uNT, uNT); vA = age < uTauF ? 1.0 - age / uTauF : 0.0;
        float k0, kp, kn; vec3 P = carta(uIM * aY4, k0), Pp = carta(uIM * aYp, kp), Pn = carta(uIM * aYn, kn);
        vP = P; vS = aS; vCol = aCol; vW = aY4.w; vU = aU;
        vec4 c = projectionMatrix * viewMatrix * vec4(P, 1.0), cp = projectionMatrix * viewMatrix * vec4(Pp, 1.0), cn = projectionMatrix * viewMatrix * vec4(Pn, 1.0);
        // un tratto che scavalca il polo della carta (nel cammino: l'antipodo dell'occhio) avrebbe i capi lontanissimi da
        // parti opposte: lo dice il punto medio in S3 di ciascuno dei due tratti che si toccano qui
        float kmp = 1.0 - normalize(uIM * aY4 + uIM * aYp).w, kmn = 1.0 - normalize(uIM * aY4 + uIM * aYn).w;
        vOk = (vA <= 0.0 || k0 < 0.004 || kp < 0.004 || kn < 0.004 || min(kmp, kmn) < 0.02 || c.w < 0.03 || cp.w < 0.03 || cn.w < 0.03) ? 0.0 : 1.0;
        float asp = projectionMatrix[1][1] / projectionMatrix[0][0];
        // la direzione del tratto in questo punto: dal punto prima al punto dopo (il nastro non si spezza alle pieghe)
        vec2 d = (cn.xy / cn.w - cp.xy / cp.w) * vec2(asp, 1.0); float l = length(d); d = l > 1e-9 ? d / l : vec2(1.0, 0.0);
        // a un soffio dall'occhio il filo si dissolve (un suo tratto diventerebbe una riga lunga quanto lo schermo)
        vVic = smoothstep(0.06 * uR, 0.5 * uR, min(c.w, min(cp.w, cn.w))) * (1.0 - smoothstep(0.2, 0.5, l));
        // e dove corre quasi lungo lo sguardo, visto di punta, si dissolve
        vec3 dd = Pn - Pp, vv = P - cameraPosition; float ld = length(dd) * length(vv);
        vVic *= 1.0 - smoothstep(0.95, 0.99, ld > 1e-9 ? abs(dot(dd, vv)) / ld : 0.0);
        // nella luce il percorso del film ha un corpo nella scena: largo al presente, sottile nel passato, fine se lontano
        vec3 acr = normalize(cross(dd + vec3(1e-6), cameraPosition - P));
        vec4 e = projectionMatrix * viewMatrix * vec4(P + acr * (uR * 0.013 * (0.18 + 0.82 * vA)), 1.0);
        float px = abs(dot((e.xy / max(e.w, 0.03) - c.xy / c.w) * vec2(asp, 1.0), vec2(-d.y, d.x))) / uPx;
        vAria = clamp((-(viewMatrix * vec4(P, 1.0)).z - uProf.x) / max(uProf.y - uProf.x, 1e-3), 0.0, 1.0);
        float wpx = uLato < -0.5 ? 0.6 + 1.9 * vA : clamp(px, 0.7, 30.0);
        vPx = wpx;
        gl_Position = c + vec4(-d.y / asp, d.x, 0.0, 0.0) * (wpx * uPx * aS * c.w); }`,
    fragmentShader: `${SEGNO} uniform float uK, uLato, uR, uLontano; uniform vec3 uC; varying float vS, vOk, vA, vW, vAria, vVic, vU, vPx; varying vec3 vCol, vP;
      float rumH(float n){ return fract(sin(mod(n, 1000.0) * 127.1 + 0.37) * 43758.5453); }
      float rum(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return 2.0 * mix(rumH(i), rumH(i + 1.0), f) - 1.0; }
      void main(){ if (vOk < 0.5 || vVic < 0.002) discard; if (uLato > 0.5 && vW < 0.0) discard; if (uLato < -0.5 && vW > 0.0) discard;
        float lat = abs(vS), fade = exp(-max(length(vP - uC) - 2.0 * uR, 0.0) / uLontano) * vVic;
        ${add ? `// 18/12 notte: dentro la stanza, vista da fuori, il filo che passa per il centro (dove le bobine coincidono) e' un
        // diametro della carta, una riga lilla dritta attraverso la struttura: a ridosso del centro si dissolve
        float a = (1.0 - smoothstep(0.35, 1.0, lat)) * (0.35 + 0.65 * vA) * uK * fade * smoothstep(0.08, 0.35, length(vP - uC) / uR);
        gl_FragColor = vec4(mix(vCol, vec3(1.0), 0.35) * a, 1.0);`
    : `// 268: non piu' il pennello che raccoglie il colore ai bordi (faceva il tubo). Sottile, una linea piena nel colore del
        // film; quando prende corpo, sei fibre: vagano lungo il filo su un rumore liscio, ognuna col suo spessore e la sua
        // pressione, affiorano e si perdono, si sfiorano. Nessuna fibra esce dal tratto
        float al = (0.3 + 0.7 * vA) * uK * fade * mix(1.0, 0.3, vAria), px = max(vPx, 0.7);
        vec3 lin = mix(vec3(1.0), vCol * 0.6, clamp((1.0 - smoothstep(0.5, 1.0, lat)) * al, 0.0, 0.95));
        vec3 fib = vec3(1.0);
        if (px > 3.0) {
          float u = vU * 26.0, sp = mix(0.4, 0.92, 0.5 + 0.5 * rum(0.9 * u + 3.1));
          for (int i = 0; i < 6; i++) {
            float fi = float(i), h = fract(sin(fi * 91.17 + 13.3) * 43758.5453), h2 = fract(h * 13.37 + 0.21), h3 = fract(h * 7.11 + 0.63);
            float y = clamp((-1.0 + 2.0 * (fi + 0.5 + 0.8 * (h - 0.5)) / 6.0) * sp + sp * (0.45 * rum((1.3 + 1.2 * h) * u + 37.0 * h) + 0.1 * rum((5.0 + 3.0 * h2) * u + 91.0 * h2)), -0.95, 0.95);
            float sig = 1.6 * (0.35 + 0.6 * h2 * h2) / px;
            float ai = exp(-0.5 * pow((vS - y) / sig, 2.0)) * smoothstep(-0.55, 0.45, rum((0.7 + 0.6 * h3) * u + 53.0 * h3)) * (0.65 + 0.35 * rum((3.0 + 2.0 * h2) * u + 3.0 * h));
            fib *= mix(vec3(1.0), mix(vCol * 0.5, vCol * 0.8, h2), clamp(ai * al * 1.3, 0.0, 0.95));
          }
        }
        vec3 col = mix(lin, fib, smoothstep(3.0, 9.0, px));
        if (min(col.r, min(col.g, col.b)) > 0.997) discard;
        gl_FragColor = segno(col);`} }` }));
  const L = new THREE.Mesh(g, mat(false)), S2 = new THREE.Mesh(g, mat(true));
  for (const m of [L, S2]) { m.frustumCulled = false; m.renderOrder = 6; }
  S2.layers.set(L_PAGINA); SL.add(L); scene.add(S2);
  return { L, S: S2, segmenti: ns, catene: fuori.length };
})();
const PELL = (() => {
  const P = 10, n = Math.floor(NTOT / P), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const Y4 = new Float32Array(n * 4), N = new Float32Array(n), F = new Float32Array(n);
  for (let i = 0; i < n; i++) { const k = i * P; Y4.set(aY(qRel(k, _q)), i * 4); N[i] = k; F[i] = fotoDi(k); }
  g.setAttribute('aY4', new THREE.InstancedBufferAttribute(Y4, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 1));
  g.setAttribute('aF', new THREE.InstancedBufferAttribute(F, 1)); g.instanceCount = n;
  const mat = (add) => mio(new THREE.ShaderMaterial({ uniforms: { ...U, ...U_ATL, uTauP: { value: TAU_PELL }, uSz: { value: 0.04 }, uLato: { value: add ? -1 : 1 }, uK: { value: 1 } }, ...(add ? SOMMA : MOLT),
    vertexShader: `${GLC} uniform float uT, uNT, uTauP, uSz, uLato, uPx; attribute vec4 aY4; attribute float aN, aF;
      varying vec2 vUv; varying float vA, vF, vVic;
      void main(){
        float age = mod(uT - aN + uNT, uNT); vA = age < uTauP ? 1.0 - age / uTauP : 0.0;
        float lato = uLato > 0.5 ? step(0.0, aY4.w) : step(aY4.w, 0.0);
        float den; vec3 c = carta(uIM * aY4, den); vec3 q = (c - uC) / uR;
        float s = uSz * uR * (1.0 + dot(q, q)) * 0.5 * (0.25 + 0.75 * vA * vA);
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
    : 'gl_FragColor = segno(mix(vec3(1.0), negativo(uAtl, at, img) * 0.94, k));'} }` }));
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
  const e = t - c.t; if (e > 2.6) return [0, 0, 0, 0];
  return [Math.PI * Math.min(1.2, e / 1.15), c.forza * Math.exp(-e / 1.1) * liscio(e / 0.04), e, c.forza];
}

// ------------------------------------------------------------------ le celle del testo lungo (l'immagine 2 dell'autore)
const SEZ = SEZJ.sezioni.map((s, i) => ({ ...s, i, op: 0, r: null }));
// la memoria della lettura (18/12 notte): una sezione letta lascia sulla sua membrana un poco d'inchiostro in piu'
const LETTI = new Float32Array(SEZ.length);
// 250 («piu' carne ai volumi blu»; «ancora troppo piatti e invasivi»): ogni faccia era una lastra di tono uniforme, e
// la cella una schiuma di vetri. Ora ogni cella e' un corpo arrotondato: la sua normale e' quella del minimo morbido delle
// sue pareti (le bisettrici x.(S_c - S_k) + A_c - A_k = 0 e la parete w = 0), che si piega dolcemente verso gli spigoli.
// Su ogni faccia si modella la cella in cui lo sguardo entra (la si vede da fuori): chiaroscuro continuo da una faccia
// all'altra, ombra e tratteggio sul lato lontano dalla luce, il contorno del corpo dove la sua superficie volta. Provato e
// scartato: lo spessore attraversato come volume (le celle riempiono S3: anche pesato per cella dava un velo lilla, -22%)
const NSEZ = SEZ.length;
const FACCE_M = mio(new THREE.ShaderMaterial({ uniforms: { ...U, cor: { value: -1 }, uLetti: { value: LETTI }, uVive: { value: new Float32Array(SEZ.length) },
    uSemi: { value: Array.from({ length: NSEZ }, () => new THREE.Vector4(0, 0, 0, 1)) }, uPesi: { value: new Float32Array(NSEZ) },
    uDens: { value: new Float32Array(NSEZ).fill(0.5) }, uTondo: { value: 0.1 }, uCorpo: { value: 0.3 }, uOmbra: { value: new THREE.Vector2(0.55, -0.35) } },
  side: THREE.DoubleSide, ...MOLT,
  vertexShader: `${GLC} attribute vec4 aX4; attribute vec2 aC; uniform float uLetti[${NSEZ}], uVive[${NSEZ}]; uniform vec4 uSemi[${NSEZ}]; uniform float uPesi[${NSEZ}], uDens[${NSEZ}], uTondo;
    varying vec2 vC; varying vec3 vP, vN; varying float vDen, vLetto, vCorpo; varying vec4 vX4;
    float letto(float c){ int i = int(c + 0.5); return (c < -0.5 || i >= ${NSEZ}) ? 0.0 : uLetti[i]; }
    vec3 inScena(vec4 X, vec4 t){ vec4 Y = uIM * X, T = uIM * t; float den = max(1.0 - Y.w, 2e-4); return (T.xyz + Y.xyz * (T.w / den)) / den; }
    void main(){ float den; vP = carta(uIM * aX4, den); vDen = den; vC = aC; vX4 = aX4; vLetto = max(letto(aC.x), letto(aC.y));
      vN = vec3(0.0); vCorpo = 0.0;
      int ci = int(aC.x + 0.5), cj = int(aC.y + 0.5);
      if (ci >= 0 && cj >= 0 && ci < ${NSEZ} && cj < ${NSEZ}) {
        vec4 X = aX4, D = uSemi[ci] - uSemi[cj]; D -= dot(D, X) * X;
        int c = dot(inScena(X, D), vP - cameraPosition) > 0.0 ? ci : cj;      // la cella dietro la faccia
        vec4 Sc = uSemi[c]; float Ac = uPesi[c], g[${NSEZ}], m = X.w;
        for (int k = 0; k < ${NSEZ}; k++) { g[k] = k == c ? 1e3 : dot(X, Sc - uSemi[k]) + Ac - uPesi[k]; m = min(m, g[k]); }
        vec4 G = exp((m - X.w) / uTondo) * vec4(0.0, 0.0, 0.0, 1.0);
        for (int k = 0; k < ${NSEZ}; k++) if (k != c) G += exp((m - g[k]) / uTondo) * (Sc - uSemi[k]);
        G -= dot(G, X) * X;
        vN = -normalize(inScena(X, G));                                        // fuori dal corpo
        vCorpo = uDens[c] * (1.0 + 0.6 * letto(float(c)) + 3.0 * uVive[c]);
      }
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
  // i volumi blu come in una tavola anatomica a penna: chiaroscuro (luce dall'alto a sinistra), tratteggio che segue la
  // forma della cella (curve di livello nelle sue coordinate: e' legato alla materia, non allo schermo), piu' fitto e
  // incrociato nell'ombra, contorni blu. Restano trasparenti: si vede cio' che sta dietro.
  fragmentShader: `${SEGNO} uniform float cor; uniform vec3 uC; uniform vec2 uOmbra; uniform float uR, uLontano, uCorpo; varying vec2 vC; varying vec3 vP, vN; varying float vDen, vLetto, vCorpo; varying vec4 vX4;
    // 250: i tratti non sono piu' trattini uguali da tavola tecnica: ogni tratto e' tirato a mano, entra e esce sottile
    // (pressione della penna), e la sua lunghezza (f) cresce nell'ombra
    float tratti(float h, float u, float f){             // linee a h intero, spezzate in tratti sfalsati lungo u
      float w = max(fwidth(h), 1e-5), i = floor(h + 0.5), r = fract(sin(i * 12.9898) * 43758.5453);
      float s = fract(u + r), t = clamp(s / f, 0.0, 1.0), p = sin(3.14159 * t) * step(s, f);
      float l = 1.0 - smoothstep((0.15 + 0.25 * p) * w, (0.55 + 0.6 * p) * w, abs(h - i));
      return l * pow(p, 0.6) * (0.75 + 0.25 * fract(r * 7.13)) * (1.0 - smoothstep(0.12, 0.25, w)); }
    float tratti(float h, float u){ return tratti(h, u, 0.72); }
    void main(){ if (vDen < 0.004) discard;
      vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.0) n = -n;
      float gz = 1.0 - dot(n, v), fr = pow(gz, 2.2), tg = smoothstep(0.68, 0.96, gz), sel = (abs(vC.x - cor) < 0.5 || abs(vC.y - cor) < 0.5) ? 1.0 : 0.0;
      // il corpo arrotondato della cella (vN): ombra dal lato lontano dalla luce, giro dove la superficie volta
      vec3 nr = length(vN) > 0.01 ? normalize(vN) : n;
      float lr = dot(normalize((viewMatrix * vec4(nr, 0.0)).xyz), vec3(-0.4848, 0.6681, 0.5645));
      // l'ombra si spegne dove il corpo volta (cosi' fra una cella e l'altra non resta uno scalino di tono: il confine lo
      // disegnano gli spigoli e il contorno a tratti)
      float tono = 1.0 - clamp(lr, 0.0, 1.0), ombra = smoothstep(uOmbra.x, uOmbra.y, lr) * smoothstep(0.05, 0.6, abs(dot(nr, v)));
      // NERA: sulla carta scura il corpo si modella con le luci: il tratteggio passa dal lato in ombra a quello illuminato
      if (uNero > 0.5) { tono = clamp(lr, 0.0, 1.0); ombra = smoothstep(0.2, 0.9, lr) * smoothstep(0.05, 0.6, abs(dot(nr, v))); }
      float h1 = dot(vX4, vec4(0.43, 0.61, -0.37, 0.55)) * 120.0, h2 = dot(vX4, vec4(-0.52, 0.18, 0.66, 0.5)) * 120.0;
      // 251: il tratteggio delle celle solo nell'ombra piena (prima da meta' tono: tratti paralleli su tutto il cielo, una
      // pioggia che faceva rete con le forme del possibile, ora disegnate anch'esse a tratteggio)
      float tr = tratti(h1, 0.16 * h2, 0.4 + 0.45 * ombra) * smoothstep(0.64, 0.9, tono) + 0.6 * tratti(h2, 0.16 * h1, 0.5) * smoothstep(0.86, 0.98, tono);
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
      // 18/12 notte («i volumi blu danno ancora bande piatte, di taglio»): il contorno non e' piu' una campitura ma un
      // addensarsi di tratti che seguono la cella, stretto sul bordo; il corpo resta. Una sezione letta: un velo di
      // tratteggio in piu', come una pagina che ha preso un poco d'inchiostro
      float tc = tratti(h1 * 1.7, 0.22 * h2), tl = tratti(h2 * 0.8, 0.16 * h1);
      // revisione 18/12 («volumi blu piatti di taglio»): dove la faccia e' vista quasi di taglio (tg) la campitura
      // uniforme si ritira e resta il tratteggio che segue la cella, piu' carico: una membrana che si volta, non una fascia
      // la carne: il corpo pesa nell'ombra e dove volta, piu' denso nelle sezioni con piu' testo; il lato in luce resta carta
      // 264 («risolvi tutto»: il velo azzurro): la carne e la fascia del contorno erano campiture; sovrapposte cella su
      // cella stendevano sulla parete un velo azzurro (misurato: -13 di rosso, -9 di verde, il blu intatto). Ora il corpo
      // e' solo segno: il tratteggio dell'ombra, piu' carico dove la carne pesava, e il contorno a tratti
      float carne = (uCorpo * (0.45 + 0.55 * vCorpo) * ombra * (1.0 - 0.7 * tg) + 0.035 * vLetto) * k;
      vec3 c = mix(vec3(1.0), b * 0.82, 0.34 * tc * (1.0 + 0.8 * tg) * pow(fr, 2.4) * k)   // il contorno, a tratti
             * mix(vec3(1.0), b * 0.5, clamp((0.24 + 0.9 * carne) * tr, 0.0, 0.42) * k)   // il tratteggio, solo nell'ombra
             * mix(vec3(1.0), b * 0.55, 0.12 * vLetto * tl * k)                       // la memoria della lettura
             * mix(vec3(1.0), b * 0.6, 0.12 * sel * k);
      gl_FragColor = uNero < 0.5 ? vec4(c, 1.0) : rendi(c, 0.5, 0.3); }` }));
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
  fragmentShader: `${SEGNO} uniform vec3 uC; uniform float uR, uLontano; varying float vS, vOk; varying vec3 vP;
    void main(){ if (vOk < 0.002) discard; float a = vOk * (1.0 - smoothstep(0.3, 1.0, abs(vS))) * 0.08 * exp(-max(length(vP - uC) - 2.0 * uR, 0.0) / (1.4 * uLontano));
      gl_FragColor = segno(mix(vec3(1.0), vec3(0.09, 0.1, 0.13), a)); }` }));
const FONTE_T = 'Georgia, "Times New Roman", serif';
function etichetta(testo, px = 40) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `${px}px ${FONTE_T}`; const w = Math.ceil(x.measureText(testo).width) + 64;
  c.width = w; c.height = Math.round(px * 1.6);
  x.font = `${px}px ${FONTE_T}`; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(22,25,30,0.95)'; x.beginPath(); x.arc(22, c.height / 2, 7, 0, 2 * Math.PI); x.fill();
  x.shadowColor = 'rgba(229,228,225,0.95)'; x.shadowBlur = 10; x.fillStyle = '#191918'; x.fillText(testo, 44, c.height / 2 + 2);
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
    const { S, A, F, FC, SG, ms } = ev.data;
    SEZ.forEach((z, i) => { z.Y = S[i]; Object.assign(z, etichetta(/^\d+$/.test(z.id) ? `${z.id} · ${z.titolo}` : z.titolo)); });
    S.forEach((v, i) => FACCE_M.uniforms.uSemi.value[i].set(v[0], v[1], v[2], v[3])); FACCE_M.uniforms.uPesi.value.set(A);
    { const ll = lun.map(Math.log), a = Math.min(...ll), z = Math.max(...ll);
      FACCE_M.uniforms.uDens.value.set(ll.map((x) => (z > a ? (x - a) / (z - a) : 1))); }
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
    try { preparaMembrane(F, FC); } catch (e) { console.warn('tu4: membrane', e); }
    CELLE = { ms, facce: F.length / 12, spigoli: SG.length / 8 }; console.log('tu4: celle del testo', CELLE); wk.terminate();
    preparaTutto(); if (TU4.riscaldato != null) TU4.daRiscaldare = true;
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
// I nomi delle aste di app.js («suono», «acuti»...: «solo nella vista») sono sprite: la piega non li porta con la stanza,
// e viaggiando nella luce restavano a galleggiare attorno a chi guarda (visto il 18/12 all'alba, «rasente la parete").
// Stanno coi contatori: si spengono e tornano con loro (in prima(), con vis)
const NOMI_ASTE = [];
scene.traverse((o) => { const im = o.isSprite && o.material && o.material.map && o.material.map.image; if (im && im.width === 256 && im.height === 48) NOMI_ASTE.push(o); });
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
  // 257.2, l'autore: «sulla sfera dall'ipersfera bisogna evitare un senso di appannamento». L'appannamento era questa
  // pelle, sommata alla luce: un velo lattiginoso anche dove il film non c'era (il fondo della memoria) e una base del 34%
  // su tutta la sfera. Ora il fondo basso della memoria non passa (soglia tu4PK.x), la pelle si vede quasi solo di taglio
  // (base y, bordo z, esponente w): al centro la sfera resta nera e nitida, le immagini restano immagini
  const u = { tu4Pelle: { value: 0 }, tu4SC: { value: SCw }, tu4SR: { value: SR }, tu4PK: { value: new THREE.Vector4(0.06, 0.1, 0.55, 2.2) } };
  Object.assign(SF.uniforms, u);
  // la pelle porta anche la memoria fosforescente della parete (quella della variante chiara, piu' bassa): quando il
  // presente e' buio la stanza, da fuori, resta la sfera del film che vi e' passato, non un disco nero. Dentro nulla cambia
  const MEM = 'vec3 mem = (mB * kB + (mL + mLf * kF * (1.0 - smoothstep(0.01, 0.08, lL))) * kL) * filmOn + mM * kM;';
  let fs0 = SF.fragmentShader;
  if (fs0.includes(MEM)) fs0 = fs0.replace(MEM, 'vec3 mem = (mB * kB + (mL + mLf * 0.5 * (1.0 - smoothstep(0.01, 0.08, lL))) * 1.3) * filmOn + mM * 0.42;');
  else console.warn('tu4: memoria della pelle non trovata');
  const fs = 'uniform float tu4Pelle; uniform vec3 tu4SC; uniform float tu4SR; uniform vec4 tu4PK;\n' + fs0.replace(fin,
    `vec3 tu4n = normalize(vD); float tu4mu = abs(dot(tu4n, normalize(cameraPosition - (tu4SC + tu4SR * tu4n))));
  vec3 tu4c = max(mix(o, kn, step(vec3(ginocchio), o)) - vec3(tu4PK.x), 0.0) / (1.0 - tu4PK.x);
  gl_FragColor = vec4(tu4c * tu4Pelle * (tu4PK.y + tu4PK.z * pow(1.0 - tu4mu, tu4PK.w)), 1.0);`);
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
const st4 = { modo: 'dentro', t0: 0, dur: 1, phi: 0, verso: 0, quarta: null, occhi: null, hopf: null, ritorno: null, plana: null, pila: [],
  P0: new THREE.Vector3(), S: new THREE.Vector3(), orb: { az: 0, el: 0.25, dist: 2.7 * SR, vaz: 0, vel: 0, vd: 0 }, inattivo: 0, lettura: false,
  tu: 0, tdir: 1, rotella: 0 };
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
// attraversandola si rientra nella stanza dalla parte opposta. Ogni passo lo sceglie chi guarda.
// 18/12 sera (l'autore: «il percorso che viene fatto non è reversibile, il che è idiota»): ai lati del tasto, discreti,
// «indietro» e «rientra». «Indietro» rovescia il moto in corso oppure, a passo compiuto, rifà all'incontrario l'ultimo
// passo (l'uscita, il giro nella quarta dimensione, il cammino, il rientro); ripetuto, risale fino all'ombra da cui si
// era usciti. Il tasto grande, a ritroso, riprende il verso del percorso. I passi compiuti stanno in una pila.
const bPasso = document.getElementById('t4-passo'), bRientra = document.getElementById('t4-rientra'), bIndietro = document.getElementById('t4-indietro');
// Ogni passo: una riga sola, che dice che cosa fa. L'autore, 18/12 notte: via i sottotitoli, via «l'ombra», e nei tasti
// niente parola «ipersfera». Che lo sia lo fanno capire i passi stessi: il dentro e il fuori che si scambiano, la strada
// dritta che riporta al punto di partenza. Al passaggio del puntatore, la frase intera.
// 18/12 all'alba (l'autore: «"esci attraverso il film" e "scambia dentro e fuori" non hanno molto senso teorico»): i nomi
// approvati con l'anello («Procedi»)
// 18/12 mattina, l'autore: «la navigazione e i nomi dei tasti dell'iper vanno ancora perfezionati». I nomi ora sono tutti
// comandi, e dicono esattamente che cosa accade:
// - «La luce al posto della stanza» diceva solo la meta' del giro: il giro e' una rotazione nella quarta dimensione, che a
//   meta' porta la luce dove era la stanza e alla fine la riporta. Ora «Ruota nella quarta dimensione»;
// - «Vai dritto fino a tornare» era inesatto: andando dritti non si torna al punto di partenza, si rientra nella stanza
//   dalla parte opposta (il brief dell'autore: «Non riporta necessariamente alla posizione iniziale»). Ora «fino a rientrare».
// E poi (l'autore: «è ovvio che ognuno dei percorsi fatti fare dai tasti dell'iper deve potermi fermare dove voglio»):
// mentre un percorso e' in corso (l'uscita, il rientro, il giro, il cammino, ognuno dei cinque viaggi) il tasto grande dice
// «Fermati qui»; fermi, dice che cosa si puo' riprendere. Fermi dentro la luce si vola liberi (vedi voloLibero).
const TAPPE = {
  scopri: ['Esci lungo il tuo anello', '', "Ogni punto sta su un anello. Ne percorri metà: attraversi la parete e arrivi fuori, dove la stessa relazione ha compiuto un giro intero in più."],
  rovescia: ['Ruota nella quarta dimensione', '', 'Un giro intero nella quarta dimensione: a metà giro ciò che sta fuori prende il posto della stanza e la stanza lo circonda; alla fine tutto torna com’era.'],
  attraversa: ['Vai dritto fino a rientrare', '', 'Vai dritto davanti a te: attraversi la stanza e ciò che sta oltre, finché rientri nella stanza dalla parte opposta.'],
  ferma: ['Fermati qui', '', 'Ti fermi dove sei, e da lì vai dove vuoi.'],
  riprendi: ['Riprendi', '', ''],
  resta: ['Resta nella stanza', '', 'Sei dentro la stanza: ti fermi qui, col film attorno.'],
};
const FERMATE = {                                                        // che cosa si puo' fare, fermi, secondo il percorso
  anello: 'Ti fermi qui, sul tuo anello: trascinando ti guardi attorno.',
  giro: 'La rotazione si ferma dove è: da lì la riprendi, o torni indietro.',
  volo: 'Ti fermi dove sei: da lì voli dove vuoi, con la ghiera.',
};
const RIPRESE = {
  uscita: ['Riprendi l’uscita', 'Continua lungo il tuo anello, fino a uscire.'],
  rientro: ['Riprendi il rientro', 'Continua a chiudere l’anello, fino a dove eri.'],
  giro: ['Riprendi il giro', 'Continua la rotazione nella quarta dimensione, fino a compierla.'],
  viaggio: ['Riprendi il viaggio', ''],
  dritto: ['Vai dritto fino a rientrare', 'Da qui, dritto davanti a te, finché rientri nella stanza.'],
};
st4.tappa = 'scopri';
const SEGUE = ['avvio', 'aggancio', 'cavalca'];
const MUOVE_SEGUI = ['avvio', 'aggancio', 'cavalca', 'sgancio'];        // i viaggi in moto: il tasto grande li ferma
function puoIndietro() {
  const m = st4.modo, q = st4.quarta, o = st4.occhi, h = st4.hopf;
  if (m === 'passa') return st4.dir >= 0;
  if (m === 'torna') return st4.tdir >= 0;
  if (m === 'plana' || m === 'ingresso') return false;
  if (m === 'occhi') return !!o && (o.tipo === 'segui' ? SEGUE.includes(o.fase) || o.fase === 'fermo' : o.dir >= 0);
  if (m === 'fuori') { if (st4.ritorno) return false; if (q) return !q.fine && q.dir >= 0; if (h) return h.ferma == null; }
  return st4.pila.length > 0;
}
// che cosa offre il tasto grande adesso: un passo del percorso, «Fermati qui», o la ripresa di cio' che si e' fermato
function statoPasso() {
  const m = st4.modo, q = st4.quarta, o = st4.occhi;
  if (m === 'dentro') return { t: 'scopri' };
  // fermi, il tasto grande riprende sempre in avanti: a ritroso va «Un passo indietro» (mai due tasti per la stessa cosa)
  if (m === 'passa') return st4.dir !== 0 ? { t: 'ferma', f: 'anello' } : { t: 'riprendi', r: 'uscita' };
  if (m === 'torna') return st4.tdir !== 0 ? { t: 'ferma', f: 'anello' } : { t: 'riprendi', r: 'rientro' };
  if (m === 'plana' || m === 'ingresso') return { t: 'scopri', corso: true };
  if (m === 'occhi' && o && o.tipo === 'segui') {
    if (o.fase === 'fermo') return dentroFermo() ? { t: 'resta' } : { t: 'riprendi', r: o.dritto ? 'dritto' : 'viaggio' };
    if (o.fermaPoi) return { t: 'ferma', corso: true };                    // si ferma appena portato al centro
    if (MUOVE_SEGUI.includes(o.fase)) return { t: 'ferma' };
    return { t: 'ferma', corso: true };                                    // l'ultimo tratto del ritorno alla veduta
  }
  if (m === 'occhi' && o) {                                                // il cammino
    if (o.fase === 'arriva') return { t: o.resta ? 'resta' : 'attraversa', corso: true };
    if (o.fermaPoi) return { t: 'ferma', corso: true };
    return Math.abs(o.dir) > 0 || Math.abs(o.tv) > 0.03 ? { t: 'ferma' } : { t: 'riprendi', r: 'dritto' };
  }
  if (q) { if (q.fine) return { t: 'rovescia', corso: true }; return q.dir !== 0 ? { t: 'ferma', f: 'giro' } : { t: 'riprendi', r: 'giro' }; }
  if (st4.hopf || st4.ritorno) return { t: st4.tappa, corso: true };
  return { t: st4.tappa };
}
function tasti() {
  const m = st4.modo, q = st4.quarta, o = st4.occhi;
  document.body.classList.toggle('fuori', m !== 'dentro');
  const S = statoPasso(), t = S.t, corso = !!S.corso;
  if (bPasso.dataset.tappa !== t) bPasso.dataset.tappa = t;
  bPasso.classList.toggle('in-corso', corso); bPasso.classList.toggle('gira-ora', t === 'ferma');
  const tb = bPasso.querySelector('.t b'), ti = bPasso.querySelector('.t i');
  let [riga, , frase] = TAPPE[t];
  if (t === 'ferma') frase = FERMATE[S.f] || FERMATE.volo;
  if (t === 'riprendi') {
    [riga, frase] = RIPRESE[S.r] || RIPRESE.viaggio;
    if (S.r === 'viaggio' && o) { const d = Object.values(MODI_FUORI).find((x) => x.via === (o.via || null)); frase = d ? `Riprendi: ${d.nome[0].toLowerCase()}${d.nome.slice(1)}.` : ''; }
  }
  if (tb.textContent !== riga) tb.textContent = riga; if (ti && ti.textContent) ti.textContent = '';
  if (bPasso.title !== frase) bPasso.title = frase;
  // l'autore, 18/12 notte: «che differenza c'e' tra indietro e rientra? … sono proprio questi gli errori che devi
  // evitare». Due tasti che portano allo stesso posto non stanno mai insieme: appena usciti (e mentre si esce) riporta
  // dentro solo «Chiudi l'anello», che rientra dal punto opposto della parete esattamente dove si era; appena rientrati
  // si riesce solo col tasto grande, che ripercorre lo stesso anello. Altrove «un passo indietro» disfa l'ultimo passo
  // (il giro nella quarta dimensione, il cammino dritto, un viaggio). Nel cammino non c'e' anello da chiudere
  // Fermi a meta' dell'uscita, «un passo indietro» riporta dentro per la stessa strada: «Chiudi l'anello» si nasconde
  const cima = st4.pila.length ? st4.pila[st4.pila.length - 1].tipo : null;
  const doppio = (m === 'passa' && st4.dir !== 0) || (m === 'dentro' && cima === 'torna') || (m === 'fuori' && !q && !st4.hopf && !st4.ritorno && cima === 'esci');
  bIndietro.classList.toggle('visibile', puoIndietro() && !doppio);
  // i viaggi partono solo dalla veduta, o da fermi nella luce: durante uscita, rientro, giro e cammino si acquietano
  const transito = m === 'passa' || m === 'torna' || m === 'plana' || m === 'ingresso' || (m === 'occhi' && !(o && o.tipo === 'segui'))
    || (m === 'fuori' && (!!q || !!st4.hopf || !!st4.ritorno));
  document.body.classList.toggle('t4-transito', transito);
  bRientra.classList.toggle('visibile', !!st4.anello && ((m === 'fuori' && !st4.ritorno) || (m === 'passa' && st4.dir > 0 && !st4.dopoPassa) || (m === 'torna' && st4.tdir < 0)
    || (m === 'occhi' && !!o && o.tipo === 'segui' && (SEGUE.includes(o.fase) || (o.fase === 'fermo' && t !== 'resta')))));   // gia' nella stanza: ci si resta
  didascaliaViaggio();
}
const qIn = new THREE.Quaternion(), qOut = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// ------------------------------------------------------------------ l'anello di chi guarda: si esce e si rientra
// 18/12 all'alba, l'autore: «vero difetto di struttura. manca un vero senso (anche teorico) di accesso e uscita tra sfera
// e ipersfera». Proposta approvata («Procedi. Lavora su tutto al massimo»): si esce e si rientra lungo il proprio anello.
// Ogni punto dell'ipersfera sta su un anello, la fibra Y -> Y e^{kθ}: la stessa famiglia degli anelli delle frasi (la
// seconda bobina che gira su se stessa). Nella carta, J(Y) = (z, w, -x, -y) e Y(θ) = cos θ Y + sin θ J(Y).
// - Uscire: mezzo anello, da Y a -Y, il doppio. E' la stessa relazione con un giro intero in piu' (360 gradi, che la
//   vista non distingue). Nella carta il doppio sta dall'altra parte del centro, alla distanza inversa: chi e' a meta'
//   raggio esce a due raggi. Ogni anello passa la parete due volte, in due punti opposti: si esce da quello che si ha
//   davanti.
// - Rientrare («Chiudi l'anello»): l'altra meta', che rientra dal punto opposto della parete e riporta esattamente dove si
//   era, con lo stesso sguardo. Solo il giro doppio (720 gradi) riporta davvero a casa.
// - «Un passo indietro» ripercorre all'incontrario la stessa meta': esce dalla porta da cui si era entrati.
// - L'ingresso nel sito e' lo stesso mezzo anello all'incontrario, fatto dall'ipersfera intera (l'elica da π a 2π): chi
//   entra arriva dal proprio doppio.
// L'anello percorso resta disegnato nella luce, come quelli delle frasi: porta il fermo che si guardava uscendo, che gira
// due volte su se stesso lungo l'anello. La meta' percorsa e' piena, l'altra appena accennata finche' non la si percorre.
// Il doppio di chi sta vicino al centro e' lontanissimo (quello del centro all'infinito): oltre due raggi la strada di chi
// guarda si piega verso la stanza e si ferma entro 3,2 raggi; l'anello disegnato resta intero.
const D_ANELLO = 3.2, _yA = new THREE.Vector4(), _gV = new THREE.Vector3(), _gV2 = new THREE.Vector3();
function sullAnello(an, th, out) {                                        // il punto dell'anello all'angolo th (carta, senza IM)
  const c = Math.cos(th), s = Math.sin(th) * an.s, Y = an.Y, J = an.J;
  return out.set(c * Y.x + s * J.x, c * Y.y + s * J.y, c * Y.z + s * J.z, c * Y.w + s * J.w);
}
function cartaAnello(an, th, out) {                                       // ... nella scena: la strada di chi guarda
  sullAnello(an, th, _yA); const d = Math.max(1 - _yA.w, 1e-6);
  out.set(_yA.x / d, _yA.y / d, _yA.z / d);
  const l = out.length(); if (l > 2) out.multiplyScalar((2 + (D_ANELLO - 2) * Math.tanh((l - 2) / (D_ANELLO - 2))) / l);
  return out.multiplyScalar(SR).add(SCw);
}
function guardaDolce(p, dir, q) {                                         // guarda verso dir, mai a piombo (il sopra resta sopra)
  const l = dir.length(); if (l < 1e-6) return q;
  _gV.copy(dir).multiplyScalar(1 / l); const lim = 0.82, h = Math.hypot(_gV.x, _gV.z);
  if (Math.abs(_gV.y) > lim) {
    const k = Math.sqrt(1 - lim * lim);
    if (h < 1e-6) _gV.set(0, Math.sign(_gV.y) * lim, k); else _gV.set(_gV.x * k / h, Math.sign(_gV.y) * lim, _gV.z * k / h);
  }
  return guardaVerso(p, _gV2.copy(p).add(_gV), q);
}
function nuovoAnello() {
  const Y = suS3(camera.position, new THREE.Vector4()), J = new THREE.Vector4(Y.z, Y.w, -Y.x, -Y.y);
  const an = { Y, J, s: 1, thW: Math.PI / 2, qIn: camera.quaternion.clone(), P0: camera.position.clone(), F: cellaDi(nRel) };
  // dei due versi, quello che passa la parete davanti a chi guarda (e che parte verso dove guarda)
  const f = versoDi(camera.quaternion, new THREE.Vector3()), P = camera.position, p1 = new THREE.Vector3(), p2 = new THREE.Vector3();
  let meglio = -Infinity;
  for (const s of [1, -1]) {
    const prova = { Y, J, s }, thW = Math.atan2(-Y.w, s * J.w);         // w(θ) = cos θ Yw + s sin θ Jw = 0, con θ in (0, π)
    cartaAnello(prova, thW, p1).sub(P); cartaAnello(prova, 0.3, p2).sub(P);
    const punti = 0.6 * p1.normalize().dot(f) + 0.4 * p2.normalize().dot(f);
    if (punti > meglio) { meglio = punti; an.s = s; an.thW = thW; }
  }
  return an;
}
// il disegno: un anello come quelli delle frasi, col fermo dell'uscita; uArco dice fin dove lo si e' percorso
const FS_MIO = FS_ANELLO.replace('uniform float uR, uLontano, uDens;', 'uniform float uR, uLontano, uDens, uArco, uSegno;')
  .replace('* uDens;', '* uDens * mix(0.22, 1.0, 1.0 - smoothstep(uArco - 0.006, uArco + 0.006, uSegno > 0.0 ? vUv.x : 1.0 - vUv.x));');
const U_ANELLO = { uW: { value: 0.055 }, uTau: { value: 1e9 }, uDens: { value: 0 }, uArco: { value: 0 }, uSegno: { value: 1 } };
const gMio = nastro(1400), mQ = new THREE.InstancedBufferAttribute(new Float32Array(4), 4), mF = new THREE.InstancedBufferAttribute(new Float32Array(1), 1),
  mT = new THREE.InstancedBufferAttribute(new Float32Array(1), 1);
gMio.setAttribute('aQ', mQ); gMio.setAttribute('aF', mF); gMio.setAttribute('aT', mT); gMio.instanceCount = 1;
const MIO = new THREE.Mesh(gMio, mio(new THREE.ShaderMaterial({ uniforms: { ...U, ...U_ATL, ...U_ANELLO }, vertexShader: VS_ANELLO, fragmentShader: FS_MIO,
  side: THREE.DoubleSide, ...MOLT })));
MIO.frustumCulled = false; MIO.renderOrder = 5; MIO.visible = false; SL.add(MIO);
function mostraAnello(an) {
  const Y = an.Y; mQ.array.set([Y.x, Y.z, Y.y, Y.w]); mQ.needsUpdate = true;   // carta -> relazione (lo stesso scambio di aY)
  mF.array[0] = an.F; mF.needsUpdate = true; U_ANELLO.uSegno.value = an.s;
}
function esci() {
  if (st4.modo !== 'dentro') return;
  st4.P0.copy(camera.position); qIn.copy(camera.quaternion);
  const an = st4.anello = nuovoAnello(); mostraAnello(an); U_ANELLO.uArco.value = 0;
  // la veduta d'arrivo: dalla parte del doppio, abbastanza lontano da vedere la stanza intera
  const A = cartaAnello(an, Math.PI, new THREE.Vector3()), r = A.sub(MIRA), l = Math.max(r.length(), 1e-6);
  const az = Math.atan2(r.x, r.z), el = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(r.y / l, -1, 1)), -0.35, 0.75), dist = THREE.MathUtils.clamp(l + 0.9 * SR, 2.4 * SR, 3.6 * SR);
  st4.H = MIRA.clone().add(_c.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist));
  st4.modo = 'passa'; st4.t0 = performance.now(); st4.dur = 7000; st4.pu = 0; st4.dir = 1; camP.copy(camera.position); camQ.copy(camera.quaternion);
  tasti(); attivaModi();
}
const TH_A = 0.05, TH_B = 0.8;                                           // l'anello si percorre fra queste frazioni del passo
function passoPassa(ora, dt) {
  // il passaggio avanza col tempo; a ritroso («un passo indietro») torna dal punto raggiunto, piu' svelto
  st4.pu = THREE.MathUtils.clamp(st4.pu + st4.dir * (st4.dir < 0 ? 1.8 : 1) * dt * 1000 / st4.dur, 0, 1);
  const u = st4.pu, an = st4.anello;
  if (st4.dir < 0 && u <= 0) {
    camP.copy(st4.P0); camQ.copy(qIn); O.guarda(st4.P0, _c.copy(st4.P0).add(versoDi(qIn, _b)));
    st4.modo = 'dentro'; st4.tappa = 'scopri'; st4.dopoPassa = null; daConsegnare(); tasti(); attivaModi(); return;
  }
  // 1: lo sguardo si porta avanti, lungo l'anello; 2: mezzo anello, attraverso la parete; 3: dal doppio alla veduta
  const th = Math.PI * profilo((u - TH_A) / (TH_B - TH_A), 0.3), c = liscio((u - 0.72) / 0.28);
  cartaAnello(an, th, _a); camP.copy(_a); if (c > 0) camP.lerp(st4.H, c);
  cartaAnello(an, th + 0.5, _b); guardaDolce(camP, _b.sub(camP), _q1); _q2.copy(qIn).slerp(_q1, liscio(u / 0.12));
  guardaVerso(camP, MIRA, qOut); camQ.copy(_q2).slerp(qOut, liscio((th - an.thW - 0.1) / 1.2));   // passata la parete, ci si volta
  U_ANELLO.uArco.value = th / (2 * Math.PI);
  if (u >= 1 && st4.dir > 0) {
    const r = _d.copy(camP).sub(MIRA), o = st4.orb; o.dist = r.length(); o.az = Math.atan2(r.x, r.z); o.el = Math.asin(r.y / o.dist); o.vaz = o.vel = o.vd = 0;
    st4.pila.push({ tipo: 'esci', P0: st4.P0.clone(), qIn: qIn.clone(), anello: an, H: st4.H.clone(), orb: { az: o.az, el: o.el, dist: o.dist } });
    st4.modo = 'fuori'; st4.inattivo = 0; st4.inMano = false; st4.tappa = 'rovescia'; tasti(); attivaModi();
  }
}
function passoFuori(dt) {
  const o = st4.orb, lv = nav.leva, t = nav.tasti, k = 1 - Math.exp(-dt / 0.35);
  if (st4.ritorno) {                                                     // a ritroso: si torna dove si era usciti, girando attorno
    const r = st4.ritorno, g = 1 - Math.exp(-dt / 0.3);
    const da = angolo(r.az - o.az), de = r.el - o.el, dd = Math.log(r.dist / o.dist);
    o.az += da * g; o.el += de * g; o.dist *= Math.exp(dd * g); o.vaz = o.vel = o.vd = 0; st4.inattivo = 0;
    if (Math.abs(da) < 0.004 && Math.abs(de) < 0.004 && Math.abs(dd) < 0.004) { o.az = r.az; o.el = r.el; o.dist = r.dist; st4.ritorno = null; r.poi(); }
  } else {
    const tx = (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0) + lv.x;
    const ty = (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0) - (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0) + lv.y;
    // fuori la barra verticale (e R, F, pagina su e giu') ruota l'ipersfera nella quarta dimensione: l'altezza e' E e Q
    const tz = (t.has('KeyE') ? 1 : 0) - (t.has('KeyQ') ? 1 : 0);
    const comandi = Math.abs(tx) + Math.abs(ty) + Math.abs(tz) + Math.abs(nav.quota) > 0.02;
    st4.inattivo = comandi || trascina.attivo ? 0 : st4.inattivo + dt;
    // fermi: la stanza gira piano davanti. Ma solo finche' chi guarda non ha preso in mano la veduta: dopo un «Fermati qui»
    // o un primo gesto la veduta resta dove l'ha lasciata (246: «potermi fermare dove voglio»)
    if (comandi || trascina.attivo) st4.inMano = true;
    const auto = st4.inMano ? 0 : 0.045 * liscio((st4.inattivo - 3) / 3);
    // 18/12, all'alba («permettere movimenti in diagonale e inclinazioni»): la ghiera (e le frecce) gira attorno in ogni
    // direzione, di lato e in alto e in basso, anche insieme; avvicinarsi e allontanarsi e' la rotella, due dita, E e Q
    o.vaz += ((-tx * 0.9 + auto) - o.vaz) * k; o.vel += (ty * 0.6 - o.vel) * k; o.vd += (-tz * 0.55 - o.vd) * k;
    o.az += o.vaz * dt; o.el = THREE.MathUtils.clamp(o.el + o.vel * dt, -1.45, 1.45); o.dist = THREE.MathUtils.clamp(o.dist * Math.exp(o.vd * dt), 1.65 * SR, 9 * SR);
  }
  camP.set(Math.sin(o.az) * Math.cos(o.el), Math.sin(o.el), Math.cos(o.az) * Math.cos(o.el)).multiplyScalar(o.dist).add(MIRA);
  // girando ci si inclina verso l'interno della curva, come in volo (al piu' 10 gradi)
  o.rollo = (o.rollo || 0) + (-0.18 * THREE.MathUtils.clamp(o.vaz, -1, 1) - (o.rollo || 0)) * (1 - Math.exp(-dt / 0.3));
  guardaVerso(camP, MIRA, _q1); if (Math.abs(o.rollo) > 1e-4) _q1.multiply(_q2.setFromAxisAngle(_d.set(0, 0, 1), o.rollo));
  camQ.slerp(_q1, 1 - Math.exp(-dt / 0.12));
}
// ------------------------------------------------------------------ volare dentro: virate e inclinazioni
// 18/12, all'alba, l'autore: «la navigazione nella sfera e nell'iper dovrebbe essere molto migliore. permettere movimenti
// in diagonale e inclinazioni». Dentro, la ghiera di app.js andava avanti e di lato, sempre in piano. Ora avanti e
// indietro come prima, ma di lato fa virare, e virando ci si piega verso l'interno della curva come in volo; salendo e
// scendendo con la barra lo sguardo si alza e si abbassa appena. Spinta in diagonale, la ghiera fa curvare il volo.
// Lo sguardo si porta dove si va: chi segue il film, virando, lo lascia per qualche secondo (come trascinando fuori).
// app.js resta com'e': la ghiera scrive nav.leva.x, e dentro app.js ora vi legge zero (niente piu' passo di lato:
// lo fanno ancora A e D); la virata la fa questo file, dopo il volo di app.js e prima del disegno
const LEVA = { x: 0 };
{
  const L = nav.leva; LEVA.x = L.x || 0;
  Object.defineProperty(L, 'x', { configurable: true, enumerable: true, get() { return st4.modo === 'dentro' ? 0 : LEVA.x; }, set(v) { LEVA.x = v; } });
}
const VOLO = { rollo: 0, becco: 0, sosp: false, tLibero: 0 };
document.getElementById('segui')?.addEventListener('click', () => { if (VOLO.sosp) { VOLO.sosp = false; nav.segui = true; } }, true);
function viraDentro(dt) {
  if (dt <= 0) return;
  const x = THREE.MathUtils.clamp(LEVA.x, -1.5, 1.5), vira = Math.abs(x) > 0.02 && !nav.volo && !nav.giro, ora = performance.now();
  if (vira) {
    nav.yawT -= x * 1.2 * dt;
    if (nav.segui && !VOLO.sosp) { VOLO.sosp = true; nav.segui = false; }
    VOLO.tLibero = ora + 3500;
  } else if (VOLO.sosp && ora > VOLO.tLibero) {
    VOLO.sosp = false; const b = document.getElementById('segui'); if (b && b.classList.contains('attivo')) nav.segui = true;
  }
  const rT = vira ? -0.19 * THREE.MathUtils.clamp(x, -1, 1) : 0, bT = 0.07 * THREE.MathUtils.clamp(nav.quota, -1, 1);
  const k = 1 - Math.exp(-dt / 0.35); VOLO.rollo += (rT - VOLO.rollo) * k; VOLO.becco += (bT - VOLO.becco) * k;
  if (Math.abs(VOLO.rollo) > 1e-4 || Math.abs(VOLO.becco) > 1e-4) { camera.rotation.z += VOLO.rollo; camera.rotation.x += VOLO.becco; camera.updateMatrixWorld(); }
}
// rientrati nella stanza la camera torna al sito, che riprende a seguire il film: per un secondo il punto e lo sguardo
// d'arrivo si portano dolcemente su quelli del sito, invece di saltarvi (misurato il 18/12: lo sguardo partiva a 2 rad/s)
function consegna(dt) {
  const c = st4.consegna; if (!c) return;
  c.t += dt; const k = liscio(c.t / 1.1);
  camera.position.lerpVectors(c.P, camera.position, k); _qC.copy(camera.quaternion); camera.quaternion.copy(c.Q).slerp(_qC, k); camera.updateMatrixWorld();
  if (k >= 1) st4.consegna = null;
}
const daConsegnare = () => { st4.consegna = { t: 0, P: camP.clone(), Q: camQ.clone() }; }, _qC = new THREE.Quaternion();
function rientra() {                                                    // «Chiudi l'anello»: l'altra meta', fino a dove si era
  if (st4.modo !== 'fuori' || st4.ritorno || !st4.anello) return;
  if (st4.quarta) { st4.quarta.fine = true; st4.dopo = rientra; tasti(); return; }
  if (st4.hopf) { fermaElica(0); st4.hopf.dopo = rientra; tasti(); return; }
  chiudiScheda();
  st4.tappaPrima = st4.tappa; st4.orbPrima = { az: st4.orb.az, el: st4.orb.el, dist: st4.orb.dist };
  st4.R0 = camP.clone(); st4.Rq = camQ.clone();
  st4.modo = 'torna'; st4.tu = 0; st4.tdir = 1; st4.dur = durataChiudi(st4.anello, st4.R0);
  tasti();
}
function durataChiudi(an, R0) { return 6500 + 700 * Math.min(cartaAnello(an, Math.PI, _c).distanceTo(R0) / SR, 3); }
function passoTorna(dt) {
  st4.tu = THREE.MathUtils.clamp(st4.tu + st4.tdir * (st4.tdir < 0 ? 1.6 : 1) * dt * 1000 / st4.dur, 0, 1);
  const u = st4.tu, an = st4.anello;
  // dalla veduta si torna al doppio (la distanza da colmare si spegne entro un quarto del passo), poi l'altra meta'
  // dell'anello: attraverso il punto opposto della parete, fino al punto e allo sguardo da cui si era usciti
  const th = Math.PI * (1 + profilo((u - 0.1) / 0.82, 0.3)), g = 1 - liscio(u / 0.26);
  const off = _d.copy(st4.R0).sub(cartaAnello(an, Math.PI, _c)).multiplyScalar(g);
  cartaAnello(an, th, _a); camP.copy(_a).add(off);
  cartaAnello(an, th + 0.5, _b).add(off); guardaDolce(camP, _b.sub(camP), _q1);
  camQ.copy(st4.Rq).slerp(_q1, liscio(u / 0.22)).slerp(an.qIn, liscio((u - 0.78) / 0.22));
  U_ANELLO.uArco.value = th / (2 * Math.PI);
  if (u >= 1 && st4.tdir > 0) {
    camP.copy(an.P0); camQ.copy(an.qIn); O.guarda(an.P0, _c.copy(an.P0).add(versoDi(an.qIn, _b)));
    st4.pila.push({ tipo: 'torna', R0: st4.R0.clone(), Rq: st4.Rq.clone(), anello: an, orb: { ...st4.orbPrima }, tappa: st4.tappaPrima });
    st4.modo = 'dentro'; st4.tappa = 'scopri'; daConsegnare(); tasti(); attivaModi();
  } else if (u <= 0 && st4.tdir < 0) {                                   // a ritroso: di nuovo fuori, dove si era
    camP.copy(st4.R0); camQ.copy(st4.Rq); Object.assign(st4.orb, st4.orbPrima, { vaz: 0, vel: 0, vd: 0 });
    st4.modo = 'fuori'; st4.inattivo = 0; st4.tappa = st4.tappaPrima || 'rovescia'; tasti(); attivaModi();
  }
}
// dalla stanza, prima di ripercorrere un passo a ritroso, ci si porta (planando) dove quel passo era finito
function pianaVerso(P, Q, poi) {
  camP.copy(camera.position); camQ.copy(camera.quaternion);
  st4.plana = { P0: camP.clone(), Q0: camQ.clone(), P1: P.clone(), Q1: Q.clone(), t: 0, dur: Math.min(1.6, 0.55 + camP.distanceTo(P) / (0.5 * SR)), poi };
  st4.modo = 'plana'; tasti(); attivaModi();
}
function passoPlana(dt) {
  const p = st4.plana; p.t += dt; const u = liscio(p.t / p.dur);
  camP.copy(p.P0).lerp(p.P1, u); camQ.copy(p.Q0).slerp(p.Q1, u);
  if (p.t >= p.dur) { st4.plana = null; p.poi(); }
}
// la quarta dimensione: tutta l'ipersfera ruota in un piano che contiene la direzione della quarta coordinata (come la
// GIF di Wikimedia). La stanza si gonfia, la parete diventa un piano, poi la stanza avvolge il fuori; un giro e torna.
// 18/12 sera (l'autore: «a livello di navigazione, tasti compresi, l'ipersfera non è sfruttata»): la rotazione si fa
// anche a mano, nei due versi, con la barra verticale (o R e F, pagina su e giu'); dove la si lascia, resta. Il tasto
// grande la compie, «indietro» la riporta a zero. Un giro intero, a mano o col tasto, e' il passo compiuto.
const _r4 = new THREE.Vector4(), _G = new THREE.Matrix4();
function quarta() {
  if (st4.modo !== 'fuori' || st4.quarta || st4.hopf || st4.ritorno) return;
  chiudiScheda();
  const r = _a.set(1, 0, 0).applyQuaternion(camQ);
  st4.quarta = { asse: new THREE.Vector4(r.x, r.y, r.z, 0), phi: 0, v: 0, fine: false, dir: 1, segno: 1, mano: 0 }; tasti();
}
function quartaAMano(dt) {
  if (st4.modo !== 'fuori' || st4.hopf || st4.ritorno) return;
  const t = nav.tasti, m = (t.has('KeyR') || t.has('PageUp') ? 1 : 0) - (t.has('KeyF') || t.has('PageDown') ? 1 : 0) + nav.quota;
  let q = st4.quarta;
  if (Math.abs(m) <= 0.02) { if (q && q.mano) q.mano = Math.max(0, q.mano - dt); return; }
  if (q && q.fine) return;
  if (!q) { chiudiScheda(); const r = _a.set(1, 0, 0).applyQuaternion(camQ); q = st4.quarta = { asse: new THREE.Vector4(r.x, r.y, r.z, 0), phi: 0, v: 0, fine: false, dir: 0, segno: 1, mano: 0 }; }
  q.dir = 0; q.v = 0; q.mano = 0.4; st4.inattivo = 0;
  q.phi = THREE.MathUtils.clamp(q.phi + THREE.MathUtils.clamp(m, -1.5, 1.5) * 0.75 * dt, -2 * Math.PI, 2 * Math.PI);
}
function passoQuarta(dt) {
  const q = st4.quarta; if (!q) return;
  // il passo della rotazione di prima (l'autore: «mi piaceva l'animazione che avevi per i tre tasti precedenti»): costante
  const T = 2 * Math.PI, vmax = T / 24;
  let meta = null;
  if (q.fine) meta = Math.abs(q.phi) < Math.PI ? 0 : Math.sign(q.phi) * T;   // «rientra»: al capo piu' vicino
  else if (q.dir > 0) meta = q.segno * T; else if (q.dir < 0) meta = 0;
  if (meta !== null) {
    const resto = meta - q.phi, s = Math.sign(resto);
    if (q.fine) q.phi += THREE.MathUtils.clamp(resto * 1.4, -0.9, 0.9) * dt;
    else { q.v += (vmax - q.v) * (1 - Math.exp(-dt / 2.5)); q.phi += s * q.v * Math.min(1, Math.abs(resto) / 0.8 + 0.12) * dt; }
    if (Math.abs(meta - q.phi) < 0.004 || Math.sign(meta - q.phi) !== s) { finisciQuarta(meta); return; }
  } else if (Math.abs(q.phi) >= T - 1e-4) { finisciQuarta(Math.sign(q.phi) * T); return; }
  else if (Math.abs(q.phi) < 0.01 && !q.mano) { finisciQuarta(0); return; }
  piano(q.asse, EW4, q.phi, IM);
}
function finisciQuarta(meta) {
  const q = st4.quarta; st4.quarta = null; IM.identity();
  if (meta !== 0) { st4.tappa = 'attraversa'; st4.pila.push({ tipo: 'quarta', asse: q.asse.clone(), segno: Math.sign(meta) }); }
  else if (q.disfatto) st4.tappa = 'rovescia';
  tasti();
  if (st4.dopo) { const f = st4.dopo; st4.dopo = null; f(); }
}
// attraversare l'ipersfera, con l'ottica vera: il «cammina» di prima, che l'autore ha chiesto di riprendere («si capiva
// il tutto»). Chi guarda si porta al centro della carta (il mondo ruota per tenerlo dove era) e va dritto dove guarda
// (fuori si guarda la stanza), lungo un cerchio massimo: la parete gli viene incontro e passa per l'occhio (orizzonte),
// la stanza e la struttura, la parete opposta, la luce, il punto piu' vicino al «solo», di nuovo la luce dalla parte
// da cui era partito; e la stanza lo ritrova. Rientra (dalla parte opposta a quella da cui ne era uscito camminando) e
// si ferma dentro, a meta' raggio, rivolto alla struttura. 18/12 sera: lungo lo stesso cerchio si va anche a mano, avanti
// e indietro (frecce, W e S, la ghiera, la rotella), e lasciati i comandi ci si ferma dove si e'; destra e sinistra
// girano la testa. «Indietro» ripercorre il cammino fino alla veduta da cui si era partiti, anche dopo l'arrivo.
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
  // dalla veduta, o (18/12 mattina) da fermi nella luce: dritti da li', lungo lo sguardo, fino a rientrare
  const ol = st4.modo === 'occhi' && st4.occhi && st4.occhi.tipo === 'segui' && st4.occhi.fase === 'fermo' ? st4.occhi : null;
  if (!ol && (st4.modo !== 'fuori' || st4.quarta || st4.hopf || st4.ritorno)) return;
  chiudiScheda();
  if (ol) { camP.copy(SCw); camQ.copy(ol.qBase); }
  suS3(camP, _E); let al = centratore(_E, _B);
  if (ol) { _E.copy(C0); _B.set(0, 0, 1, 0); al = 0; }
  const f = versoDi(camQ, _a), f4 = new THREE.Vector4(f.x, f.y, f.z, 0);  // dritti dove si guarda, come prima
  // lungo il cammino la quota dell'occhio e' w(phi) = E.w cos phi + F.w sin phi = A cos(phi - alfa), con F la direzione
  // del passo nel mondo. Si arriva dove w scende a W_ARRIVO: al primo passaggio nella stanza (entrando o uscendo dalla
  // meta' interna), e davvero al primo rientro dopo il punto piu' vicino al «solo» (w massima). Le quote sono quelle vere,
  // della carta di partenza: dalla veduta coincidono con quelle della carta, da fermi nella luce no (IM non e' l'identita')
  piano(_E, _B, al, _G); const F = f4.clone().applyMatrix4(_Mt.copy(_G).transpose());
  _Mt.copy(IM).transpose(); const Ew = _f4.copy(_E).applyMatrix4(_Mt).w, Fw = _f4.copy(F).applyMatrix4(_Mt).w;
  const A = Math.hypot(Ew, Fw); if (A < 0.15) return;                    // uno sguardo che rasenta la parete per sempre
  const alfa = Math.atan2(Fw, Ew), x = Math.acos(THREE.MathUtils.clamp(W_ARRIVO / A, -1, 1));
  const pA = alfa + x, pB = alfa + 2 * Math.PI - x, fine = alfa > 0 ? pA : pA + 2 * Math.PI;
  const centro = al < 1e-4;
  st4.occhi = { tipo: 'cammino', E: _E.clone(), B: _B.clone(), al, IM0: IM.clone(), f4, fase: centro ? 'cammina' : 'avvio', t: centro ? 2.2 : 0, phi: 0, vel: 0, tv: 0, fine, k: 1, svelto: false,
    tappe: alfa > 0 ? [fine] : [pA, pB, fine], s: centro ? 1 : 0, dir: 1, P0: camP.clone(), Q0: camQ.clone(), anello: st4.anello, libero: ol };
  st4.modo = 'occhi'; tasti(); attivaModi();
}
function affretta() {                                                    // «rientra» nel cammino: al primo arrivo davanti, svelti
  const o = st4.occhi; if (!o || o.tipo !== 'cammino' || o.svelto) return;
  o.svelto = true; o.dir = 1;
  if (o.fase !== 'arriva') o.fine = o.tappe.find((p) => p >= o.phi + 0.12) ?? o.fine;
}
function manoCammino(dt) {                                               // a mano: avanti e indietro, e la testa che gira
  const t = nav.tasti;
  const m = (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0) - (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0) + nav.leva.y + st4.rotella;
  st4.rotella *= Math.exp(-dt / 0.3); if (Math.abs(st4.rotella) < 0.01) st4.rotella = 0;
  const gx = (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0) + nav.leva.x;
  if (Math.abs(gx) > 0.02 && dt > 0) { _q1.setFromAxisAngle(SU, -THREE.MathUtils.clamp(gx, -1.5, 1.5) * 1.1 * dt); camQ.premultiply(_q1); if (st4.occhi) st4.occhi.liberoFino = performance.now() + 3500; }
  return Math.abs(m) > 0.02 ? THREE.MathUtils.clamp(m, -1.6, 1.6) : 0;
}
function passoAttraversa(dt) {
  const o = st4.occhi;
  if (o.tipo === 'segui') { passoSegui(dt); return; }
  const man = manoCammino(dt);
  if (man !== 0) { o.dir = 0; o.svelto = false; }
  o.k += ((o.svelto ? 3.2 : 1) - o.k) * (1 - Math.exp(-dt / 0.6));      // «rientra»: lo stesso cammino, piu' svelto
  const vT = man !== 0 ? man : o.dir * o.k;
  o.tv += (vT - o.tv) * (1 - Math.exp(-dt / 0.35));                     // il verso cambia senza strappi
  if (o.fase === 'avvio') {                                              // ci si porta al centro (lo sguardo resta libero)
    if (o.al < 1e-4) {                                                   // gia' al centro (partiti da fermi nella luce)
      if (o.tv < -0.02 || o.dir < 0) finisciCammino(false); else if (o.tv > 0.02) { o.fase = 'cammina'; o.t = 2.2; o.s = 1; o.vel = 0; }
      return;
    }
    o.t = THREE.MathUtils.clamp(o.t + o.tv * dt, 0, 2.2);
    const s = liscio(o.t / 2.2); o.s = s;
    piano(o.E, o.B, s * o.al, _G); IM.multiplyMatrices(_G, o.IM0);
    _y.copy(o.E).applyMatrix4(_G); const den = Math.max(1 - _y.w, 1e-4); camP.set(_y.x / den, _y.y / den, _y.z / den).multiplyScalar(SR).add(SCw);
    if (o.tv < -0.02) { if (!o.qR) { o.qR = camQ.clone(); o.sR = Math.max(s, 1e-3); } camQ.copy(o.qR).slerp(o.Q0, THREE.MathUtils.clamp(1 - s / o.sR, 0, 1)); }
    else if (o.tv > 0.02) o.qR = null;
    if (o.t >= 2.2 && o.tv > 0) { o.fase = 'cammina'; o.vel = 0; if (o.fermaPoi) { o.fermaPoi = false; daCammino(o); tasti(); attivaModi(); } }
    else if (o.t <= 0 && o.tv < 0) finisciCammino(false);
    return;
  }
  if (o.fase === 'cammina') {                                            // il passo di prima: parte piano, va costante, si posa piano
    // revisione 18/12: superata la struttura, fino alla parete opposta davanti non c'e' che il buio (misurati, a film
    // fermo sul secondo 30, 104 quadri sotto 10/255: piu' di quattro secondi). In quel tratto, e solo andando avanti
    // da soli, il passo si allunga: nel buio non c'e' nulla su cui misurarlo
    const nelBuio = man === 0 && o.dir > 0 && saleSoglia ? liscio((wSoglia + 0.97) / 0.2) * (1 - liscio((wSoglia + 0.14) / 0.12)) : 0;
    o.vel += (o.tv * V_CAMMINO * (1 + 1.3 * nelBuio) - o.vel) * (1 - Math.exp(-dt / (nelBuio > 0.05 ? 0.45 : 0.8)));
    const prof = o.vel >= 0 ? Math.min(1, (o.fine - o.phi) / 0.35 + 0.25) : Math.min(1, o.phi / 0.35 + 0.25);
    o.phi = THREE.MathUtils.clamp(o.phi + o.vel * prof * dt, 0, o.fine); o.s = 1;
    piano(o.E, o.B, o.al, _G); IM.multiplyMatrices(_G, o.IM0);
    if (o.phi > 0) { piano(o.f4, EW4, -o.phi, _W); IM.premultiply(_W); }
    _y.copy(o.E).applyMatrix4(_G); const den = Math.max(1 - _y.w, 1e-4); camP.set(_y.x / den, _y.y / den, _y.z / den).multiplyScalar(SR).add(SCw);
    if (o.phi >= o.fine - 1e-4 && o.vel > 0) arriva(o);
    else if (o.phi <= 1e-4 && o.vel < 0 && o.tv < 0) { o.fase = 'avvio'; o.t = 2.2; o.qR = null; }
    return;
  }
  // la stanza torna alla sua carta: l'occhio va dal centro al punto vero, dentro, dalla parte opposta; lo sguardo si
  // posa sulla struttura. A ritroso, lo stesso all'incontrario, e di nuovo nel cammino
  o.t = THREE.MathUtils.clamp(o.t + o.tv * dt, 0, 2.8);
  const v = liscio(o.t / 2.8); o.s = 1 - v;
  piano(o.E2, o.B2, (1 - v) * o.al2, _G2); IM.copy(_G2);
  _y.copy(o.E2).applyMatrix4(_G2); const den = Math.max(1 - _y.w, 1e-4); camP.set(_y.x / den, _y.y / den, _y.z / den).multiplyScalar(SR).add(SCw);
  camQ.copy(o.qA).slerp(o.qFin, v);
  if (o.t >= 2.8 && o.tv > 0) finisciCammino(true);
  else if (o.t <= 0 && o.tv < 0) {
    o.fase = 'cammina'; o.phi = o.fine; o.vel = -0.02;
    piano(o.E, o.B, o.al, _G); IM.multiplyMatrices(_G, o.IM0); piano(o.f4, EW4, -o.phi, _W); IM.premultiply(_W);
    camQ.premultiply(_qm.copy(o.qm).invert());
  }
}
function arriva(o) {
  // arrivati: dove si e' davvero (nel mondo) e il piano che di li' riporta alla carta della stanza. Le due rotazioni
  // stanno nello stesso piano e coincidono; l'eventuale scarto numerico e' un giro attorno all'occhio, compensato
  // sulla camera (niente salto), e ricordato per il ritorno
  o.E2 = C0.clone().applyMatrix4(_Mt.copy(IM).transpose()); o.B2 = new THREE.Vector4(); o.al2 = centratore(o.E2, o.B2);
  piano(o.E2, o.B2, o.al2, _G2); _R4.multiplyMatrices(_G2, _Mt.copy(IM).transpose());
  const r = _R4.elements; _Mt.set(r[0], r[4], r[8], 0, r[1], r[5], r[9], 0, r[2], r[6], r[10], 0, 0, 0, 0, 1);
  _qm.setFromRotationMatrix(_Mt); o.qm = _qm.clone(); camQ.premultiply(_qm); IM.copy(_G2);
  const den2 = Math.max(1 - o.E2.w, 1e-4); o.Pfin = new THREE.Vector3(o.E2.x / den2, o.E2.y / den2, o.E2.z / den2).multiplyScalar(SR).add(SCw);
  o.qA = camQ.clone(); o.qFin = guardaVerso(o.Pfin, CENTRO, new THREE.Quaternion());
  o.fase = 'arriva'; o.t = 0;
}
function finisciCammino(avanti) {
  const o = st4.occhi; st4.occhi = null;
  if (avanti) {                                                          // dentro, dalla parte opposta; il cammino resta in pila
    IM.identity(); camP.copy(o.Pfin); camQ.copy(o.qFin);
    O.guarda(o.Pfin, o.resta ? _c.copy(o.Pfin).add(versoDi(o.qFin, _b)) : CENTRO); st4.modo = 'dentro'; st4.tappa = 'scopri'; daConsegnare();
    o.svelto = false; o.k = 1; o.qR = null; st4.pila.push({ tipo: 'cammino', o });
  } else if (o.libero) {                                                 // partiti da fermi nella luce: di nuovo li', fermi
    const l = o.libero; IM.copy(o.IM0); camP.copy(SCw); camQ.copy(o.Q0); st4.occhi = l; entraFermo(l); st4.modo = 'occhi';
  } else {                                                               // a ritroso, fino alla veduta da cui si era partiti
    IM.copy(o.IM0); camP.copy(o.P0); camQ.copy(o.Q0); st4.modo = 'fuori'; st4.inattivo = 0; st4.tappa = 'attraversa';
    if (o.anello) { st4.anello = o.anello; mostraAnello(o.anello); U_ANELLO.uArco.value = 0.5; }
  }
  tasti(); attivaModi();
}

// ------------------------------------------------------------------ segui il film nell'ipersfera
// Fuori, il tasto dell'occhio («segui il film») porta chi guarda dentro l'ipersfera, con l'ottica vera, nel punto in cui
// sta la relazione fra le due bobine, fotogramma per fotogramma, un poco dietro il presente: davanti a se' ha il fermo di
// adesso e il tratto di filo appena percorso. Quando la relazione passa la parete, la passa anche lui (su «solo.», su «mi
// hai ridotto», su «a un tu»); a un taglio del film la relazione salta, e lui la raggiunge volando. Lo stesso tasto, o
// «indietro», lo riporta per la stessa via alla veduta da cui era partito.
const RESTA = 0.35;                                                      // radianti di S3 fra chi guarda e il presente
const _Pp = new THREE.Vector4(), _Pq = new THREE.Vector4(), _Pt = new THREE.Vector4(), _Pv = new THREE.Vector4(), _Rp = new THREE.Matrix4();
function puntoRel(n, out) { qRel(n, _q); return out.set(_q[0], _q[2], _q[1], _q[3]); }   // relazione -> carta (aY)
const _cl = (x) => Math.min(1, Math.max(-1, x));
function dietroIlPresente(out) {
  puntoRel(nRel, _Pp); _Pq.copy(_Pp); out.copy(_Pp);
  for (let k = 1; k <= 160; k++) {
    puntoRel(nRel - k, out);
    if (Math.acos(_cl(out.dot(_Pq))) > 0.3) { out.copy(_Pq); break; }    // un taglio: ci si ferma prima dello strappo
    if (Math.acos(_cl(out.dot(_Pp))) >= RESTA) break;
    _Pq.copy(out);
  }
  return out;
}
function muoviOsservatore(Eo, T, passo) {                                // Eo avanza verso T lungo il cerchio massimo
  const c = _cl(Eo.dot(T)), d = Math.acos(c);
  if (d < 1e-7 || passo <= 0) return d;
  const p = Math.min(passo, d);
  _Pv.copy(T).addScaledVector(Eo, -c); const l = _Pv.length(); if (l < 1e-9) return d; _Pv.multiplyScalar(1 / l);
  piano(Eo, _Pv, -p, _Rp); IM.multiply(_Rp);                             // il mondo ruota: chi guarda resta al centro
  Eo.multiplyScalar(Math.cos(p)).addScaledVector(_Pv, Math.sin(p));
  return d - p;
}
const _col = [0, 1, 2, 3].map(() => new THREE.Vector4());
function ortonormalizza(M) {                                             // contro la deriva numerica dei prodotti
  const e = M.elements;
  for (let j = 0; j < 4; j++) _col[j].set(e[j * 4], e[j * 4 + 1], e[j * 4 + 2], e[j * 4 + 3]);
  for (let j = 0; j < 4; j++) { for (let i = 0; i < j; i++) _col[j].addScaledVector(_col[i], -_col[j].dot(_col[i])); _col[j].normalize(); }
  for (let j = 0; j < 4; j++) { e[j * 4] = _col[j].x; e[j * 4 + 1] = _col[j].y; e[j * 4 + 2] = _col[j].z; e[j * 4 + 3] = _col[j].w; }
}
function volgiA(x, y, z, dt, tau, su) {                                  // dal centro della carta, lo sguardo verso (x, y, z)
  const l = Math.hypot(x, y, z); if (l < 0.02) return;
  _c.set(x / l, y / l, z / l);
  if (su) { if (Math.abs(_c.dot(su)) > 0.985) return; _m4.lookAt(SCw, _d.copy(SCw).add(_c), su); _q2.setFromRotationMatrix(_m4); }   // il sopra del viaggio
  else { if (Math.abs(_c.y) > 0.985) return; guardaVerso(SCw, _d.copy(SCw).add(_c), _q2); }
  camQ.slerp(_q2, 1 - Math.exp(-dt / tau));
}
function seguiFilm(via = null) {                                        // via: uno dei quattro viaggi (null: il film)
  if (st4.modo !== 'fuori' || st4.quarta || st4.hopf || st4.ritorno) return;
  chiudiScheda();
  suS3(camP, _E); const al = centratore(_E, _B);
  const Eo = _E.clone().applyMatrix4(_Mt.copy(IM).transpose());
  st4.occhi = { tipo: 'segui', via, fase: 'avvio', t: 0, s: 0, E: _E.clone(), B: _B.clone(), al, IM0: IM.clone(), P0: camP.clone(), Q0: camQ.clone(),
    Eo, Eo0: Eo.clone(), vang: 0, quadri: 0, liberoFino: 0 };
  if (via) via.inizia(st4.occhi);
  st4.modo = 'occhi'; tasti(); attivaModi();
}
// 251.2, l'autore: «per navigare nell'iper devo sempre muovermi lungo il mio anello? … ho ancora la sensazione che la
// navigazione nell'iper non sia ancora davvero libera». Lo era a meta': dalla veduta la ghiera e le frecce giravano
// attorno alla stanza, e si volava liberi solo dopo aver fermato un viaggio. Ora la ghiera e le frecce fanno volare da
// subito: chi guarda si porta al centro della carta (l'ottica vera, come all'avvio di un viaggio, ma senza voltarsi) e di
// li' vola dove vuole (voloLibero). Trascinando la scena si gira ancora attorno alla stanza, la rotella avvicina e
// allontana, la barra ruota nella quarta dimensione; «Un passo indietro» riporta alla veduta, il tasto grande va dritto
// fino a rientrare
const SPINTE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
function spinge() { const l = nav.leva; return Math.abs(LEVA.x) + Math.abs(l.y || 0) > 0.05 || SPINTE.some((k) => nav.tasti.has(k)); }
function voloDaVeduta() {
  if (st4.modo !== 'fuori' || st4.quarta || st4.hopf || st4.ritorno || scheda.classList.contains('aperta')) return;
  st4.verso = null; seguiFilm(null);
  const o = st4.occhi; if (st4.modo !== 'occhi' || !o) return;
  o.fermaPoi = true; o.liberoFino = Infinity; o.dritto = true; o.daVeduta = true;
  tasti(); attivaModi();
}
function sgancia(poi) {
  const o = st4.occhi; if (!o || o.tipo !== 'segui') return;
  if (poi) o.dopo = poi;
  if (o.fase === 'avvio') { o.fase = 'ritiro'; o.qR = camQ.clone(); o.sR = Math.max(o.s, 1e-3); }
  else if (o.fase === 'aggancio' || o.fase === 'cavalca' || o.fase === 'fermo') { o.fase = 'sgancio'; o.vang = Math.max(o.vang || 0, 0.25); o.dritto = false; }
  tasti(); attivaModi();
}
function riaggancia() {
  const o = st4.occhi; if (!o || o.tipo !== 'segui') return;
  if (o.fase === 'sgancio') o.fase = 'aggancio'; else if (o.fase === 'ritiro') { o.fase = 'avvio'; o.qR = null; }
  o.dopo = null; tasti(); attivaModi();
}
function passoSegui(dt) {
  const o = st4.occhi, ora = performance.now(), libero = ora < (o.liberoFino || 0);
  if (o.fase === 'avvio' || o.fase === 'ritiro') {
    const verso = o.fase === 'avvio' ? 1 : -1;
    o.t = THREE.MathUtils.clamp(o.t + verso * dt, 0, 1.6);
    const s = liscio(o.t / 1.6); o.s = s;
    piano(o.E, o.B, s * o.al, _G); IM.multiplyMatrices(_G, o.IM0);
    _y.copy(o.E).applyMatrix4(_G); const den = Math.max(1 - _y.w, 1e-4); camP.set(_y.x / den, _y.y / den, _y.z / den).multiplyScalar(SR).add(SCw);
    if (verso > 0) {
      if (!libero) { (o.via ? o.via.mira(o, _Pt) : dietroIlPresente(_Pt)).applyMatrix4(IM); const dd = Math.max(1 - _Pt.w, 1e-4); _a.set(_Pt.x / dd, _Pt.y / dd, _Pt.z / dd).multiplyScalar(SR).add(SCw).sub(camP); volgiA(_a.x, _a.y, _a.z, dt, 0.9); }
      if (o.t >= 1.6) { if (o.fermaPoi) entraFermo(o); else { o.fase = 'aggancio'; o.vang = 0; } }
    } else {
      camQ.copy(o.qR).slerp(o.Q0, THREE.MathUtils.clamp(1 - s / o.sR, 0, 1));
      if (o.t <= 0) {
        IM.copy(o.IM0); camP.copy(o.P0); camQ.copy(o.Q0); st4.occhi = null; st4.modo = 'fuori'; st4.inattivo = 0; tasti(); attivaModi();
        if (o.dopo) o.dopo();
      }
    }
    return;
  }
  o.s = 1; camP.copy(SCw);
  if (o.fase === 'fermo') { voloLibero(o, dt); return; }                 // fermi dove si e' voluto: si vola liberi
  if (o.fase === 'cavalca') {                                            // il presente si muove col film: lo si tiene a distanza
    const T = o.via ? o.via.bersaglio(o, _Pt, dt) : dietroIlPresente(_Pt), d = Math.acos(_cl(o.Eo.dot(T)));
    muoviOsservatore(o.Eo, T, Math.min(d * (1 - Math.exp(-dt / 0.28)) + 0.02 * dt, 2.6 * dt));
  } else {                                                               // l'aggancio e lo sgancio: un volo, che parte e si posa piano
    const T = o.fase === 'aggancio' ? (o.via ? o.via.bersaglio(o, _Pt, 0) : dietroIlPresente(_Pt)) : o.Eo0, d = Math.acos(_cl(o.Eo.dot(T)));
    o.vang += (Math.min(o.via && o.fase === 'aggancio' ? o.via.vmax : 1.5, 0.4 + d) - o.vang) * (1 - Math.exp(-dt / 0.6));
    const resto = muoviOsservatore(o.Eo, T, o.vang * Math.min(1, d / 0.5 + 0.08) * dt);
    if (resto < 0.003) {
      if (o.fase === 'aggancio') o.fase = 'cavalca';
      else {                                                             // tornati: il mondo torna alla carta della veduta
        muoviOsservatore(o.Eo, T, resto + 1e-6);
        piano(o.E, o.B, o.al, _G); _G.multiply(o.IM0);
        _R4.multiplyMatrices(_G, _Mt.copy(IM).transpose()); const r = _R4.elements;
        _Mt.set(r[0], r[4], r[8], 0, r[1], r[5], r[9], 0, r[2], r[6], r[10], 0, 0, 0, 0, 1); _qm.setFromRotationMatrix(_Mt); camQ.premultiply(_qm);
        IM.copy(_G); o.fase = 'ritiro'; o.t = 1.6; o.qR = camQ.clone(); o.sR = 1; tasti(); attivaModi(); return;
      }
    }
  }
  if (++o.quadri % 90 === 0) ortonormalizza(IM);
  // lo sguardo: al fermo di adesso (o, sganciandosi, al punto da cui si era partiti); trascinando si guarda altrove
  if (!libero) {
    if (o.fase === 'sgancio') _Pt.copy(o.Eo0).applyMatrix4(IM); else (o.via ? o.via.mira(o, _Pt) : puntoRel(nRel, _Pt)).applyMatrix4(IM);
    const su = o.via && o.fase !== 'sgancio' ? suCarta4(o.via.su(o, _suO), _suV) : null;
    volgiA(_Pt.x, _Pt.y, _Pt.z, dt, o.fase === 'cavalca' ? (o.via ? 1.1 : 0.7) : 0.5, su);
  }
}

// ------------------------------------------------------------------ quattro viaggi nell'ipersfera
// 18/12 all'alba, l'autore: «proprio come il tasto che dice segui il film nell'iper, sempre nell'iper crea altri 4 tasti
// con altri percorsi che vanno da soli, come hai fatto nella sfera»; poi: «percorsi per viaggiare attraverso
// l'ipersfera». Approvati («Procedi»): lungo l'anello del presente, di numero in numero, rasente la parete, verso la Σ
// seguente. Vanno come «segui il film»: chi guarda entra nell'ipersfera con l'ottica vera (resta al centro della carta e
// l'ipersfera gli ruota attorno), vola al primo punto del viaggio e lo percorre da solo; lo stesso tasto, o «un passo
// indietro», lo riporta per la stessa via alla veduta da cui era partito; un altro tasto cambia viaggio senza tornare;
// trascinando si guarda altrove per qualche secondo. Ogni viaggio segue una strada vera dell'ipersfera:
// - l'anello del presente: la fibra del fotogramma di adesso, quella che porta i suoi tondi. Ci si viaggia accanto, a
//   0,2 radianti, dalla parte in cui l'anello si allarga in nastro, un giro intero in 44 s, guardando avanti lungo
//   l'anello; il presente cambia col film e la strada con lui;
// - di numero in numero: le sezioni del testo lungo dalla 1 alla 32, ognuna vista da fuori, dalla parte della stanza, a
//   poco piu' del doppio del suo raggio, sei secondi e mezzo per sezione; la sua cifra e' la prima a comparire;
// - rasente la parete: appena fuori dalla stanza (w = 0,1), lungo cerchi che girano piano su tutta la parete. Da vicino
//   la parete di una stanza nell'ipersfera si distende come un piano; il sopra e' dalla parte della luce;
// - verso la Σ seguente: lungo la fibra del «noi», a fianco del corridoio buio (a 0,32 radianti dal suo asse, girandogli
//   attorno piano): dalla bocca della stanza ai posti delle Σ successive, dove rallenta, fino al punto piu' lontano della
//   luce, e di li', per la stessa fibra, di nuovo nella stanza da sotto, attraverso la struttura, e su per il corridoio.
const _Vp = new THREE.Vector4(), _Vq = new THREE.Vector4(), _Vr = new THREE.Vector4(), _Vs = new THREE.Vector4(), _suO = new THREE.Vector4();
const _pn = new THREE.Vector3(), _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
const versoJ = (Y, out) => out.set(Y.z, Y.w, -Y.x, -Y.y);                // lungo l'anello (Y e^{kθ}), nella carta
const versoW = (Y, out) => out.set(Y.w, -Y.z, Y.y, -Y.x);                // di traverso, nel nastro (Y i), nella carta
function versoLuce(T, out) {                                             // tangente in T, verso la luce (w che cresce)
  out.set(-T.w * T.x, -T.w * T.y, -T.w * T.z, 1 - T.w * T.w); const l = out.length();
  return l > 1e-6 ? out.multiplyScalar(1 / l) : out.set(0, 1, 0, 0);
}
const VIA_ANELLO = {
  vmax: 0.8, D: 0.2,
  inizia(o) { o.th = 0; },
  anello(th, out) {                                                      // R(th): l'anello del fotogramma di adesso
    puntoRel(nRel, _Vp); versoJ(_Vp, _Vq); const c = Math.cos(th), s = Math.sin(th);
    return out.set(c * _Vp.x + s * _Vq.x, c * _Vp.y + s * _Vq.y, c * _Vp.z + s * _Vq.z, c * _Vp.w + s * _Vq.w);
  },
  bersaglio(o, out, dt) {
    o.th += dt * 2 * Math.PI / 44; this.anello(o.th, _Vr); versoW(_Vr, _Vs);
    return out.copy(_Vr).multiplyScalar(Math.cos(this.D)).addScaledVector(_Vs, Math.sin(this.D));
  },
  mira(o, out) { return this.anello(o.th + 0.6, out); },
  su(o, out) { this.anello(o.th, _Vr); versoW(_Vr, _Vs); return out.copy(_Vr).multiplyScalar(-Math.sin(this.D)).addScaledVector(_Vs, Math.cos(this.D)); },
};
const VIA_NUMERI = {
  vmax: 0.55, SOSTA: 6.5,
  inizia(o) { o.lista = SEZ.filter((z) => NUMERO(z) && z.Y).sort((a, b) => +a.id - +b.id); o.k = 0; o.tk = 0; },
  // la sezione k si guarda dalla parte della precedente, alla sua stessa altezza di luce: la successiva sta oltre, e la
  // stanza (che coprirebbe la sezione, vista da dentro) resta sotto. Vicino alla parete ci si alza appena verso la luce
  vista(o, k, out) {
    const z = o.lista[k], S = z.Y, w = S[3], n = Math.sqrt(Math.max(1 - w * w, 1e-9)), a = Math.min(2.2 * (z.rho || 0.25), 0.9);
    const g = _Vq.set(-w * S[0] / n, -w * S[1] / n, -w * S[2] / n, n);   // verso la luce (w che cresce)
    const P = o.lista[(k + o.lista.length - 1) % o.lista.length].Y, ps = P[0] * S[0] + P[1] * S[1] + P[2] * S[2] + P[3] * S[3];
    const h = _Vr.set(P[0] - ps * S[0], P[1] - ps * S[1], P[2] - ps * S[2], P[3] - ps * S[3]);
    h.addScaledVector(g, -h.dot(g)); let l = h.length();
    if (l < 1e-4) { h.set(-S[1], S[0], -S[3], S[2]); h.addScaledVector(g, -h.dot(g)); l = h.length(); }
    h.multiplyScalar(1 / l);
    const sb = THREE.MathUtils.clamp((0.12 - Math.cos(a) * w) / (Math.sin(a) * n), 0, 0.8), cb = Math.sqrt(1 - sb * sb);
    return out.set(S[0], S[1], S[2], S[3]).multiplyScalar(Math.cos(a)).addScaledVector(h, Math.sin(a) * cb).addScaledVector(g, Math.sin(a) * sb);
  },
  bersaglio(o, out, dt) {
    if (!o.lista.length) return out.copy(o.Eo);
    o.tk += dt;
    if (o.tk > this.SOSTA) { o.k = (o.k + 1) % o.lista.length; o.tk = 0; o.fase = 'aggancio'; }
    return this.vista(o, o.k, out);
  },
  mira(o, out) { const z = o.lista[o.k]; if (!z) return out.copy(o.Eo); const S = z.Y; return out.set(S[0], S[1], S[2], S[3]); },
  su(o, out) { return versoLuce(o.Eo, out); },
};
const VIA_PARETE = {
  vmax: 0.6, H: 0.1, GIRO: 60,
  piano(t) {                                                             // il cerchio della parete su cui si va, al tempo t
    const be = 0.95 + 0.45 * Math.sin(0.07 * t), ga = 0.045 * t, n = _pn.set(Math.sin(be) * Math.cos(ga), Math.cos(be), Math.sin(be) * Math.sin(ga));
    const a = _pa.crossVectors(n, SU).normalize(), b = _pb.crossVectors(n, a); return [a, b];
  },
  punto(t, ph, h, out) {
    const [a, b] = this.piano(t), c = Math.cos(ph), s = Math.sin(ph), r = Math.sqrt(1 - h * h);
    return out.set(r * (c * a.x + s * b.x), r * (c * a.y + s * b.y), r * (c * a.z + s * b.z), h);
  },
  inizia(o) {                                                            // si comincia dal punto della parete piu' vicino
    o.tw = 0; const [a, b] = this.piano(0), E = o.Eo; o.ph = Math.atan2(E.x * b.x + E.y * b.y + E.z * b.z, E.x * a.x + E.y * a.y + E.z * a.z);
  },
  bersaglio(o, out, dt) { o.tw += dt; o.ph += dt * 2 * Math.PI / this.GIRO; return this.punto(o.tw, o.ph, this.H, out); },
  mira(o, out) { return this.punto(o.tw, o.ph + 0.5, -0.25, out); },
  su(o, out) { return versoLuce(o.Eo, out); },
};
const VIA_SIGMA = {
  vmax: 0.6, D: 0.32,
  // o.sc: il punto lungo la fibra (o.s e' gia' del volo d'avvio)
  inizia(o) { o.sc = Math.PI / 2 - 0.25; o.be0 = Math.atan2(o.Eo.z, o.Eo.x); o.be = o.be0; },
  punto(s, be, out) { const c = Math.cos(this.D), d = Math.sin(this.D); return out.set(d * Math.cos(be), c * Math.sin(s), d * Math.sin(be), -c * Math.cos(s)); },
  bersaglio(o, out, dt) {
    const sm = ((o.sc % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const lento = 1 - 0.65 * Math.exp(-(((sm - SIGMA[0]) / 0.09) ** 2)) - 0.65 * Math.exp(-(((sm - SIGMA[1]) / 0.09) ** 2));   // ai posti delle Σ
    o.sc += dt * 0.16 * lento; o.be = o.be0 + 0.55 * (o.sc - Math.PI / 2 + 0.25);
    return this.punto(o.sc, o.be, out);
  },
  mira(o, out) { const s = o.sc + 0.5; return out.set(0, Math.sin(s), 0, -Math.cos(s)); },   // l'asse del corridoio, avanti
  su(o, out) { const c = Math.cos(this.D), d = Math.sin(this.D); return out.set(c * Math.cos(o.be), -d * Math.sin(o.sc), c * Math.sin(o.be), d * Math.cos(o.sc)); },
};
function viaggio(via) {                                                  // i tasti di sinistra, fuori
  const o = st4.occhi;
  if (o && o.tipo === 'segui') {
    // lo stesso tasto, ritoccato in viaggio, ferma dove si e' (prima riportava alla veduta: ora lo fa «un passo indietro»);
    // da fermi lo riprende
    if ((o.via || null) === via && !o.dritto) {
      if (o.fase === 'fermo') riprendi();
      else if (MUOVE_SEGUI.includes(o.fase) && o.fase !== 'sgancio') fermaQui();
      else riaggancia();
      return;
    }
    // un viaggio scelto mentre si parte (dal volo, o dopo un «Fermati qui» dato all'avvio) non si ferma piu' all'arrivo
    o.via = via; o.dritto = false; o.fermaPoi = false; o.daVeduta = false; if (o.fase === 'avvio') o.liberoFino = 0; if (via) via.inizia(o);
    if (o.fase === 'cavalca') { o.fase = 'aggancio'; o.vang = Math.min(o.vang, 0.3); }
    else if (o.fase === 'fermo') { o.fase = 'aggancio'; o.vang = 0; }
    else if (o.fase === 'sgancio' || o.fase === 'ritiro') riaggancia();
    tasti(); attivaModi(); return;
  }
  seguiFilm(via);
}

// ------------------------------------------------------------------ fermarsi dove si vuole, e volare liberi
// 18/12 mattina, l'autore: «è ovvio che ognuno dei percorsi fatti fare dai tasti dell'iper deve potermi fermare dove
// voglio». Ogni percorso si ferma col tasto grande («Fermati qui»), i viaggi anche ritoccando il loro tasto:
// - l'uscita e il rientro lungo l'anello restano sospesi dove sono, e trascinando ci si guarda attorno; il tasto grande li
//   riprende in avanti, «un passo indietro» li ripercorre a ritroso;
// - il giro nella quarta dimensione resta dove lo si ferma (com'era gia');
// - il cammino e i viaggi lasciano chi guarda nel punto in cui e', con l'ottica vera: di li' si vola liberi.
// Il volo libero (voloLibero): la ghiera avanza e indietreggia lungo lo sguardo, cioe' lungo un cerchio massimo (la linea
// dritta dell'ipersfera, che si chiude); di lato vira, inclinandosi verso l'interno della curva; spinta in diagonale,
// curva avanzando. La barra alza e abbassa lo sguardo, trascinando ci si guarda attorno, la rotella avanza. Il sopra sta
// dalla parte della luce (il «solo»), il sotto dalla parte del buio (la stanza): lasciati i comandi, l'orizzonte vi si
// riporta piano. Da fermi il tasto grande riprende il viaggio (dal cammino: va dritto da qui fino a rientrare; dentro la
// stanza: ci si resta); un altro viaggio parte da li'; «un passo indietro» riporta alla veduta da cui si era partiti;
// «Chiudi l'anello» rientra nella stanza.
const _vf = new THREE.Vector3(), _vu = new THREE.Vector3(), _vr = new THREE.Vector3(), _vd = new THREE.Vector3(), _vx = new THREE.Vector3();
const _f4 = new THREE.Vector4(), _qV = new THREE.Quaternion();
function suLuce(out) {                                                   // il sopra, all'occhio: verso la luce (nella carta)
  const e = IM.elements; out.set(e[12], e[13], e[14]); const l = out.length();
  return l > 0.12 ? out.multiplyScalar(1 / l) : null;
}
function entraFermo(o) {
  // fermi: nessun «poi» in sospeso (un «Chiudi l'anello» interrotto non scatta piu' tardi)
  o.fase = 'fermo'; o.fermaPoi = false; o.dopo = null; o.qBase = camQ.clone(); o.v = 0; o.vy = 0; o.vp = 0; o.rollo = 0; o.liberoFino = 0; o.quadri = o.quadri || 0;
  if (!o.Eo) o.Eo = new THREE.Vector4();
  o.Eo.copy(C0).applyMatrix4(_Mt.copy(IM).transpose()).normalize();
}
function fermaQui() {
  const m = st4.modo, o = st4.occhi, q = st4.quarta; st4.inMano = true;
  if (m === 'passa' && st4.dir !== 0) { st4.dir = 0; st4.sguardo = st4.sguardo || new THREE.Quaternion(); }
  else if (m === 'torna' && st4.tdir !== 0) { st4.tdir = 0; st4.sguardo = st4.sguardo || new THREE.Quaternion(); }
  else if (m === 'fuori' && q && !q.fine) { q.dir = 0; q.v = 0; q.mano = 0; }
  else if (m === 'occhi' && o && o.tipo === 'segui') { if (o.fase === 'avvio') o.fermaPoi = true; else if (MUOVE_SEGUI.includes(o.fase)) entraFermo(o); }
  else if (m === 'occhi' && o) daCammino(o);
  tasti(); attivaModi();
}
// il cammino fermato diventa un punto di volo libero; la veduta a cui riporta «un passo indietro» resta quella di prima
function daCammino(c) {
  if (c.fase === 'arriva') return;
  if (c.fase === 'avvio' && c.al > 1e-4 && c.t < 2.2) { c.fermaPoi = true; return; }
  const o = c.libero || { tipo: 'segui', t: 1.6, s: 1, E: c.E.clone(), B: c.B.clone(), al: c.al, IM0: c.IM0.clone(), P0: c.P0.clone(), Q0: c.Q0.clone(),
    Eo0: c.E.clone().applyMatrix4(_Mt.copy(c.IM0).transpose()).normalize(), vang: 0, quadri: 0 };
  o.via = null; o.dritto = true; st4.occhi = o; entraFermo(o);
}
function riprendi() {
  const m = st4.modo, o = st4.occhi, q = st4.quarta;
  if (m === 'passa' && st4.dir === 0) st4.dir = 1;                      // sempre in avanti (a ritroso: «Un passo indietro»)
  else if (m === 'torna' && st4.tdir === 0) st4.tdir = 1;
  else if (m === 'fuori' && q) { q.dir = 1; q.segno = q.phi < 0 ? -1 : 1; q.mano = 0; }
  else if (m === 'occhi' && o && o.tipo === 'segui' && o.fase === 'fermo') { if (o.dritto) attraversa(); else { o.fase = 'aggancio'; o.vang = 0; } }
  else if (m === 'occhi' && o && o.tipo === 'cammino') o.dir = 1;
  tasti(); attivaModi();
}
function restaQui() {                                                    // fermi dentro la stanza: ci si resta, col film
  const o = st4.occhi; if (!o || o.tipo !== 'segui' || o.fase !== 'fermo') return;
  const c = { tipo: 'cammino', E: C0.clone(), B: new THREE.Vector4(0, 0, 1, 0), al: 0, IM0: IM.clone(), f4: new THREE.Vector4(0, 0, -1, 0), fase: 'cammina', t: 2.2,
    phi: 0, vel: 0, tv: 1, fine: 0, k: 1, svelto: false, tappe: [0], s: 1, dir: 1, P0: SCw.clone(), Q0: camQ.clone(), anello: st4.anello, libero: o };
  st4.occhi = c; arriva(c);
  // si resta guardando dove si guardava (solo l'orizzonte si raddrizza): il piano che riporta alla carta della stanza
  // passa per l'occhio e conserva le direzioni
  c.resta = true; const fw = versoDi(c.qA, _vf); if (Math.abs(fw.y) < 0.97) guardaVerso(c.Pfin, _vd.copy(c.Pfin).add(fw), c.qFin);
  tasti(); attivaModi();
}
function voloLibero(o, dt) {
  if (dt <= 0) return;
  const t = nav.tasti, k = (tau) => 1 - Math.exp(-dt / tau);
  const av = (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0) - (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0) + nav.leva.y + st4.rotella;
  st4.rotella *= Math.exp(-dt / 0.3); if (Math.abs(st4.rotella) < 0.01) st4.rotella = 0;
  const gx = (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0) + nav.leva.x;
  const gy = (t.has('KeyR') || t.has('PageUp') ? 1 : 0) - (t.has('KeyF') || t.has('PageDown') ? 1 : 0) + nav.quota;
  o.v += (THREE.MathUtils.clamp(av, -1.6, 1.6) * 0.3 - o.v) * k(0.6);
  o.vy += (-THREE.MathUtils.clamp(gx, -1.5, 1.5) * 0.85 - o.vy) * k(0.3);
  o.vp += (THREE.MathUtils.clamp(gy, -1.5, 1.5) * 0.6 - o.vp) * k(0.3);
  if (Math.abs(av) + Math.abs(gx) + Math.abs(gy) > 0.02) st4.inattivo = 0;
  const su = suLuce(_vu);
  // virare: attorno al sopra (la luce), o attorno al proprio sopra dove la luce non da' un verso
  if (Math.abs(o.vy) > 1e-5) { _qV.setFromAxisAngle(su || _vx.set(0, 1, 0).applyQuaternion(o.qBase), o.vy * dt); o.qBase.premultiply(_qV); }
  if (Math.abs(o.vp) > 1e-5) { _qV.setFromAxisAngle(_vx.set(1, 0, 0).applyQuaternion(o.qBase), o.vp * dt); o.qBase.premultiply(_qV); }
  // volando, l'orizzonte torna piano verso la luce: fermi non si muove nulla; non mentre si alza o abbassa lo sguardo,
  // ne' guardando quasi a piombo
  const f = _vf.set(0, 0, -1).applyQuaternion(o.qBase), moto = Math.min(1, Math.abs(o.v) / 0.1 + Math.abs(o.vy) / 0.3);
  if (su && moto > 0.01 && Math.abs(f.dot(su)) < 0.92 && Math.abs(o.vp) < 0.05) {
    const u = _vr.set(0, 1, 0).applyQuaternion(o.qBase), ud = _vd.copy(su).addScaledVector(f, -su.dot(f)).normalize();
    const a = Math.atan2(_vx.crossVectors(u, ud).dot(f), u.dot(ud));
    _qV.setFromAxisAngle(f, a * moto * k(1.4)); o.qBase.premultiply(_qV);
  }
  o.qBase.normalize();
  // virando ci si piega verso l'interno della curva (come dentro, viraDentro)
  o.rollo += (0.2 * THREE.MathUtils.clamp(o.vy / 0.85, -1, 1) - o.rollo) * k(0.35);
  camQ.copy(o.qBase); if (Math.abs(o.rollo) > 1e-4) camQ.multiply(_qV.setFromAxisAngle(_vx.set(0, 0, 1), o.rollo));
  // avanzare: il mondo ruota nel piano dello sguardo e della quarta coordinata; chi guarda resta al centro della carta
  const dphi = o.v * dt;
  if (Math.abs(dphi) > 1e-7) {
    _vf.set(0, 0, -1).applyQuaternion(o.qBase);
    piano(_f4.set(_vf.x, _vf.y, _vf.z, 0), EW4, -dphi, _W); IM.premultiply(_W);
    if (++o.quadri % 90 === 0) ortonormalizza(IM);
    o.Eo.copy(C0).applyMatrix4(_Mt.copy(IM).transpose()).normalize();
  }
}
// il nome del viaggio, sopra la fila dei tasti: passandoci sopra, e mentre lo si percorre (anche sul telefono)
function didascaliaViaggio() {
  let D = st4.dida;
  if (!D) {
    D = st4.dida = document.createElement('div'); D.id = 't4-viaggio'; D.setAttribute('aria-hidden', 'true'); document.body.appendChild(D);
    const M = document.getElementById('modi');
    if (M) {
      M.addEventListener('pointerover', (e) => { const b = e.target.closest && e.target.closest('button'); const d = b && MODI_FUORI[b.id]; st4.didaSopra = d ? d.nome : null; didascaliaViaggio(); });
      M.addEventListener('pointerout', () => { st4.didaSopra = null; didascaliaViaggio(); });
    }
  }
  const m = st4.modo, o = st4.occhi, fuori = m !== 'dentro' && !document.body.classList.contains('t4-transito');
  let s = '';
  if (fuori && st4.didaSopra) s = st4.didaSopra;
  else if (fuori && o && o.tipo === 'segui' && !o.dritto && o.fase !== 'ritiro') {
    const d = Object.values(MODI_FUORI).find((x) => x.via === (o.via || null));
    if (d) s = o.fase === 'fermo' ? `${d.nome} · fermo` : o.fase === 'sgancio' ? `${d.nome} · ritorno alla veduta` : d.nome;
  }
  if (D.textContent !== s) D.textContent = s;
  D.classList.toggle('visibile', !!s);
  // sopra la fila; dove sopra c'e' il tasto grande (telefono in verticale, misurato a 390x844), sotto
  const r = s && document.getElementById('modi')?.getBoundingClientRect();
  if (r && r.width) {
    const h = D.offsetHeight || 24, w = D.offsetWidth || 180;
    const ost = ['t4-passo', 't4-indietro', 't4-rientra', 'leva', 'quota', 'musica'].map((id) => document.getElementById(id)).filter(Boolean)
      .filter((e) => +getComputedStyle(e).opacity > 0.05).map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    const urta = (t) => ost.reduce((a, b) => a + Math.max(0, Math.min(r.left + w, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(t + h, b.bottom) - Math.max(t, b.top)), 0);
    const sopra = r.top - 6 - h, sotto = r.bottom + 6, top = urta(sopra) <= urta(sotto) ? sopra : sotto;
    D.style.left = `${Math.round(r.left)}px`; D.style.top = `${Math.round(top)}px`;
  }
}
const _suV = new THREE.Vector3(), _su4 = new THREE.Vector4();
function suCarta4(v4, out) { _su4.copy(v4).applyMatrix4(IM); return out.set(_su4.x, _su4.y, _su4.z).normalize(); }   // tangente all'occhio -> direzione

// ------------------------------------------------------------------ l'elica: l'ipersfera scorre lungo i suoi anelli
// Fuori, il tasto del giro («elica»): la rotazione che fa scorrere ogni punto lungo la sua fibra, Q -> Q e^{k t}, la
// stessa con cui sono fatti gli anelli delle frasi. Gli anelli restano dove sono e scorrono su se stessi; tutto il resto
// si avvita attorno a loro. A mezzo giro ogni punto e' al suo antipodo: il «noi» e il «solo» si sono scambiati, la stanza
// e la luce pure. Il tasto, di nuovo, la posa al giro intero piu' vicino; «indietro», al giro compiuto prima.
function elicaM(th, out) { const c = Math.cos(th), s = Math.sin(th); return out.set(c, 0, s, 0, 0, c, 0, s, -s, 0, c, 0, 0, -s, 0, c); }
function elica() {
  if (st4.modo !== 'fuori' || st4.quarta || st4.ritorno) return;
  chiudiScheda();
  if (!st4.hopf) st4.hopf = { th: 0, v: 0, ferma: null };
  else if (st4.hopf.ferma == null) fermaElica(0);
  else { st4.hopf.ferma = null; st4.hopf.dopo = null; }                  // ripresa prima di posarsi
  tasti(); attivaModi();
}
function fermaElica(verso) {
  const h = st4.hopf; if (!h) return;
  const T = 2 * Math.PI, k = h.th / T;
  h.ferma = (verso < 0 ? Math.floor(k - 1e-6) : Math.round(k)) * T; if (verso < 0 && h.ferma < 0) h.ferma = 0;
}
function passoElica(dt) {
  const h = st4.hopf; if (!h) return;
  if (h.ferma == null) h.v += (2 * Math.PI / 32 - h.v) * (1 - Math.exp(-dt / 2.5));
  else {
    const d = h.ferma - h.th;
    h.v += (THREE.MathUtils.clamp(d * 0.9, -0.4, 0.4) - h.v) * (1 - Math.exp(-dt / 0.5));
    if (Math.abs(d) < 0.003 && Math.abs(h.v) < 0.02) {
      st4.hopf = null; IM.identity(); tasti(); attivaModi();
      if (h.dopo) h.dopo(); return;
    }
  }
  h.th += h.v * dt;
  elicaM(h.th, IM);
}

// ------------------------------------------------------------------ l'ingresso: dalla luce alla stanza
// L'autore (18/12, notte): «quando entra nel sito passa dall'ipersfera alla sfera. Solo transito. Un giro elicoidale
// rapido, velocissimo, che l'attraversi tutta. Filmato, musica e testo partono quando si è nella sfera, dopo che essa si
// è composta intorno a noi dall'ipersfera». Al clic su «entra» chi guarda e' nel punto piu' lontano della luce (l'elica a
// mezzo giro: ogni punto al suo antipodo, il «noi» all'infinito). L'ipersfera scorre su se stessa lungo i suoi anelli
// fino al giro intero: tutto passa davanti a chi entra, avvitandosi attorno alla verticale; la stanza scende dall'alto,
// la struttura con lei, e si chiude attorno a lui. Il film resta fermo al primo fotogramma, la musica muta: partono
// all'arrivo. Chi chiede al sistema meno movimento entra direttamente.
// Un giro intero: il flusso di Hopf da π a 2π porta la stanza dalla luce attorno a chi guarda e la fa girare di mezzo
// giro; chi guarda gira in senso opposto dell'altro mezzo giro e arriva esattamente nello sguardo da cui la stanza parte
// 18/12 notte, l'autore: «voglio che il giro in cui si entra sia un po' piu' lungo e largo»; all'alba: «fai l'immersione
// appena entrati nel sito un po' piu' ampia». Ora 5 s (era 2,8) e un'elica vera. Chi guarda parte dal punto piu' lontano
// della luce (al centro della carta: col flusso a mezzo giro li' c'e' il punto opposto al «noi»), scende girando attorno
// alla verticale fino a un raggio e mezzo dalla stanza, sotto di lei, mentre lei scende dall'alto e si compone, e risale
// stringendosi fino al punto d'arrivo, che resta quello del sito. Un giro e un quarto; lo sguardo gira con lui.
// La strada e' tenuta tutta nella luce fino all'ultimo (misurata: la 63k partiva nel buio per un secondo, perche' l'elica
// stretta attorno al punto d'arrivo, vicino al pavimento, usciva dalla palla di luce): col flusso all'angolo θ la stanza
// occupa i punti con sin θ · y + cos θ · w < 0, e l'elica resta sotto il piano orizzontale per tutta la meta' del giro
const T_INGRESSO = 5.0, ATTESA_INGRESSO = 0.45, GIRI_ING = 1.25, LARGO_ING = 1.5, GIU_ING = 0.7, _qIng = new THREE.Quaternion(), _yIng = new THREE.Vector3(0, 1, 0);
function posaIngresso(g, p) {                                           // p da 0 (luce) a 1 (nella stanza)
  const s = Math.sin(Math.PI * p), rho = g.rho * Math.pow(p, 1.5) + LARGO_ING * Math.pow(s, 1.2), y = g.y * p - GIU_ING * s;
  const dfi = -2 * Math.PI * GIRI_ING * (1 - p), fi = g.fi + dfi;
  camP.set(Math.sin(fi) * rho, y, Math.cos(fi) * rho).multiplyScalar(SR).add(SCw);
  camQ.copy(g.Q).premultiply(_qIng.setFromAxisAngle(_yIng, dfi));
}
function ingresso() {
  const rel = camera.position.clone().sub(SCw).multiplyScalar(1 / SR);
  st4.ing = { t: -ATTESA_INGRESSO, P: camera.position.clone(), Q: camera.quaternion.clone(), rho: Math.hypot(rel.x, rel.z), y: rel.y, fi: Math.atan2(rel.x, rel.z) };
  posaIngresso(st4.ing, 0); elicaM(Math.PI, IM);
  gLuce = 1; sDK = 1; filoK = 1; st4.visIng = 0;                          // si parte nella luce, gia' composta
  st4.modo = 'ingresso'; document.body.classList.add('t4-ingresso'); tasti(); attivaModi();
}
function passoIngresso(dt) {
  const g = st4.ing; g.t += dt;
  const x = THREE.MathUtils.clamp(g.t / T_INGRESSO, 0, 1), p = x * x * x * (x * (6 * x - 15) + 10);   // parte e arriva fermo
  elicaM(Math.PI * (1 + p), IM); posaIngresso(g, p);
  if (x >= 1) finisciIngresso();
}
function finisciIngresso() {
  const g = st4.ing; st4.ing = null; IM.identity();
  if (g) { camP.copy(g.P); camQ.copy(g.Q); O.guarda(g.P, g.P.clone().add(versoDi(g.Q, new THREE.Vector3()))); }
  st4.modo = 'dentro'; document.body.classList.remove('t4-ingresso'); daConsegnare(); tasti(); attivaModi();
  if (AC && gMaestro) { AC.resume().catch(() => {}); gMaestro.gain.cancelScheduledValues(AC.currentTime); gMaestro.gain.setTargetAtTime(1, AC.currentTime, 0.15); }
  video.play().catch((e) => console.warn('tu4: il film non riparte', e));
}
// 255.2, le due vie d'accesso, gia' nella prima schermata. Coalescere: dalla luce, l'elica compone la stanza attorno a chi
// entra, nel giro 4 del film (la relazione parte dal «solo»). Deiscere: si e' gia' nella stanza composta, nel giro 1 (la
// relazione parte dal «noi»). Nei dati il giro 4 e' il giro 1 visto dall'altra bobina (Q4 ≈ -Q1 coniugato, entro 3,3°):
// dove nell'uno il filo esce dalla parete, nell'altro entra, a tre gradi di distanza. Poi il ciclo dei sei giri prosegue:
// ciascuna via, andando avanti, attraversa anche l'altra. Il tasto del sito resta (app.js lo ascolta), nascosto
{
  const e0 = O.entra;
  if (e0 && e0.parentNode) {
    const st = document.createElement('style');
    // le due vie subito sotto la riga dei gesti, la legenda dopo: chi entra la prima volta sceglie senza dover studiare;
    // la colonna non si centra piu' quando e' piu' alta dello schermo (a 1024 x 768 la riga in alto restava tagliata e
    // il tasto d'ingresso finiva sotto il bordo)
    st.textContent = '#t4-vie { display: flex; gap: 2.4em; justify-content: center; flex-wrap: wrap; } #t4-vie button { min-width: 9.5em; }'
      + ' #avvio > .nota { order: 0; } #avvio > #stato { order: 1; } #avvio > #t4-vie { order: 2; } #avvio > #legenda { order: 3; margin-top: 0.6em; }'
      + ' @media (min-height: 481px) { #avvio { justify-content: safe center; padding: 2em 0; box-sizing: border-box; } }';
    document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 't4-vie';
    for (const [via, tit] of [['coalescere', 'dalle relazioni alla stanza'], ['deiscere', 'dalla stanza alle relazioni']]) {
      const b = document.createElement('button'); b.textContent = via; b.title = tit; b.disabled = e0.disabled;
      b.addEventListener('click', () => { if (e0.disabled) return; TU4.via = via; e0.click(); });
      box.appendChild(b);
    }
    e0.after(box); e0.style.display = 'none';
    new MutationObserver(() => { for (const b of box.children) b.disabled = e0.disabled; }).observe(e0, { attributes: true, attributeFilter: ['disabled'] });
  }
}
// Chi entra e non tocca nulla segue la relazione. Ogni volta che nei dati il filo passa la parete (Re Q cambia segno: sei
// volte nei sei giri, a tre istanti), chi guarda la passa con lui: esce per il proprio anello come col tasto grande,
// rientra chiudendo l'anello. Coalescere arriva nella stanza con l'elica; a 27,55 s il filo vi entra, a 56,39 s ne esce e
// porta fuori chi guarda. Deiscere comincia nella stanza composta, che si apre: si esce per il proprio anello; a 27,55 s
// il filo esce anche lui, a 56,39 s rientra e riporta dentro. Ciascuna via, andando avanti, compie l'opposta, e nessun
// passaggio riporta allo stato di prima (l'anello si chiude dal punto opposto della parete; i due punti del filo distano
// 3°). 269.3 («basta premere pausa o aprire una sezione per perdere definitivamente il percorso guidato»): prima il primo
// tocco, qualunque, la finiva per sempre. Ora pausa, sezioni e tasti che non spostano chi guarda non la toccano: a film
// fermo, o con una pagina aperta, la guida aspetta. La sospende chi si porta altrove (trascinare, rotella, doppio clic,
// tasti di volo, ghiera, viaggi, tasto grande, indietro, rientra, il volo a un numero); la riprende lo stesso non-gesto
// che l'aveva avviata: 12 s senza spostarsi, dal prossimo passaggio del filo. Nella stanza «torna all'inizio» la riprende
// subito. Nessun tasto in piu'
const ATTESA_DEISCERE = 3000, RIPRESA_GUIDA = 12000, _gq = [0, 0, 0, 0];
const TASTI_VOLO = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
let reQPrima = null, _gx = 0, _gy = 0, _giu = false;
const paginaAperta = () => { const T = document.getElementById('testo'); return scheda.classList.contains('aperta') || !!(T && T.classList.contains('aperto')); };
const sospendiGuida = () => { const g = st4.guida; if (g) { g.sospesa = true; g.aperta = true; g.tocco = performance.now(); } };
function gestoGuida(e) {
  const g = st4.guida; if (!g) return;
  if (e.type === 'pointerup' || e.type === 'pointercancel' || (e.type === 'pointermove' && !e.buttons)) { if (_giu && g.sospesa) g.tocco = performance.now(); _giu = false; return; }
  if (e.type === 'pointerdown') { _giu = true; _gx = e.clientX; _gy = e.clientY; }
  if (paginaAperta()) return;                                              // con la pagina aperta i gesti sono suoi
  const t = e.target && e.target.closest ? e.target : null, su = (s) => !!(t && t.closest(s));
  if (e.type === 'pointerdown') {
    if (st4.modo === 'dentro' && su('#centro')) { g.sospesa = false; return; }
    if (!su('#modi, #guida, #t4-passo, #t4-indietro, #t4-rientra')) return;
  } else if (e.type === 'pointermove') {
    if (!(e.target === cv || su('#guida')) || Math.hypot(e.clientX - _gx, e.clientY - _gy) < 6) return;
  } else if (e.type === 'wheel' || e.type === 'dblclick') { if (e.target !== cv) return; }
  else if (e.type !== 'keydown' || !TASTI_VOLO.includes(e.code)) return;
  sospendiGuida();
}
function avviaGuida(via) {
  st4.guida = { via, t0: performance.now(), aperta: via !== 'deiscere', sospesa: false, tocco: 0 };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'dblclick', 'keydown']) addEventListener(t, gestoGuida, { capture: true, passive: true });
}
function guida(ora) {
  const r = qRel(nRel, _gq)[3], r0 = reQPrima; reQPrima = r;
  const g = st4.guida; if (!g) return;
  // il filo passato mentre si leggeva non va perso: si tiene il segno di prima, e 1,5 s dopo la chiusura la guida lo compie
  if (paginaAperta() || META) { reQPrima = r0; g.chiusa = g.t0 = ora; if (g.sospesa) g.tocco = ora; return; }
  if (g.chiusa && ora - g.chiusa < 1500) { reQPrima = r0; return; }
  if (video.paused) { g.t0 = ora; return; }
  if (g.sospesa) { if (_giu || ora - g.tocco < RIPRESA_GUIDA) return; g.sospesa = false; }
  if (!g.aperta) { if (st4.modo === 'dentro' && ora - g.t0 > ATTESA_DEISCERE) { g.aperta = true; esci(); } return; }
  if (r0 == null || (r0 < 0) === (r < 0)) return;
  if (r >= 0 && st4.modo === 'dentro') esci();
  else if (r < 0 && st4.modo === 'fuori' && !st4.quarta && !st4.hopf && !st4.ritorno && st4.anello) rientra();
}
document.addEventListener('click', (e) => {
  if (e.target !== O.entra || O.entra.disabled || TU4.entrato) return;
  TU4.entrato = true;
  if (TU4.via === 'coalescere') giro = 3; else if (TU4.via === 'deiscere') giro = 0;
  if (TU4.via && !matchMedia('(prefers-reduced-motion: reduce)').matches) avviaGuida(TU4.via);
  if (TU4.via === 'deiscere' || matchMedia('(prefers-reduced-motion: reduce)').matches || st4.modo !== 'dentro') return;
  // il sito fa partire il film subito dopo (nel gesto: cosi' il browser lo lascera' ripartire piu' tardi); qui il suono
  // nasce muto e il film, appena parte, si ferma al primo fotogramma fino all'arrivo
  suono(); if (gMaestro) gMaestro.gain.value = 0;
  video.addEventListener('playing', () => { if (st4.modo === 'ingresso') { video.pause(); video.currentTime = 0; } }, { once: true });
  ingresso();
}, true);

// ------------------------------------------------------------------ indietro
function disfa() {
  const v = st4.pila[st4.pila.length - 1]; if (!v) return;
  const m = st4.modo;
  if (m === 'fuori' && v.tipo === 'quarta') {
    st4.pila.pop(); chiudiScheda();
    st4.quarta = { asse: v.asse.clone(), phi: v.segno * 2 * Math.PI, v: 0, fine: false, dir: -1, segno: v.segno, mano: 0, disfatto: true };
  } else if (m === 'fuori' && v.tipo === 'esci') {
    st4.pila.pop(); chiudiScheda();
    // si torna dove si era usciti (girando attorno, mai attraverso la stanza), poi si ripercorre l'uscita all'indietro
    st4.P0.copy(v.P0); qIn.copy(v.qIn); st4.anello = v.anello; mostraAnello(v.anello); st4.H = v.H.clone();
    st4.ritorno = { ...v.orb, poi: () => { st4.modo = 'passa'; st4.pu = 1; st4.dir = -1; st4.dur = 7000; tasti(); attivaModi(); } };
  } else if (m === 'dentro' && v.tipo === 'cammino') {
    st4.pila.pop(); const o = v.o;
    pianaVerso(o.Pfin, o.qFin, () => { Object.assign(o, { fase: 'arriva', t: 2.8, dir: -1, tv: 0, svelto: false, k: 1, qR: null }); st4.occhi = o; st4.modo = 'occhi'; tasti(); attivaModi(); });
  } else if (m === 'dentro' && v.tipo === 'torna') {
    st4.pila.pop(); const an = v.anello;
    pianaVerso(an.P0, an.qIn, () => {
      st4.anello = an; mostraAnello(an); st4.R0 = v.R0.clone(); st4.Rq = v.Rq.clone(); st4.orbPrima = v.orb; st4.tappaPrima = v.tappa;
      st4.modo = 'torna'; st4.tu = 1; st4.tdir = -1; st4.dur = durataChiudi(an, st4.R0); tasti(); attivaModi();
    });
  } else st4.pila.pop();                                                 // una voce che non si puo' piu' ripercorrere da qui
}
function indietro() {
  const m = st4.modo, q = st4.quarta, o = st4.occhi, h = st4.hopf;
  if (m === 'passa') { if (st4.dir >= 0) st4.dir = -1; }                 // anche da fermi a meta' strada
  else if (m === 'torna') { if (st4.tdir >= 0) st4.tdir = -1; }
  else if (m === 'occhi' && o) { if (o.tipo === 'segui') sgancia(); else { o.dir = -1; o.svelto = false; } }
  else if (m === 'fuori' && q) { if (!q.fine) { q.dir = -1; q.v = Math.min(q.v, 0.05); } }
  else if (m === 'fuori' && h) fermaElica(-1);
  else if ((m === 'fuori' && !st4.ritorno) || m === 'dentro') disfa();
  tasti();
}

// ------------------------------------------------------------------ fuori, i tasti di navigazione sono dell'ipersfera
// Dentro, i tasti in basso a sinistra sono quelli del sito. Fuori (l'autore, 18/12 sera: «l'ipersfera non è sfruttata al
// massimo, tasti di navigazione compresi») cambiano compito: l'occhio segue il film nell'ipersfera, il giro diventa
// l'elica, «voltati» porta dall'altra parte della stanza, il presente al fermo di adesso, la struttura riporta dentro.
// La barra verticale ruota nella quarta dimensione. Il mouse e la casa, che fuori non hanno senso, si nascondono.
const ICONA_FILO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 19.5c2.6-.6 3.6-5.6 6.6-6.1s3.6 3.2 6.4 2.4 2.6-5.2 3.6-7"/><rect x="14.6" y="3" width="6.4" height="5" rx=".9"/></svg>';
const ICONA_ELICA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.94 16.61A5 5 0 1 1 12.88 15.15"/><path d="M13.06 7.39A5 5 0 1 1 11.12 8.85"/></svg>';
function voltatiFuori() { st4.verso = { az: st4.orb.az + Math.PI, el: THREE.MathUtils.clamp(-0.5 * st4.orb.el, -0.6, 0.6) }; }
function presenteFuori() {
  const p = new THREE.Vector3(), den = suCarta(aY(qRel(nRel, _q)), p); if (den < 0.02) return;
  const r = p.sub(MIRA), l = Math.max(r.length(), 1e-6);
  st4.verso = { az: Math.atan2(r.x, r.z), el: THREE.MathUtils.clamp(Math.asin(r.y / l), -1.2, 1.2) };
}
const SVG0 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">';
const ICONA_ANELLO_P = `${SVG0}<ellipse cx="12" cy="13.5" rx="9.3" ry="5.2"/><rect x="9" y="5.9" width="6" height="4.6" rx=".9" fill="currentColor" fill-opacity=".16"/></svg>`;
const ICONA_NUMERI = `${SVG0}<path d="M5 18.5C8 17.6 9 12.6 12 12s4.6-5.2 7-6" stroke-dasharray="1.4 2.6"/><circle cx="5" cy="18.5" r="2.3"/><circle cx="12" cy="12" r="2.3"/><circle cx="19" cy="6" r="2.3"/></svg>`;
const ICONA_PARETE = `${SVG0}<circle cx="12" cy="15.5" r="6"/><path d="M3.4 12.6A9 9 0 0 1 20.6 12.6"/><path d="M20.6 12.6l.3-3.2M20.6 12.6l-3-.9"/></svg>`;
const ICONA_SIGMA = `${SVG0}<circle cx="8" cy="16" r="5"/><circle cx="18" cy="6" r="2.8"/><path d="M11.7 12.3L15.9 8.1" stroke-dasharray="1.3 1.7"/></svg>`;   // la stanza, e la sfera seguente
// 18/12 mattina («i nomi dei tasti dell'iper vanno ancora perfezionati»): ogni viaggio ha un nome che e' un comando,
// come i passi del tasto grande, e il nome si legge sopra la fila (passandoci sopra, e mentre lo si percorre)
const MODI_FUORI = {
  segui: { nome: 'Segui il film', titolo: 'Segui il film: vai con la relazione fra le due bobine, fotogramma per fotogramma, un poco dietro il presente', icona: ICONA_FILO, via: null, fa: () => viaggio(null) },
  presente: { nome: 'Percorri l’anello del presente', titolo: 'Percorri l’anello del presente: accanto all’anello del fotogramma di adesso, per un giro intero', icona: ICONA_ANELLO_P, via: VIA_ANELLO, fa: () => viaggio(VIA_ANELLO) },
  dentro: { nome: 'Vai di numero in numero', titolo: 'Vai di numero in numero: le sezioni del testo lungo, dalla 1 alla 32, una dopo l’altra', icona: ICONA_NUMERI, via: VIA_NUMERI, fa: () => viaggio(VIA_NUMERI) },
  giro: { nome: 'Rasenta la parete', titolo: 'Rasenta la parete: appena fuori dalla stanza, lungo tutta la sua parete', icona: ICONA_PARETE, via: VIA_PARETE, fa: () => viaggio(VIA_PARETE) },
  voltati: { nome: 'Risali verso la Σ seguente', titolo: 'Risali verso la Σ seguente: lungo la fibra del «noi», accanto al corridoio, fino ai posti delle sfere successive, e ritorno', icona: ICONA_SIGMA, via: VIA_SIGMA, fa: () => viaggio(VIA_SIGMA) },
};
for (const d of Object.values(MODI_FUORI)) d.titolo += '. Ritoccalo per fermarti dove sei.';
// revisione 18/12 (l'autore: «i tasti a sinistra, tolte le due leve, non hanno senso nell'ipersfera»): fuori restava
// solo «segui il film». All'alba l'autore ha chiesto altri quattro percorsi che vanno da soli: i tasti del sito
// «presente», «dentro», «giro» e «voltati» li portano, fuori, con le loro icone; il mouse resta nascosto. Dentro nulla cambia.
for (const [id, d] of Object.entries(MODI_FUORI)) {
  const b = document.getElementById(id); if (!b) continue;
  Object.assign(d, { b, t0: b.title, a0: b.getAttribute('aria-label'), html: b.innerHTML });
}
// il clic si prende sul contenitore, in cattura: arriva prima di quello del sito su ogni browser, e fuori non gli arriva
{
  const M = document.getElementById('modi');
  if (M) M.addEventListener('click', (e) => {
    if (st4.modo === 'dentro') return;
    const b = e.target.closest && e.target.closest('button'); if (!b || !M.contains(b)) return;
    e.stopPropagation(); e.preventDefault(); b.blur();
    const d = MODI_FUORI[b.id];
    if (d) d.fa();
    tasti(); attivaModi();
  }, true);
}
const G_LEVA = document.getElementById('leva'), G_QUOTA = document.getElementById('quota');
const T_LEVA = G_LEVA && G_LEVA.title, T_QUOTA = G_QUOTA && G_QUOTA.title;
function attivaModi() {
  const m = st4.modo, fuori = m !== 'dentro', o = st4.occhi;
  for (const d of Object.values(MODI_FUORI)) {
    if (!d.b) continue;
    const t = fuori ? d.titolo : d.t0; if (d.b.title !== t) { d.b.title = t; d.b.setAttribute('aria-label', fuori ? d.titolo : d.a0); }
    const h = fuori && d.icona ? d.icona : d.html; if (d.b.innerHTML !== h) d.b.innerHTML = h;
  }
  for (const d of Object.values(MODI_FUORI)) {
    const mio = fuori && !!o && o.tipo === 'segui' && !o.dritto && (o.via || null) === d.via;
    d.b && d.b.classList.toggle('t4-attivo', mio && (SEGUE.includes(o.fase) || o.fase === 'fermo'));
    d.b && d.b.classList.toggle('t4-fermo', mio && o.fase === 'fermo');
  }
  const nel = m === 'occhi', libero = nel && !!o && (o.fase === 'fermo' || (!!o.daVeduta && o.fase === 'avvio')), cammino = nel && !!o && o.tipo === 'cammino';
  if (G_LEVA) {
    const t = !fuori ? T_LEVA : libero ? 'avanti e indietro lungo lo sguardo; di lato viri, inclinandoti; in diagonale curvi' : cammino ? 'avanti e indietro lungo il cammino; di lato giri la testa'
      : nel ? 'il viaggio va da solo: trascinando ti guardi attorno, col tasto grande ti fermi' : 'spingi e voli libero da dove sei: avanti lungo lo sguardo, di lato viri. Trascinando la scena giri attorno alla stanza';
    if (G_LEVA.title !== t) G_LEVA.title = t;
  }
  if (G_QUOTA) { const t = !fuori ? T_QUOTA : libero ? 'trascina in su o in giù: alzi e abbassi lo sguardo' : 'trascina in su o in giù: la stanza e ciò che le sta attorno ruotano nella quarta dimensione'; if (G_QUOTA.title !== t) G_QUOTA.title = t; }
  document.body.classList.toggle('t4-nella', nel);
  document.body.classList.toggle('t4-libero', libero);
}
addEventListener('resize', () => didascaliaViaggio());
bPasso.addEventListener('click', () => {
  bPasso.blur(); if (bPasso.classList.contains('in-corso')) return;
  // 18/12 mattina: ogni percorso in corso si ferma qui (vedi statoPasso); fermi, il tasto riprende cio' che si e' fermato
  const m = st4.modo, t = bPasso.dataset.tappa;
  if (t === 'ferma') fermaQui();
  else if (t === 'riprendi') riprendi();
  else if (t === 'resta') restaQui();
  else if (t === 'scopri' && m === 'dentro') esci();
  else if (t === 'rovescia' && m === 'fuori') quarta();
  else if (t === 'attraversa' && m === 'fuori') attraversa();
  tasti();
});
bRientra.addEventListener('click', () => {                               // rientrare: sempre possibile, mai in primo piano
  bRientra.blur();
  const o = st4.occhi;
  if (st4.modo === 'passa') {                                            // arrivati al doppio si prosegue per l'altra meta'
    if (st4.dir > 0 && !st4.dopoPassa) { st4.dopoPassa = rientra; if (st4.pu < 0.72) st4.H = cartaAnello(st4.anello, Math.PI, new THREE.Vector3()); }
  } else if (st4.modo === 'torna') st4.tdir = 1;
  else if (st4.modo === 'fuori') rientra();
  else if (st4.modo === 'occhi' && o && o.tipo === 'segui') sgancia(rientra);
  tasti();
});
bIndietro.addEventListener('click', () => { bIndietro.blur(); indietro(); });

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
// 267 (18/12 notte, l'autore: «quando uno preme i numeri dei capitoli del testo nell'iper prima ti sposti dove il numero e
// poi si apre»): i numeri in basso a destra, le cifre nella luce e i confini nominati dalla pagina prima portano davanti
// alla cella, con un volo che parte e arriva piano; arrivati, una sosta breve davanti alla cifra, poi la pagina si apre
let META = null;
TU4.meta = () => META;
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
    else if (trascina.d0 > 0 && st4.modo === 'occhi') st4.rotella = THREE.MathUtils.clamp(st4.rotella + (d / trascina.d0 - 1) * 6, -1.6, 1.6);   // due dita: avanti
    trascina.d0 = d; return;
  }
  if (Math.hypot(dx, dy) > 2 || Math.hypot(e.clientX - trascina.x, e.clientY - trascina.y) > 4) trascina.mosso = true;
  if (st4.modo === 'fuori') { if (!META || trascina.mosso) st4.verso = null; st4.orb.az -= dx * 0.0055; st4.orb.el = THREE.MathUtils.clamp(st4.orb.el + dy * 0.0045, -1.35, 1.35); }
  else if (st4.modo === 'occhi' && st4.occhi && st4.occhi.fase === 'fermo' && st4.occhi.qBase) {
    // fermi: ci si guarda attorno, e lo sguardo resta dove lo si lascia (girando attorno al sopra, verso la luce)
    const o = st4.occhi, su = suLuce(_vu) || _vx.set(0, 1, 0).applyQuaternion(o.qBase);
    o.qBase.premultiply(_q1.setFromAxisAngle(su, -dx * 0.004)); o.qBase.premultiply(_q1.setFromAxisAngle(_a.set(1, 0, 0).applyQuaternion(o.qBase), -dy * 0.004));
  } else if (st4.modo === 'occhi') {
    _q1.setFromAxisAngle(SU, -dx * 0.004); camQ.premultiply(_q1); _a.set(1, 0, 0).applyQuaternion(camQ); _q1.setFromAxisAngle(_a, -dy * 0.004); camQ.premultiply(_q1);
    if (st4.occhi) st4.occhi.liberoFino = performance.now() + 3500;       // seguendo il film: per un poco si guarda dove si vuole
  } else if ((st4.modo === 'passa' && st4.dir === 0) || (st4.modo === 'torna' && st4.tdir === 0)) {
    // fermi sull'anello: ci si guarda attorno (lo sguardo torna sulla strada quando si riprende)
    const S = st4.sguardo || (st4.sguardo = new THREE.Quaternion());
    S.premultiply(_q1.setFromAxisAngle(_a.set(0, 1, 0), -dx * 0.004)); S.multiply(_q1.setFromAxisAngle(_a.set(1, 0, 0), -dy * 0.004));
  }
}, true);
const lascia = (e) => { if (!trascina.p.has(e.pointerId)) return; e.stopImmediatePropagation(); trascina.p.delete(e.pointerId); if (!trascina.p.size) { trascina.attivo = false; trascina.mosso = false; } };
cv.addEventListener('pointerup', lascia, true); cv.addEventListener('pointercancel', lascia, true);
cv.addEventListener('wheel', (e) => {
  if (!prendi(e)) return; e.stopImmediatePropagation(); e.preventDefault();
  if (st4.modo === 'fuori') { st4.verso = null; st4.orb.dist = THREE.MathUtils.clamp(st4.orb.dist * Math.exp(e.deltaY * 0.0011), 1.65 * SR, 9 * SR); }
  else if (st4.modo === 'occhi') st4.rotella = THREE.MathUtils.clamp(st4.rotella - e.deltaY * 0.004, -1.6, 1.6);   // nel cammino: avanti e indietro
}, { capture: true, passive: false });
cv.addEventListener('dblclick', (e) => { if (prendi(e)) e.stopImmediatePropagation(); }, true);
addEventListener('keydown', (e) => {
  if (META && e.code === 'Escape') { annullaMeta(); e.stopImmediatePropagation(); return; }
  // con la pagina aperta i tasti sono suoi (la pagina li trattiene: ad app.js non arrivano); Esc la chiude
  if (scheda.classList.contains('aperta')) {
    if (e.code === 'Escape') { chiudiScheda(); e.stopImmediatePropagation(); return; }
    if (!scheda.contains(e.target)) {
      e.stopImmediatePropagation();
      if (e.code === 'Space') { e.preventDefault(); scheda.scrollBy({ top: (e.shiftKey ? -0.85 : 0.85) * scheda.clientHeight }); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); apriScheda(corrente + (e.key === 'ArrowLeft' ? -1 : 1)); }
    }
    return;
  }
  if (e.code === 'Space' && e.target && e.target.closest && e.target.closest('#t4-indice')) return;   // l'indice tiene i suoi tasti
  // 18/12 sera («navigando nell'ipersfera ogni tanto si bloccano musica e filmato»): fuori la barra spaziatrice arrivava
  // ad app.js, che la usa per la pausa, e fermava film e musica insieme. Nell'ipersfera non ferma piu' niente
  if (st4.modo !== 'dentro' && e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  // revisione 18/12: X e Backspace valgono solo a opera cominciata e senza la presentazione aperta (prima, X sulla
  // pagina d'avvio faceva uscire dalla stanza prima di entrarvi, e l'ingresso saltava)
  if (!TU4.entrato || st4.modo === 'ingresso' || document.getElementById('testo').classList.contains('aperto')) return;
  if (e.code === 'KeyX' && !e.repeat) { if (st4.modo === 'dentro') esci(); else if (st4.modo === 'fuori') rientra(); }
  if (e.code === 'Backspace' && !e.repeat && bIndietro.classList.contains('visibile')) { e.preventDefault(); indietro(); }
}, true);
// film e musica non devono incepparsi. Se il video dovrebbe andare (non in pausa, dati pronti) ma il suo tempo resta
// fermo per due secondi, riparte da dove e'; se il sistema sospende il contesto del suono (che porta anche il film: la
// musica e' la sua traccia), riprende subito e a ogni gesto. Ogni intervento si conta (TU4.blocchi) per le verifiche
{
  let tPrec = -1, fermo = 0;
  TU4.blocchi = { riavvii: 0, attese: [], suono: 0 };
  video.addEventListener('waiting', () => { const a = TU4.blocchi.attese; a.push([+video.currentTime.toFixed(2), st4.modo]); if (a.length > 40) a.shift(); });
  const sveglia = () => { if (AC && AC.state !== 'running' && AC.state !== 'closed') { TU4.blocchi.suono++; AC.resume().catch(() => {}); } };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, sveglia, { capture: true, passive: true });
  setInterval(() => {
    sveglia();
    if (video.paused || video.seeking || video.ended || document.visibilityState !== 'visible') { fermo = 0; tPrec = video.currentTime; return; }
    const t = video.currentTime; fermo = Math.abs(t - tPrec) < 1e-3 ? fermo + 0.5 : 0; tPrec = t;
    if (fermo >= 2 && video.readyState >= 3) { fermo = 0; TU4.blocchi.riavvii++; video.currentTime = Math.min(t + 0.04, video.duration - 0.05 || t); video.play().catch(() => {}); }
  }, 500);
}

// ------------------------------------------------------------------ il testo lungo: l'indice, la pagina, la memoria
// 18/12 notte. L'autore: «usa come possibilità di navigazione nell'ipersfera (a destra al posto dei contatori che si hanno
// nella sfera) anche i punti propri del vecchio PDF; curane l'edizione, in sovrimpressione come il testo breve». Fuori, a
// destra, dove dentro stanno i contatori: l'indice delle sezioni, e in cima la tavola dei sei giri col punto di adesso.
// Toccando una sezione (nell'indice, o il suo titolo nella luce) ci si volge verso la sua cella e la pagina si dispiega
// dal punto in cui la cella sta sullo schermo, in sovrimpressione come il testo breve. Chiusa la pagina si resta rivolti
// alla cella; la sua membrana conserva un poco d'inchiostro in piu' (la memoria della lettura, mai una spunta). Fra la 13
// e la 31, che citano la stessa frase, si passa attraverso la frase: resta ferma e il testo cambia attorno a lei. La 32
// sta oltre la firma della 31: nell'indice la firma la precede; nella pagina, la firma traspare dal foglio di prima.
const NUMERO = (z) => (/^\d+$/.test(z.id) ? z.id : '');
const BREVE = { prologo: 'P', riferimenti: 'R' };
const PARTE = (z) => (z.parte && z.parte.toLowerCase() !== String(z.titolo).toLowerCase() ? z.parte : '');
const RIDUCI = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRASE_CERNIERA = 'Tu, mi hai ridotto a un tu e quindi a un altro io.';
const CERNIERE = { '13': '31', '31': '13' };
const ADIACENTI = SEZ.map(() => new Set());                              // dalle facce delle celle, quando arrivano
let ULTIMA = -1;                                                        // l'ultima sezione letta (chiusa la pagina)
const stile = document.createElement('style');
stile.textContent = `
/* 257.4, l'autore: «ridai più colore ai contatori». I loro colori vengono dal film (app.js, col7): il blu di cio' che
   passa (accesso, trasporto, capacita', traccia, traiettoria), il rosso di cio' che resiste o costa (inibizione, carico,
   residuo, perdita), con la saturazione tenuta fra 0,42 e 0,72. app.js non si tocca: se ne raddoppia la saturazione sulla
   tela su cui li disegna; i bianchi e i grigi restano quelli, le cifre restano leggibili */
#frase { filter: saturate(2.2); }
/* 257 («non voglio più per essa l'avorio. via quella tinta. usa la scala di grigi»): nella luce anche la pagina, i tasti,
   i numeri e le tavole lasciano l'avorio e il bistro per i grigi della parete (stessa luminanza, grafite per l'inchiostro) */
/* 18/12 notte, l'autore: «i tasti dei punti del vecchio pdf li voglio in basso a destra, al posto di quelli dei contatori.
   nell'ipersfera questi ultimi non servono (tranne quello della musica)». Fuori la musica resta al suo posto; dove
   stavano film, frase, contatori e presentazione stanno i numeri delle sezioni, sette per riga, l'ultima allineata
   alla musica. Sopra, toccandoli o passandoci sopra, la parte e il titolo. */
#t4-indice { position: fixed; right: 14px; bottom: 18px; z-index: 3; display: flex; flex-direction: column; align-items: flex-end; gap: 7px;
  font: 12.5px/1 Georgia, 'Times New Roman', serif; color: rgba(31, 31, 31, 0.92);
  opacity: 0; visibility: hidden; transform: translateY(8px); transition: opacity 0.7s, transform 0.7s, visibility 0s linear 0.7s; }
body.t4-indice #t4-indice { opacity: 1; visibility: visible; transform: none; transition: opacity 0.7s, transform 0.7s, visibility 0s; }
body.fuori #tasti button:not(#musica), body.t4-indice #tasti button:not(#musica) { visibility: hidden; pointer-events: none; }
#t4-indice .didascalia { max-width: 300px; min-height: 2.4em; padding: 0 2px; display: flex; flex-direction: column; justify-content: flex-end;
  font-style: italic; font-size: 13.5px; line-height: 1.3; text-align: right; color: rgba(23, 23, 23, 0.95); pointer-events: none;
  text-shadow: 0 0 4px rgba(241, 239, 237, 1), 0 0 10px rgba(241, 239, 237, 0.95), 0 0 18px rgba(241, 239, 237, 0.8); opacity: 0; transition: opacity 0.3s; }
#t4-indice .didascalia.vista { opacity: 1; }
#t4-indice .didascalia b { display: block; font-weight: normal; font-style: normal; font-size: 9.5px; letter-spacing: 0.16em; color: rgba(69, 68, 68, 0.95); margin-bottom: 3px; }
#t4-indice ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(7, 26px); gap: 5px; }
#t4-indice li { margin: 0; }
#t4-indice li.voce:first-of-type { grid-column-start: 2; }
#t4-indice li.parte, #t4-indice li.oltre { display: none; }
#t4-indice button { width: 26px; height: 26px; padding: 0; display: flex; align-items: center; justify-content: center; border-radius: 50%;
  border: 1px solid rgba(48, 48, 47, 0.36); background: rgba(247, 245, 243, 0.6); box-shadow: 0 1px 5px rgba(43, 43, 42, 0.1);
  font: inherit; color: rgba(48, 48, 47, 0.86); cursor: pointer; transition: background 0.3s, color 0.3s, border-color 0.3s; }
#t4-indice .n { font-variant-numeric: oldstyle-nums; }
#t4-indice .n:empty::before { content: attr(data-breve); font-style: italic; }
#t4-indice .t { display: none; }
#t4-indice button:hover, #t4-indice button:focus-visible { border-color: rgba(32, 31, 31, 0.8); color: #101010; outline: none; }
#t4-indice button.letta { border-color: rgba(32, 31, 31, 0.62); color: rgba(15, 15, 15, 1); }
#t4-indice button.corrente { background: rgba(33, 33, 33, 0.84); border-color: rgba(33, 33, 33, 0.84); color: #f1efed; }
#t4-indice button.oltre .n { font-style: italic; }
body.t4-indice #tasti.quieto ~ #t4-indice { opacity: 0.62; }   /* fermi, i numeri si acquietano coi tasti */
@media (max-width: 900px), (max-height: 640px) {
  #t4-indice ol { grid-template-columns: repeat(7, 24px); gap: 4px; }
  #t4-indice button { width: 24px; height: 24px; font-size: 11.5px; }
  #t4-indice .didascalia { max-width: 210px; font-size: 12.5px; }
}
/* 251.6 («quando apro il testo dei numeri è un po' scattoso»): la pagina si apriva con un cerchio (clip-path) che il
   browser ridisegnava a ogni fotogramma, testo e figure compresi, mentre la scena girava verso la cella. Ora si apre dal
   numero con trasparenza e scala, che la scheda grafica compone senza ridisegnare: lo stesso gesto, senza scatti */
#t4-lettura { position: fixed; inset: 0; z-index: 6; background: rgba(0, 0, 0, 0.84); overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-y;
  visibility: hidden; opacity: 0; transform: scale(0.9); transform-origin: var(--ox, 50%) var(--oy, 50%); will-change: opacity, transform;
  transition: opacity 0.45s ease, transform 0.6s cubic-bezier(0.32, 0.72, 0.2, 1), visibility 0s linear 0.6s; }
#t4-lettura.aperta { visibility: visible; opacity: 1; transform: none; transition: opacity 0.45s ease, transform 0.6s cubic-bezier(0.32, 0.72, 0.2, 1), visibility 0s; }
@media (prefers-reduced-motion: reduce) { #t4-lettura, #t4-lettura.aperta { transform: none; transition: opacity 0.2s, visibility 0s; } }
/* 285: accanto alle due pagine, sul nero, la barra di scorrimento del browser restava bianca */
#t4-lettura, #testo { color-scheme: dark; scrollbar-width: thin; scrollbar-color: rgba(200, 205, 215, 0.34) transparent; }
#t4-lettura .pagina { position: relative; max-width: 36em; margin: 0 auto; padding: 9vh 28px 14vh; color: #c9ced6; font: 17px/1.62 Georgia, 'Times New Roman', serif; }
#t4-lettura .pagina > *, #t4-lettura .corpo > * { transition: opacity 0.45s; }
#t4-lettura .pagina.svanisce > :not(.corpo), #t4-lettura .pagina.svanisce .corpo > :not(.cerniera) { opacity: 0; }
#t4-lettura .pagina.volta > * { opacity: 0; transition-duration: 0.2s; }   /* 283: da una sezione all'altra */
#t4-lettura .cifra { font: 118px/0.86 Georgia, 'Times New Roman', serif; height: 0.9em; margin: 0 0 12px -5px; color: transparent;
  background: repeating-linear-gradient(115deg, rgba(214, 220, 230, 0.9) 0 1.1px, rgba(214, 220, 230, 0) 1.1px 3.6px);
  -webkit-background-clip: text; background-clip: text; -webkit-text-stroke: 0.7px rgba(214, 220, 230, 0.62); }
#t4-lettura .cifra:empty { display: none; }
#t4-lettura .parte { font-variant: small-caps; letter-spacing: 0.12em; font-size: 13px; color: #8a929e; margin: 0 0 4px; min-height: 1px; }
#t4-lettura h2 { font-weight: normal; font-size: 30px; line-height: 1.25; color: #e2e5ea; margin: 0 0 1.2em; letter-spacing: 0.01em; }
#t4-lettura h3 { font-weight: normal; font-variant: small-caps; letter-spacing: 0.08em; font-size: 19px; color: #e2e5ea; margin: 1.8em 0 0.5em; }
#t4-lettura p { margin: 0 0 0.9em; }
#t4-lettura .cit { margin: 0.2em 0 1em 1.4em; color: #dde1e7; }
#t4-lettura .fonte { margin: -0.6em 0 1.2em 1.4em; font-size: 14px; color: #8a929e; }
#t4-lettura .voce { margin: 0 0 0.45em 1em; } #t4-lettura .voce + p:not(.voce) { margin-top: 1.3em; }
#t4-lettura .voce.tempo { display: grid; grid-template-columns: 8.4em 1fr; column-gap: 1.1em; } #t4-lettura .voce .durata { color: #e2e5ea; }
@media (max-width: 560px) { #t4-lettura .voce.tempo { grid-template-columns: 7.4em 1fr; margin-left: 0; } }
#t4-lettura .firma { text-align: right; letter-spacing: 0.18em; margin: 2.2em 0 0; color: #c8ccd4; }
#t4-lettura .firma + .fonte { text-align: right; letter-spacing: 0.18em; margin: 0.15em 0 1.2em; font-size: 17px; color: #c8ccd4; }
#t4-lettura sup { font-size: 0.7em; }
#t4-lettura .cerniera { position: relative; }
#t4-lettura .cerniera .frase { cursor: pointer; border-bottom: 1px solid rgba(214, 220, 230, 0.16); transition: border-color 0.3s; }
#t4-lettura .cerniera .frase:hover, #t4-lettura .cerniera .frase:focus-visible { border-bottom-color: rgba(214, 220, 230, 0.6); outline: none; }
#t4-lettura .cerniera .w1, #t4-lettura .cerniera .w2 { transition: letter-spacing 1s ease, color 1s ease; }
#t4-lettura .cerniera .acc { letter-spacing: 0.16em; margin-right: -0.16em; color: #ffffff; }
#t4-lettura .cerniera .margine { position: absolute; left: -2.2em; top: 0.18em; font-size: 12px; letter-spacing: 0.06em; color: #6f7784; font-variant-numeric: oldstyle-nums; }
#t4-lettura .accanto { margin: 2.6em 0 0; font-size: 14.5px; line-height: 1.7; color: #8a929e; }
#t4-lettura .accanto:empty { display: none; }
#t4-lettura .accanto button { font: inherit; color: #b8c0cc; background: none; border: 0; padding: 0 0.08em; cursor: pointer;
  text-decoration: underline; text-decoration-color: rgba(184, 192, 204, 0.3); text-underline-offset: 0.18em; }
#t4-lettura .accanto button:hover, #t4-lettura .accanto button:focus-visible { color: #eef0f4; text-decoration-color: rgba(238, 240, 244, 0.7); outline: none; }
#t4-lettura .passi { display: flex; justify-content: space-between; gap: 18px; margin-top: 1.4em; }
#t4-lettura .passi button { font: 15px/1.4 Georgia, serif; background: none; border: none; color: #a9b4c4; cursor: pointer; padding: 10px 0; text-align: left; max-width: 48%; }
#t4-lettura .passi .succ { text-align: right; margin-left: auto; }
#t4-lettura .passi button:hover, #t4-lettura .passi button:focus-visible { color: #eef0f4; outline: none; }
#t4-lettura .passi button:disabled { visibility: hidden; }
#t4-lettura .chiudi { position: sticky; top: 14px; float: right; margin: 14px 16px 0 0; width: 38px; height: 38px; border-radius: 50%; font-size: 22px; line-height: 1;
  color: #c9ced6; background: rgba(0, 0, 0, 0.5); border: 1px solid rgba(200, 205, 215, 0.35); cursor: pointer; z-index: 2; }
#t4-lettura figure { margin: 0.6em 0 1.8em; } #t4-lettura figure canvas { width: 100%; display: block; border-radius: 2px; box-shadow: 0 2px 22px rgba(0, 0, 0, 0.55); }
#t4-lettura figcaption { font-size: 13.5px; color: #8a929e; margin-top: 9px; line-height: 1.5; }
#t4-lettura .trasparenza { display: none; position: absolute; top: 3.4vh; left: 28px; transform: scaleX(-1); flex-direction: column; align-items: flex-end;
  letter-spacing: 0.18em; color: rgba(200, 204, 212, 0.11); pointer-events: none; user-select: none; }
#t4-lettura .pagina.oltre .trasparenza { display: flex; }
#t4-lettura .coda { height: 0; }
@media (max-width: 760px) { #t4-lettura .pagina { padding: 7vh 20px 12vh; font-size: 16px; } #t4-lettura .cifra { font-size: 88px; } #t4-lettura h2 { font-size: 25px; }
  #t4-lettura .cerniera .margine { left: -1.6em; font-size: 11px; } }
/* 250 e brief 224 §15 («le membrane dei testi sono il luogo in cui la luce dell'ipersfera acquista una consistenza
   sufficiente per diventare pagina»): nella luce la pagina non e' piu' un foglio nero calato sulla carta, ma la stessa
   carta condensata, traslucida: lascia intravedere, sfocato, il luogo da cui si e' aperta (lo sguardo si volge alla sua
   cella), e attraversando una frontiera la filigrana prosegue e si trasforma con lo sguardo. Inchiostro per il testo */
/* 251.6 («quando apro il testo dei numeri è un po' scattoso»): niente sfocatura dietro la carta. Il browser la
   ricalcolava a ogni fotogramma sulla scena che gira (la cella che viene davanti), insieme al cerchio che si apre */
body.fuori:not(.notte) #t4-lettura { background: rgba(239, 237, 235, 0.85); }
body.fuori:not(.notte) #t4-lettura .pagina { color: #252525; }
body.fuori:not(.notte) #t4-lettura h2, body.fuori:not(.notte) #t4-lettura h3 { color: #171716; }
body.fuori:not(.notte) #t4-lettura .parte, body.fuori:not(.notte) #t4-lettura .fonte, body.fuori:not(.notte) #t4-lettura .accanto, body.fuori:not(.notte) #t4-lettura figcaption { color: #636261; }
body.fuori:not(.notte) #t4-lettura .cit { color: #1c1c1c; }
body.fuori:not(.notte) #t4-lettura .firma, body.fuori:not(.notte) #t4-lettura .firma + .fonte { color: #323231; }
body.fuori:not(.notte) #t4-lettura .cifra { background: repeating-linear-gradient(115deg, rgba(36, 36, 35, 0.82) 0 1.1px, rgba(36, 36, 35, 0) 1.1px 3.6px);
  -webkit-background-clip: text; background-clip: text; -webkit-text-stroke: 0.7px rgba(36, 36, 35, 0.5); }
body.fuori:not(.notte) #t4-lettura .cerniera .frase { border-bottom-color: rgba(48, 48, 47, 0.22); }
body.fuori:not(.notte) #t4-lettura .cerniera .frase:hover, body.fuori:not(.notte) #t4-lettura .cerniera .frase:focus-visible { border-bottom-color: rgba(48, 48, 47, 0.6); }
body.fuori:not(.notte) #t4-lettura .cerniera .acc { color: #0e1430; }
body.fuori:not(.notte) #t4-lettura .cerniera .margine { color: #7d7d7b; }
body.fuori:not(.notte) #t4-lettura .accanto button { color: #323231; text-decoration-color: rgba(48, 48, 47, 0.3); }
body.fuori:not(.notte) #t4-lettura .accanto button:hover, body.fuori:not(.notte) #t4-lettura .accanto button:focus-visible { color: #101010; text-decoration-color: rgba(16, 16, 16, 0.7); }
body.fuori:not(.notte) #t4-lettura .passi button { color: #4e4e4d; }
body.fuori:not(.notte) #t4-lettura .passi button:hover, body.fuori:not(.notte) #t4-lettura .passi button:focus-visible { color: #101010; }
body.fuori:not(.notte) #t4-lettura .chiudi { color: #252525; background: rgba(247, 245, 243, 0.75); border-color: rgba(48, 48, 47, 0.35); }
body.fuori:not(.notte) #t4-lettura figure canvas { box-shadow: 0 1px 10px rgba(43, 43, 42, 0.16); }
body.fuori:not(.notte) #t4-lettura .trasparenza { color: rgba(48, 48, 47, 0.1); }
body.fuori #gira { display: none; }   /* l'invito del sito a girare il telefono vale nella stanza: nella luce cadeva sui numeri */
.t4-voce, .t4-confine { position: fixed; left: 0; top: 0; z-index: 2; pointer-events: none; opacity: 0; will-change: transform, opacity;
  font: italic 15px/1.45 Georgia, 'Times New Roman', serif; color: #191918; text-align: center; max-width: 24em;
  text-shadow: 0 0 5px rgba(241, 239, 237, 1), 0 0 12px rgba(241, 239, 237, 0.95), 0 0 22px rgba(241, 239, 237, 0.8); }
.t4-voce b { display: block; font-style: normal; font-weight: normal; font-size: 13.5px; letter-spacing: 0.1em; color: #323231; margin-bottom: 4px; }
.t4-confine { font-size: 14.5px; max-width: 27em; color: #1d1d1d; }
.t4-confine .acc { font-style: normal; text-transform: uppercase; letter-spacing: 0.16em; margin-right: -0.16em; font-size: 0.84em; color: #0e1430; }
body.fuori #guida.quieto, body.fuori #tasti.quieto { opacity: 0.62; }   /* sulla carta un quarto di opacita' non si vede */
/* 251.3 («renderei un pochino più trasparenti i bianchi»): nella luce i tasti chiari lasciano vedere di più quel che coprono */
body.fuori:not(.notte) #tasti button, body.fuori:not(.notte) #modi button { background: rgba(247, 245, 243, 0.62); color: rgba(25, 25, 25, 0.94); border-color: rgba(48, 48, 47, 0.48); box-shadow: 0 1px 7px rgba(43, 43, 42, 0.12); }
body.fuori:not(.notte) #t4-passo { background: rgba(247, 245, 243, 0.72); }
body.fuori:not(.notte) #t4-rientra, body.fuori:not(.notte) #t4-indietro { background: rgba(247, 245, 243, 0.56); }
body.fuori:not(.notte) #tasti button:hover, body.fuori:not(.notte) #modi button:hover { color: #101010; border-color: rgba(48, 48, 47, 0.65); }
body.fuori:not(.notte) #tasti button.attivo, body.fuori:not(.notte) #modi button.attivo, body.fuori:not(.notte) #modi button.t4-attivo { background: rgba(33, 33, 33, 0.84); color: #f1efed; }
body.fuori:not(.notte) #modi button.attivo:not(.t4-attivo) { background: rgba(247, 245, 243, 0.62); color: rgba(25, 25, 25, 0.94); }
body.fuori:not(.notte) #leva, body.fuori:not(.notte) #quota { background: radial-gradient(circle at 50% 50%, rgba(250, 248, 246, 0.5), rgba(224, 223, 220, 0.35) 70%); border-color: rgba(48, 48, 47, 0.3); }
body.fuori:not(.notte) #guida .segno, body.fuori:not(.notte) #guida .anello { stroke: rgba(42, 41, 41, 0.45); }
body.fuori:not(.notte) #guida .pomo { background: radial-gradient(circle at 38% 34%, rgba(44, 43, 43, 0.9), rgba(62, 62, 61, 0.45) 46%, rgba(82, 81, 81, 0.1) 76%); }
/* fuori il mouse e la casa non hanno senso: si nascondono; gli altri tasti di sinistra diventano dell'ipersfera */
#t4-passo.gira-ora { opacity: 0.78; }
#t4-indice .didascalia, #t4-passo .t i { display: none !important; }
/* telefono in verticale, fuori (urti misurati a 390x844 il 18/12): la ghiera a sinistra, i numeri a destra su 5
   colonne, la musica sopra la ghiera, il tasto del percorso piu' in alto */
/* fuori la musica sta subito a sinistra dei numeri, alla loro base: a 800 px di larghezza, al suo posto di dentro, urtava
   il tasto del percorso (misurato il 18/12; posaMusica) */
body.t4-indice #musica { position: fixed; right: var(--t4-mus-r, 14px); bottom: var(--t4-mus-b, 14px); left: auto; }
@media (max-width: 560px) and (orientation: portrait) {
  /* nei viaggi e nel volo i numeri non ci sono: la musica va al loro posto (a 390x844 urtava la ghiera e la barra) */
  body.fuori.t4-nella #musica { position: fixed; right: 14px; bottom: 14px; left: auto; top: auto; }
  body.t4-indice #t4-indice { right: 12px; bottom: 14px; }
  body.t4-indice #t4-indice ol { grid-template-columns: repeat(5, 24px); gap: 4px; }
  body.t4-indice #musica { position: fixed; left: 16px; bottom: 140px; right: auto; }
  body.fuori #t4-percorso { bottom: 232px !important; }
}
/* fuori, a sinistra: il film e i quattro viaggi, in una riga sopra la ghiera; il volo col mouse e la casa si nascondono.
   Accanto alla barra la riga urtava il tasto del percorso (misurato il 18/12 a 1024x768 e 844x390) e, in verticale, i numeri */
/* 285: la fila cade sull'ultima riga dei contatori («SCALA»), che all'uscita restano accesi per quasi tutto il passaggio: ci va
   solo quando loro si sono spenti (t4-riga e --t4m, in prima()). Fino ad allora i tasti restano dove stanno dentro */
body.fuori.t4-riga #modi button#mouse, body.fuori.t4-riga #modi button#centro { display: none; }
body.fuori.t4-riga #modi { position: fixed; left: 16px; bottom: 143px; grid-template-columns: repeat(5, 34px); }
body.fuori.t4-transito #modi { opacity: var(--t4m, 1); }
#modi button { transition: opacity 0.6s; }
body.fuori.t4-transito #modi button { opacity: 0.35; pointer-events: none; }
#legenda .col.t4-leg { max-width: 29em; }
/* 18/12 mattina: il nome del viaggio sopra la fila; fermi, il tasto del viaggio resta segnato ma aperto */
#t4-viaggio { position: fixed; left: 16px; top: 0; z-index: 4; pointer-events: none; opacity: 0; transition: opacity 0.35s;
  font: italic 14px Georgia, 'Times New Roman', serif; letter-spacing: 0.02em; white-space: nowrap;
  color: rgba(32, 31, 31, 0.92); background: rgba(247, 245, 243, 0.8); border: 1px solid rgba(55, 54, 54, 0.2); border-radius: 14px; padding: 3px 11px 4px; }
#t4-viaggio.visibile { opacity: 1; }
body.fuori:not(.notte) #modi button.t4-attivo.t4-fermo { background: rgba(247, 245, 243, 0.74); color: rgba(25, 25, 25, 0.95); box-shadow: inset 0 0 0 1.5px rgba(33, 33, 33, 0.8); }
/* NERA: numeri, nome del viaggio, tasto attivo in campo scuro; il resto e' gia' lo stile della stanza */
body.notte #t4-indice { color: rgba(226, 229, 235, 0.92); }
body.notte #t4-indice button { border-color: rgba(176, 186, 206, 0.4); background: rgba(6, 7, 9, 0.84); color: rgba(226, 230, 238, 0.96); box-shadow: none; }
body.notte #t4-indice button:hover, body.notte #t4-indice button:focus-visible { border-color: rgba(236, 240, 247, 0.85); color: #fff; }
body.notte #t4-indice button.letta { border-color: rgba(214, 221, 234, 0.75); color: #fff; }
body.notte #t4-indice button.corrente { background: rgba(224, 228, 236, 0.9); border-color: rgba(224, 228, 236, 0.9); color: #101114; }
body.fuori.notte #tasti button, body.fuori.notte #modi button { background: rgba(6, 7, 9, 0.84); color: rgba(226, 230, 238, 0.96); border-color: rgba(176, 186, 206, 0.5); }
body.fuori.notte #tasti button:hover, body.fuori.notte #modi button:hover { color: #fff; border-color: rgba(236, 240, 247, 0.8); }
body.fuori.notte #modi button.t4-attivo { background: rgba(224, 228, 236, 0.88); color: #101114; border-color: rgba(224, 228, 236, 0.9); box-shadow: none; }
body.fuori.notte #modi button.t4-attivo.t4-fermo { background: rgba(8, 9, 12, 0.7); color: #fff; box-shadow: inset 0 0 0 1.5px rgba(224, 228, 236, 0.85); }
body.fuori.notte #modi button.attivo:not(.t4-attivo) { background: rgba(8, 9, 12, 0.6); box-shadow: none; }
body.notte #t4-viaggio { color: rgba(236, 238, 242, 0.95); background: rgba(8, 9, 12, 0.72); border-color: rgba(176, 186, 206, 0.35); }
body.notte .t4-voce, body.notte .t4-confine { color: #e6e8ec; text-shadow: 0 0 5px #000, 0 0 12px rgba(0, 0, 0, 0.9); }
body.fuori.notte #guida .segno, body.fuori.notte #guida .anello { stroke: rgba(226, 231, 240, 0.8); }
body.fuori.notte #leva, body.fuori.notte #quota { background: rgba(6, 7, 9, 0.8); }
body.fuori.notte #guida.quieto, body.fuori.notte #tasti.quieto { opacity: 0.86; }
body.fuori #segui { order: 1; } body.fuori #presente { order: 2; } body.fuori #dentro { order: 3; } body.fuori #giro { order: 4; } body.fuori #voltati { order: 5; }
body.fuori:not(.t4-riga) #modi button { order: 0; }
@media (max-height: 480px) { body.fuori.t4-riga #modi { left: 12px; bottom: 117px; grid-template-columns: repeat(5, 30px); } }
@media (max-width: 560px) and (orientation: portrait) { body.fuori.t4-riga #modi { bottom: 184px; } }   /* sopra la musica */
/* l'ingresso: solo transito, nessun comando */
body.t4-ingresso #guida, body.t4-ingresso #tasti, body.t4-ingresso #t4-percorso, body.t4-ingresso #t4-indice { opacity: 0 !important; pointer-events: none !important; }
`;
document.head.appendChild(stile);

// --- la tavola dei sei giri: per ogni giro del film, quanto la relazione sta nella luce (sopra la riga della parete) o
// nella stanza (sotto). Sulle verticali del «noi» (f410) e del «solo» (f740) un punto pieno se cadono al centro della
// stanza, vuoto se cadono all'infinito; le sei traversate della parete; a f857 (lo scarto massimo) la relazione, a ogni
// giro, tocca la parete senza attraversarla. Dai dati, come la scena (iper_dati.json); verificata il 18/12.
const F_NOI = 410, F_SOLO = 740, F_MAX = 857;
const RE6 = [];
for (let g = 0; g < 6; g++) { const a = new Float32Array(NF); for (let k = 0; k < NF; k++) a[k] = qRel(g * NF + k - INIZIO, _q)[3]; RE6.push(a); }
const ROMANI = ['I', 'II', 'III', 'IV', 'V', 'VI'];
// 285: la pagina e' nera e i grafici vi stavano come pannelli bianchi. Si disegnano con l'inchiostro della pagina in cui
// stanno: chiaro sul nero, scuro sulla carta (la lettura chiara, che resta nella pagina di lavoro)
function tintaGrafico() {
  const m = (getComputedStyle(scheda.querySelector('.pagina')).color.match(/[\d.]+/g) || []).map(Number), nero = m[0] + m[1] + m[2] > 384;
  return nero
    ? { fondo: 'rgba(0, 0, 0, 0.5)', vuoto: '#08080a', inc: 'rgba(214, 220, 230,', scritte: '#a2aab6', segno: '#f4f6fa', filo: (k) => `rgb(${inchiostro(k).map((v) => Math.round(110 + 145 * v)).join(',')})` }
    : { fondo: '#e9e7e5', vuoto: '#e9e7e5', inc: 'rgba(36, 36, 35,', scritte: '#494948', segno: '#11141a', filo: (k) => `rgb(${inchiostro(k).map((v) => Math.round(v * 215)).join(',')})` };
}
function disegnaGiri(c, W, H, mini) {
  const K = tintaGrafico();
  const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1)), x = c.getContext('2d');
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
  if (!mini) { x.fillStyle = K.fondo; x.fillRect(0, 0, W, H); }
  const L = mini ? 20 : 46, R = mini ? 4 : 18, T = mini ? 4 : 34, B = mini ? 4 : 30, gap = mini ? 3 : 9;
  const hs = (H - T - B - 5 * gap) / 6, X = (k) => L + k / (NF - 1) * (W - L - R), inc = K.inc;
  for (let g = 0; g < 6; g++) {
    const y0 = T + g * (hs + gap), mid = y0 + hs / 2, A = hs / 2 * 0.9, re = RE6[g], Y = (v) => mid - v * A;
    // la meta' buia, a tratteggio (come nelle incisioni); la luce e' la carta
    x.save(); x.beginPath(); x.rect(X(0), mid, X(NF - 1) - X(0), hs / 2); x.clip();
    x.strokeStyle = inc + (mini ? '0.16)' : '0.13)'); x.lineWidth = mini ? 0.6 : 0.7;
    for (let s = X(0) - hs; s < X(NF - 1) + hs; s += mini ? 3 : 4) { x.beginPath(); x.moveTo(s, mid); x.lineTo(s - hs * 0.55, mid + hs / 2); x.stroke(); }
    x.restore();
    x.strokeStyle = inc + '0.5)'; x.lineWidth = mini ? 0.6 : 0.8; x.beginPath(); x.moveTo(X(0), mid); x.lineTo(X(NF - 1), mid); x.stroke();
    x.fillStyle = inc + '0.8)'; x.font = `${mini ? 'italic 8.5px' : 'italic 13px'} Georgia, serif`; x.textAlign = 'right'; x.textBaseline = 'middle';
    x.fillText(ROMANI[g], L - (mini ? 4 : 10), mid);
    // il filo: nel colore del film; dove il montaggio taglia, si strappa
    x.lineWidth = mini ? 1.05 : 1.5; x.lineCap = 'round';
    for (let k = 1; k < NF; k++) {
      if (Math.abs(re[k] - re[k - 1]) > 0.3) continue;
      x.strokeStyle = K.filo(k); x.beginPath(); x.moveTo(X(k - 1), Y(re[k - 1])); x.lineTo(X(k), Y(re[k])); x.stroke();
    }
    // le traversate: un segno breve dove il filo passa la parete
    x.strokeStyle = inc + '0.85)'; x.lineWidth = mini ? 0.8 : 1;
    for (let k = 1; k < NF; k++) if (Math.sign(re[k]) !== Math.sign(re[k - 1]) && Math.abs(re[k] - re[k - 1]) < 0.3) {
      const xk = X(k - 1 + re[k - 1] / (re[k - 1] - re[k])); x.beginPath(); x.moveTo(xk, mid - (mini ? 3 : 6)); x.lineTo(xk, mid + (mini ? 3 : 6)); x.stroke();
    }
    // il «noi» e il «solo»: pieno al centro della stanza, vuoto all'infinito
    for (const f of [F_NOI, F_SOLO]) {
      const v = re[f], xx = X(f), yy = Y(v), r = mini ? 2 : 3.6; x.beginPath(); x.arc(xx, yy, r, 0, 2 * Math.PI);
      if (v < 0) { x.fillStyle = inc + '0.95)'; x.fill(); } else { x.fillStyle = K.vuoto; x.fill(); x.lineWidth = mini ? 0.9 : 1.2; x.strokeStyle = inc + '0.95)'; x.stroke(); }
    }
  }
  // le verticali, sopra tutto, e il fotogramma della distanza massima
  x.setLineDash(mini ? [1.5, 2] : [2, 3]); x.strokeStyle = inc + '0.42)'; x.lineWidth = mini ? 0.6 : 0.8;
  for (const f of [F_NOI, F_SOLO]) { x.beginPath(); x.moveTo(X(f), T - (mini ? 2 : 8)); x.lineTo(X(f), H - B + (mini ? 1 : 4)); x.stroke(); }
  x.setLineDash(mini ? [0.6, 2.4] : [0.8, 3.2]); x.strokeStyle = inc + '0.36)';
  x.beginPath(); x.moveTo(X(F_MAX), T - (mini ? 1 : 4)); x.lineTo(X(F_MAX), H - B + (mini ? 1 : 4)); x.stroke(); x.setLineDash([]);
  if (!mini) {
    x.fillStyle = inc + '0.85)'; x.font = 'italic 13px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillText('«noi»', X(F_NOI), T - 13); x.fillText('«solo»', X(F_SOLO), T - 13);
    x.font = 'italic 11.5px Georgia, serif'; x.fillStyle = inc + '0.6)'; x.textAlign = 'left'; x.fillText('scarto massimo', X(F_MAX) + 7, T - 13); x.textAlign = 'center';
    x.font = '11px Georgia, serif'; x.fillStyle = inc + '0.65)';
    for (const s of [0, 10, 20, 30, 40, 50, 60, 70]) x.fillText(`${s}″`, X(Math.min(NF - 1, s * FPS)), H - 10);
  }
}
function tavolaSeiGiri() {
  const fig = document.createElement('figure'), c = document.createElement('canvas'), W = 680, H = 470;
  disegnaGiri(c, W, H, false); c.style.aspectRatio = `${W} / ${H}`; c.setAttribute('role', 'img');
  c.setAttribute('aria-label', 'Tavola dei sei giri della relazione fra le bobine');
  const cap = document.createElement('figcaption');
  cap.textContent = 'I sei giri del filo. In ogni riga la linea è la parete: sopra il fuori, sotto la stanza. Sulle verticali il «noi» e il «solo»: '
    + 'un punto pieno quando cadono al centro della stanza, vuoto quando cadono all’infinito. I tratti brevi sono le traversate; '
    + 'sulla verticale punteggiata la relazione tocca la parete e se ne ritrae.';
  fig.append(c, cap); return fig;
}

// --- l'indice
const indice = document.createElement('nav'); indice.id = 't4-indice'; indice.setAttribute('aria-label', 'il testo lungo, sezione per sezione');
const elenco = document.createElement('ol'), didascalia = document.createElement('div');
didascalia.className = 'didascalia'; didascalia.setAttribute('aria-hidden', 'true');
indice.append(didascalia, elenco); document.body.appendChild(indice);
{
  let tieni = null;
  const mostra = (z) => {                                                // sopra i numeri: la parte e il titolo
    clearTimeout(tieni); didascalia.textContent = '';
    const p = PARTE(z); if (p) { const b = document.createElement('b'); b.textContent = p; didascalia.appendChild(b); }
    didascalia.append(document.createTextNode(NUMERO(z) ? `${z.id} · ${z.titolo}` : z.titolo)); didascalia.classList.add('vista');
  };
  const nascondi = () => { clearTimeout(tieni); tieni = setTimeout(() => didascalia.classList.remove('vista'), 900); };
  for (const z of SEZ) {
    const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('span');
    li.className = 'voce'; if (z.id === '32') b.classList.add('oltre');
    b.type = 'button'; b.setAttribute('aria-label', NUMERO(z) ? `${z.id}. ${z.titolo}` : z.titolo);   // il titolo lo dice la didascalia
    n.className = 'n'; n.textContent = NUMERO(z); n.dataset.breve = BREVE[z.id] || ''; t.className = 't'; t.textContent = z.titolo;
    b.append(n, t); b.addEventListener('click', () => { b.blur(); nascondi(); vaiEApri(z.i); });
    b.addEventListener('pointerenter', () => mostra(z)); b.addEventListener('pointerleave', nascondi);
    b.addEventListener('focus', () => mostra(z)); b.addEventListener('blur', nascondi);
    li.appendChild(b); elenco.appendChild(li); z.voceIndice = b;
  }
}
// il riquadro dei numeri (e della musica accanto), da lasciare libero a titoli, cifre e frasi
let tastiR = null, tastiT = -1;
function rettTasti() {
  const ora = performance.now(); if (ora - tastiT < 200 && tastiR) return tastiR; tastiT = ora;
  // revisione 18/12: non solo i numeri. Un titolo cadeva sulla ghiera («25 · Due proprieta' della sfera») e uno sotto
  // «indietro» («23 · ...»): si tengono liberi anche la ghiera con la barra e il tasto del percorso coi suoi due compagni
  tastiR = [];
  if (document.body.classList.contains('t4-indice')) {
    const a = elenco.getBoundingClientRect(), m = document.getElementById('musica'), r = m ? m.getBoundingClientRect() : a;
    tastiR.push([Math.min(a.left, r.left) - 8, Math.min(a.top, r.top) - 8, innerWidth, innerHeight]);
  }
  for (const el of [document.getElementById('guida'), bPasso, bIndietro, bRientra]) {
    if (!el) continue; const b = el.getBoundingClientRect(); if (b.width > 0 && b.height > 0) tastiR.push([b.left - 8, b.top - 8, b.right + 8, b.bottom + 8]);
  }
  return tastiR;
}
const suTasti = (q) => rettTasti().some((t) => q[0] < t[2] && q[2] > t[0] && q[1] < t[3] && q[3] > t[1]);

// --- la pagina
const scheda = document.createElement('div'); scheda.id = 't4-lettura';
scheda.setAttribute('role', 'dialog'); scheda.setAttribute('aria-modal', 'true'); scheda.setAttribute('aria-label', 'una sezione del testo lungo');
scheda.innerHTML = '<button class="chiudi" aria-label="chiudi" title="chiudi (Esc)">×</button><article class="pagina">'
  + '<div class="trasparenza" aria-hidden="true"><span>Tu,</span><span>KLEIS per TER</span></div>'
  + '<div class="cifra" aria-hidden="true"></div><div class="parte"></div><h2></h2><div class="corpo"></div>'
  + '<p class="accanto"></p><nav class="passi"><button class="prec"></button><button class="succ"></button></nav><div class="coda"></div></article>';
document.body.appendChild(scheda);
let corrente = -1;
const qs = (s) => scheda.querySelector(s);
qs('.chiudi').addEventListener('click', () => chiudiScheda());
qs('.prec').addEventListener('click', () => apriScheda(corrente - 1));
qs('.succ').addEventListener('click', () => apriScheda(corrente + 1));
scheda.tabIndex = -1;                                                    // un clic nel testo lascia il fuoco nella pagina
scheda.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' && corrente > 0 && !e.altKey) { e.preventDefault(); apriScheda(corrente - 1); }
  else if (e.key === 'ArrowRight' && corrente < SEZ.length - 1 && !e.altKey) { e.preventDefault(); apriScheda(corrente + 1); }
  e.stopPropagation();                                                   // ad app.js (spazio = pausa, frecce = passi) non arrivano
});
indice.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation(); });
function testoIn(el, s) {                                               // «^Σ» e' l'esponente di ℓ: nodi di testo e <sup>, mai HTML dal file
  for (const pz of String(s || '').split(/(\^Σ)/)) {
    if (pz === '^Σ') { const u = document.createElement('sup'); u.textContent = 'Σ'; el.appendChild(u); } else if (pz) el.appendChild(document.createTextNode(pz));
  }
}
const etichettaDi = (z) => (NUMERO(z) ? `${z.id} · ${z.titolo}` : z.titolo);
// 285: nella 18 la durata e la sua spiegazione si leggevano di seguito, senza nulla fra loro («1 millisecondo Un passo del
// calcolo.»): stanno in due colonne. Le voci della 30 sono frasi intere e restano come sono
const DURATA = /^((?:Circa )?[\d,]+ (?:millisecond[oi]|second[oi]|minuti|ore)) (?=[A-ZÀ-Ú])/;
function riempi(i) {
  const z = SEZ[i], P = qs('.pagina');
  P.classList.toggle('oltre', z.id === '32'); P.style.paddingTop = ''; qs('.coda').style.height = '0px';
  qs('.cifra').textContent = NUMERO(z); qs('.parte').textContent = PARTE(z); qs('h2').textContent = z.titolo;
  const corpo = qs('.corpo'); corpo.innerHTML = '';
  for (const b of z.blocchi || []) {
    if (b.t === 'tavola') { corpo.appendChild(tavolaSeiGiri()); continue; }
    const el = document.createElement(b.t === 'sotto' ? 'h3' : 'p'); if (b.t !== 'p' && b.t !== 'sotto') el.className = b.t;
    const altro = CERNIERE[z.id];
    if (b.t === 'cit' && altro && String(b.x).includes(FRASE_CERNIERA)) {
      // la frase che la 13 e la 31 hanno in comune: ci si passa attraverso (non un collegamento: la frase resta ferma)
      el.classList.add('cerniera');
      const m = document.createElement('span'); m.className = 'margine'; m.setAttribute('aria-hidden', 'true'); m.textContent = altro;
      const f = document.createElement('span'); f.className = 'frase'; f.tabIndex = 0; f.setAttribute('role', 'link');
      f.title = `la stessa frase, nella sezione ${altro}`; f.setAttribute('aria-label', `${FRASE_CERNIERA} La stessa frase, nella sezione ${altro}`);
      f.innerHTML = '«<span class="w1">Tu</span>, mi hai ridotto a <span class="w2">un tu</span> e quindi a un altro io.»';
      f.querySelector(z.id === '13' ? '.w1' : '.w2').classList.add('acc');
      const va = () => attraversaFrase(altro);
      f.addEventListener('click', va); f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); va(); } });
      el.append(m, f);
    } else {
      const m = b.t === 'voce' && DURATA.exec(b.x);
      if (m) { el.classList.add('tempo'); const d = document.createElement('span'), e = document.createElement('span'); d.className = 'durata'; d.textContent = m[1]; testoIn(e, b.x.slice(m[0].length)); el.append(d, e); }
      else testoIn(el, b.x);
    }
    corpo.appendChild(el);
  }
  // 283 e 284 (18/12 notte, l'autore: «si ripete lo stesso grafico»; «è utile in tutti i punti, anche quando non c'è la
  // riga che indica il momento?»): stava in fondo a trentatre' sezioni, e in ventitre' era lo stesso disegno senza la riga.
  // Resta soltanto dove la riga segna il momento del film di cui la sezione parla; i sei giri restano nella 32
  if (MOMENTO[z.id]) infografica(z, corpo);
  // accanto, nell'ipersfera: le sezioni che hanno una faccia in comune con questa
  const acc = qs('.accanto'); acc.innerHTML = '';
  const vic = [...ADIACENTI[i]].sort((a, b) => a - b);
  if (vic.length) {
    acc.appendChild(document.createTextNode('Nell’ipersfera confina con '));
    vic.forEach((j, k) => {
      const w = SEZ[j], b = document.createElement('button'); b.type = 'button'; b.title = etichettaDi(w);
      b.textContent = NUMERO(w) || (w.id === 'prologo' ? 'il Prologo' : 'i Riferimenti'); b.addEventListener('click', () => vaiEApri(j));
      if (k > 0) acc.appendChild(document.createTextNode(k === vic.length - 1 ? ' e ' : ', '));
      acc.appendChild(b);
    });
    acc.appendChild(document.createTextNode('.'));
  }
  const pr = qs('.prec'), su = qs('.succ');
  pr.disabled = i === 0; su.disabled = i === SEZ.length - 1;
  pr.textContent = i > 0 ? `‹ ${etichettaDi(SEZ[i - 1])}` : ''; su.textContent = i < SEZ.length - 1 ? `${etichettaDi(SEZ[i + 1])} ›` : '';
}
function segna(i) {
  LETTI[i] = 1; for (const z of SEZ) if (z.voceIndice) { z.voceIndice.classList.toggle('corrente', z.i === i); if (LETTI[z.i]) z.voceIndice.classList.add('letta'); }
}
const _camV = new THREE.PerspectiveCamera(), _oV = new THREE.Vector3(), _dV = new THREE.Vector3();
function volgiti(i) {                                                    // la cella viene davanti
  const z = SEZ[i]; if (st4.modo !== 'fuori' || !z || !z.Y || st4.ritorno) return;
  // girando attorno alla stanza si cerca il punto da cui la membrana della cella si vede meglio: accanto alla stanza, che non
  // la copra, ne' minuscola ne' sterminata, verso il centro dello schermo. Le celle lontane, ingrandite dalla carta,
  // chiedono di allontanarsi; quelle accanto alla parete, di accostarsi
  const p = new THREE.Vector3(); suCarta(z.Y, p); const r = p.sub(MIRA), rr = r.length() / SR, lato = (z.rho || 0.25) * (1 + rr * rr);
  const az0 = Math.atan2(r.x, r.z), el0 = Math.asin(r.y / Math.max(r.length(), 1e-6)), d0 = rr + 1.6 * lato;
  let scelta = { az: az0 + 0.6, el: THREE.MathUtils.clamp(el0, -1.3, 1.3), dist: THREE.MathUtils.clamp(d0, 1.65, 9) * SR };
  if (z.vtx) {
    const W = innerWidth, H = innerHeight, tanM = Math.tan(camera.fov * Math.PI / 360);
    const xMax = W - 10;
    _camV.copy(camera); let bs = 0;
    for (const da of [0.3, -0.3, 0.65, -0.65, 1, -1, 1.4, -1.4]) for (const de of [0, 0.3, -0.3]) for (const k of [0.75, 1.1, 1.6]) {
      const az = az0 + da, el = THREE.MathUtils.clamp(el0 + de, -1.3, 1.3), dist = THREE.MathUtils.clamp(d0 * k, 1.65, 9) * SR;
      _camV.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(MIRA);
      guardaVerso(_camV.position, MIRA, _camV.quaternion); _camV.updateMatrixWorld(true);
      const o = _oV.copy(_camV.position).sub(SCw), c0 = o.lengthSq() - SR * SR;
      const nascosto = (q, d) => { const b = o.dot(_dV.copy(q).sub(_camV.position).divideScalar(d)), h = b * b - c0; return h > 0 && -b - Math.sqrt(h) > 0 && -b - Math.sqrt(h) < d; };
      _w4.copy(SCw).project(_camV);
      const sx = (_w4.x + 1) * W / 2, sy = (1 - _w4.y) * H / 2, sr = H / 2 * Math.tan(Math.asin(Math.min(0.999, SR / Math.sqrt(c0 + SR * SR)))) / tanM + 14;
      const v = doveSiVede(z, W, H, nascosto, (q) => Math.hypot(q[0] - sx, q[1] - sy) < sr || suTasti(q), 10, xMax, _camV);
      if (!v) continue;
      const s = Math.min(1, v.fitto * 4) * (1 - liscio((v.r - 0.3) / 0.8)) * liscio((v.ampio - 30) / 40) * (1 - 0.7 * liscio((v.ampio - 300) / 200));
      if (s > bs) { bs = s; scelta = { az, el, dist }; }
    }
  }
  st4.verso = scelta;
}
function origineCella(i) {                                               // dove sta la cella sullo schermo (o il centro)
  const z = SEZ[i], c = [innerWidth / 2, innerHeight / 2]; if (!z || !z.Y) return c;
  if (z.vis) return [z.vis.x, z.vis.y];                                  // la parte della membrana che si vede
  const p = new THREE.Vector3(); if (suCarta(z.Y, p) < 0.02) return c;
  p.project(camera); if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return c;
  return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2];
}
function vaiEApri(i) {
  if (i < 0 || i >= SEZ.length || (META && META.i === i)) return;
  const z = SEZ[i];
  annullaMeta();
  if (st4.modo !== 'fuori' || !z.Y || st4.ritorno || RIDUCI()) { apriScheda(i); return; }
  if (scheda.classList.contains('aperta')) chiudiScheda();
  volgiti(i);
  const v = st4.verso, o = st4.orb; if (!v) { apriScheda(i); return; }
  const th = Math.acos(THREE.MathUtils.clamp(Math.sin(o.el) * Math.sin(v.el) + Math.cos(o.el) * Math.cos(v.el) * Math.cos(v.az - o.az), -1, 1));
  const dd = v.dist ? Math.abs(Math.log(v.dist / o.dist)) : 0;
  if (th < 0.02 && dd < 0.02) { st4.verso = null; apriScheda(i, true); return; }
  v.da = { az: o.az, el: o.el, dist: o.dist }; v.t = 0; v.dur = THREE.MathUtils.clamp(0.9 + 0.55 * th + 0.5 * dd, 1, 2.6);
  META = { i, v, sosta: 0 }; FACCE_M.uniforms.cor.value = i; sospendiGuida();
  for (const w of SEZ) if (w.voceIndice) w.voceIndice.classList.toggle('corrente', w.i === i);
}
function annullaMeta() {
  if (!META) return;
  if (st4.verso === META.v) st4.verso = null;
  META = null;
  if (!scheda.classList.contains('aperta')) { FACCE_M.uniforms.cor.value = -1; for (const w of SEZ) if (w.voceIndice) w.voceIndice.classList.remove('corrente'); }
}
function passoMeta(dt) {
  if (!META) return;
  if (st4.modo !== 'fuori' || st4.ritorno || scheda.classList.contains('aperta')) { annullaMeta(); return; }
  if (st4.verso === META.v) return;
  if (META.v.t < 1 || trascina.mosso || spinge()) { annullaMeta(); return; }
  META.sosta += dt; if (META.sosta < 0.3) return;
  const i = META.i; META = null; apriScheda(i, true);
}
let VOLTA = 0;                                                           // il passaggio di pagina in corso
function fermaVolta() { clearTimeout(VOLTA); VOLTA = 0; qs('.pagina').classList.remove('volta', 'svanisce'); }
function apriScheda(i, volato) {
  if (i < 0 || i >= SEZ.length) return;
  if (!volato) META = null;
  const giaAperta = scheda.classList.contains('aperta'), inCambio = !!VOLTA, P = qs('.pagina');
  if (!giaAperta) { const [ox, oy] = origineCella(i); scheda.style.setProperty('--ox', `${ox}px`); scheda.style.setProperty('--oy', `${oy}px`); }
  if (giaAperta && corrente >= 0 && !inCambio) SEZ[corrente].punto = scheda.scrollTop;
  fermaVolta(); corrente = i; FACCE_M.uniforms.cor.value = i;
  if (giaAperta) {
    // 283 (18/12 notte, l'autore: «la successione non è fluida»): passando da una sezione all'altra il testo cambiava di
    // colpo, e una sezione gia' aperta ricompariva dov'era stata lasciata, anche in fondo. Ora la pagina si spegne, cambia
    // mentre e' spenta (con lei il calcolo della veduta, che bloccava il gesto) e la seguente comincia dal principio
    const volta = () => { VOLTA = 0; riempi(i); segna(i); if (!volato) volgiti(i); scheda.scrollTop = 0; void P.offsetWidth; P.classList.remove('volta'); };
    if (RIDUCI()) { volta(); return; }
    P.classList.add('volta'); VOLTA = setTimeout(volta, 210); return;
  }
  riempi(i); segna(i); if (!volato) volgiti(i);
  // 223 §4 («uscendo, la pagina torna alla sua geometria e conserva la posizione di lettura»): si riprende dov'eri; una
  // sezione letta fino in fondo, invece, ricomincia
  const p = SEZ[i].punto || 0; scheda.scrollTop = p < scheda.scrollHeight - scheda.clientHeight - 40 ? p : 0;
  scheda.classList.add('aperta'); qs('.chiudi').focus({ preventScroll: true });
}
function chiudiScheda() {
  if (!scheda.classList.contains('aperta')) { corrente = -1; FACCE_M.uniforms.cor.value = -1; return; }
  if (corrente >= 0) { if (!VOLTA) SEZ[corrente].punto = scheda.scrollTop; ULTIMA = corrente; const [ox, oy] = origineCella(corrente); scheda.style.setProperty('--ox', `${ox}px`); scheda.style.setProperty('--oy', `${oy}px`); }
  fermaVolta(); scheda.classList.remove('aperta'); corrente = -1; FACCE_M.uniforms.cor.value = -1;
  for (const z of SEZ) if (z.voceIndice) z.voceIndice.classList.remove('corrente');
}
// attraverso la frase: resta ferma, il testo cambia attorno a lei; l'accento scivola dal «Tu» a «un tu» (o all'inverso)
function attraversaFrase(idA) {
  const iA = SEZ.findIndex((z) => z.id === idA); if (iA < 0 || VOLTA) return;
  const P = qs('.pagina'), f0 = P.querySelector('.cerniera .frase'); if (!f0) { apriScheda(iA); return; }
  const y0 = f0.getBoundingClientRect().top, prima = f0.querySelector('.acc') && f0.querySelector('.acc').classList.contains('w1') ? 'w1' : 'w2';
  const fai = () => {
    VOLTA = 0; corrente = iA; FACCE_M.uniforms.cor.value = iA; riempi(iA); segna(iA); volgiti(iA);
    const f1 = P.querySelector('.cerniera .frase');
    if (f1) {
      let d = f1.getBoundingClientRect().top - y0, s = scheda.scrollTop + d;
      if (s < 0) { P.style.paddingTop = `calc(9vh + ${-s}px)`; s = 0; }
      const max = scheda.scrollHeight - scheda.clientHeight; if (s > max) qs('.coda').style.height = `${s - max}px`;
      scheda.scrollTop = s;
      const dopo = f1.querySelector('.acc'); const poi = dopo && dopo.classList.contains('w1') ? 'w1' : 'w2';
      if (dopo && poi !== prima) {                                       // l'accento parte da dov'era e scivola
        const da = f1.querySelector(`.${prima}`); dopo.classList.remove('acc'); da.classList.add('acc');
        void f1.offsetWidth; da.classList.remove('acc'); dopo.classList.add('acc');
      }
      f1.focus({ preventScroll: true });
    }
    void P.offsetWidth; P.classList.remove('svanisce');                  // il resto della pagina torna, per gradi
  };
  if (RIDUCI()) { fai(); return; }
  P.classList.add('svanisce'); VOLTA = setTimeout(fai, 470);
}
// l'infografica del primo giro, coi dati della pagina: dove sta nella relazione fra le bobine il punto del film di cui la
// sezione parla (ancore verificate nel bozzetto del 17/12). Solo per le sezioni che ne hanno uno (284); la 32 ha i sei giri
const ANCORA = { prologo: 157, '2': 404, '4': 422, '8': 857, '9': 1749, '10': 740, '12': 4, '13': 1470, '28': 234, '31': 1694 };
// 285: che cosa accade li' (le ragioni delle ancore, verificate sul montaggio). La 10 ha l'ancora del «solo», ma il suo
// testo non parla di un momento: niente grafico
const MOMENTO = { prologo: 'il primo «Solo tu»', '2': 'sul «noi» le bobine coincidono', '4': 'ritorna «Solo tu»', '8': 'lo scarto è massimo', '9': 'il film torna al principio',
  '12': 'il tuono sul primo «Tu»', '13': '«a un tu»', '28': 'finisce il primo «Solo tu»', '31': 'la risata' };
// 255.4, la scala lenta: una membrana prende corpo quando il presente del film passa il punto di cui parla la sua sezione
// (le ancore qui sopra) e lo perde con la memoria lunga della sfera nel sito (τ 70 s), solo mentre il film scorre. Dopo
// una lunga permanenza le membrane portano, nell'ordine del film, il suo passaggio; le sezioni senza ancora restano ferme
let fVive = null;
function vive(dt) {
  if (video.paused) { fVive = null; return; }
  const V = FACCE_M.uniforms.uVive.value, k = Math.exp(-dt / 70);
  for (let i = 0; i < V.length; i++) V[i] *= k;
  const f = video.currentTime * FPS;
  if (fVive != null && f > fVive && f - fVive < 30) for (const z of SEZ) { const a = ANCORA[z.id]; if (a != null && a > fVive && a <= f) V[z.i] = 1; }
  fVive = f;
}
function infografica(z, corpo) {
  const f = ANCORA[z.id], fig = document.createElement('figure'), c = document.createElement('canvas'), W = 680, H = 210, K = tintaGrafico();
  c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
  const re = RE6[0];
  x.fillStyle = K.fondo; x.fillRect(0, 0, W, H);
  const y0 = 24, hh = H - 64, Y = (v) => y0 + (1 - (v + 1) / 2) * hh, X = (k) => 58 + k / (NF - 1) * (W - 78);
  x.save(); x.beginPath(); x.rect(X(0), Y(0), X(NF - 1) - X(0), Y(-1) - Y(0)); x.clip();
  x.strokeStyle = K.inc + '0.13)'; x.lineWidth = 0.7;
  for (let s = X(0) - hh; s < X(NF - 1) + hh; s += 4) { x.beginPath(); x.moveTo(s, Y(0)); x.lineTo(s - hh * 0.3, Y(-1)); x.stroke(); }
  x.restore();
  x.strokeStyle = K.inc + '0.5)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(X(0), Y(0)); x.lineTo(X(NF - 1), Y(0)); x.stroke();
  x.lineWidth = 2; x.lineCap = 'round';
  for (let k = 1; k < NF; k++) { if (Math.abs(re[k] - re[k - 1]) > 0.3) continue; x.strokeStyle = K.filo(k);
    x.beginPath(); x.moveTo(X(k - 1), Y(re[k - 1])); x.lineTo(X(k), Y(re[k])); x.stroke(); }
  x.font = 'italic 12px Georgia, serif'; x.fillStyle = K.scritte; x.textBaseline = 'middle';
  x.fillText('lontano', 2, Y(1)); x.fillText('parete', 2, Y(0)); x.fillText('centro', 2, Y(-1));
  x.textBaseline = 'alphabetic'; x.font = '11px Georgia, serif';
  for (const s of [0, 10, 20, 30, 40, 50, 60, 70]) x.fillText(`${s}″`, X(Math.min(NF - 1, s * FPS)) - 6, H - 22);
  x.strokeStyle = K.segno; x.lineWidth = 1.2; x.beginPath(); x.moveTo(X(f), y0 - 6); x.lineTo(X(f), Y(-1) + 4); x.stroke();
  x.beginPath(); x.arc(X(f), Y(re[f]), 4.5, 0, 2 * Math.PI); x.fillStyle = K.segno; x.fill();
  const cap = document.createElement('figcaption');
  // prima cio' che cambia da una sezione all'altra, poi come si legge
  cap.textContent = `${(f / FPS).toFixed(1).replace('.0', '').replace('.', ',')} secondi: ${MOMENTO[z.id]}. La curva è il primo giro della relazione fra le bobine. `
    + 'In basso il centro della stanza, dove le due immagini coincidono; in alto il punto più lontano, dove coincidono dopo un giro intero; la linea orizzontale è la parete.';
  fig.append(c, cap); corpo.appendChild(fig);
}
function cliccaEtichetta(px, py, giu) {
  for (const c of CIFRE) {                                               // una cifra si tocca: si apre la sua pagina
    const r = c.r; if (c.z && r && c.op > 0.25 && px >= r[0] && px <= r[2] && py >= r[1] && py <= r[3]) { if (giu) vaiEApri(c.z.i); return true; }
  }
  const v = VOCE.r;
  if (VOCE.z && VOCE.op > 0.3 && v && px >= v[0] && px <= v[2] && py >= v[1] && py <= v[3]) { if (giu) vaiEApri(VOCE.z.i); return true; }
  for (const z of SEZ) if (z.r && z.op > 0.3 && px >= z.r[0] && px <= z.r[2] && py >= z.r[1] && py <= z.r[3]) { if (giu) vaiEApri(z.i); return true; }
  return false;
}
function cursore(px, py) { cv.style.cursor = cliccaEtichetta(px, py, false) ? 'pointer' : ''; }
const _mq = new THREE.Vector3(), _mo = new THREE.Vector3(), _md = new THREE.Vector3(), _mg = new THREE.Vector3();
const TITOLI_LUCE = false;
function etichette(dt) {
  const vedi = (st4.modo === 'fuori' || st4.modo === 'occhi') && SEZ[0].sp, sm = dt > 0 ? 1 - Math.exp(-dt / 0.2) : 1;
  if (!SEZ[0].sp) return;
  if (!vedi) { for (const z of SEZ) { z.r = null; z.op += (0 - z.op) * sm; z.sp.material.opacity = z.op; z.sp.visible = z.op > 0.01; } spegniMembrane(sm); return; }
  const tanM = Math.tan(camera.fov * Math.PI / 360), messi = [];
  // i titoli lasciano il posto alla cifra, alla voce e alle frasi di confine che si stanno leggendo
  if (VOCE.el) {
    if (VOCE.cop > 0.1) messi.push([VOCE.cx - VOCE.cl * VOCE.cpx, VOCE.cy - 0.62 * VOCE.cpx, VOCE.cx + VOCE.cl * VOCE.cpx, VOCE.cy + 0.55 * VOCE.cpx]);
    if (VOCE.op > 0.1 && VOCE.rv) messi.push(VOCE.rv);
    for (const c of CONFINI) if (c.op > 0.1 && c.rr) messi.push(c.rr);
  }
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
  const inMoto = !!st4.quarta || !!st4.hopf || !!st4.ritorno || st4.modo === 'occhi';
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
  // con i contatori accesi i titoli restano fra i due pannelli (larghi al piu' un quarto dello schermo, 3/10 sotto i 900 px).
  // 18/12 notte («i nomi delle sezioni si notano troppo poco»): nella luce i contatori non ci sono, e i titoli tenevano
  // libera meta' dello schermo per niente; ora a destra lasciano libero solo l'indice
  const bC = document.getElementById('contatori'), cont = bC && !bC.classList.contains('spento') && gLuce < 0.3;
  const latoC = cont ? 20 + (innerWidth < 900 ? 0.3 : 0.25) * innerWidth : 10;
  const latoD = latoC;                                                   // i numeri in basso a destra si scansano come la stanza
  for (const { z, den, d } of ord) {
    // profondita', non distanza: ai bordi il titolo misura sullo schermo esattamente il riquadro che si controlla
    const pr = Math.max(0.05, -_mq.copy(z.sp.position).applyMatrix4(camera.matrixWorldInverse).z);
    const px = (z.i === corrente ? 17 : 13) * scala, h = 1.6 * px * 2 * pr * tanM / innerHeight; z.sp.scale.set(h * z.asp, h, 1);
    _mq.copy(z.sp.position).project(camera); let r = null;
    // 18/12 notte, l'autore: «togli … i titoli ai numeri che appaiono nell'ipersfera». Nella luce non si scrive piu'
    // nessun titolo; le sezioni si aprono dai numeri in basso a destra
    if (TITOLI_LUCE && den > 0.02 && d > 0.6 && _mq.z < 1 && Math.abs(_mq.x) < 1.1 && Math.abs(_mq.y) < 1.1 && d < 26 * SR && (z.i === corrente || (!inMoto && quanti < tetto))
        && !(z === VOCE.z && VOCE.op > 0.05) && !nascosto(z.sp.position, d)) {
      const x = (_mq.x + 1) * innerWidth / 2, y = (1 - _mq.y) * innerHeight / 2;
      r = [x - px * 0.9, y - px * 0.8, x + 1.6 * px * z.asp * (1 - z.ax), y + px * 0.8];
      // un titolo si mostra solo intero: mai tagliato dal bordo, dall'indice o dalla pagina aperta
      const xMax = scheda.classList.contains('aperta') ? -1 : innerWidth - latoD;
      if (r[0] < latoC || r[1] < 10 || r[2] > xMax || r[3] > innerHeight - 10) r = null;
      else if (suTasti(r) || (z.i !== corrente && (suStanza(r) || suGola(r)))) r = null;
      else if (messi.some((m) => r[0] < m[2] + 4 && r[2] > m[0] - 4 && r[1] < m[3] + 2 && r[3] > m[1] - 2)) r = null; else { messi.push(r); quanti++; }
    }
    const op = !r ? 0 : (corrente >= 0 && z.i !== corrente ? 0.55 : 1) * liscio((26 * SR - d) / (8 * SR)) * chiaro;
    z.op += (op - z.op) * sm; z.sp.material.opacity = z.op; z.sp.visible = z.op > 0.01; z.r = r;
  }
  membrane(sm, inMoto, chiaro, nascosto, (r) => suStanza(r) || suGola(r) || suTasti(r) || suEco(r), tanM, latoC, innerWidth - latoD);
}

// ------------------------------------------------------------------ le membrane scritte (prova su sei sezioni)
// Codex, 18/12 («membrane scritte»), rivisto: da lontano una cifra grande incisa nella membrana, a tratteggio come il
// resto della tavola, scelta dall'inquadratura (una sola alla volta, mai mentre ci si muove); avvicinandosi, al posto del
// titolo, il titolo e una frase della sezione scelta a mano; entrando, la pagina. Le facce che due sezioni hanno in comune
// portano, dove il testo lo chiede, una frase: fra la 13 e la 31 quella che entrambe citano (dal lato della 13 l'accento
// cade sul «Tu», dal lato della 31 su «un tu»), fra la 1 e la 32 quella che chiude la 32 (dal lato della 1, «Si esce dalla
// stanza», da quello della 32 «mai usciti dall'ipersfera»). Prova su 1, 8, 13, 28, 31, 32: le altre restano come prima.
// Testo piano, mai curvo: la frase sta dove sta la faccia, rivolta a chi guarda.
const PROVA = ['1', '8', '13', '28', '31', '32'];
const CIT_PROVA = {
  '1': 'Dove il nostro corpo ha fatto ombra, la parete rimane per qualche tempo più scura.',
  '8': 'Da che parte si trova il film?',
  '13': 'Basta lo spazio di una frase perché la stessa parola passi dall’uno all’altro.',
  '28': 'Dove finisce, allora, il primo «Solo tu»?',
  '31': 'Noi, forse, siamo altrove.',
  '32': 'Nella stanza, intanto, il film ha detto sei volte le stesse parole.',
};
const VOCE = { el: null, z: null, op: 0, r: null, w: 0, h: 0 };
// 18/12, all'alba, l'autore: «viaggiando a caso per l'iper dovrei riconoscere i numeri anatomici in giro, sennò servono
// a poco». Prima la cifra era una sola, su sei sezioni di prova, e mai in movimento: viaggiando non si vedeva. Ora ogni
// sezione numerata ha la sua cifra, incisa dove la sua membrana si vede; ce ne sono piu' insieme (al piu' 5, 3 sul
// telefono: mai trentaquattro), scelte fra le membrane che si vedono di piu' e piu' al centro. Ognuna e' ancorata a un
// punto della sua membrana: si muove con la geometria, in parallasse vera, anche mentre si vola, si ruota o si cammina,
// e cambia posto solo quando quel punto si nasconde. La grandezza e' quella della cella in quel punto della carta, vista
// a quella profondita'. Toccandola si apre la pagina
const CIFRE = [], TCIFRE = { t: 0, prev: 0 };
const FRASI_CONFINE = false;                                             // 18/12 mattina: via dalla luce (vedi membrane)
const CONFINI = [
  { a: '13', b: '31', frase: '«Tu, mi hai ridotto a un tu e quindi a un altro io.»', acc: { '13': 'Tu', '31': 'un tu' } },
  { a: '1', b: '32', frase: '«Si esce dalla stanza per scoprire di non essere mai usciti dall’ipersfera.»', acc: { '1': 'Si esce dalla stanza', '32': 'mai usciti dall’ipersfera' } },
];
const INK_B = B0c.map((v) => Math.round(255 * Math.max(0, 1 - (1 - v) * 2.2) * 0.5));   // l'inchiostro blu dei contorni
{
  const ink = (a) => `rgba(${INK_B.join(',')},${a})`, st = document.createElement('style');
  st.textContent = `.t4-cifra { position: fixed; left: 0; top: 0; z-index: 2; pointer-events: none; opacity: 0; will-change: transform, opacity;
    font: 110px/0.84 Georgia, 'Times New Roman', serif; color: transparent; white-space: nowrap;
    background: repeating-linear-gradient(118deg, ${ink(0.9)} 0 1.5px, ${ink(0)} 1.5px 3.4px), repeating-linear-gradient(28deg, ${ink(0.4)} 0 0.9px, ${ink(0)} 0.9px 4.6px);
    -webkit-background-clip: text; background-clip: text; -webkit-text-stroke: 1.2px ${ink(0.9)};
    text-shadow: 0 0 2px rgba(var(--al, 241, 239, 237), 0.95), 0 0 9px rgba(var(--al, 241, 239, 237), 0.85), 0 0 22px rgba(var(--al, 241, 239, 237), 0.6); }
  .t4-cifra.chiara { background: repeating-linear-gradient(118deg, rgba(247, 245, 243, 0.92) 0 1.5px, rgba(247, 245, 243, 0) 1.5px 3.4px),
    repeating-linear-gradient(28deg, rgba(247, 245, 243, 0.45) 0 0.9px, rgba(247, 245, 243, 0) 0.9px 4.6px); -webkit-background-clip: text; background-clip: text;
    -webkit-text-stroke: 1.2px rgba(247, 245, 243, 0.85); }
  /* NERA: la cifra incisa a punta d'argento, col blu dei contorni appena sotto; l'alone e' il nero della lastra */
  .t4-cifra.notte { background: repeating-linear-gradient(118deg, rgba(206, 214, 236, 0.95) 0 1.5px, rgba(206, 214, 236, 0) 1.5px 3.4px),
    repeating-linear-gradient(28deg, rgba(150, 168, 220, 0.5) 0 0.9px, rgba(150, 168, 220, 0) 0.9px 4.6px); -webkit-background-clip: text; background-clip: text;
    -webkit-text-stroke: 1.2px rgba(212, 219, 238, 0.9); text-shadow: 0 0 3px rgba(0, 0, 0, 0.9), 0 0 12px rgba(0, 0, 0, 0.75); }`;
  document.head.appendChild(st);
}
// 256: il tono del fondo attorno a un punto della scena, come lo da' lo sfondo quando il «solo» e' all'infinito: la luce
// che resta dopo la materia attraversata (vedi materia() nello sfondo), a 24 passi. Le cifre ne prendono la carta:
// l'alone che le stacca dal groviglio e' del colore del fondo su cui stanno (sul grigio non si vede come un disco chiaro),
// e dove il fondo e' scuro la cifra si fa chiara, come le linee
const _ta = new THREE.Vector3(), _td = new THREE.Vector3();
function tonoCielo(P) {
  if (U.uGrigi.value < 0.5) return 1;
  const a = _ta.copy(camera.position).sub(SCw).divideScalar(SR), d = _td.copy(P).sub(camera.position).normalize();
  const b = a.dot(d), s = Math.sqrt(Math.max(1 + a.lengthSq() - b * b, 1e-6)), p0 = 2 * Math.atan(b / s), n = 24, dp = (Math.PI - 1e-3 - p0) / n;
  const N = U.uN.value, Ny = U.uNy.value, T = U.uTor.value, M = U.uMat.value; let m = 0;
  for (let i = 0; i < n; i++) {
    const t = s * Math.tan(0.5 * (p0 + (i + 0.5) * dp)) - b; if (t < 0) continue;
    const px = a.x + d.x * t, py = a.y + d.y * t, pz = a.z + d.z * t, q = px * px + py * py + pz * pz, k = 1 / (q + 1);
    const Y0 = 2 * px * k, Y1 = 2 * py * k, Y2 = 2 * pz * k, Y3 = (q - 1) * k;
    const w = N.x * Y0 + N.y * Y1 + N.z * Y2 + N.w * Y3; if (w <= 0) continue;
    const y = Ny.x * Y0 + Ny.y * Y1 + Ny.z * Y2 + Ny.w * Y3, A = Math.sqrt(w * w + y * y), h = Math.min(1, w / Math.max(A, 1e-4));
    const bu = Math.pow(A, T.x) * Math.pow(1 - h, T.y) * (T.z + (1 - T.z) * liscio((y / Math.max(A, 1e-4) + 0.3) / 0.6));
    m += M.x * Math.pow(bu, M.y) + M.z * (1 - w) * (1 - w);
  }
  return Math.exp(-m * dp / s);
}
TU4.tonoCielo = tonoCielo;
function tonoCifra(c, P) {
  // NERA: in campo scuro (e nella meta' scura del confronto) la cifra e' chiara sul nero
  const nt = OTT.modo === 'nera' || (OTT.modo === 'confronto' && c.x >= OTT.x * innerWidth);
  if (nt !== !!c.notte) { c.notte = nt; c.el.classList.toggle('notte', nt); }
  if (nt) { c.al = c.al || '0, 0, 0'; return; }
  // l'alone ha il grigio del fondo, come scala() nello sfondo (257: niente piu' avorio al massimo della luce)
  const T = tonoCielo(P), Lc = U.uLuce.value, yL = 0.2126 * Lc.x + 0.7152 * Lc.y + 0.0722 * Lc.z;
  const al = [Lc.x, Lc.y, Lc.z].map((v) => 4 * Math.round(64 * Math.min(1, (1 + (v / yL - 1) * 0.12) * T * yL))).map((v) => Math.min(255, v)).join(', ');
  if (al !== c.al) { c.al = al; c.el.style.setProperty('--al', al); }
  const chiara = c.chiara ? T < 0.5 : T < 0.38;                          // con un margine: non cambia avanti e indietro
  if (chiara !== !!c.chiara) { c.chiara = chiara; c.el.classList.toggle('chiara', chiara); }
}
function frasConAccento(el, frase, acc) {
  el.textContent = ''; const k = acc ? frase.indexOf(acc) : -1;
  if (k < 0) { el.textContent = frase; return; }
  const s = document.createElement('span'); s.className = 'acc'; s.textContent = frase.slice(k, k + acc.length);
  el.append(document.createTextNode(frase.slice(0, k)), s, document.createTextNode(frase.slice(k + acc.length)));
}
const d4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
function preparaMembrane(F, FC) {
  for (let t = 0; t < FC.length / 2; t++) { const a = FC[2 * t], b = FC[2 * t + 1]; if (a !== b) { ADIACENTI[a].add(b); ADIACENTI[b].add(a); } }
  for (const z of SEZ) { let m = Math.PI; for (const j of ADIACENTI[z.i]) m = Math.min(m, Math.acos(Math.min(1, Math.max(-1, d4(z.Y, SEZ[j].Y))))); z.rho = 0.5 * m; }
  TU4.adiacenze = SEZ.reduce((t, z) => t + ADIACENTI[z.i].size, 0) / 2;
  for (const c of CONFINI) {
    c.ia = SEZ.findIndex((z) => z.id === c.a); c.ib = SEZ.findIndex((z) => z.id === c.b);
    const s = [0, 0, 0, 0], cv = []; let nt = 0;
    for (let t = 0; t < FC.length / 2; t++) {
      const a = FC[2 * t], b = FC[2 * t + 1]; if (!((a === c.ia && b === c.ib) || (a === c.ib && b === c.ia))) continue;
      for (let v = 0; v < 3; v++) for (let r = 0; r < 4; r++) s[r] += F[(3 * t + v) * 4 + r]; nt++;
      if (cv.length < 4 * 400) for (let r = 0; r < 4; r++) cv.push((F[(3 * t) * 4 + r] + F[(3 * t + 1) * 4 + r] + F[(3 * t + 2) * 4 + r]) / 3);
    }
    c.facce = nt; if (!nt) { c.Y = null; continue; }
    const l = Math.hypot(...s); c.Y = s.map((x) => x / l); c.vtx = new Float32Array(cv);   // la faccia stessa, per sapere dove si vede
    c.el = document.createElement('div'); c.el.className = 't4-confine'; c.el.setAttribute('aria-hidden', 'true'); document.body.appendChild(c.el);
    c.lato = null; c.op = 0; c.pos = new THREE.Vector3(); c.w = 0; c.h = 0;
  }
  // di ogni cella si tiene un campione delle sue facce: la membrana stessa, per sapere dove si vede (l'indice la inquadra;
  // le cifre e le voci restano alle sei di prova)
  const prova = new Map(SEZ.map((z) => [z.i, []]));
  for (const z of SEZ) z.prova = PROVA.includes(z.id);
  for (let t = 0; t < FC.length / 2; t++) for (const i of [FC[2 * t], FC[2 * t + 1]]) if (prova.has(i)) prova.get(i).push(t);
  for (const [i, tt] of prova) {
    if (!tt.length) continue;
    const passo = Math.max(1, Math.floor(tt.length / 150)), v = [];
    for (let k = 0; k < tt.length; k += passo) { const t = tt[k]; for (let r = 0; r < 4; r++) v.push((F[(3 * t) * 4 + r] + F[(3 * t + 1) * 4 + r] + F[(3 * t + 2) * 4 + r]) / 3); }
    SEZ[i].vtx = new Float32Array(v);
  }
  // la «voce» (titolo e frase sotto la cifra) non c'e' piu': 18/12 notte, l'autore: «togli … i titoli ai numeri che
  // appaiono nell'ipersfera». Le cifre sono un gruppo: vedi CIFRE
  for (let k = 0; k < 5; k++) {
    const el = document.createElement('div'); el.className = 't4-cifra'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el);
    CIFRE.push({ el, z: null, op: 0, a: [0, 0, 0, 1], px: 0, x: 0, y: 0, r: null, s: 0, nasc: 0, via: false });
  }
}
function spegniMembrane(sm) {
  for (const c of CIFRE) { c.op += (0 - c.op) * sm; c.el.style.opacity = c.op.toFixed(3); c.r = null; if (c.op < 0.004) { c.z = null; c.via = false; } }
  for (const c of CONFINI) if (c.el) { c.op += (0 - c.op) * sm; c.el.style.opacity = c.op.toFixed(3); }
}
const _w4 = new THREE.Vector3(), _y4 = [0, 0, 0, 0], _px = new Float32Array(2 * 512), GX = 12, GY = 7, _gr = new Uint16Array(GX * GY);
// dove si vede la membrana di una cella: i punti del campione che cadono sullo schermo, davanti, fuori dalla stanza, dal
// corridoio, dall'indice e dai tasti. Le celle accanto alla parete avvolgono la stanza (la media cadrebbe sulla stanza):
// la cifra va dove la membrana visibile e' piu' fitta; la dispersione di tutti i punti dice quanto la cella e' grande
function doveSiVede(z, W, H, nascosto, ingombra, xMin, xMax, cam = camera) {
  const v = z.vtx, N = Math.min(v.length / 4, 512); let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0;
  _gr.fill(0);
  for (let k = 0; k < N; k++) {
    _y4[0] = v[4 * k]; _y4[1] = v[4 * k + 1]; _y4[2] = v[4 * k + 2]; _y4[3] = v[4 * k + 3];
    if (suCarta(_y4, _w4) < 0.02) continue;
    if (nascosto(_w4, _w4.distanceTo(cam.position))) continue;
    _w4.project(cam); if (_w4.z > 1 || _w4.z < -1) continue;
    const x = (_w4.x + 1) * W / 2, y = (1 - _w4.y) * H / 2;
    if (x < xMin + 20 || x > xMax - 20 || y < 24 || y > H - 110 || ingombra([x, y, x, y])) continue;
    _px[2 * n] = x; _px[2 * n + 1] = y; _gr[Math.min(GY - 1, Math.floor(y / H * GY)) * GX + Math.min(GX - 1, Math.floor(x / W * GX))]++;
    n++; sx += x; sy += y; sxx += x * x; syy += y * y;
  }
  if (n < 5) return null;
  let bg = 0, bc = -1;                                                    // il riquadro (3 x 3 caselle) piu' fitto
  for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) {
    let c = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = gx + i, b = gy + j; if (a >= 0 && a < GX && b >= 0 && b < GY) c += _gr[b * GX + a]; }
    if (c > bc) { bc = c; bg = gy * GX + gx; }
  }
  const cx = ((bg % GX) + 0.5) * W / GX, cy = (Math.floor(bg / GX) + 0.5) * H / GY;
  let m = 0, ax = 0, ay = 0;
  for (let k = 0; k < n; k++) { const x = _px[2 * k], y = _px[2 * k + 1]; if (Math.abs(x - cx) <= 1.5 * W / GX && Math.abs(y - cy) <= 1.5 * H / GY) { ax += x; ay += y; m++; } }
  const mx = sx / n, my = sy / n, dx = Math.sqrt(Math.max(0, sxx / n - mx * mx)), dy = Math.sqrt(Math.max(0, syy / n - my * my));
  const x = ax / m, y = ay / m;
  return { x, y, ampio: Math.min(dx, dy), frac: n / N, fitto: m / N, r: Math.hypot((x - W / 2) / (H / 2), (y - H / 2) / (H / 2)) };
}
// ancora una cifra al punto della membrana visibile piu' vicino a (x0, y0) sullo schermo
function ancoraCifra(c, z, x0, y0, W, H) {
  const v = z.vtx, N = Math.min(v.length / 4, 512); let best = -1, bd = Infinity;
  for (let k = 0; k < N; k++) {
    _y4[0] = v[4 * k]; _y4[1] = v[4 * k + 1]; _y4[2] = v[4 * k + 2]; _y4[3] = v[4 * k + 3];
    if (suCarta(_y4, _w4) < 0.02) continue;
    _w4.project(camera); if (_w4.z > 1 || _w4.z < -1) continue;
    const dx = (_w4.x + 1) * W / 2 - x0, dy = (1 - _w4.y) * H / 2 - y0, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = k; }
  }
  if (best < 0) return false;
  for (let r = 0; r < 4; r++) c.a[r] = v[4 * best + r];
  return true;
}
// ogni 150 ms: quali membrane numerate si vedono, e quali meritano la cifra (chi c'e' resta, per non sfarfallare)
function scegliCifre(W, H, nascosto, ingombra, xMin, xMax) {
  // 255.3 («i numeri delle celle … rivendicano contemporaneamente l'attenzione»): al piu' tre insieme, due sul telefono
  const nMax = Math.min(W, H) < 560 ? 2 : 3, cand = [];
  for (const z of SEZ) {
    if (!z.vtx || !NUMERO(z)) { z.vis = null; continue; }
    const v = doveSiVede(z, W, H, nascosto, ingombra, xMin, xMax); z.vis = v; if (!v) continue;
    let s = Math.min(1, v.fitto * 5) * (1 - liscio((v.r - 0.5) / 0.8)) * liscio((v.ampio - 8) / 30) * (1 - 0.5 * liscio((v.ampio - 380) / 260));
    const c = CIFRE.find((q) => q.z === z);
    if (c && !c.via) s *= 1.7;
    if (z.i === ULTIMA || z.i === corrente) s *= 1.6;
    if (META && META.i === z.i) s = Math.max(s, 0.2) * 3;
    { const o = st4.occhi; if (o && o.via === VIA_NUMERI && o.lista && o.lista[o.k] === z) s = Math.max(s, 0.2) * 3; }
    if (s > 0.06) cand.push({ z, s, v });
  }
  cand.sort((a, b) => b.s - a.s);
  const tieni = cand.slice(0, nMax);
  for (const c of CIFRE) {
    if (!c.z) continue;
    const k = tieni.find((t) => t.z === c.z);
    if (k) { c.s = Math.min(1, k.s); if (c.via && c.nasc < 0.9) c.via = false; } else c.via = true;
  }
  for (const { z, v, s } of tieni) {
    if (CIFRE.some((c) => c.z === z)) continue;
    const c = CIFRE.find((q) => !q.z); if (!c) break;
    if (!ancoraCifra(c, z, v.x, v.y, W, H)) continue;
    c.z = z; c.via = false; c.nasc = 0; c.s = Math.min(1, s); c.px = 0; c.op = 0; c.el.textContent = z.id;
  }
}
function membrane(sm, inMoto, chiaro, nascosto, ingombra, tanM, xMin, xMax) {
  if (!CIFRE.length) return;
  const W = innerWidth, H = innerHeight, aperta = scheda.classList.contains('aperta'), quieto = !inMoto && !aperta, ora = performance.now();
  const dtc = Math.min(0.1, Math.max(0, (ora - (TCIFRE.prev || ora)) / 1000)); TCIFRE.prev = ora;
  if (ora - TCIFRE.t > 150) { TCIFRE.t = ora; scegliCifre(W, H, nascosto, ingombra, xMin, xMax); }
  // le cifre, ognuna al suo punto: dove la membrana si vede, mai sulla stanza, sulla gola, sui tasti o su un'altra cifra
  const occupati = [];
  for (const c of CIFRE) {
    let t = 0, vis = false;
    if (c.z && !aperta) {
      const den = suCarta(c.a, _w4);
      if (den > 0.02 && !nascosto(_w4, _w4.distanceTo(camera.position))) {
        const pr = -_mq.copy(_w4).applyMatrix4(camera.matrixWorldInverse).z, r2 = _w4.distanceToSquared(SCw) / (SR * SR);
        if (ora - (c.tT || 0) > 120 || !c.al) { c.tT = ora; tonoCifra(c, _w4); }
        _w4.project(camera);
        if (pr > 0.05 && _w4.z < 1) {
          const x = (_w4.x + 1) * W / 2, y = (1 - _w4.y) * H / 2;
          // la cella in quel punto della carta: raggio angolare rho, che la carta dilata di (1 + r2)/2
          // 255.3: le cifre non devono dominare: un poco piu' piccole (prima 0,55 e fino a 150 px)
          const px = THREE.MathUtils.clamp(SR * 0.46 * (c.z.rho || 0.3) * (1 + r2) / 2 / pr * (H / 2) / tanM, 26, 118);
          const pq = c.px ? c.px + (px - c.px) * Math.min(1, sm * 1.5) : px;
          const hw = 0.34 * c.z.id.length * pq + 6, q = [x - hw, y - 0.62 * pq, x + hw, y + 0.5 * pq];
          if (q[0] >= xMin + 4 && q[2] <= xMax - 4 && q[1] >= 6 && q[3] <= H - 96 && !ingombra(q)
              && !occupati.some((m) => q[0] < m[2] && q[2] > m[0] && q[1] < m[3] && q[3] > m[1])) {
            vis = true; c.x = x; c.y = y; c.px = pq; c.r = q; occupati.push(q);
          }
        }
      }
      c.nasc = vis ? 0 : c.nasc + dtc;
      if (c.nasc > 0.9) c.via = true;                                    // il suo punto si e' nascosto: cambiera' posto
      if (vis && !c.via) t = Math.min(0.92, 0.45 + 0.5 * c.s) * chiaro;
    }
    if (!vis) c.r = null;
    c.op += (t - c.op) * Math.min(1, sm * (t > c.op ? 0.55 : 0.9));
    if (c.op < 0.004 && (c.via || !c.z)) { c.z = null; c.via = false; c.op = 0; }
    c.el.style.opacity = c.op.toFixed(3);
    if (c.z && c.op > 0.004) { c.el.style.fontSize = `${c.px.toFixed(1)}px`; c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) translate(-50%, -62%)`; }
  }
  // le frasi sulle facce in comune: dove la faccia si vede (fuori dalla stanza e dalla gola), dal lato del seme piu' vicino,
  // senza coprire la cifra, la voce o l'altra frase.
  // 18/12 mattina, l'autore: «che ci fa ancora la scritta "si esce dalla stanza.." e quell'altra frase nell'iper?». Nella
  // luce non compaiono piu' (FRASI_CONFINE): restano i numeri. La frase condivisa fra la 13 e la 31 resta nella pagina
  const messi = [], tocca = (q) => messi.some((m) => q[0] < m[2] + 6 && q[2] > m[0] - 6 && q[1] < m[3] + 4 && q[3] > m[1] - 4);
  for (const q of occupati) messi.push(q);
  for (const c of CONFINI) {
    if (!c.Y || !c.el || !c.vtx) continue;
    let t = 0;
    const A = SEZ[c.ia], B = SEZ[c.ib];
    const vicine = (A.vis && A.vis.ampio > 50) || (B.vis && B.vis.ampio > 50) || [corrente, ULTIMA].some((k) => k === c.ia || k === c.ib);
    if (FRASI_CONFINE && vicine && quieto) {
      if (ora - (c.tVis || 0) > 100) { c.tVis = ora; c.vis = doveSiVede(c, W, H, nascosto, ingombra, xMin, xMax); }
      if (c.vis && c.vis.frac > 0.12) {
        const pa = suCarta(A.Y, _w4) > 0.02 ? _w4.distanceTo(camera.position) : Infinity, pb = suCarta(B.Y, _w4) > 0.02 ? _w4.distanceTo(camera.position) : Infinity;
        const lato = pa <= pb ? c.a : c.b;
        if (lato !== c.lato && c.op < 0.04) { c.lato = lato; frasConAccento(c.el, c.frase, c.acc[lato]); c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; }
        if (lato === c.lato) {
          const w2 = c.w / 2, h2 = c.h / 2;
          for (const dy of [0, -c.h - 8, c.h + 8, -2 * c.h - 16, 2 * c.h + 16]) {
            const x = Math.min(Math.max(c.vis.x, xMin + w2 + 8), xMax - w2 - 8), y = Math.min(Math.max(c.vis.y + dy, h2 + 14), H - h2 - 100);
            const rr = [x - w2, y - h2, x + w2, y + h2];
            if (ingombra(rr) || tocca(rr)) continue;
            // una volta messa, la frase sta ferma finche' la si guarda: si sposta solo se lo sguardo cambia davvero
            if (c.rr && c.op > 0.3 && Math.hypot(rr[0] - c.rr[0], rr[1] - c.rr[1]) < 40 && !ingombra(c.rr) && !tocca(c.rr)) rr.splice(0, 4, ...c.rr);
            c.rr = rr; messi.push(rr); t = 0.95 * chiaro; c.el.style.transform = `translate3d(${rr[0].toFixed(1)}px, ${rr[1].toFixed(1)}px, 0)`; break;
          }
        }
      }
    } else c.vis = null;
    c.op += (t - c.op) * sm * 0.4; c.el.style.opacity = c.op.toFixed(3);
  }
}

// ------------------------------------------------------------------ suono: fuori il film arriva attraverso la parete
let AC = null, gSecco = null, gUmido = null, gMaestro = null;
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
    gSecco = AC.createGain(); gUmido = AC.createGain(); gUmido.gain.value = 0; gMaestro = AC.createGain();
    gMaestro.connect(AC.destination);                                     // il volume generale: muto durante l'ingresso
    src.connect(gSecco).connect(gMaestro); src.connect(filtro).connect(riv).connect(gUmido).connect(gMaestro);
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
    const c = document.createElement('div'); c.className = 'col t4-leg'; c.innerHTML = '<h3>ipersfera</h3>'; L.appendChild(c);
    for (const [k, t] of [['scopri', 'esci lungo il tuo anello: metà anello, attraverso la parete, fino a uscire'], ['rovescia', 'ruota nella quarta dimensione: a metà giro il fuori prende il posto della stanza'], ['attraversa', 'vai dritto fino a rientrare: attraverso la stanza e oltre, rientri dalla parte opposta']]) {
      const i = document.createElement('span'); i.className = 'ic'; i.innerHTML = document.querySelector(`#t4-passo .ic.${k} svg`).outerHTML;
      const s = document.createElement('span'); s.textContent = t; c.append(i, s);
    }
    const s = document.createElement('span'); s.className = 'chiosa'; s.textContent = 'un tasto in basso, un passo alla volta; mentre un percorso è in corso, lo stesso tasto ti ferma dove sei; accanto, «Chiudi l’anello» riporta dentro per l’altra metà, e «Un passo indietro» disfa l’ultimo passo; fuori la ghiera e le frecce ti fanno volare libero da dove sei, e trascinando giri attorno alla stanza; in basso a destra, i numeri del testo lungo'; c.appendChild(s);
    // i cinque viaggi, fuori: le icone sono quelle dei tasti
    const v = document.createElement('div'); v.className = 'col t4-leg'; v.innerHTML = '<h3>viaggi, fuori dalla stanza</h3>'; L.appendChild(v);
    for (const [k, t] of [['segui', 'segui il film, fotogramma per fotogramma'], ['presente', 'percorri l’anello del fotogramma di adesso'], ['dentro', 'vai di numero in numero, dalla 1 alla 32'], ['giro', 'rasenta la parete della stanza'], ['voltati', 'risali verso la Σ seguente, lungo il corridoio']]) {
      const i = document.createElement('span'); i.className = 'ic'; i.innerHTML = MODI_FUORI[k].icona;
      const s2 = document.createElement('span'); s2.textContent = t; v.append(i, s2);
    }
    const s3 = document.createElement('span'); s3.className = 'chiosa'; s3.textContent = 'in basso a sinistra, fuori. Ritoccato, il tasto ti ferma dove sei: da lì voli con la ghiera (avanti, indietro, virate), la barra alza e abbassa lo sguardo, trascinando ti guardi attorno. «Un passo indietro» riporta alla veduta'; v.appendChild(s3);
  }
  const p = [...document.querySelectorAll('#testo h2')].find((h) => h.textContent.trim() === 'Come si guarda');
  if (p) {
    let ult = p.nextElementSibling; while (ult && ult.nextElementSibling && ult.nextElementSibling.tagName === 'P') ult = ult.nextElementSibling;
    const n = document.createElement('p');
    n.textContent = "Si può uscire. Il tasto in basso al centro offre un passo alla volta. «Esci lungo il tuo anello»: anche chi guarda sta su un anello, e il passo ne percorre metà, attraverso la parete che ha davanti, fino a uscire, nel punto in cui la stessa posizione delle immagini ha compiuto un giro intero in più; di lì si vede la stanza dall’esterno. Fuori si vola liberi: la ghiera, o le frecce, portano avanti e indietro lungo lo sguardo e di lato fanno virare; andando sempre dritti si torna al punto da cui si è partiti. Trascinando si gira attorno alla stanza; la rotella, o due dita, avvicinano e allontanano; la barra verticale, a sinistra, fa ruotare la stanza e ciò che le sta attorno nella quarta dimensione, e in volo alza e abbassa lo sguardo. «Ruota nella quarta dimensione» le fa ruotare per un giro intero: a metà ciò che stava fuori è raccolto dove stava la stanza, e la stanza lo circonda. «Vai dritto fino a rientrare» fa andare dritti dove si guarda: attraverso la stanza e ciò che sta oltre, finché la stanza torna davanti e vi si rientra, dalla parte opposta a quella da cui si era usciti; lungo il cammino si può guardare attorno trascinando. Mentre un percorso è in corso, lo stesso tasto dice «Fermati qui»; fermi, lo riprende. Accanto al tasto, «Chiudi l’anello» percorre l’altra metà dell’anello: si rientra dal punto opposto della parete, esattamente dove si era, con lo stesso sguardo. «Un passo indietro», quando c’è, rifà all’incontrario l’ultimo passo; dal volo riporta alla veduta. Fuori, a sinistra, accanto alla ghiera e alla barra, cinque tasti fanno viaggiare da soli: seguendo il film fotogramma per fotogramma; lungo l’anello del fotogramma di adesso; di sezione in sezione, dalla prima all’ultima; rasente la parete della stanza; lungo il corridoio di buio, fino ai posti delle sfere successive, e di nuovo nella stanza. Toccato di nuovo, lo stesso tasto ferma il viaggio dove si è, e di lì si vola liberi; un altro cambia viaggio senza tornare; trascinando si guarda altrove per qualche secondo. In basso a destra i tasti di dentro lasciano il posto ai numeri delle sezioni del testo lungo; resta solo la musica. Ogni sezione è una cella dell’ipersfera: i numeri affiorano avvicinandosi, e toccandone uno, lì o in basso a destra, ci si volge verso di lei e la sua pagina si apre.";
    ult.after(n);
  }
}

// ------------------------------------------------------------------ a ogni quadro: prima del sito e dopo
let ultimo = performance.now(), gLuce = 0;
const _qId = new THREE.Quaternion();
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
let wSoglia = -1, saleSoglia = false, kSoglia = 0;
function memoriaSoglia(w, dt) {
  if (!MEMORIA_SOGLIA) return;
  // 18/12 notte: restava quasi un secondo di nero (la rampa partiva tardi, a w = -0,45): ora la memoria del film sale da -0,7
  // revisione 18/12: misurati, a quadri, quasi tre secondi a 6/255 (da phi 2,9 a 3,7: superata la struttura, davanti
  // c'e' solo la parete buia). Quando si va verso la parete (w che sale) la memoria comincia appena passato il punto
  // piu' profondo; entrando (w che scende, la struttura davanti) resta com'era. Il passaggio e' filtrato nel tempo
  const occhi = st4.modo === 'occhi';
  if (occhi) { if (w > wSoglia + 1e-4) saleSoglia = true; else if (w < wSoglia - 1e-4) saleSoglia = false; } else saleSoglia = false;
  wSoglia = w;
  const meta = occhi ? liscio(saleSoglia ? (w + 0.97) / 0.4 : (w + 0.7) / 0.6) * (1 - liscio(w / 0.15)) : 0;
  kSoglia = occhi ? kSoglia + (meta - kSoglia) * (dt > 0 ? 1 - Math.exp(-dt / 0.4) : 0) : 0;
  const k = kSoglia, { u, base, chiaro } = MEMORIA_SOGLIA;
  for (const c of ['kL', 'kF', 'kM', 'kA']) u[c].value = base[c] + (chiaro[c] - base[c]) * k;
  TU4.soglia = k;
}
function posaMusica() {                                                 // fuori: a sinistra dei numeri (offset: senza la transizione)
  const I = document.getElementById('t4-indice'), P = document.getElementById('t4-passo'); if (!I) return;
  const sx = I.offsetLeft, destra = P ? P.getBoundingClientRect().right : 0, B = document.body.style;
  if (sx - 8 - 34 >= destra + 12) { B.setProperty('--t4-mus-r', `${Math.round(innerWidth - sx + 8)}px`); B.setProperty('--t4-mus-b', `${Math.round(innerHeight - I.offsetTop - I.offsetHeight)}px`); }
  else { B.setProperty('--t4-mus-r', `${Math.round(innerWidth - sx - I.offsetWidth)}px`); B.setProperty('--t4-mus-b', `${Math.round(innerHeight - I.offsetTop + 8)}px`); }   // non c'e' posto: sopra i numeri
}
addEventListener('resize', () => { if (document.body.classList.contains('t4-indice')) posaMusica(); });
let filoK = 1, sDK = 0;
function prima() {
  const ora = performance.now(), dt = Math.min(0.1, Math.max(0, (ora - ultimo) / 1000)); ultimo = ora;
  if (TU4.daRiscaldare) { TU4.daRiscaldare = false; riscaldaFuori(); }
  aggiornaTempo(); U.uOra.value = ora / 1000; guida(ora);
  soglia(dt);
  // nel quadro in cui si rientra il sito ha gia' messo la sua camera (quella di prima dell'uscita): si tiene la nostra,
  // che coincide con quella che il sito usera' dal quadro dopo (O.guarda)
  const eraFuori = st4.modo !== 'dentro';
  if (eraFuori && st4.consegna) st4.consegna = null;
  if (st4.modo === 'passa') { passoPassa(ora, dt); if (st4.modo === 'fuori' && st4.dopoPassa) { const f = st4.dopoPassa; st4.dopoPassa = null; f(); } }
  else if (st4.modo === 'fuori') {
    if (st4.verso && st4.ritorno) st4.verso = null;
    if (st4.verso && st4.verso.dur) {                                     // 267: il volo verso un numero
      const v = st4.verso, o = st4.orb; v.t = Math.min(1, v.t + dt / v.dur); const s = v.t * v.t * (3 - 2 * v.t);
      o.az = v.da.az + angolo(v.az - v.da.az) * s; o.el = v.da.el + (v.el - v.da.el) * s;
      if (v.dist) o.dist = v.da.dist * Math.exp(Math.log(v.dist / v.da.dist) * s);
      o.vaz = o.vel = o.vd = 0; st4.inattivo = 0; if (v.t >= 1) st4.verso = null;
    } else if (st4.verso) {
      const v = st4.verso, o = st4.orb, k = 1 - Math.exp(-dt / 0.6); o.az += angolo(v.az - o.az) * k; o.el += (v.el - o.el) * k; o.vaz = o.vel = o.vd = 0; st4.inattivo = 0;
      if (v.dist) o.dist *= Math.exp(Math.log(v.dist / o.dist) * k);
      if (Math.abs(angolo(v.az - o.az)) < 0.01 && Math.abs(v.el - o.el) < 0.01 && (!v.dist || Math.abs(Math.log(v.dist / o.dist)) < 0.01)) st4.verso = null;
    }
    if (!st4.quarta && !st4.hopf && !st4.ritorno && spinge()) voloDaVeduta();   // 251.2: la ghiera e le frecce volano
    if (st4.modo === 'fuori') quartaAMano(dt); passoQuarta(dt); passoElica(dt); if (st4.modo === 'fuori') passoFuori(dt);
  } else if (st4.modo === 'torna') passoTorna(dt);
  else if (st4.modo === 'occhi') passoAttraversa(dt);
  else if (st4.modo === 'plana') passoPlana(dt);
  else if (st4.modo === 'ingresso') passoIngresso(dt);
  else if (st4.modo === 'dentro') { viraDentro(dt); consegna(dt); }
  passoMeta(dt);
  // fermi sull'anello (uscita o rientro) ci si guarda attorno; ripartendo, lo sguardo torna piano sulla strada
  if (st4.sguardo) {
    if (st4.modo === 'passa' || st4.modo === 'torna') {
      const fermo = st4.modo === 'passa' ? st4.dir === 0 : st4.tdir === 0;
      if (!fermo) { st4.sguardo.slerp(_qId, 1 - Math.exp(-dt / 0.45)); if (Math.abs(st4.sguardo.w) > 0.99999) st4.sguardo = null; }
      if (st4.sguardo) camQ.multiply(st4.sguardo);
    } else st4.sguardo = null;
  }
  { const q = st4.quarta, o = st4.occhi, h = st4.hopf;                   // i tasti seguono lo stato, anche quando cambia da se'
    const k = [st4.modo, st4.tappa, st4.dir, st4.tdir, !!st4.ritorno, st4.pila.length, q ? `${q.dir}${q.fine}${Math.sign(q.phi)}` : '-',
      o ? `${o.tipo}${o.fase}${o.dir}${o.svelto}${!!o.dritto}${!!o.fermaPoi}${o.fase === 'fermo' ? dentroFermo() : ''}${o.tipo === 'cammino' ? Math.abs(o.tv) > 0.03 : ''}` : '-',
      h ? h.ferma : '-'].join('|');
    if (k !== st4.kTasti) { st4.kTasti = k; tasti(); attivaModi(); } }
  if (st4.pila.length > 40) st4.pila.splice(0, st4.pila.length - 40);   // a ritroso si torna di quaranta passi al piu'
  const farV = st4.modo === 'dentro' ? farOrig : 3000;
  if (camera.far !== farV) { camera.far = farV; camera.updateProjectionMatrix(); }
  // fuori i numeri del testo lungo stanno in basso a destra, al posto dei tasti di dentro (resta la musica): il quadro
  // non si sposta piu' (lo spostava il pannello che prima occupava tutta la destra)
  const conIndice = st4.modo === 'fuori', B0 = document.body;
  if (B0.classList.contains('t4-indice') !== conIndice) { B0.classList.toggle('t4-indice', conIndice); if (conIndice) posaMusica(); }
  if (camera.view && camera.view.enabled) camera.clearViewOffset();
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
  const e = IM.elements; U.uN.value.set(e[12], e[13], e[14], e[15]); U.uNy.value.set(e[4], e[5], e[6], e[7]);
  { const Dc = camera.position.distanceTo(SCw); U.uProf.value.set(Math.max(0.3 * SR, Dc - 1.1 * SR), Dc + 1.6 * SR); }   // l'aria: vicino pieno, lontano trasparente
  PIEGA_U.tu4On.value = st4.modo === 'occhi' || st4.modo === 'ingresso' || st4.quarta || st4.hopf ? 1 : 0;
  const w = st4.modo === 'dentro' ? -1 : quotaOcchio();
  memoriaSoglia(w, dt);
  // 285: chi guarda, dentro, sta gia' vicino alla parete (w attorno a -0,13), e il suo anello prima lo porta verso il centro, poi
  // alla parete opposta: presa la sola distanza, la luce si accendeva e si rispegneva appena usciti, e i contatori
  // lampeggiavano. La luce aspetta la parete che si attraversa; rientrando finisce dove chi guarda torna a stare
  const an = st4.anello, giu = an && (st4.modo === 'torna' || (st4.modo === 'passa' && 2 * Math.PI * U_ANELLO.uArco.value < an.thW - Math.PI / 2));
  const wL = giu ? Math.min(-0.02, Math.max(-0.22, an.Y.w)) : -0.22;
  const g = st4.modo === 'dentro' ? 0 : st4.modo === 'fuori' ? 1 : liscio((w - wL) / -wL);
  gLuce += (g - gLuce) * (dt > 0 ? 1 - Math.exp(-dt / 0.15) : 1); if (st4.modo === 'dentro') gLuce = 0;
  U.uG.value = gLuce; U.uVera.value = st4.modo === 'occhi' && st4.occhi && st4.occhi.s > 0.999 ? 1 : 0;
  pelle(dt); filtroSito(gLuce * (PELLE ? PELLE.k : 1));     // non durante la rotazione e il cammino: brucerebbe il film
  // contatori e frase: fuori non servono (la stanza si guarda da fuori); si spengono con la luce, non per scatto.
  // All'ingresso compaiono solo a stanza composta, per gradi, quando partono il film e la musica
  // 18/12 all'alba: viaggiando (anche nel buio della stanza, attraversandola) i contatori e la frase restano spenti, come
  // i loro tasti: tornano, sfumando, solo nella stanza
  const visT = st4.modo === 'occhi' ? 0 : 1 - liscio(gLuce / 0.35);
  st4.visS = st4.visS == null ? visT : st4.visS + (visT - st4.visS) * (dt > 0 ? 1 - Math.exp(-dt / 0.45) : 1);
  const B = document.body, vis0 = st4.visS;
  if (st4.modo === 'ingresso') st4.visIng = 0; else if (st4.visIng != null) { st4.visIng += (1 - st4.visIng) * (1 - Math.exp(-dt / 0.7)); if (st4.visIng > 0.995) st4.visIng = null; }
  const vis = st4.visIng != null ? Math.min(vis0, st4.visIng) : vis0, v = vis.toFixed(3);   // via prima che la luce li ingrigisca
  B.classList.toggle('t4v', gLuce > 0.001); if (B.style.getPropertyValue('--t4v') !== v) B.style.setProperty('--t4v', v);
  // la fila dei tasti sopra la ghiera prende il posto dei contatori: si spegne con loro dov'e' dentro e si riaccende di sopra
  const riga = st4.modo === 'fuori' || (st4.modo !== 'dentro' && vis < 0.35), tm = (riga ? 1 - Math.min(1, vis / 0.35) : Math.max(0, vis - 0.35) / 0.65).toFixed(2);
  B.classList.toggle('t4-riga', riga); if (B.style.getPropertyValue('--t4m') !== tm) B.style.setProperty('--t4m', tm);
  U_FR.tu4V.value = vis;
  for (const sp of NOMI_ASTE) sp.visible = vis > 0.04;
  mescola(gLuce);
  // la relazione adesso: anello vivo e punto
  const X = qRel(nRel, _q), c = cellaDi(nRel);
  vQ.array.set(X); vQ.needsUpdate = true; vF.array[0] = c; vF.needsUpdate = true; vT.array[0] = nRel; vT.needsUpdate = true;
  const p = _a; const den = suCarta(aY(X), p), r2 = p.distanceToSquared(SCw) / (SR * SR);
  const cavalca = st4.modo === 'occhi' && st4.occhi && st4.occhi.tipo === 'segui';   // seguendo il film il fermo e' davanti agli occhi
  const sz = SR * (cavalca ? 0.2 : 0.28) * (1 + r2) / 2;
  for (const m of [puntoL, puntoS]) { m.position.copy(p); m.scale.set(sz * 1.42, sz, 1); m.quaternion.copy(camera.quaternion); m.material.uniforms.uF.value = c; }
  const buio = X[3] < 0;                                                // Re Q < 0: la relazione e' nella stanza
  // cio' che dell'ipersfera si vede nel buio (griglia, trama, la Σ seguente, rami, pellicole, fermo, filo) c'e' solo fuori
  // dalla stanza: uscendo si accende e rientrando si spegne in un secondo (18/12: prima compariva e spariva di scatto,
  // all'inizio dell'uscita e alla fine del rientro); a regime e' com'era
  sDK += ((st4.modo === 'dentro' ? 0 : 1) - sDK) * (dt > 0 ? 1 - Math.exp(-dt / 0.35) : 0);
  const sDentro = sDK < 0.002 ? 0 : sDK > 0.998 ? 1 : sDK; U.uDentro.value = sDentro;
  // nel buio della stanza vista da fuori il fermo e' sommesso: non deve bruciare la struttura ne' i fotogrammi delle pareti
  puntoL.visible = den > 0.01 && !buio; puntoS.material.uniforms.uK.value = buio && den > 0.01 ? (cavalca ? 0.75 : 0.3) * sDentro : 0;
  tessi(nRel); if (OTT.modo !== 'chiara') tessiFitta(nRel);
  MIO.visible = !!st4.anello && sDentro > 0; U_ANELLO.uDens.value = 0.85 * sDentro;
  GRIGLIA.S.uniforms.uK.value = 0.05 * sDentro; TRAMA.S.uniforms.uK.value = 0.09 * sDentro;
  SIGMA_D.S.uniforms.uK.value = 0.8 * sDentro; PELL.S.material.uniforms.uK.value = 0.4 * sDentro;
  if (RAMI) { RAMI.mat.uniforms.uK.value = sDentro; RAMI.mS.visible = RAMI.mC.visible = sDentro > 0; if (sDentro > 0) RAMI.segui(O.nodiData); }
  GRIGLIA.mS.visible = TRAMA.mS.visible = SIGMA_D.mS.visible = puntoS.visible = FILO.S.visible = PELL.S.visible = sDentro > 0;
  // 18/12 («una linea lilla attraversa il testo»): il filo arriva al «noi» scendendo dall'alto e il cammino punta sempre
  // al centro della stanza, nel piano verticale dello sguardo: quel tratto diventava una riga dritta al centro dello
  // schermo. Nel cammino il filo luminoso del buio si spegne (dentro la stanza non c'e' mai); resta l'inchiostro nella luce.
  // E il filo luminoso e la frase non stanno mai insieme: uscendo si accende quando la frase si spegne, rientrando si
  // spegne quando la frase torna (prima scendeva ancora sotto la frase e dietro il tasto). Torna per gradi, non di colpo
  const o4 = st4.occhi, filoMeta = st4.modo === 'occhi' ? (o4 && o4.fase === 'avvio' ? 1 - liscio(o4.t / 0.5) : 0) : st4.modo === 'ingresso' ? gLuce : 1 - vis;
  filoK = filoMeta < filoK ? filoMeta : filoK + (filoMeta - filoK) * (1 - Math.exp(-dt / 0.6));
  FILO.S.material.uniforms.uK.value = filoK; if (filoK <= 0.001) FILO.S.visible = false;
  const [fr, amp, eC, fz] = onda(); U.uOnda.value.set(fr, amp); U.uScossa.value = amp;
  // 261: il lampo nella luce lontana ha il colore del film in quell'istante (le luci del fermo presente, rese vive)
  if (amp > 0) { if (!COLF) lumFermi(); if (COLF) { const f = Math.min(349, Math.max(0, Math.floor((((Math.round(video.currentTime * FPS) % NF) + NF) % NF) / 5))); U.uLampoC.value.set(COLF[3 * f], COLF[3 * f + 1], COLF[3 * f + 2]); } }
  { const ec = eC - 0.28; U.uScarica.value.set(ec > 0 ? 0.72 * ec : -9, ec > 0 && fz > 0 ? fz * Math.exp(-ec / 0.9) : 0); }
  { const fp = video.currentTime * FPS; U.uFp.value = fp >= 421.5 && fp <= 549 ? fp : -1; }   // la sezione presente della piega
  vive(dt);
  U.uLuce.value.copy(LUCE).multiplyScalar(1 + 0.045 * amp);
  etichette(dt);
  try { eco(dt); } catch (err) { if (!TU4.ecoErr) { TU4.ecoErr = String(err); console.error('tu4 eco', err); } }
  if (TU4.parete) TU4.parete.passo();                                    // la carta della parete, una striscia per volta
}
// ================================================================== NERA: le due letture e il confronto
// Lo stesso stato, la stessa camera, lo stesso fotogramma: si ridisegna la stessa scena con l'altra ottica. Nel confronto
// la tela e' divisa da un confine: a sinistra il campo chiaro, a destra il campo scuro, nello stesso quadro.
// Nella versione pubblicata c'e' la sola lettura in campo scuro (278): il confronto resta nella pagina di lavoro
const OTT = { modo: 'nera', x: 0.5, prima: 'nera' };
const SIGILLO = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true,   // alla fine l'alfa torna 1
  vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }',
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.ZeroFactor }));
SIGILLO.frustumCulled = false; SIGILLO.renderOrder = 1000; SL.add(SIGILLO);
// in campo scuro un segno copre quel che gli sta dietro: i fermi, il filo e la pellicola rispettano la profondita' delle
// linee (in campo chiaro, dove tutto si moltiplica, non serve e resta com'era)
const IN_PROFONDITA = [anelli, vivo, MIO, FILO.L, PELL.L, puntoL].map((o) => o.material);
let letta = -1;
function leggiIn(n) {
  if (n === letta) return; letta = n; U.uNero.value = n;
  for (const m of SEGNI) if (m.colorWrite) Object.assign(m, n ? (m.userData.tubo ? F_TUBO : F_SCURO) : F_CHIARO);
  if (TU4.avorio && TU4.avorio.campo) Object.assign(TU4.avorio.campo.material, n ? F_SCURO : F_CAMPO);
  for (const m of IN_PROFONDITA) m.depthTest = !!n;
  SIGILLO.visible = FITTA.visible = !!n;
}
function disegnaLuce() {
  if (OTT.modo !== 'confronto') { leggiIn(OTT.modo === 'nera' ? 1 : 0); RL.render(SL, camera); return; }
  const s = RL.getSize(new THREE.Vector2()), x = Math.round(s.x * OTT.x);
  RL.setScissorTest(true);
  RL.setScissor(0, 0, x, s.y); leggiIn(0); RL.render(SL, camera);
  RL.setScissor(x, 0, s.x - x, s.y); leggiIn(1); RL.render(SL, camera);
  RL.setScissorTest(false);
}
function ottica(m) {
  if (m !== OTT.modo && OTT.modo !== 'confronto') OTT.prima = OTT.modo;
  OTT.modo = m; document.body.classList.toggle('notte', m !== 'chiara'); document.body.classList.toggle('t4-conf', m === 'confronto');
  for (const c of CIFRE) c.tT = 0;
}
{ ottica(OTT.modo); TU4.OTT = OTT; TU4.ottica = ottica; TU4.leggiIn = leggiIn; }
let leggeDa = 0, saltaL = 0;
function dopo() {
  if (st4.modo === 'dentro' && gLuce <= 0.001) { if (!TU4.nero) { RL.setClearColor(0x000000, 1); RL.clear(); TU4.nero = true; } return; }
  TU4.nero = false;
  // 251.6: con la pagina aperta (dopo che si e' aperta) la luce dietro la carta si ridisegna un quadro si' e uno no: sotto
  // l'85% di carta non si vede, e lo scorrere del testo ha la scheda grafica per se'. Il sito disegna come sempre
  if (scheda.classList.contains('aperta')) { const ora = performance.now(); if (!leggeDa) leggeDa = ora; if (ora - leggeDa > 900 && (++saltaL & 1)) return; }
  else leggeDa = 0;
  const dpr = renderer.getPixelRatio(); if (RL.getPixelRatio() !== dpr) RL.setPixelRatio(dpr);
  const sz = renderer.getSize(new THREE.Vector2()); if (cvL.width !== Math.round(sz.x * dpr) || cvL.height !== Math.round(sz.y * dpr)) RL.setSize(sz.x, sz.y, false);
  U.uPx.value = 1 / sz.y;
  camera.updateMatrixWorld(); U.uCam.value.copy(camera.position); U.uInvPV.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
  disegnaLuce();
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
// 18/12 sera: la prima uscita aveva ancora un quadro di un quarto di secondo (264 ms misurati): la tela della luce prendeva
// la sua misura e ogni geometria di fuori saliva sulla scheda in quel momento. Lo si fa all'ingresso, mentre il velo
// d'avvio svanisce: un disegno di tutto in un solo pixel, che poi si cancella. Si ripete quando arrivano le celle
function riscaldaFuori() {
  if (st4.modo !== 'dentro') return;
  const t0 = performance.now(), prima = [], forza = (o) => { prima.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; };
  SL.traverse(forza);
  for (const m of [FILO.S, PELL.S, GRIGLIA.mS, TRAMA.mS, SIGMA_D.mS, puntoS, RAMI && RAMI.mS, RAMI && RAMI.mC]) if (m) m.traverse(forza);
  const dpr = renderer.getPixelRatio(), sz = renderer.getSize(new THREE.Vector2());
  if (RL.getPixelRatio() !== dpr) RL.setPixelRatio(dpr);
  if (cvL.width !== Math.round(sz.x * dpr) || cvL.height !== Math.round(sz.y * dpr)) RL.setSize(sz.x, sz.y, false);
  const vp = new THREE.Vector4(), maschera = camera.layers.mask;
  try {
    RL.getViewport(vp); RL.setViewport(0, 0, 1, 1); RL.render(SL, camera); RL.setViewport(vp); RL.clear();
    camera.layers.enableAll(); renderer.getViewport(vp); renderer.setViewport(0, 0, 1, 1); renderOrig(scene, camera); renderer.setViewport(vp);
  } catch (e) { console.warn('tu4: riscaldamento', e); }
  camera.layers.mask = maschera;
  for (const [o, v, f] of prima) { o.visible = v; o.frustumCulled = f; }
  TU4.nero = true; TU4.riscaldato = Math.round(performance.now() - t0);
}
O.entra.addEventListener('click', () => { TU4.daRiscaldare = true; });
Object.assign(TU4, { pronto: true, st4, IM, U, esci, rientra, quarta, attraversa, apriScheda, chiudiScheda, SEZ, piegati, graficiPatch, CENTRO, SCw, SR, RL, SL,
  celle: () => CELLE, nRel: () => nRel, luce: () => gLuce, giro: (g) => { if (g != null) giro = g; return giro; }, farOrig,
  indietro, elica, seguiFilm, sgancia, ingresso, attraversaFrase, LETTI, ADIACENTI, CONFINI, VOCE, scheda, indice, RE6 });
console.log(`tu4: pronto; piegati ${piegati} materiali del sito`);
