// pm2: mantiene la API encendida y la reinicia si falla o si el servidor se reinicia.
// Modo "cluster" con 1 instancia: "pm2 reload abm" levanta la versión nueva y recién
// entonces apaga la anterior, así publicar no corta el servicio (antes, un alta enviada
// justo durante "pm2 restart" recibía 502).
// Uso (desde la raíz del repo):  pm2 start deploy/ecosystem.config.js && pm2 save
// Actualizar:                    git pull && pm2 reload abm
module.exports = {
  apps: [{
    name: 'abm',
    cwd: __dirname + '/../backend',
    script: 'src/server.js',
    exec_mode: 'cluster',
    instances: 1,
    kill_timeout: 5000,       // da tiempo a terminar las peticiones en curso
    max_memory_restart: '200M',
  }],
};
