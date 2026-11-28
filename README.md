# ABM de usuarios · Prueba Full Stack Developer

Alta, baja, modificación y consulta de usuarios con: **nombre, fecha de nacimiento, profesión, nacionalidad, teléfono, correo y sueldo**. Los datos se guardan en PostgreSQL (Supabase).

**Demo en línea:** https://abm.corporacionpandasdev.tech *(usuario y contraseña de acceso enviados por correo)*

**En resumen**

- ABM completo con validación en el servidor, campo por campo.
- **Historial de sueldo:** un cambio de monto no sobrescribe el anterior.
- **Baja lógica con motivo:** el registro se conserva y el correo queda libre.
- **Auditoría automática** de cada cambio (trigger en la base).
- **Tiempo real:** cualquier cambio (de otra pantalla o directo en la base) se ve al instante en todas las pantallas abiertas.
- Búsqueda sin tildes por nombre, correo, profesión, país o teléfono; filtros, indicadores y diseño **responsive**.
- **18 pruebas de integración** contra PostgreSQL real.

| Capa | Tecnología |
|---|---|
| Frontend | HTML + CSS + **Vue 3** (sin compilación, servido desde npm) |
| API | Node.js + Express 5 + Zod |
| Base de datos | PostgreSQL en Supabase, SQL parametrizado (sin ORM) |
| Pruebas | Jest + Supertest contra la base real |

**¿Por qué Vue 3?** Pantalla reactiva y declarativa (la vista se actualiza sola con el estado) sin paso de compilación:
se instala con npm y la API lo sirve en `/vendor/vue.js`, así la demo no depende de un CDN.

![Arquitectura](docs/diagramas/diagrama-contenedores.png)

---

## Instalación (5 minutos)

**Requisitos:** Node.js 20 o superior y un proyecto en Supabase.

1. **Configurar la conexión.** En Supabase: **Connect → Direct connection** y copiar la cadena.
   ```bash
   cd backend
   cp .env.example .env      # pegar la cadena en DATABASE_URL
   ```
   Si la contraseña tiene `@`, escribirla como `%40`.

2. **Instalar y crear la base** (tablas, catálogos y 12 usuarios de ejemplo):
   ```bash
   npm install
   npm run db:init
   ```

3. **Levantar la aplicación:**
   ```bash
   npm run dev               # abrir http://localhost:3000
   ```
   Si el puerto 3000 está ocupado, cambiar `PORT` en el `.env`.

---

## Uso

- **Resumen:** usuarios activos, sueldo promedio, planilla mensual y nacionalidades.
- **Listar, buscar y filtrar:** orden por apellido, búsqueda por nombre o correo, filtros por profesión y nacionalidad.
- **Nuevo usuario:** muestra la edad al elegir la fecha; si hay errores, el servidor los indica debajo de cada campo.
- **Editar:** clic en la fila abre un panel lateral con pestañas *Datos* (por secciones), *Sueldos* y *Cambios* (auditoría en lenguaje simple). Si cambia el monto, el sueldo anterior se cierra y se abre uno nuevo.
- **Eliminar:** ícono de papelera (o *Dar de baja* desde el panel). Baja lógica con motivo y confirmación; el registro se conserva y el correo queda libre.

### Reglas principales

| Regla | Dónde se garantiza |
|---|---|
| Mayor de 18 años, correo y teléfono válidos, sueldo ≥ 0 con 2 decimales | API (Zod) |
| Correo único entre usuarios activos (sin distinguir mayúsculas) | API **y** base (índice único parcial) |
| Un solo sueldo vigente por usuario | Base (índice único parcial) |
| Todo cambio queda registrado con el antes y el después | Base (trigger de auditoría) |

---

## API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/usuarios?q=&profesion_id=&nacionalidad_id=&pagina=&porPagina=` | Listado con búsqueda, filtros y paginación |
| GET | `/api/usuarios/resumen` | Indicadores (activos, bajas, sueldo promedio, planilla) |
| GET | `/api/eventos` | Tiempo real (Server-Sent Events): avisa cada cambio en la base |
| GET | `/api/usuarios/:id` | Detalle |
| POST | `/api/usuarios` | Alta → 201 · 400 datos inválidos · 409 correo en uso |
| PUT | `/api/usuarios/:id` | Modificación → 200 · 404 si no existe |
| DELETE | `/api/usuarios/:id` | Baja lógica con `{ "motivo": "..." }` → 204 |
| GET | `/api/usuarios/:id/sueldos` | Historial de sueldos |
| GET | `/api/usuarios/:id/auditoria` | Cambios registrados |
| GET | `/api/catalogos/profesiones` · `/api/catalogos/nacionalidades` | Listas para el formulario |

**Tiempo real:** un trigger emite `NOTIFY` en cada cambio; la API lo escucha con `LISTEN` y lo reenvía a los navegadores por SSE, que refrescan la lista y resaltan la fila.

Cada alta pasa por las capas `routes` → `validators` → `services` → `repositories` → PostgreSQL:

![Secuencia de un alta](docs/diagramas/diagrama-secuencia-alta.png)

---

## Base de datos

Las tablas viven en el esquema `abm` (Supabase no lo expone por su API automática: solo se accede a través de esta API).
El schema está en [`backend/sql/`](backend/sql), en migraciones numeradas que `npm run db:init` ejecuta en orden.

![Modelo entidad-relación](docs/diagramas/diagrama-er.png)

| Archivo | Contenido |
|---|---|
| `001` | Catálogos de nacionalidad y profesión |
| `002` | Usuario, con baja lógica y correo único entre activos |
| `003` | Historial de sueldos (`NUMERIC`, un solo vigente) |
| `004` | Auditoría por trigger |
| `005` | Vista `v_usuario` (edad y sueldo vigente) |
| `006` | Aviso `NOTIFY abm_cambios` por cada cambio auditado (tiempo real) |
| `900` / `910` | Datos de catálogos / usuarios de ejemplo |

---

## Pruebas

```bash
cd backend
npm test          # 18 pruebas de integración
npm run db:init   # volver a cargar los datos de ejemplo
```

Las pruebas usan la API real contra la base de `DATABASE_URL` y recrean el esquema sin datos de ejemplo, por eso después se ejecuta `db:init`.

---

## Despliegue (VPS con nginx)

```bash
git clone https://github.com/robydaniel45san/Prueba-Hypermaxi.git && cd Prueba-Hypermaxi/backend
npm ci --omit=dev
cp .env.example .env     # DATABASE_URL, PORT=3010, HOST=127.0.0.1, DEMO_PASSWORD=...
pm2 start ../deploy/ecosystem.config.js && pm2 save
```

nginx redirige el subdominio a `127.0.0.1:3010` ([`deploy/nginx-abm.conf`](deploy/nginx-abm.conf)) y Certbot agrega HTTPS.
Con `DEMO_PASSWORD` definida, el navegador pide usuario y contraseña antes de mostrar la app.
Para actualizar sin cortar el servicio: `git pull && pm2 reload abm`.

## Planificación

![Cronograma](docs/diagramas/diagrama-gantt.png)

## Estructura

```
backend/
  sql/            schema de la base (migraciones)
  scripts/db.js   crea la base desde sql/
  src/            API: routes, validators, services, repositories, db
  tests/          pruebas de integración
frontend/         index.html, styles.css, app.js (Vue 3)
docs/diagramas/   arquitectura, secuencia, modelo de datos y cronograma
```
