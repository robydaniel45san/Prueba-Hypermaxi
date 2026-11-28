require('dotenv').config({ quiet: true });
const app = require('./app');

const PUERTO = process.env.PORT || 3000;
// HOST=127.0.0.1 en el servidor: solo nginx (en la misma máquina) puede llegar a la app.
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PUERTO, HOST, () => console.log(`ABM de usuarios en http://${HOST}:${PUERTO}`));
