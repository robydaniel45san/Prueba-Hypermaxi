// Ensambla la aplicación: middlewares -> rutas -> manejo de errores.
const path = require('path');
const express = require('express');
const usuariosRoutes = require('./routes/usuarios.routes');
const catalogosRoutes = require('./routes/catalogos.routes');
const manejarErrores = require('./middlewares/errores');
const controlarAcceso = require('./middlewares/acceso');
const { suscribir } = require('./realtime');

const app = express();

app.disable('x-powered-by');
app.use(controlarAcceso); // primero: protege la pantalla y la API si DEMO_PASSWORD está definida
app.use(express.json({ limit: '20kb' }));

// El mismo servidor entrega el frontend: un solo origen, sin CORS.
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

// Vue 3 se instala con npm y se sirve desde aquí: versión fija y sin depender de un CDN.
app.get('/vendor/vue.js', (_req, res) =>
  res.sendFile(require.resolve('vue/dist/vue.global.prod.js')));

// Autor de los cambios para la auditoría. Sin login (fuera de alcance),
// todos los cambios quedan como "api". Con autenticación sería el usuario del token.
app.use((req, _res, next) => { req.autor = 'api'; next(); });

app.get('/api/salud', (_req, res) => res.json({ ok: true }));
app.get('/api/eventos', suscribir); // tiempo real (Server-Sent Events)
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/catalogos', catalogosRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

app.use(manejarErrores);

module.exports = app;
