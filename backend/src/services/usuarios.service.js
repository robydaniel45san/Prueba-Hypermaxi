// Servicio: reglas de negocio. No sabe nada de HTTP ni de SQL.
const repo = require('../repositories/usuarios.repo');

class AppError extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}

const CORREO_DUPLICADO = 'Ya existe un usuario activo con ese correo';

// Traduce errores de PostgreSQL a errores de negocio.
// La base es la última garantía (p. ej. dos altas simultáneas con el mismo correo).
function traducirError(err) {
  switch (err.code) {
    case '23505': return new AppError(409, CORREO_DUPLICADO);                     // unique_violation
    case '23503': return new AppError(400, 'La profesión o nacionalidad no existe'); // foreign_key_violation
    case '23514': return new AppError(400, 'Los datos no cumplen las reglas de la base de datos'); // check_violation
    default: return err;
  }
}

async function conTraduccion(promesa) {
  try {
    return await promesa;
  } catch (err) {
    throw traducirError(err);
  }
}

async function listar({ q, profesion_id, nacionalidad_id, pagina, porPagina }) {
  const { datos, total } = await repo.listar({
    q, profesionId: profesion_id ?? null, nacionalidadId: nacionalidad_id ?? null,
    limite: porPagina, offset: (pagina - 1) * porPagina,
  });
  return { datos, total, pagina, porPagina };
}

function resumen() {
  return repo.resumen();
}

async function obtener(id) {
  const usuario = await repo.buscarPorId(id);
  if (!usuario) throw new AppError(404, 'Usuario no encontrado');
  return usuario;
}

async function crear(datos, autor) {
  if (await repo.existeCorreo(datos.correo)) throw new AppError(409, CORREO_DUPLICADO);
  return conTraduccion(repo.crear(datos, autor));
}

async function actualizar(id, datos, autor) {
  if (await repo.existeCorreo(datos.correo, id)) throw new AppError(409, CORREO_DUPLICADO);
  const usuario = await conTraduccion(repo.actualizar(id, datos, autor));
  if (!usuario) throw new AppError(404, 'Usuario no encontrado');
  return usuario;
}

async function eliminar(id, motivo, autor) {
  const ok = await repo.darDeBaja(id, motivo, autor);
  if (!ok) throw new AppError(404, 'Usuario no encontrado');
}

async function historialSueldos(id) {
  await obtener(id);
  return repo.historialSueldos(id);
}

async function auditoria(id) {
  const eventos = await repo.auditoria(id);
  if (!eventos.length) throw new AppError(404, 'Usuario no encontrado');
  return eventos;
}

module.exports = { listar, resumen, obtener, crear, actualizar, eliminar, historialSueldos, auditoria, AppError };
