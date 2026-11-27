// Servidor del prototipo: API JSON y eventos en directo (Server-Sent Events).
// Sin dependencias: node:http. Se ejecuta directamente con `node src/main.ts`.
//
//   GET    /api/estado                       pacientes, avisos de ayuda y tramos cerrados
//   GET    /api/pacientes/:sip               ticket activo de una SIP (lo usa la pantalla)
//   PATCH  /api/pacientes/:sip               {destino?, perfil?, idioma?}
//   POST   /api/pacientes/:sip/cambio-avisado
//   POST   /api/ayuda                        {pantalla, sip?}
//   PATCH  /api/ayuda/:id                    {estado: pendiente | en_camino | cerrada}
//   PUT    /api/tramos/:id                   {cerrado: true | false}
//   POST   /api/simular/tarjeta              {pantalla, sip}
//   POST   /api/reiniciar                    vuelve al estado inicial de la demo
//   GET    /api/eventos                      flujo de eventos (text/event-stream)

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { hospitalFicticio } from '@orientacion/shared';
import { Almacen, ErrorPeticion } from './almacen.ts';

const PUERTO = Number(process.env.PUERTO ?? 3001);
const almacen = new Almacen(hospitalFicticio);

function json(res: ServerResponse, estado: number, cuerpo: unknown): void {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(cuerpo));
}

async function leerCuerpo(req: IncomingMessage): Promise<Record<string, unknown>> {
  let texto = '';
  for await (const trozo of req) {
    texto += trozo;
    if (texto.length > 10_000) throw new ErrorPeticion(413, 'Petición demasiado grande');
  }
  if (!texto) return {};
  try {
    const datos: unknown = JSON.parse(texto);
    if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) throw new Error();
    return datos as Record<string, unknown>;
  } catch {
    throw new ErrorPeticion(400, 'El cuerpo no es un objeto JSON');
  }
}

function eventos(req: IncomingMessage, res: ServerResponse): void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  res.write('retry: 2000\n\n');
  const baja = almacen.suscribir((e) => res.write(`data: ${JSON.stringify(e)}\n\n`));
  // Latido para que proxies y navegadores no cierren la conexión.
  const latido = setInterval(() => res.write(': latido\n\n'), 20_000);
  req.on('close', () => {
    clearInterval(latido);
    baja();
  });
}

async function atender(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const partes = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const metodo = req.method ?? 'GET';
  if (partes[0] !== 'api') return json(res, 404, { error: 'No encontrado' });
  const [, recurso, id, accion] = partes;

  if (metodo === 'GET' && recurso === 'eventos') return eventos(req, res);
  if (metodo === 'GET' && recurso === 'estado') return json(res, 200, almacen.estado());
  if (metodo === 'POST' && recurso === 'reiniciar') {
    almacen.reiniciar();
    return json(res, 200, almacen.estado());
  }

  if (recurso === 'pacientes' && id) {
    if (metodo === 'GET' && !accion) return json(res, 200, almacen.paciente(id));
    if (metodo === 'PATCH' && !accion) return json(res, 200, almacen.actualizarPaciente(id, await leerCuerpo(req)));
    if (metodo === 'POST' && accion === 'cambio-avisado') return json(res, 200, almacen.marcarCambioAvisado(id));
  }
  if (recurso === 'ayuda') {
    if (metodo === 'POST' && !id) {
      const c = await leerCuerpo(req);
      return json(res, 201, almacen.pedirAyuda(c.pantalla, c.sip));
    }
    if (metodo === 'PATCH' && id) return json(res, 200, almacen.actualizarAyuda(id, (await leerCuerpo(req)).estado));
  }
  if (recurso === 'tramos' && id && metodo === 'PUT') {
    return json(res, 200, { cerrados: almacen.cambiarTramo(id, (await leerCuerpo(req)).cerrado) });
  }
  if (recurso === 'simular' && id === 'tarjeta' && metodo === 'POST') {
    const c = await leerCuerpo(req);
    almacen.simularTarjeta(c.pantalla, c.sip);
    return json(res, 202, { ok: true });
  }
  json(res, 404, { error: 'No encontrado' });
}

const servidor = createServer((req, res) => {
  atender(req, res).catch((e: unknown) => {
    if (e instanceof ErrorPeticion) return json(res, e.estado, { error: e.message });
    console.error(e);
    json(res, 500, { error: 'Error interno' });
  });
});

// Solo en local: el prototipo no tiene autenticación.
servidor.listen(PUERTO, '127.0.0.1', () => {
  console.log(`Servidor del prototipo en http://localhost:${PUERTO}/api`);
});
