const fs = require('fs');
const { Pool, types } = require('pg');

// DATE (OID 1082) como texto 'YYYY-MM-DD': evita que la zona horaria corra el día.
types.setTypeParser(1082, (valor) => valor);
// NUMERIC (OID 1700) se deja como texto para no perder centavos.

// SSL: obligatorio en Supabase u otra base en la nube.
// - DATABASE_CA_CERT=ruta/al/certificado.crt -> verifica el servidor (recomendado en producción)
// - DATABASE_SSL=true                        -> cifra sin verificar el certificado (desarrollo)
function configuracionSsl() {
  if (process.env.DATABASE_CA_CERT) return { ca: fs.readFileSync(process.env.DATABASE_CA_CERT, 'utf8') };
  if (process.env.DATABASE_SSL === 'true') return { rejectUnauthorized: false };
  return undefined;
}

// Las consultas usan nombres calificados (abm.usuario) en lugar de fijar search_path
// al conectar: así funciona igual con Postgres local y con el pooler de Supabase
// en modo transacción, que no conserva configuración de sesión.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: configuracionSsl(),
  max: Number(process.env.DATABASE_POOL_MAX || 10),
  // Por defecto pg cierra las conexiones tras 10 s sin uso, y reabrir una con SSL hacia
  // Supabase cuesta ~1 s: la primera búsqueda tras una pausa parecía "no buscar".
  // Se mantienen abiertas (con keepAlive para que la red no las corte).
  idleTimeoutMillis: 0,
  keepAlive: true,
});

// Ejecuta fn dentro de una transacción. Si algo falla, se revierte todo.
// "autor" queda en app.usuario SOLO durante la transacción (set_config(..., true)),
// y el trigger de auditoría lo lee. Compatible con poolers en modo transacción.
async function transaccion(autor, fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    await cliente.query("SELECT set_config('app.usuario', $1, true)", [autor]);
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (err) {
    await cliente.query('ROLLBACK');
    throw err;
  } finally {
    cliente.release();
  }
}

module.exports = { pool, transaccion, configuracionSsl };
