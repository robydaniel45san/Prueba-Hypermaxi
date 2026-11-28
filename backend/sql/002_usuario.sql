-- =====================================================================
-- Migración 002 · Usuario
-- Datos personales y de contacto. El sueldo vive en su propia tabla (003)
-- porque cambia en el tiempo y se necesita su historial.
-- =====================================================================
SET search_path TO abm;

-- Dominio reutilizable: cualquier columna de correo valida el mismo formato.
CREATE DOMAIN correo_electronico AS VARCHAR(150)
  CHECK (VALUE ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

CREATE TABLE usuario (
  id                SERIAL PRIMARY KEY,
  nombres           VARCHAR(60)  NOT NULL,
  apellidos         VARCHAR(60)  NOT NULL,
  fecha_nacimiento  DATE         NOT NULL,
  profesion_id      SMALLINT     NOT NULL,
  nacionalidad_id   SMALLINT     NOT NULL,
  telefono          VARCHAR(20),
  correo            correo_electronico NOT NULL,
  activo            BOOLEAN      NOT NULL DEFAULT TRUE,
  fecha_baja        TIMESTAMPTZ,
  motivo_baja       VARCHAR(200),
  creado_en         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  actualizado_en    TIMESTAMPTZ  NOT NULL DEFAULT now(),

  CONSTRAINT fk_usuario_profesion    FOREIGN KEY (profesion_id)    REFERENCES profesion(id),
  CONSTRAINT fk_usuario_nacionalidad FOREIGN KEY (nacionalidad_id) REFERENCES nacionalidad(id),
  CONSTRAINT ck_usuario_nombres      CHECK (length(trim(nombres))   >= 2),
  CONSTRAINT ck_usuario_apellidos    CHECK (length(trim(apellidos)) >= 2),
  CONSTRAINT ck_usuario_fecha_nac    CHECK (fecha_nacimiento > DATE '1900-01-01'),
  CONSTRAINT ck_usuario_telefono     CHECK (telefono ~ '^\+?[0-9 -]{7,20}$'),
  -- Coherencia de la baja lógica: activo  <=> sin fecha de baja
  CONSTRAINT ck_usuario_baja CHECK (
    (activo AND fecha_baja IS NULL AND motivo_baja IS NULL) OR
    (NOT activo AND fecha_baja IS NOT NULL)
  )
);

-- Correo único SOLO entre activos y sin distinguir mayúsculas:
-- permite baja lógica sin bloquear el correo para siempre.
CREATE UNIQUE INDEX uq_usuario_correo_activo ON usuario (lower(correo)) WHERE activo;

-- Índices para el listado (orden alfabético) y para las claves foráneas.
CREATE INDEX ix_usuario_listado     ON usuario (apellidos, nombres) WHERE activo;
CREATE INDEX ix_usuario_profesion   ON usuario (profesion_id);
CREATE INDEX ix_usuario_nacionalidad ON usuario (nacionalidad_id);

-- actualizado_en se mantiene solo, aunque alguien actualice por fuera de la API.
CREATE FUNCTION fn_marcar_actualizado() RETURNS trigger AS $$
BEGIN
  NEW.actualizado_en := now();
  RETURN NEW;
END $$ LANGUAGE plpgsql SET search_path = abm, pg_temp;

CREATE TRIGGER tg_usuario_actualizado
  BEFORE UPDATE ON usuario
  FOR EACH ROW EXECUTE FUNCTION fn_marcar_actualizado();

COMMENT ON TABLE  usuario                  IS 'Personas registradas en el ABM.';
COMMENT ON COLUMN usuario.nombres          IS 'Nombre(s) de pila.';
COMMENT ON COLUMN usuario.apellidos        IS 'Apellido(s); se separan para ordenar y buscar.';
COMMENT ON COLUMN usuario.fecha_nacimiento IS 'La regla de mayoría de edad (>= 18) se valida en la API.';
COMMENT ON COLUMN usuario.telefono         IS 'Opcional. Dígitos, espacios, guiones y + inicial.';
COMMENT ON COLUMN usuario.correo           IS 'Único entre usuarios activos (sin distinguir mayúsculas).';
COMMENT ON COLUMN usuario.activo           IS 'Baja lógica: FALSE = dado de baja; el registro se conserva.';
COMMENT ON COLUMN usuario.fecha_baja       IS 'Momento de la baja; obligatorio si activo = FALSE.';
COMMENT ON COLUMN usuario.motivo_baja      IS 'Motivo opcional informado al dar de baja.';
COMMENT ON COLUMN usuario.id              IS 'Identificador interno.';
COMMENT ON COLUMN usuario.profesion_id    IS 'FK a profesion.';
COMMENT ON COLUMN usuario.nacionalidad_id IS 'FK a nacionalidad.';
COMMENT ON COLUMN usuario.creado_en       IS 'Fecha y hora del alta.';
COMMENT ON COLUMN usuario.actualizado_en  IS 'Última modificación; la mantiene un trigger.';
