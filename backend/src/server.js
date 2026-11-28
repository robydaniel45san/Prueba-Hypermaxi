require('dotenv').config({ quiet: true });
const app = require('./app');
const { escucharBase, cerrarClientes } = require('./realtime');
const { pool } = require('./db/pool');

const PUERTO = process.env.PORT || 3000;
// HOST=127.0.0.1 en el servidor: solo nginx (en la misma máquina) puede llegar a la app.
const HOST = process.env.HOST || '0.0.0.0';
const servidor = app.listen(PUERTO, HOST, () => console.log(`ABM de usuarios en http://${HOST}:${PUERTO}`));

// Tiempo real: escucha los avisos de la base (se inicia solo con el servidor, no en las pruebas).
escucharBase();

// Apagado ordenado (pm2 reload / Ctrl+C): deja de aceptar conexiones nuevas, termina las
// peticiones en curso y recién entonces sale. Así publicar una versión no corta un alta a medias.
function apagar(senal) {
  console.log(`${senal}: apagando de forma ordenada…`);
  cerrarClientes();
  servidor.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 4000).unref(); // por si alguna conexión no se cierra
}
process.on('SIGINT', () => apagar('SIGINT'));
process.on('SIGTERM', () => apagar('SIGTERM'));
