// Textos fijos de la interfaz de la pantalla (los de las rutas están en el núcleo).
// Lectura fácil: frases cortas, tratamiento de usted.

import type { Destino, Idioma } from '@orientacion/shared';

export interface TextosUI {
  nombreIdioma: string;
  suDestino: string;
  planta: (n: number) => string;
  repetir: string;
  idioma: string;
  alMovil: string;
  ayuda: string;
  ustedEstaAqui: string;
  puntoInformacion: string;
  nombreDestino: (d: Destino) => string;

  // Reposo
  introduzcaTarjeta: string;
  leIndicaremos: string;
  buscarLugar: string;

  // Buscar un lugar
  dondeQuiereIr: string;
  sinEscaleras: string;
  volver: string;

  // Cambio de consulta
  consultaCambiada: string;
  antes: string;
  ahora: string;
  aceptar: string;

  // Ayuda
  ayudaAvisando: string;
  ayudaAvisado: string;
  ayudaQuedese: string;
  ayudaEnCamino: string;
  yaNoNecesito: string;

  // Avisos
  tarjetaNoEncontrada: string;
  tarjetaNoEncontradaQue: string;
  sinRutaAccesible: string;
  sinRutaAccesibleQue: string;
  sinConexion: string;
  sinConexionQue: string;
  sigueAhi: string;
  movilProximamente: string;
}

const nombre = (tabla: Record<Destino['tipo'], string>) => (d: Destino) =>
  d.tipo === 'consulta' ? `${tabla.consulta} ${d.codigo}` : tabla[d.tipo];

export const textosUI: Record<Idioma, TextosUI> = {
  es: {
    nombreIdioma: 'Castellano',
    suDestino: 'Su destino',
    planta: (n) => (n === 0 ? 'Planta baja' : `Planta ${n}`),
    repetir: 'Repetir',
    idioma: 'Idioma',
    alMovil: 'Llevar al móvil',
    ayuda: 'Necesito ayuda',
    ustedEstaAqui: 'Usted está aquí',
    puntoInformacion: 'Punto',
    nombreDestino: nombre({
      consulta: 'Consulta',
      servicio: 'Servicio',
      aseo: 'Aseos',
      cafeteria: 'Cafetería',
      salida: 'Salida',
      admision: 'Admisión',
    }),
    introduzcaTarjeta: 'Introduzca su tarjeta SIP',
    leIndicaremos: 'Le indicaremos el camino hasta su consulta.',
    buscarLugar: 'Buscar un lugar',
    dondeQuiereIr: '¿A dónde quiere ir?',
    sinEscaleras: 'Camino sin escaleras',
    volver: 'Volver',
    consultaCambiada: 'Su consulta ha cambiado',
    antes: 'Antes',
    ahora: 'Ahora',
    aceptar: 'Aceptar',
    ayudaAvisando: 'Avisando al personal…',
    ayudaAvisado: 'Hemos avisado al personal.',
    ayudaQuedese: 'Quédese junto a esta pantalla.',
    ayudaEnCamino: 'Una persona va de camino.',
    yaNoNecesito: 'Ya no necesito ayuda',
    tarjetaNoEncontrada: 'No encontramos ninguna cita con esta tarjeta.',
    tarjetaNoEncontradaQue: 'Pregunte en admisión o pulse "Necesito ayuda".',
    sinRutaAccesible: 'Ahora no hay un camino sin escaleras.',
    sinRutaAccesibleQue: 'Pulse "Necesito ayuda" y le acompañarán.',
    sinConexion: 'La pantalla no tiene conexión.',
    sinConexionQue: 'Pulse "Necesito ayuda" o pregunte al personal.',
    sigueAhi: '¿Sigue ahí? Toque la pantalla para continuar.',
    movilProximamente: 'La app del móvil llegará en la siguiente fase del prototipo.',
  },
  va: {
    nombreIdioma: 'Valencià',
    suDestino: 'La seua destinació',
    planta: (n) => (n === 0 ? 'Planta baixa' : `Planta ${n}`),
    repetir: 'Repetir',
    idioma: 'Idioma',
    alMovil: 'Portar al mòbil',
    ayuda: 'Necessite ajuda',
    ustedEstaAqui: 'Vosté està ací',
    puntoInformacion: 'Punt',
    nombreDestino: nombre({
      consulta: 'Consulta',
      servicio: 'Servei',
      aseo: 'Lavabos',
      cafeteria: 'Cafeteria',
      salida: 'Eixida',
      admision: 'Admissió',
    }),
    introduzcaTarjeta: 'Introduïsca la seua targeta SIP',
    leIndicaremos: 'Li indicarem el camí fins a la seua consulta.',
    buscarLugar: 'Buscar un lloc',
    dondeQuiereIr: 'On vol anar?',
    sinEscaleras: 'Camí sense escales',
    volver: 'Tornar',
    consultaCambiada: 'La seua consulta ha canviat',
    antes: 'Abans',
    ahora: 'Ara',
    aceptar: 'Acceptar',
    ayudaAvisando: 'Avisant el personal…',
    ayudaAvisado: 'Hem avisat el personal.',
    ayudaQuedese: 'Quede’s al costat d’aquesta pantalla.',
    ayudaEnCamino: 'Una persona ve de camí.',
    yaNoNecesito: 'Ja no necessite ajuda',
    tarjetaNoEncontrada: 'No trobem cap cita amb aquesta targeta.',
    tarjetaNoEncontradaQue: 'Pregunte a admissió o polse "Necessite ajuda".',
    sinRutaAccesible: 'Ara no hi ha cap camí sense escales.',
    sinRutaAccesibleQue: 'Polse "Necessite ajuda" i l’acompanyaran.',
    sinConexion: 'La pantalla no té connexió.',
    sinConexionQue: 'Polse "Necessite ajuda" o pregunte al personal.',
    sigueAhi: 'Continua ací? Toque la pantalla per a continuar.',
    movilProximamente: 'L’app del mòbil arribarà en la següent fase del prototip.',
  },
  en: {
    nombreIdioma: 'English',
    suDestino: 'Your destination',
    planta: (n) => (n === 0 ? 'Ground floor' : `Floor ${n}`),
    repetir: 'Repeat',
    idioma: 'Language',
    alMovil: 'Send to phone',
    ayuda: 'I need help',
    ustedEstaAqui: 'You are here',
    puntoInformacion: 'Point',
    nombreDestino: nombre({
      consulta: 'Room',
      servicio: 'Service',
      aseo: 'Toilets',
      cafeteria: 'Cafeteria',
      salida: 'Exit',
      admision: 'Admissions',
    }),
    introduzcaTarjeta: 'Insert your SIP card',
    leIndicaremos: 'We will show you the way to your appointment.',
    buscarLugar: 'Find a place',
    dondeQuiereIr: 'Where do you want to go?',
    sinEscaleras: 'Step-free route',
    volver: 'Back',
    consultaCambiada: 'Your room has changed',
    antes: 'Before',
    ahora: 'Now',
    aceptar: 'OK',
    ayudaAvisando: 'Contacting staff…',
    ayudaAvisado: 'We have told the staff.',
    ayudaQuedese: 'Please stay next to this screen.',
    ayudaEnCamino: 'Someone is on the way.',
    yaNoNecesito: 'I no longer need help',
    tarjetaNoEncontrada: 'We cannot find an appointment for this card.',
    tarjetaNoEncontradaQue: 'Ask at admissions or press "I need help".',
    sinRutaAccesible: 'There is no step-free route right now.',
    sinRutaAccesibleQue: 'Press "I need help" and someone will take you.',
    sinConexion: 'This screen is offline.',
    sinConexionQue: 'Press "I need help" or ask a member of staff.',
    sigueAhi: 'Are you still there? Touch the screen to continue.',
    movilProximamente: 'The phone app will come in the next phase of the prototype.',
  },
};

export const ORDEN_IDIOMAS: Idioma[] = ['es', 'va', 'en'];
