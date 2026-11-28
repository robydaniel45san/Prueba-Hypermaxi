// pm2: mantiene la API encendida y la reinicia si falla o si el servidor se reinicia.
// Uso (desde la raíz del repo):  pm2 start deploy/ecosystem.config.js && pm2 save
module.exports = {
  apps: [{
    name: 'abm',
    cwd: __dirname + '/../backend',
    script: 'src/server.js',
    max_memory_restart: '200M',
  }],
};
