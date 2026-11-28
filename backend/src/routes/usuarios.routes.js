// Rutas: traducen HTTP <-> servicio. Validan la entrada y eligen el código de estado.
// Express 5 envía los errores de funciones async al middleware de errores (sin try/catch).
const { Router } = require('express');
const servicio = require('../services/usuarios.service');
const { usuarioSchema, idSchema, listadoSchema, bajaSchema } = require('../validators/usuario.schema');

const router = Router();

router.get('/', async (req, res) => {
  const filtros = listadoSchema.parse(req.query);
  res.json(await servicio.listar(filtros));
});

// Va antes de "/:id" para que "resumen" no se interprete como un id.
router.get('/resumen', async (_req, res) => {
  res.json(await servicio.resumen());
});

router.get('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  res.json(await servicio.obtener(id));
});

router.post('/', async (req, res) => {
  const datos = usuarioSchema.parse(req.body);
  const creado = await servicio.crear(datos, req.autor);
  res.status(201).location(`/api/usuarios/${creado.id}`).json(creado);
});

router.put('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const datos = usuarioSchema.parse(req.body);
  res.json(await servicio.actualizar(id, datos, req.autor));
});

router.delete('/:id', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const { motivo } = bajaSchema.parse(req.body);
  await servicio.eliminar(id, motivo, req.autor);
  res.status(204).end();
});

router.get('/:id/sueldos', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  res.json(await servicio.historialSueldos(id));
});

router.get('/:id/auditoria', async (req, res) => {
  const id = idSchema.parse(req.params.id);
  res.json(await servicio.auditoria(id));
});

module.exports = router;
