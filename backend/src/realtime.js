// Tiempo real: PostgreSQL avisa (NOTIFY abm_cambios) y la API reenvía el aviso
// a cada pantalla abierta mediante Server-Sent Events (SSE).
// SSE es HTTP normal de una sola vía (servidor -> navegador): no necesita librerías
// ni WebSockets, pasa por nginx y respeta la contraseña de acceso.
const { Client } = require('pg');
const { configuracionSsl } = require('./db/pool');

const clientes = new Set(); // respuestas HTTP abiertas de /api/eventos

function enviar(res, evento, datos) {
  res.write(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);
}

function difundir(datos) {
  for (const res of clientes) enviar(res, 'cambio', datos);
}

// GET /api/eventos: deja la conexión abierta y registra al cliente.
function suscribir(req, res) {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // nginx: no acumular, entregar al instante
  });
  res.flushHeaders();
  res.write('retry: 3000\n\n'); // si se corta, el navegador reintenta en 3 s
  enviar(res, 'conectado', { clientes: clientes.size + 1 });
  clientes.add(res);
  req.on('close', () => clientes.delete(res));
}

// Latido cada 25 s: evita que proxies cierren la conexión por inactividad.
setInterval(() => {
  for (const res of clientes) res.write(': latido\n\n');
}, 25000).unref();

// Conexión dedicada a LISTEN, con reconexión automática si se cae.
// Usa una conexión directa (no el pooler en modo transacción, que no soporta LISTEN).
async function escucharBase() {
  const cliente = new Client({ connectionString: process.env.DATABASE_URL, ssl: configuracionSsl() });
  const reintentar = () => {
    cliente.removeAllListeners();
    cliente.end().catch(() => {});
    setTimeout(escucharBase, 5000);
  };
  cliente.on('error', (e) => { console.error('Tiempo real: conexión perdida,', e.message); reintentar(); });
  cliente.on('notification', (m) => {
    try { difundir(JSON.parse(m.payload)); } catch { /* aviso mal formado: se ignora */ }
  });
  try {
    await cliente.connect();
    await cliente.query('LISTEN abm_cambios');
    console.log('Tiempo real: escuchando abm_cambios');
  } catch (e) {
    console.error('Tiempo real: no se pudo conectar,', e.message);
    reintentar();
  }
}

// Al apagar: cierra las conexiones en vivo (el navegador se reconecta solo a la versión nueva).
function cerrarClientes() {
  for (const res of clientes) res.end();
  clientes.clear();
}

module.exports = { suscribir, escucharBase, difundir, cerrarClientes };
