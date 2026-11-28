// Contraseña de acceso para la demo publicada (autenticación básica HTTP).
// Se activa solo si DEMO_PASSWORD tiene valor; en local y en las pruebas queda apagada.
// No reemplaza un login con roles (fuera de alcance): evita que cualquiera con el link
// pueda crear o borrar datos.
const { timingSafeEqual } = require('crypto');

// Comparación en tiempo constante: no revela cuántos caracteres coinciden.
function iguales(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

function controlarAcceso(req, res, next) {
  const clave = process.env.DEMO_PASSWORD;
  if (!clave) return next();
  if (req.path === '/api/salud') return next(); // para monitoreo

  const usuario = process.env.DEMO_USER || 'demo';
  const [tipo, credencial] = (req.headers.authorization || '').split(' ');
  if (tipo === 'Basic' && credencial) {
    const texto = Buffer.from(credencial, 'base64').toString();
    const separador = texto.indexOf(':');
    if (iguales(texto.slice(0, separador), usuario) && iguales(texto.slice(separador + 1), clave)) {
      return next();
    }
  }
  res.set('WWW-Authenticate', 'Basic realm="ABM de usuarios", charset="UTF-8"');
  return res.status(401).json({ error: 'Acceso restringido' });
}

module.exports = controlarAcceso;
