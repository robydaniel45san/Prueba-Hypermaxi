const { pool } = require('../db/pool');

async function nacionalidades() {
  const { rows } = await pool.query(
    'SELECT id, nombre, codigo_iso FROM abm.nacionalidad WHERE activo ORDER BY nombre');
  return rows;
}

async function profesiones() {
  const { rows } = await pool.query(
    "SELECT id, nombre FROM abm.profesion WHERE activo ORDER BY nombre = 'Otra', nombre");
  return rows;
}

module.exports = { nacionalidades, profesiones };
