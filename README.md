# ABM de usuarios · Prueba Hypermaxi

Alta, baja, modificación y consulta de usuarios con: **nombre, fecha de nacimiento, profesión, nacionalidad, teléfono, correo y sueldo**. Los datos se guardan en PostgreSQL (Supabase).

| Capa | Tecnología |
|---|---|
| Frontend | HTML + CSS + JavaScript (sin framework) |
| API | Node.js + Express 5 + Zod |
| Base de datos | PostgreSQL en Supabase, SQL parametrizado (sin ORM) |
| Pruebas | Jest + Supertest contra la base real |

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

2. **Instalar y crear la base** (tablas, catálogos y 3 usuarios de ejemplo):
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

- **Listar y buscar:** orden por apellido, búsqueda por nombre o correo, edad calculada y sueldo en Bs.
- **Nuevo usuario:** si hay errores, el servidor los indica debajo de cada campo.
- **Editar:** muestra el historial de sueldo. Si cambia el monto, el anterior se cierra y se abre uno nuevo.
- **Eliminar:** es una baja lógica con motivo. El registro se conserva y el correo queda libre.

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
| GET | `/api/usuarios?q=&pagina=&porPagina=` | Listado con búsqueda y paginación |
| GET | `/api/usuarios/:id` | Detalle |
| POST | `/api/usuarios` | Alta → 201 · 400 datos inválidos · 409 correo en uso |
| PUT | `/api/usuarios/:id` | Modificación → 200 · 404 si no existe |
| DELETE | `/api/usuarios/:id` | Baja lógica con `{ "motivo": "..." }` → 204 |
| GET | `/api/usuarios/:id/sueldos` | Historial de sueldos |
| GET | `/api/usuarios/:id/auditoria` | Cambios registrados |
| GET | `/api/catalogos/profesiones` · `/api/catalogos/nacionalidades` | Listas para el formulario |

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
| `900` / `910` | Datos de catálogos / usuarios de ejemplo |

---

## Pruebas

```bash
cd backend
npm test          # 13 pruebas de integración
npm run db:init   # volver a cargar los datos de ejemplo
```

Las pruebas usan la API real contra la base de `DATABASE_URL` y recrean el esquema sin datos de ejemplo, por eso después se ejecuta `db:init`.

---

## Planificación

![Cronograma](docs/diagramas/diagrama-gantt.png)

## Estructura

```
backend/
  sql/            schema de la base (migraciones)
  scripts/db.js   crea la base desde sql/
  src/            API: routes, validators, services, repositories, db
  tests/          pruebas de integración
frontend/         index.html, styles.css, app.js
docs/diagramas/   arquitectura, secuencia, modelo de datos y cronograma
```
