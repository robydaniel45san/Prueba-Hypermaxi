// Pruebas de integración: API real contra PostgreSQL (la base de DATABASE_URL).
// ATENCIÓN: recrean el esquema abm sin datos demo; luego ejecutar "npm run db:init".
// Los casos CP-xx corren en orden y comparten el usuario creado en CP-01.
const request = require('supertest');
const { inicializar } = require('../scripts/db');
const { pool } = require('../src/db/pool');
const app = require('../src/app');

const valido = {
  nombres: 'Ana',
  apellidos: 'Prueba López',
  fecha_nacimiento: '1990-05-10',
  profesion_id: 1,
  nacionalidad_id: 2,
  telefono: '+591 70000000',
  correo: 'ana.prueba@test.com',
  sueldo: 5000.5,
};

beforeAll(() => inicializar({ conDemo: false }));
afterAll(() => pool.end());

describe('ABM de usuarios', () => {
  let id;

  test('CP-01 Alta válida responde 201 y crea el sueldo vigente', async () => {
    const res = await request(app).post('/api/usuarios').send(valido);
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/usuarios/${res.body.id}`);
    expect(res.body).toMatchObject({
      nombre_completo: 'Ana Prueba López', nacionalidad: 'Boliviana', sueldo: '5000.50', moneda: 'BOB',
    });
    id = res.body.id;
  });

  test('CP-02 Correo repetido (sin distinguir mayúsculas) responde 409', async () => {
    const res = await request(app).post('/api/usuarios').send({ ...valido, correo: 'ANA.PRUEBA@test.com' });
    expect(res.status).toBe(409);
  });

  test('CP-03 Datos inválidos responden 400 con detalle por campo', async () => {
    const res = await request(app).post('/api/usuarios')
      .send({ ...valido, correo: 'no-es-correo', sueldo: -1, fecha_nacimiento: '2015-01-01', apellidos: '' });
    expect(res.status).toBe(400);
    const campos = res.body.detalles.map((d) => d.campo);
    expect(campos).toEqual(expect.arrayContaining(['correo', 'sueldo', 'fecha_nacimiento', 'apellidos']));
  });

  test('CP-04 Profesión o nacionalidad inexistente responde 400', async () => {
    const res = await request(app).post('/api/usuarios').send({ ...valido, correo: 'otro@test.com', profesion_id: 999 });
    expect(res.status).toBe(400);
  });

  test('CP-05 Listado busca por nombre completo', async () => {
    const res = await request(app).get('/api/usuarios?q=prueba lópez');
    expect(res.status).toBe(200);
    expect(res.body.datos.map((u) => u.id)).toContain(id);
  });

  test('CP-06 Modificación sin cambio de sueldo no genera historial', async () => {
    const res = await request(app).put(`/api/usuarios/${id}`).send({ ...valido, telefono: '+591 71111111' });
    expect(res.status).toBe(200);
    const historial = await request(app).get(`/api/usuarios/${id}/sueldos`);
    expect(historial.body).toHaveLength(1);
  });

  test('CP-07 Cambio de sueldo cierra el anterior y abre uno nuevo', async () => {
    // Simula que el sueldo vigente empezó hace un mes
    await pool.query("UPDATE abm.usuario_sueldo SET vigente_desde = CURRENT_DATE - 30 WHERE usuario_id = $1", [id]);
    const res = await request(app).put(`/api/usuarios/${id}`).send({ ...valido, sueldo: 6000 });
    expect(res.body.sueldo).toBe('6000.00');
    const { body } = await request(app).get(`/api/usuarios/${id}/sueldos`);
    expect(body).toHaveLength(2);
    expect(body[0]).toMatchObject({ monto: '6000.00', vigente_hasta: null });
    expect(body[1].monto).toBe('5000.50');
    expect(body[1].vigente_hasta).not.toBeNull();
  });

  test('CP-08 Modificar un id inexistente responde 404', async () => {
    const res = await request(app).put('/api/usuarios/99999').send({ ...valido, correo: 'x@test.com' });
    expect(res.status).toBe(404);
  });

  test('CP-09 Baja lógica: 204, deja de listarse, conserva el registro y el motivo', async () => {
    const baja = await request(app).delete(`/api/usuarios/${id}`).send({ motivo: 'Renuncia' });
    expect(baja.status).toBe(204);
    expect((await request(app).get(`/api/usuarios/${id}`)).status).toBe(404);
    const { rows } = await pool.query('SELECT activo, motivo_baja FROM abm.usuario WHERE id = $1', [id]);
    expect(rows[0]).toEqual({ activo: false, motivo_baja: 'Renuncia' });
  });

  test('CP-10 Auditoría registra alta, modificaciones y baja', async () => {
    const { body } = await request(app).get(`/api/usuarios/${id}/auditoria`);
    const usuario = body.filter((e) => e.tabla === 'usuario').map((e) => e.accion);
    expect(usuario[0]).toBe('INSERT');
    expect(usuario.filter((a) => a === 'UPDATE').length).toBeGreaterThanOrEqual(2);
    // Los cambios hechos por la API quedan como "api"; el UPDATE directo de CP-07 queda como "sistema".
    expect(new Set(body.map((e) => e.realizado_por))).toEqual(new Set(['api', 'sistema']));
  });

  test('CP-11 El correo de un usuario dado de baja se puede reutilizar', async () => {
    const res = await request(app).post('/api/usuarios').send(valido);
    expect(res.status).toBe(201);
  });

  test('CP-12 La base rechaza un segundo sueldo vigente (regla en el esquema)', async () => {
    const { rows } = await pool.query('SELECT max(id) AS id FROM abm.usuario');
    await expect(
      pool.query('INSERT INTO abm.usuario_sueldo (usuario_id, monto) VALUES ($1, 100)', [rows[0].id])
    ).rejects.toMatchObject({ code: '23505' });
  });

  test('CP-14 Resumen cuenta activos y bajas, con sueldos exactos', async () => {
    const res = await request(app).get('/api/usuarios/resumen');
    expect(res.status).toBe(200);
    // Activo: el alta de CP-11 (sueldo 5000.50). Baja: el usuario de CP-09.
    expect(res.body).toMatchObject({ activos: 1, bajas: 1, sueldo_promedio: '5000.50', planilla_total: '5000.50' });
  });

  test('CP-15 Listado filtra por profesión y nacionalidad', async () => {
    const coincide = await request(app).get('/api/usuarios?profesion_id=1&nacionalidad_id=2');
    expect(coincide.body.total).toBe(1);
    const otra = await request(app).get('/api/usuarios?profesion_id=2');
    expect(otra.body.total).toBe(0);
  });

  test('CP-16 Con DEMO_PASSWORD la app pide credenciales (salud queda libre)', async () => {
    process.env.DEMO_PASSWORD = 'clave-de-prueba';
    try {
      expect((await request(app).get('/api/usuarios')).status).toBe(401);
      expect((await request(app).get('/api/usuarios').auth('demo', 'otra')).status).toBe(401);
      expect((await request(app).get('/api/usuarios').auth('demo', 'clave-de-prueba')).status).toBe(200);
      expect((await request(app).get('/api/salud')).status).toBe(200);
    } finally {
      delete process.env.DEMO_PASSWORD;
    }
  });

  test('CP-17 Tiempo real: la base avisa (NOTIFY) cada cambio', async () => {
    const { Client } = require('pg');
    const { configuracionSsl } = require('../src/db/pool');
    const oyente = new Client({ connectionString: process.env.DATABASE_URL, ssl: configuracionSsl() });
    await oyente.connect();
    try {
      await oyente.query('LISTEN abm_cambios');
      const aviso = new Promise((resolver) => oyente.on('notification', (m) => resolver(JSON.parse(m.payload))));
      const res = await request(app).post('/api/usuarios').send({ ...valido, correo: 'tiempo.real@test.com' });
      expect(await aviso).toMatchObject({ tabla: 'usuario', accion: 'INSERT', usuario_id: res.body.id });
    } finally {
      await oyente.end();
    }
  });

  test('CP-18 La búsqueda ignora tildes y mayúsculas', async () => {
    const res = await request(app).get('/api/usuarios?q=' + encodeURIComponent('PRUEBA LOPEZ'));
    expect(res.body.datos.map((u) => u.apellidos)).toContain('Prueba López');
  });

  test('CP-13 Catálogos disponibles para el formulario', async () => {
    const n = await request(app).get('/api/catalogos/nacionalidades');
    const p = await request(app).get('/api/catalogos/profesiones');
    expect(n.body.length).toBeGreaterThan(0);
    expect(p.body.at(-1).nombre).toBe('Otra');
  });
});
