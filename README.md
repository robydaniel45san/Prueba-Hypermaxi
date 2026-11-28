# ABM de usuarios · Prueba Hypermaxi

Alta, baja, modificación y consulta de usuarios: nombre, fecha de nacimiento, profesión, nacionalidad, teléfono, correo y sueldo.

| Capa | Tecnología |
|---|---|
| Frontend | HTML + CSS + JavaScript (sin framework) |
| API | Node.js + Express |
| Base de datos | PostgreSQL en Supabase |

## Estructura

```
backend/    API REST
  sql/      Schema de la base (migraciones en orden)
frontend/   Interfaz web
```

## Base de datos (Supabase)

1. En Supabase: **Connect → Direct connection** y copiar la cadena de conexión.
2. Crear `backend/.env` a partir de `backend/.env.example` y pegar la cadena.
3. Crear las tablas y los datos de ejemplo:
   ```bash
   cd backend
   npm install
   npm run db:init
   ```

Las tablas quedan en el esquema `abm` (no expuesto por la API automática de Supabase).

## Usar la aplicación

```bash
cd backend
npm run dev        # abrir http://localhost:3000
```

El mismo servidor entrega la API y la pantalla (sin CORS). En la pantalla se puede:

- **Listar y buscar** usuarios por nombre o correo (orden por apellido, con edad calculada).
- **Nuevo usuario**: los errores llegan del servidor, campo por campo.
- **Editar**: muestra el historial de sueldo; si cambia el monto, se cierra el anterior y se abre uno nuevo.
- **Eliminar**: baja lógica con motivo; el correo queda libre para un nuevo alta.

### Endpoints de la API

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/usuarios?q=&pagina=&porPagina=` | Listado (orden por apellido, búsqueda por nombre o correo) |
| GET | `/api/usuarios/:id` | Detalle de un usuario |
| POST | `/api/usuarios` | Alta (201) · 400 si hay errores · 409 si el correo ya existe |
| PUT | `/api/usuarios/:id` | Modificación; si cambia el sueldo se guarda en el historial |
| DELETE | `/api/usuarios/:id` | Baja lógica con `{ "motivo": "..." }` (204) |
| GET | `/api/usuarios/:id/sueldos` | Historial de sueldos |
| GET | `/api/usuarios/:id/auditoria` | Cambios con el antes y el después |
| GET | `/api/catalogos/profesiones` · `/api/catalogos/nacionalidades` | Listas para los combos |

## Pruebas automatizadas

```bash
cd backend
npm test           # 13 pruebas de integración (Jest + Supertest)
npm run db:init    # volver a cargar los datos de ejemplo
```

Las pruebas usan la API real contra la base de `DATABASE_URL`: recrean el esquema `abm` sin datos de ejemplo,
por eso después se ejecuta `db:init`. Cubren alta, validaciones (400), correo duplicado (409), historial de sueldo,
baja lógica, auditoría y las reglas que garantiza la propia base.

Capas: `routes` (HTTP) → `validators` (Zod) → `services` (reglas) → `repositories` (SQL) → PostgreSQL.

> Proyecto en construcción: cada paso se sube en un commit separado.
