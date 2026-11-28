// Crea la base desde cero ejecutando los scripts de sql/ en orden numérico.
// Uso:  node scripts/db.js            -> esquema + catálogos + datos demo
//       node scripts/db.js --sin-demo -> sin los datos 9xx_datos_demo
// ATENCIÓN: borra el esquema "abm" si ya existe.
// En Supabase usar la conexión directa o el pooler en modo SESIÓN (puerto 5432),
// porque los scripts usan SET search_path, que el modo transacción no conserva.
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const { configuracionSsl } = require('../src/db/pool');

async function inicializar({ conDemo = true, url = process.env.DATABASE_URL } = {}) {
  const dir = path.join(__dirname, '..', 'sql');
  const archivos = fs.readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .filter((f) => conDemo || !f.includes('demo'))
    .sort();

  const cliente = new Client({ connectionString: url, ssl: configuracionSsl() });
  await cliente.connect();
  try {
    await cliente.query('DROP SCHEMA IF EXISTS abm CASCADE');
    for (const archivo of archivos) {
      await cliente.query(fs.readFileSync(path.join(dir, archivo), 'utf8'));
      if (require.main === module) console.log(`✔ ${archivo}`);
    }
  } finally {
    await cliente.end();
  }
}

if (require.main === module) {
  inicializar({ conDemo: !process.argv.includes('--sin-demo') })
    .catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { inicializar };
