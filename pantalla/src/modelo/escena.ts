// Modelo 3D de la pantalla de orientación, a escala real (1 unidad = 1 metro).
//
// Ejes: y hacia arriba, la persona usuaria se acerca desde +z (delante).
// Las medidas salen de la propuesta (sección "Especificación de la pantalla"):
//   - repisa de mandos con el plano superior a 85 cm y hueco libre de 70 cm de
//     alto y 50 cm de fondo para acercarse de frente en silla de ruedas;
//   - pantalla táctil de 24" (53,1 × 29,9 cm de imagen) entre 95 y 130 cm,
//     inclinada 20°, con su borde inferior a 30 cm del canto de la repisa;
//   - tótem con «i» y código del punto entre 185 y 215 cm;
//   - base que llega al suelo en toda la huella, detectable con bastón.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';

/** Mandos físicos que se pueden pulsar en el modelo. */
export type Mando =
  | 'repetir'
  | 'idioma'
  | 'aceptar'
  | 'volumen_menos'
  | 'volumen_mas'
  | 'ayuda'
  | 'tarjeta';
export type Persona = 'ninguna' | 'pie' | 'silla';
export type Vista = 'uso' | 'perspectiva' | 'frente' | 'lateral' | 'silla' | 'pie' | 'repisa';

/** Medidas en metros. */
export const M = {
  anchoCuerpo: 0.7,
  repisaAbajo: 0.7, // hueco libre bajo la repisa
  repisaArriba: 0.85, // plano de mandos
  repisaFondo: 0.5,
  repisaDelante: 0.55, // z del canto delantero
  columnaFondo: 0.14,
  pantallaAbajo: 0.95,
  pantallaArriba: 1.3,
  inclinacion: (20 * Math.PI) / 180,
  totemAbajo: 1.85,
  totemArriba: 2.15,
  base: 0.015,
};

const COLOR = {
  cuerpo: 0xd9dde2,
  oscuro: 0x1f2933,
  azul: 0x0047ab,
  rojo: 0xa50016,
  amarillo: 0xf2b300,
  verde: 0x15803d,
  suelo: 0xeceae6,
  base: 0x2b2f33,
};

function material(color: number, rugosidad = 0.6, metal = 0.15) {
  return new THREE.MeshStandardMaterial({ color, roughness: rugosidad, metalness: metal });
}

/** Textura con texto o un símbolo dibujado en un canvas. */
function texturaTexto(
  dibujar: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 256,
  h = 256,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  dibujar(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function caja(w: number, h: number, d: number, mat: THREE.Material, radio = 0.01): THREE.Mesh {
  const g = radio > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(radio, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function etiqueta(texto: string, clase = 'etiqueta-3d'): CSS2DObject {
  const div = document.createElement('div');
  div.className = clase;
  div.textContent = texto;
  return new CSS2DObject(div);
}

// ---------------------------------------------------------------------------

export interface ControlEscena {
  /** Anima la tarjeta SIP entrando en el lector (true) o saliendo (false). */
  moverTarjeta(dentro: boolean): Promise<void>;
  ponerPersona(p: Persona): void;
  verEtiquetas(v: boolean): void;
  verCotas(v: boolean): void;
  irAVista(v: Vista): void;
  destruir(): void;
}

/**
 * @param pantallaDom la interfaz real de la pantalla (1920×1080 px). Se coloca
 *   en 3D con CSS3DRenderer, por debajo del lienzo WebGL; el lienzo deja un
 *   hueco transparente justo donde va la imagen, así que se ve y se toca la
 *   interfaz de verdad, y lo que haya delante (personas, la tarjeta) la tapa.
 * @param alPulsar se llama al pulsar un mando físico del modelo.
 * @param codigo identificador del punto que se ve en el tótem (P0-02…).
 */
export function crearEscena(
  contenedor: HTMLElement,
  pantallaDom: HTMLElement,
  alPulsar: (m: Mando) => void,
  codigo = 'P0-02',
): ControlEscena {
  const ancho = () => contenedor.clientWidth;
  const alto = () => contenedor.clientHeight;

  // Capa inferior: la interfaz real en 3D. Recibe los eventos del ratón.
  const renderer3d = new CSS3DRenderer();
  renderer3d.setSize(ancho(), alto());
  renderer3d.domElement.className = 'capa-pantalla';
  contenedor.appendChild(renderer3d.domElement);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(ancho(), alto());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = 'capa-webgl';
  contenedor.appendChild(renderer.domElement);

  const etiquetasRenderer = new CSS2DRenderer();
  etiquetasRenderer.setSize(ancho(), alto());
  etiquetasRenderer.domElement.className = 'capa-etiquetas';
  contenedor.appendChild(etiquetasRenderer.domElement);

  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0xf4f5f7);
  escena.fog = new THREE.Fog(0xf4f5f7, 8, 16);

  const camara = new THREE.PerspectiveCamera(38, ancho() / alto(), 0.05, 50);
  const controles = new OrbitControls(camara, renderer3d.domElement);
  controles.enableDamping = true;
  controles.maxPolarAngle = Math.PI / 2 - 0.02; // no meterse bajo el suelo
  controles.minDistance = 0.4;
  controles.maxDistance = 8;

  // --- Luz ---------------------------------------------------------------------
  escena.add(new THREE.HemisphereLight(0xffffff, 0xd6d2cc, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2);
  sol.position.set(2.5, 4, 3);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.camera.left = -2;
  sol.shadow.camera.right = 2;
  sol.shadow.camera.top = 3;
  sol.shadow.camera.bottom = -1;
  sol.shadow.bias = -0.0005;
  escena.add(sol);

  // --- Suelo con guía podotáctil hasta la pantalla -------------------------------
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), material(COLOR.suelo, 0.9, 0));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  escena.add(suelo);

  const guia = new THREE.Group();
  const baldosa = material(COLOR.amarillo, 0.7, 0);
  const tira = caja(0.4, 0.004, 2.6, baldosa, 0);
  tira.position.set(0, 0.002, M.repisaDelante + 0.25 + 1.3);
  guia.add(tira);
  // Botones de la baldosa de botones (aviso de parada delante de la pantalla).
  const bolitas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.014, 0.005, 10), baldosa, 64);
  let k = 0;
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const m = new THREE.Matrix4().makeTranslation(-0.175 + i * 0.05, 0.0065, M.repisaDelante + 0.1 + j * 0.05);
      bolitas.setMatrixAt(k++, m);
    }
  const pastilla = caja(0.4, 0.004, 0.4, baldosa, 0);
  pastilla.position.set(0, 0.002, M.repisaDelante + 0.275);
  guia.add(pastilla, bolitas);
  // Estrías longitudinales de la baldosa de dirección.
  for (let i = 0; i < 6; i++) {
    const estria = caja(0.025, 0.005, 2.55, baldosa, 0);
    estria.position.set(-0.15 + i * 0.06, 0.0065, M.repisaDelante + 0.5 + 1.3);
    guia.add(estria);
  }
  escena.add(guia);

  // --- Quiosco -------------------------------------------------------------------
  const quiosco = new THREE.Group();
  escena.add(quiosco);
  const matCuerpo = material(COLOR.cuerpo, 0.45, 0.35);
  const matOscuro = material(COLOR.oscuro, 0.5, 0.2);

  // Base hasta el suelo en toda la huella (incluido el hueco), en color contrastado.
  const zFondo = -M.columnaFondo;
  const fondoTotal = M.repisaDelante - zFondo;
  const base = caja(M.anchoCuerpo + 0.04, M.base, fondoTotal + 0.04, material(COLOR.base, 0.8, 0.1), 0.006);
  base.position.set(0, M.base / 2, zFondo + fondoTotal / 2);
  quiosco.add(base);

  // Columna trasera, del suelo al tótem.
  const columna = caja(0.3, M.totemAbajo, M.columnaFondo, matCuerpo, 0.02);
  columna.position.set(0, M.totemAbajo / 2, zFondo + M.columnaFondo / 2);
  quiosco.add(columna);

  // Repisa de mandos.
  const altoRepisa = M.repisaArriba - M.repisaAbajo;
  // Va de la columna al canto: deja 55 cm de fondo libre bajo ella (se piden 50).
  const fondoRepisa = M.repisaDelante + 0.01;
  const repisa = caja(M.anchoCuerpo, altoRepisa, fondoRepisa, matCuerpo, 0.025);
  repisa.position.set(0, M.repisaAbajo + altoRepisa / 2, M.repisaDelante - fondoRepisa / 2);
  quiosco.add(repisa);
  // Canto delantero en color contrastado para localizarla.
  const canto = caja(M.anchoCuerpo - 0.02, 0.025, 0.012, material(COLOR.azul, 0.5, 0.1), 0.005);
  canto.position.set(0, M.repisaArriba - 0.02, M.repisaDelante + 0.003);
  quiosco.add(canto);

  // Mandos sobre la repisa (de izquierda a derecha).
  const yMandos = M.repisaArriba;
  const zMandos = M.repisaDelante - 0.14;

  // Teclado: 3 teclas + basculante de volumen (4 piezas) con braille.
  // Aceptar solo sirve para cancelar una petición de ayuda.
  const teclas: { simbolo: string; texto: string; color: number }[] = [
    { simbolo: '↻', texto: 'REPETIR', color: COLOR.oscuro },
    { simbolo: '🌐', texto: 'IDIOMA', color: COLOR.oscuro },
    { simbolo: '●', texto: 'ACEPTAR', color: COLOR.verde },
    { simbolo: '− +', texto: 'VOLUMEN', color: COLOR.oscuro },
  ];
  const VOLUMEN = teclas.length - 1;
  const pulsables = new Map<THREE.Object3D, Mando>();
  const ACCIONES_TECLA: Mando[] = ['repetir', 'idioma', 'aceptar', 'volumen_menos'];
  const teclado = new THREE.Group();
  const placa = caja(0.22, 0.012, 0.1, material(0x9aa1aa, 0.35, 0.8), 0.006);
  placa.position.set(0, 0.006, 0);
  teclado.add(placa);
  teclas.forEach((t, i) => {
    const ancho = i === VOLUMEN ? 0.06 : 0.042;
    const x = -0.08 + i * 0.05 + (i === VOLUMEN ? 0.008 : 0);
    const tex = texturaTexto((ctx, w, h) => {
      ctx.fillStyle = `#${t.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 120px system-ui, sans-serif';
      ctx.fillText(t.simbolo, w / 2, h * 0.58);
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(t.texto, w / 2, h * 0.9);
    }, i === VOLUMEN ? 360 : 256, 256);
    const mats = [matOscuro, matOscuro, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), matOscuro, matOscuro, matOscuro];
    const tecla = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.012, 0.042), mats);
    tecla.position.set(x, 0.018, -0.012);
    tecla.castShadow = true;
    teclado.add(tecla);
    pulsables.set(tecla, ACCIONES_TECLA[i]!);
    // Braille: un punto en relieve por debajo de cada tecla (rotulado simplificado).
    for (let p = 0; p < 3; p++) {
      const punto = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), matOscuro);
      punto.position.set(x - 0.006 + p * 0.006, 0.0125, 0.03);
      teclado.add(punto);
    }
  });
  teclado.position.set(-0.19, yMandos, zMandos);
  quiosco.add(teclado);

  // Lector de tarjeta SIP: módulo con ranura frontal iluminada y pictograma.
  const lector = new THREE.Group();
  const cuerpoLector = caja(0.12, 0.05, 0.09, matOscuro, 0.008);
  cuerpoLector.position.set(0, 0.025, 0);
  lector.add(cuerpoLector);
  const luz = new THREE.Mesh(
    new THREE.BoxGeometry(0.098, 0.016, 0.004),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.6 }),
  );
  luz.position.set(0, 0.026, 0.045);
  lector.add(luz);
  const ranura = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.004, 0.006), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  ranura.position.set(0, 0.026, 0.046);
  lector.add(ranura);
  const pictoTarjeta = texturaTexto((ctx, w, h) => {
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 10;
    ctx.strokeRect(40, 50, 176, 110);
    ctx.fillStyle = '#fff';
    ctx.fillRect(62, 80, 40, 30);
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('SIP', 120, 112);
    // Flecha que indica el sentido de inserción (hacia la ranura).
    ctx.beginPath();
    ctx.moveTo(128, 240);
    ctx.lineTo(96, 196);
    ctx.lineTo(160, 196);
    ctx.fill();
  });
  const tapa = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.07), new THREE.MeshStandardMaterial({ map: pictoTarjeta }));
  tapa.rotation.x = -Math.PI / 2;
  tapa.position.set(0, 0.0505, -0.005);
  lector.add(tapa);
  lector.position.set(0.04, yMandos, zMandos - 0.01);
  quiosco.add(lector);
  pulsables.set(cuerpoLector, 'tarjeta');
  pulsables.set(tapa, 'tarjeta');

  // Tarjeta SIP ficticia (formato ID-1: 85,6 × 54 mm). Flota junto al lector
  // y, al pulsarla, entra por la ranura como en un lector motorizado.
  const texTarjeta = texturaTexto(
    (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0047ab';
      ctx.fillRect(0, 0, w, h * 0.24);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${h * 0.13}px system-ui, sans-serif`;
      ctx.fillText('TARJETA SANITARIA · SIP', w * 0.05, h * 0.17);
      ctx.fillStyle = '#d4a72c';
      ctx.fillRect(w * 0.08, h * 0.38, w * 0.14, h * 0.2);
      ctx.fillStyle = '#111';
      ctx.font = `${h * 0.11}px monospace`;
      ctx.fillText('1000 0001', w * 0.08, h * 0.78);
      ctx.fillStyle = '#a50016';
      ctx.font = `bold ${h * 0.1}px system-ui, sans-serif`;
      ctx.fillText('FICTICIA · PROTOTIPO', w * 0.42, h * 0.5);
    },
    856,
    540,
  );
  const matTarjeta = new THREE.MeshStandardMaterial({ map: texTarjeta, roughness: 0.35 });
  const matCanto = material(0xe5e7eb, 0.4, 0);
  const tarjeta = new THREE.Mesh(new THREE.BoxGeometry(0.0856, 0.054, 0.0008), [
    matCanto,
    matCanto,
    matCanto,
    matCanto,
    matTarjeta,
    matCanto,
  ]);
  tarjeta.castShadow = true;
  quiosco.add(tarjeta);
  pulsables.set(tarjeta, 'tarjeta');
  // Posiciones clave: flotando delante del lector, en la boca de la ranura y dentro.
  const yRanura = yMandos + 0.026;
  const zRanura = zMandos - 0.01 + 0.046;
  const POS_TARJETA = {
    fuera: { pos: new THREE.Vector3(0.04, yMandos + 0.13, zRanura + 0.16), giro: -Math.PI / 2 + 0.75 },
    boca: { pos: new THREE.Vector3(0.04, yRanura, zRanura + 0.027 + 0.006), giro: -Math.PI / 2 },
    dentro: { pos: new THREE.Vector3(0.04, yRanura, zRanura + 0.027 - 0.034), giro: -Math.PI / 2 },
  };
  let tarjetaDentro = false;
  let animTarjeta: { haciaDentro: boolean; t: number; fin: () => void } | null = null;
  const colocarTarjeta = (s: number) => {
    // s: 0 = fuera, 0,55 = en la boca, 1 = dentro.
    const [a, b, u] =
      s < 0.55 ? [POS_TARJETA.fuera, POS_TARJETA.boca, s / 0.55] : [POS_TARJETA.boca, POS_TARJETA.dentro, (s - 0.55) / 0.45];
    const e = u * u * (3 - 2 * u);
    tarjeta.position.lerpVectors(a.pos, b.pos, e);
    tarjeta.rotation.set(a.giro + (b.giro - a.giro) * e, 0, 0);
  };
  colocarTarjeta(0);

  // Toma de auriculares con pictograma táctil.
  const toma = new THREE.Group();
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.003, 10, 24), material(0x9aa1aa, 0.3, 0.9));
  aro.rotation.x = -Math.PI / 2;
  toma.add(aro);
  const agujero = new THREE.Mesh(new THREE.CircleGeometry(0.0045, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  agujero.rotation.x = -Math.PI / 2;
  agujero.position.y = 0.0005;
  toma.add(agujero);
  const pictoAuris = texturaTexto((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#1f2933';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.6, 80, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#1f2933';
    ctx.fillRect(28, 150, 50, 80);
    ctx.fillRect(178, 150, 50, 80);
  });
  const auris = new THREE.Mesh(
    new THREE.PlaneGeometry(0.03, 0.03),
    new THREE.MeshStandardMaterial({ map: pictoAuris, transparent: true }),
  );
  auris.rotation.x = -Math.PI / 2;
  auris.position.set(0, 0.0005, 0.028);
  toma.add(auris);
  toma.position.set(0.15, yMandos + 0.0005, zMandos);
  quiosco.add(toma);

  // Botón "Necesito ayuda": seta roja de 60 mm con anillo luminoso e interfono.
  const ayuda = new THREE.Group();
  const anillo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.01, 40),
    new THREE.MeshStandardMaterial({ color: COLOR.amarillo, emissive: COLOR.amarillo, emissiveIntensity: 0.5 }),
  );
  anillo.position.y = 0.005;
  ayuda.add(anillo);
  const seta = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.022, 40), material(COLOR.rojo, 0.35, 0.05));
  seta.position.y = 0.021;
  seta.castShadow = true;
  ayuda.add(seta);
  pulsables.set(seta, 'ayuda');
  const pictoAyuda = texturaTexto((ctx, w, h) => {
    ctx.fillStyle = '#a50016';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(128, 70, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.moveTo(70, 120);
    ctx.lineTo(186, 110);
    ctx.moveTo(128, 115);
    ctx.lineTo(128, 160);
    ctx.lineTo(95, 210);
    ctx.moveTo(128, 160);
    ctx.lineTo(161, 210);
    ctx.stroke();
  });
  const caraSeta = new THREE.Mesh(new THREE.CircleGeometry(0.03, 40), new THREE.MeshStandardMaterial({ map: pictoAyuda }));
  caraSeta.rotation.x = -Math.PI / 2;
  caraSeta.position.y = 0.0325;
  ayuda.add(caraSeta);
  // Rejilla del interfono (micrófono y altavoz) detrás del botón.
  const rejilla = caja(0.07, 0.004, 0.03, material(0x4b5563, 0.8, 0.3), 0.002);
  rejilla.position.set(0, 0.002, -0.07);
  ayuda.add(rejilla);
  ayuda.position.set(0.25, yMandos, zMandos);
  quiosco.add(ayuda);

  // Pictograma de bucle magnético en el frente de la repisa.
  const pictoBucle = texturaTexto((ctx, w, h) => {
    ctx.fillStyle = '#0047ab';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(110, 110, 60, Math.PI * 0.9, Math.PI * 2.2);
    ctx.quadraticCurveTo(160, 190, 100, 200);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 90px system-ui, sans-serif';
    ctx.fillText('T', 170, 220);
  });
  const bucle = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshStandardMaterial({ map: pictoBucle }));
  bucle.position.set(0.28, M.repisaAbajo + 0.075, M.repisaDelante + 0.0105);
  quiosco.add(bucle);

  // --- Cabezal de la pantalla, inclinado 20° hacia atrás ---------------------------
  const imagen = { ancho: 0.531, alto: 0.299 };
  const marco = { ancho: 0.62, alto: 0.39, fondo: 0.06 };
  const altoVertical = M.pantallaArriba - M.pantallaAbajo; // 35 cm en vertical
  const cabezal = new THREE.Group();
  // Pivote en el borde inferior delantero; el cabezal se inclina hacia atrás.
  const zBordeInferior = M.repisaDelante - 0.3;
  cabezal.position.set(0, M.pantallaAbajo, zBordeInferior);
  cabezal.rotation.x = -M.inclinacion;
  const escalaVertical = altoVertical / Math.cos(M.inclinacion) / marco.alto;
  const carcasa = caja(marco.ancho, marco.alto * escalaVertical, marco.fondo, matCuerpo, 0.02);
  carcasa.position.set(0, (marco.alto * escalaVertical) / 2, -marco.fondo / 2);
  cabezal.add(carcasa);

  // Hueco: escribe transparencia en el lienzo para dejar ver la interfaz real.
  const matHueco = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, transparent: false, blending: THREE.NoBlending });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(imagen.ancho, imagen.alto), matHueco);
  panel.position.set(0, (marco.alto * escalaVertical) / 2, 0.0015);
  cabezal.add(panel);
  // La interfaz real, del mismo tamaño que la imagen de la pantalla de 24".
  pantallaDom.style.backfaceVisibility = 'hidden';
  // Que tocar la pantalla no gire la cámara.
  for (const tipo of ['pointerdown', 'wheel'] as const) pantallaDom.addEventListener(tipo, (e) => e.stopPropagation());
  const pantalla3d = new CSS3DObject(pantallaDom);
  pantalla3d.scale.setScalar(imagen.ancho / 1920);
  pantalla3d.position.copy(panel.position);
  cabezal.add(pantalla3d);
  // Cristal: reflejo sutil encima de la imagen.
  const cristal = new THREE.Mesh(
    new THREE.PlaneGeometry(imagen.ancho + 0.02, imagen.alto + 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0, clearcoat: 1 }),
  );
  cristal.position.copy(panel.position);
  cristal.position.z += 0.001;
  cabezal.add(cristal);
  // Sensor de presencia (sin cámara) en el borde superior.
  const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.009, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), matOscuro);
  sensor.rotation.x = Math.PI / 2;
  sensor.position.set(0, marco.alto * escalaVertical - 0.022, 0.001);
  cabezal.add(sensor);
  // Altavoces a ambos lados de la imagen, orientados hacia la persona.
  for (const lado of [-1, 1]) {
    const altavoz = caja(0.03, 0.16, 0.004, material(0x4b5563, 0.85, 0.2), 0.004);
    altavoz.position.set(lado * (imagen.ancho / 2 + 0.026), (marco.alto * escalaVertical) / 2, 0.001);
    cabezal.add(altavoz);
  }
  quiosco.add(cabezal);
  // Soporte entre la columna y el cabezal.
  // Termina en la trasera del cabezal inclinado (z ≈ 0,10 a 1,16 m), sin asomar delante.
  const fondoBrazo = 0.12;
  const brazo = caja(0.2, 0.22, fondoBrazo, matCuerpo, 0.015);
  brazo.position.set(0, M.pantallaAbajo + 0.1, fondoBrazo / 2 - 0.02);
  quiosco.add(brazo);

  // --- Tótem con «i» y código del punto, visible a distancia -------------------------
  const altoTotem = M.totemArriba - M.totemAbajo;
  const texTotem = texturaTexto(
    (ctx, w, h) => {
      ctx.fillStyle = '#0047ab';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(h / 2, h / 2, h * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0047ab';
      ctx.font = `bold ${h * 0.55}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('i', h / 2, h * 0.7);
      // Código centrado en el hueco a la derecha de la «i», con margen, y
      // reduciendo la letra si no cabe (antes se cortaba por la derecha).
      const izquierda = h * 0.95;
      const hueco = w - izquierda - h * 0.12;
      let tamano = h * 0.42;
      ctx.font = `bold ${tamano}px system-ui, sans-serif`;
      const medida = ctx.measureText(codigo).width;
      if (medida > hueco) {
        tamano *= hueco / medida;
        ctx.font = `bold ${tamano}px system-ui, sans-serif`;
      }
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(codigo, izquierda + hueco / 2, h / 2);
    },
    1024,
    512,
  );
  const matTotem = new THREE.MeshStandardMaterial({ map: texTotem, roughness: 0.5 });
  const matTotemLado = material(COLOR.azul, 0.5, 0.1);
  const totem = new THREE.Mesh(new THREE.BoxGeometry(0.6, altoTotem, 0.1), [
    matTotemLado,
    matTotemLado,
    matTotemLado,
    matTotemLado,
    matTotem,
    matTotem,
  ]);
  totem.position.set(0, M.totemAbajo + altoTotem / 2, zFondo + M.columnaFondo / 2);
  totem.castShadow = true;
  quiosco.add(totem);

  // --- Personas a escala ------------------------------------------------------------
  const matPersona = material(0x94a3b8, 0.7, 0);
  const pie = personaDePie(matPersona);
  pie.position.set(0, 0, M.repisaDelante + 0.35);
  const silla = personaEnSilla(matPersona, material(0x334155, 0.5, 0.6));
  // Aproximación frontal: las rodillas (a unos 66 cm) entran 15 cm bajo la repisa.
  silla.position.set(0, 0, M.repisaDelante + 0.21);
  escena.add(pie, silla);

  // --- Etiquetas de componentes ------------------------------------------------------------
  const etiquetas = new THREE.Group();
  const puntoEtiqueta = (texto: string, p: THREE.Vector3) => {
    const e = etiqueta(texto);
    e.position.copy(p);
    etiquetas.add(e);
  };
  const centroImagen = new THREE.Vector3();
  panel.getWorldPosition(centroImagen);
  quiosco.updateMatrixWorld(true);
  panel.getWorldPosition(centroImagen);
  const posSensor = new THREE.Vector3();
  sensor.getWorldPosition(posSensor);
  puntoEtiqueta('Tótem «i» y código del punto · 185–215 cm', new THREE.Vector3(0.42, M.totemArriba - 0.05, 0));
  puntoEtiqueta('Sensor de presencia (sin cámara)', posSensor.clone().add(new THREE.Vector3(0, 0.04, 0)));
  puntoEtiqueta('Pantalla táctil 24", inclinada 20° · 95–130 cm', centroImagen.clone().add(new THREE.Vector3(0.36, 0.05, 0)));
  puntoEtiqueta('Altavoces', centroImagen.clone().add(new THREE.Vector3(-0.38, 0, 0)));
  puntoEtiqueta('Teclado con relieve y braille', new THREE.Vector3(-0.24, yMandos + 0.03, zMandos + 0.09));
  puntoEtiqueta('Lector de tarjeta SIP', new THREE.Vector3(0.04, yMandos + 0.15, zMandos));
  puntoEtiqueta('Auriculares', new THREE.Vector3(0.15, yMandos + 0.02, zMandos + 0.11));
  puntoEtiqueta('Necesito ayuda + interfono', new THREE.Vector3(0.38, yMandos + 0.11, zMandos));
  puntoEtiqueta('Bucle magnético', new THREE.Vector3(0.42, M.repisaAbajo + 0.07, M.repisaDelante));
  puntoEtiqueta('Hueco libre: 70 cm alto × 50 cm fondo', new THREE.Vector3(0, 0.38, M.repisaDelante - 0.1));
  puntoEtiqueta('Base hasta el suelo (detectable con bastón)', new THREE.Vector3(-0.2, 0.05, M.repisaDelante + 0.05));
  puntoEtiqueta('Guía podotáctil', new THREE.Vector3(0.35, 0.03, M.repisaDelante + 1.2));
  escena.add(etiquetas);

  // --- Cotas de altura en el lateral izquierdo -------------------------------------------------
  const cotas = new THREE.Group();
  const xCota = -0.62;
  const zCota = M.repisaDelante;
  const linea = (a: THREE.Vector3, b: THREE.Vector3) =>
    new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0x1f2933 }));
  cotas.add(linea(new THREE.Vector3(xCota, 0, zCota), new THREE.Vector3(xCota, M.totemArriba, zCota)));
  const alturas: [number, string][] = [
    [M.repisaAbajo, '70 cm · hueco libre'],
    [M.repisaArriba, '85 cm · plano de mandos'],
    [M.pantallaAbajo, '95 cm · pantalla'],
    [M.pantallaArriba, '130 cm'],
    [M.totemAbajo, '185 cm · tótem'],
    [M.totemArriba, '215 cm'],
  ];
  for (const [y, texto] of alturas) {
    cotas.add(linea(new THREE.Vector3(xCota - 0.03, y, zCota), new THREE.Vector3(xCota + 0.03, y, zCota)));
    const e = etiqueta(texto, 'etiqueta-3d cota');
    e.position.set(xCota - 0.05, y, zCota);
    e.center.set(1, 0.5);
    cotas.add(e);
  }
  escena.add(cotas);

  // --- Vistas -----------------------------------------------------------------------
  const VISTAS: Record<Vista, { pos: [number, number, number]; mira: [number, number, number] }> = {
    // Como si la persona estuviera delante, con la pantalla y la repisa a la vista.
    uso: { pos: [0.32, 1.42, M.repisaDelante + 0.85], mira: [0.02, 1.0, 0.3] },
    perspectiva: { pos: [-2.5, 1.9, 3.3], mira: [0, 1.05, 0.2] },
    frente: { pos: [0, 1.15, 3.2], mira: [0, 1.1, 0.2] },
    lateral: { pos: [3.1, 1.1, 0.25], mira: [0, 1.0, 0.25] },
    // Ojos de la persona sentada (unos 120 cm) y de pie (unos 160 cm).
    silla: { pos: [0, 1.2, M.repisaDelante + 0.3], mira: [0, 1.02, 0.15] },
    pie: { pos: [0, 1.6, M.repisaDelante + 0.35], mira: [0, 1.0, 0.2] },
    repisa: { pos: [0.1, 1.25, M.repisaDelante + 0.35], mira: [0.03, M.repisaArriba, zMandos] },
  };
  let transicion: { desde: THREE.Vector3; hasta: THREE.Vector3; mDesde: THREE.Vector3; mHasta: THREE.Vector3; t: number } | null = null;
  let personaElegida: Persona = 'ninguna';
  let primeraPersona = false;
  const mostrarPersona = () => {
    pie.visible = !primeraPersona && personaElegida === 'pie';
    silla.visible = !primeraPersona && personaElegida === 'silla';
  };
  const irAVista = (v: Vista) => {
    const d = VISTAS[v];
    // Vista desde los ojos de la persona: se oculta la figura para no tapar.
    primeraPersona = v === 'silla' || v === 'pie';
    mostrarPersona();
    transicion = {
      desde: camara.position.clone(),
      hasta: new THREE.Vector3(...d.pos),
      mDesde: controles.target.clone(),
      mHasta: new THREE.Vector3(...d.mira),
      t: 0,
    };
  };
  camara.position.set(...VISTAS.uso.pos);
  controles.target.set(...VISTAS.uso.mira);

  // --- Pulsar mandos con el ratón -------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  const hundidos = new Map<THREE.Object3D, number>(); // objeto → segundos restantes
  const bajoPuntero = (e: PointerEvent) => {
    const r = renderer3d.domElement.getBoundingClientRect();
    puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(puntero, camara);
    const impacto = raycaster.intersectObjects([...pulsables.keys()], false)[0];
    return impacto ? { objeto: impacto.object, punto: impacto.point } : null;
  };
  let inicio: { x: number; y: number } | null = null;
  const alBajar = (e: PointerEvent) => (inicio = { x: e.clientX, y: e.clientY });
  const alSubir = (e: PointerEvent) => {
    // Solo es un clic si el ratón casi no se ha movido (si no, era girar la cámara).
    if (!inicio || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) > 5) return;
    inicio = null;
    const h = bajoPuntero(e);
    if (!h) return;
    let mando = pulsables.get(h.objeto)!;
    if (mando === 'volumen_menos') {
      // El basculante de volumen: mitad izquierda baja, mitad derecha sube.
      const local = h.objeto.worldToLocal(h.punto.clone());
      mando = local.x > 0 ? 'volumen_mas' : 'volumen_menos';
    }
    if (mando !== 'tarjeta') hundidos.set(h.objeto, 0.18);
    alPulsar(mando);
  };
  const alMover = (e: PointerEvent) => {
    renderer3d.domElement.style.cursor = bajoPuntero(e) ? 'pointer' : '';
  };
  renderer3d.domElement.addEventListener('pointerdown', alBajar);
  renderer3d.domElement.addEventListener('pointerup', alSubir);
  renderer3d.domElement.addEventListener('pointermove', alMover);
  const alturaOriginal = new Map<THREE.Object3D, number>();

  // Solo en desarrollo: posición en pantalla de cada mando, para las pruebas automáticas.
  if (import.meta.env.DEV) {
    (window as unknown as { __modelo: unknown }).__modelo = {
      proyectar: (m: Mando) => {
        const objeto = [...pulsables].find(([, x]) => x === m)?.[0];
        if (!objeto) return null;
        const v = new THREE.Vector3();
        objeto.getWorldPosition(v);
        v.project(camara);
        const r = renderer3d.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      },
    };
  }

  // --- Bucle de dibujo --------------------------------------------------------------
  const reloj = new THREE.Timer();
  let animacion = 0;
  const dibujar = (ms: number) => {
    animacion = requestAnimationFrame(dibujar);
    reloj.update(ms);
    const dt = reloj.getDelta();
    if (transicion) {
      transicion.t = Math.min(1, transicion.t + dt / 0.9);
      const s = transicion.t * transicion.t * (3 - 2 * transicion.t);
      camara.position.lerpVectors(transicion.desde, transicion.hasta, s);
      controles.target.lerpVectors(transicion.mDesde, transicion.mHasta, s);
      if (transicion.t >= 1) transicion = null;
    }
    // Teclas y seta hundidas unos milímetros al pulsarlas.
    for (const [objeto, resto] of hundidos) {
      if (!alturaOriginal.has(objeto)) alturaOriginal.set(objeto, objeto.position.y);
      const base = alturaOriginal.get(objeto)!;
      const r = resto - dt;
      objeto.position.y = r > 0 ? base - 0.004 : base;
      if (r > 0) hundidos.set(objeto, r);
      else hundidos.delete(objeto);
    }
    // Tarjeta entrando o saliendo.
    const t = reloj.getElapsed();
    if (animTarjeta) {
      animTarjeta.t = Math.min(1, animTarjeta.t + dt / 1.6);
      colocarTarjeta(animTarjeta.haciaDentro ? animTarjeta.t : 1 - animTarjeta.t);
      if (animTarjeta.t >= 1) {
        const fin = animTarjeta.fin;
        animTarjeta = null;
        fin();
      }
    } else if (!tarjetaDentro) {
      // Flota suavemente para invitar a pulsarla.
      tarjeta.position.y = POS_TARJETA.fuera.pos.y + Math.sin(t * 2) * 0.006;
    }
    // Luz de la ranura: parpadea esperando tarjeta; fija con la tarjeta dentro.
    (luz.material as THREE.MeshStandardMaterial).emissiveIntensity = tarjetaDentro ? 1.8 : 1.2 + 0.6 * Math.sin(t * 3);
    controles.update();
    renderer.render(escena, camara);
    renderer3d.render(escena, camara);
    etiquetasRenderer.render(escena, camara);
  };
  animacion = requestAnimationFrame(dibujar);

  const redimensionar = () => {
    camara.aspect = ancho() / alto();
    camara.updateProjectionMatrix();
    renderer.setSize(ancho(), alto());
    renderer3d.setSize(ancho(), alto());
    etiquetasRenderer.setSize(ancho(), alto());
  };
  const observador = new ResizeObserver(redimensionar);
  observador.observe(contenedor);

  const ponerPersona = (p: Persona) => {
    personaElegida = p;
    mostrarPersona();
  };
  ponerPersona('ninguna');

  return {
    moverTarjeta: (dentro) =>
      new Promise((resolver) => {
        if (dentro === tarjetaDentro && !animTarjeta) return resolver();
        if (dentro) tarjetaDentro = true;
        animTarjeta = {
          haciaDentro: dentro,
          t: 0,
          fin: () => {
            tarjetaDentro = dentro;
            colocarTarjeta(dentro ? 1 : 0);
            resolver();
          },
        };
      }),
    ponerPersona,
    verEtiquetas: (v) => {
      etiquetas.visible = v;
      etiquetas.traverse((o) => {
        if (o instanceof CSS2DObject) o.element.style.display = v ? '' : 'none';
      });
    },
    verCotas: (v) => {
      cotas.visible = v;
      cotas.traverse((o) => {
        if (o instanceof CSS2DObject) o.element.style.display = v ? '' : 'none';
      });
    },
    irAVista,
    destruir: () => {
      cancelAnimationFrame(animacion);
      renderer3d.domElement.removeEventListener('pointerdown', alBajar);
      renderer3d.domElement.removeEventListener('pointerup', alSubir);
      renderer3d.domElement.removeEventListener('pointermove', alMover);
      observador.disconnect();
      controles.dispose();
      renderer.dispose();
      contenedor.replaceChildren();
    },
  };
}

// --- Figuras humanas esquemáticas ------------------------------------------------------

function miembro(largo: number, radio: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radio, largo - 2 * radio, 6, 12), mat);
  m.castShadow = true;
  return m;
}

/** Persona de pie de 1,70 m, mirando hacia -z (hacia la pantalla). */
function personaDePie(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const lado of [-1, 1]) {
    const pierna = miembro(0.86, 0.065, mat);
    pierna.position.set(lado * 0.1, 0.43, 0);
    g.add(pierna);
    const brazo = miembro(0.62, 0.045, mat);
    brazo.position.set(lado * 0.24, 1.12, 0);
    g.add(brazo);
  }
  const tronco = miembro(0.62, 0.17, mat);
  tronco.position.set(0, 1.15, 0);
  tronco.scale.set(1, 1, 0.65);
  g.add(tronco);
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), mat);
  cabeza.position.set(0, 1.58, 0);
  cabeza.castShadow = true;
  g.add(cabeza);
  return g;
}

/** Persona en silla de ruedas manual mirando hacia -z, con las rodillas a unos 66 cm. */
function personaEnSilla(mat: THREE.Material, matSilla: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  // Silla: ruedas traseras de 60 cm, asiento a 50 cm.
  for (const lado of [-1, 1]) {
    const rueda = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 10, 40), matSilla);
    rueda.rotation.y = Math.PI / 2;
    rueda.position.set(lado * 0.31, 0.3, 0.12);
    rueda.castShadow = true;
    g.add(rueda);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.008, 8, 40), matSilla);
    aro.rotation.y = Math.PI / 2;
    aro.position.set(lado * 0.34, 0.3, 0.12);
    g.add(aro);
    const ruedita = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 8, 20), matSilla);
    ruedita.rotation.y = Math.PI / 2;
    ruedita.position.set(lado * 0.2, 0.075, -0.32);
    g.add(ruedita);
    const reposapies = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.12), matSilla);
    reposapies.position.set(lado * 0.09, 0.12, -0.38);
    g.add(reposapies);
  }
  const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.44), matSilla);
  asiento.position.set(0, 0.5, -0.02);
  g.add(asiento);
  const respaldo = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.03), matSilla);
  respaldo.position.set(0, 0.72, 0.22);
  respaldo.rotation.x = -0.12;
  g.add(respaldo);

  // Persona sentada: muslos horizontales, piernas verticales.
  for (const lado of [-1, 1]) {
    const muslo = miembro(0.46, 0.07, mat);
    muslo.rotation.x = Math.PI / 2;
    muslo.position.set(lado * 0.1, 0.59, -0.13);
    g.add(muslo);
    const pierna = miembro(0.46, 0.055, mat);
    pierna.position.set(lado * 0.1, 0.37, -0.34);
    g.add(pierna);
    const brazo = miembro(0.55, 0.045, mat);
    brazo.rotation.x = 0.5;
    brazo.position.set(lado * 0.22, 0.88, 0.0);
    g.add(brazo);
  }
  const tronco = miembro(0.6, 0.16, mat);
  tronco.position.set(0, 0.88, 0.1);
  tronco.scale.set(1, 1, 0.65);
  g.add(tronco);
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), mat);
  cabeza.position.set(0, 1.28, 0.08);
  cabeza.castShadow = true;
  g.add(cabeza);
  return g;
}
