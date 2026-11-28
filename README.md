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

1. En Supabase: **Connect → Session pooler** y copiar la cadena de conexión.
2. Crear `backend/.env` a partir de `backend/.env.example` y pegar la cadena.
3. Crear las tablas y los datos de ejemplo:
   ```bash
   cd backend
   npm install
   npm run db:init
   ```

Las tablas quedan en el esquema `abm` (no expuesto por la API automática de Supabase).

> Proyecto en construcción: cada paso se sube en un commit separado.
