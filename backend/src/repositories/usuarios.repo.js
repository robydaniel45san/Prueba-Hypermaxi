// Repositorio: la ÚNICA capa que conoce SQL.
// - Lecturas: desde la vista v_usuario (usuario + catálogos + sueldo vigente).
// - Escrituras: en transacción, porque tocan usuario y usuario_sueldo juntas.
// Todas las consultas usan parámetros ($1, $2...) => sin inyección SQL.
const { pool, transaccion } = require('../db/pool');

const COLUMNAS = `id, nombres, apellidos, nombre_completo, fecha_nacimiento, edad,
  profesion_id, profesion, nacionalidad_id, nacionalidad, telefono, correo,
  sueldo, moneda, sueldo_desde, creado_en, actualizado_en`;

// ---------- Lecturas ----------
// Búsqueda sin distinguir mayúsculas ni tildes ("suarez" encuentra "Suárez").
// Se usa translate() en lugar de la extensión unaccent para no depender de extensiones.
// Incluye mayúsculas acentuadas: con collation "C" (Supabase) lower() solo convierte ASCII.
const SIN_TILDES = (expr) =>
  `lower(translate(${expr}, 'áéíóúüñàèìòùÁÉÍÓÚÜÑÀÈÌÒÙ', 'aeiouunaeiouAEIOUUNAEIOU'))`;
const TEXTO_BUSCABLE = SIN_TILDES(
  "nombre_completo || ' ' || correo || ' ' || profesion || ' ' || nacionalidad || ' ' || coalesce(telefono, '')");

async function listar({ q, profesionId, nacionalidadId, limite, offset }) {
  // Los comodines % y _ que escriba el usuario se buscan como texto literal.
  const filtro = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null;
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS}, count(*) OVER() AS total
       FROM abm.v_usuario
      WHERE activo
        AND ($1::text IS NULL OR ${TEXTO_BUSCABLE} LIKE ${SIN_TILDES('$1')})
        AND ($4::int IS NULL OR profesion_id = $4)
        AND ($5::int IS NULL OR nacionalidad_id = $5)
      ORDER BY apellidos, nombres
      LIMIT $2 OFFSET $3`,
    [filtro, limite, offset, profesionId, nacionalidadId]
  );
  const total = rows.length ? Number(rows[0].total) : 0;
  return { datos: rows.map(({ total, ...u }) => u), total };
}

// Indicadores para las tarjetas del encabezado. Sueldos como texto (NUMERIC exacto).
async function resumen() {
  const { rows } = await pool.query(
    `SELECT count(*) FILTER (WHERE activo)::int                          AS activos,
            count(*) FILTER (WHERE NOT activo)::int                      AS bajas,
            COALESCE(round(avg(sueldo) FILTER (WHERE activo), 2), 0)::text AS sueldo_promedio,
            COALESCE(sum(sueldo) FILTER (WHERE activo), 0)::text         AS planilla_total,
            count(DISTINCT nacionalidad_id) FILTER (WHERE activo)::int   AS nacionalidades
       FROM abm.v_usuario`
  );
  return rows[0];
}

async function buscarPorId(id, db = pool) {
  const { rows } = await db.query(`SELECT ${COLUMNAS} FROM abm.v_usuario WHERE id = $1 AND activo`, [id]);
  return rows[0] || null;
}

async function existeCorreo(correo, excluirId = null) {
  const { rowCount } = await pool.query(
    `SELECT 1 FROM abm.usuario
      WHERE lower(correo) = lower($1) AND activo AND ($2::int IS NULL OR id <> $2)`,
    [correo, excluirId]
  );
  return rowCount > 0;
}

async function historialSueldos(usuarioId) {
  const { rows } = await pool.query(
    `SELECT monto, moneda, vigente_desde, vigente_hasta
       FROM abm.usuario_sueldo
      WHERE usuario_id = $1
      ORDER BY vigente_desde DESC, id DESC`,
    [usuarioId]
  );
  return rows;
}

async function auditoria(usuarioId) {
  const { rows } = await pool.query(
    `SELECT tabla, accion, realizado_por, realizado_en, datos_anteriores, datos_nuevos
       FROM abm.auditoria
      WHERE (tabla = 'usuario' AND registro_id = $1)
         OR (tabla = 'usuario_sueldo'
             AND COALESCE(datos_nuevos->>'usuario_id', datos_anteriores->>'usuario_id')::int = $1)
      ORDER BY realizado_en, id`,
    [usuarioId]
  );
  return rows;
}

// ---------- Escrituras ----------
function crear(u, autor) {
  return transaccion(autor, async (db) => {
    const { rows } = await db.query(
      `INSERT INTO abm.usuario
         (nombres, apellidos, fecha_nacimiento, profesion_id, nacionalidad_id, telefono, correo)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [u.nombres, u.apellidos, u.fecha_nacimiento, u.profesion_id, u.nacionalidad_id, u.telefono, u.correo]
    );
    const id = rows[0].id;
    await db.query('INSERT INTO abm.usuario_sueldo (usuario_id, monto) VALUES ($1, $2)', [id, u.sueldo]);
    return buscarPorId(id, db);
  });
}

function actualizar(id, u, autor) {
  return transaccion(autor, async (db) => {
    const { rowCount } = await db.query(
      `UPDATE abm.usuario
          SET nombres = $2, apellidos = $3, fecha_nacimiento = $4, profesion_id = $5,
              nacionalidad_id = $6, telefono = $7, correo = $8
        WHERE id = $1 AND activo`,
      [id, u.nombres, u.apellidos, u.fecha_nacimiento, u.profesion_id, u.nacionalidad_id, u.telefono, u.correo]
    );
    if (!rowCount) return null;
    await registrarSueldo(db, id, u.sueldo);
    return buscarPorId(id, db);
  });
}

// Historial de sueldo: si el monto cambió, se cierra el vigente (hasta ayer)
// y se abre uno nuevo desde hoy. Si el vigente empezó hoy, se corrige en el lugar.
async function registrarSueldo(db, usuarioId, monto) {
  const { rows } = await db.query(
    `SELECT id, monto, vigente_desde = CURRENT_DATE AS es_de_hoy
       FROM abm.usuario_sueldo
      WHERE usuario_id = $1 AND vigente_hasta IS NULL
      FOR UPDATE`,
    [usuarioId]
  );
  const actual = rows[0];
  if (actual && Number(actual.monto) === monto) return;

  if (actual && actual.es_de_hoy) {
    await db.query('UPDATE abm.usuario_sueldo SET monto = $2 WHERE id = $1', [actual.id, monto]);
    return;
  }
  if (actual) {
    await db.query(
      "UPDATE abm.usuario_sueldo SET vigente_hasta = CURRENT_DATE - 1 WHERE id = $1", [actual.id]);
  }
  await db.query('INSERT INTO abm.usuario_sueldo (usuario_id, monto) VALUES ($1, $2)', [usuarioId, monto]);
}

// Baja lógica: el usuario y su historial se conservan; se cierra el sueldo vigente.
function darDeBaja(id, motivo, autor) {
  return transaccion(autor, async (db) => {
    const { rowCount } = await db.query(
      `UPDATE abm.usuario SET activo = FALSE, fecha_baja = now(), motivo_baja = $2
        WHERE id = $1 AND activo`,
      [id, motivo]
    );
    if (!rowCount) return false;
    await db.query(
      `UPDATE abm.usuario_sueldo SET vigente_hasta = CURRENT_DATE
        WHERE usuario_id = $1 AND vigente_hasta IS NULL`,
      [id]
    );
    return true;
  });
}

module.exports = {
  listar, resumen, buscarPorId, existeCorreo, historialSueldos, auditoria,
  crear, actualizar, darDeBaja,
};
