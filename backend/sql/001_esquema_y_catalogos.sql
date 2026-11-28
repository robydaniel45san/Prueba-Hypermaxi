-- =====================================================================
-- Migración 001 · Esquema y catálogos
-- Los catálogos evitan texto libre repetido ("boliviana", "Boliviano", "BO")
-- y permiten filtrar y reportar por nacionalidad o profesión.
-- =====================================================================
CREATE SCHEMA IF NOT EXISTS abm;
SET search_path TO abm;

CREATE TABLE nacionalidad (
  id          SMALLSERIAL PRIMARY KEY,
  nombre      VARCHAR(60) NOT NULL,
  codigo_iso  CHAR(2)     NOT NULL,
  activo      BOOLEAN     NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_nacionalidad_nombre UNIQUE (nombre),
  CONSTRAINT uq_nacionalidad_iso    UNIQUE (codigo_iso),
  CONSTRAINT ck_nacionalidad_iso    CHECK (codigo_iso ~ '^[A-Z]{2}$')
);

COMMENT ON TABLE  nacionalidad            IS 'Catálogo de nacionalidades (ISO 3166-1 alfa-2).';
COMMENT ON COLUMN nacionalidad.id         IS 'Identificador interno.';
COMMENT ON COLUMN nacionalidad.nombre     IS 'Gentilicio mostrado en pantalla, p. ej. Boliviana.';
COMMENT ON COLUMN nacionalidad.codigo_iso IS 'Código de país de 2 letras, p. ej. BO.';
COMMENT ON COLUMN nacionalidad.activo     IS 'FALSE oculta la opción sin romper registros existentes.';

CREATE TABLE profesion (
  id      SMALLSERIAL PRIMARY KEY,
  nombre  VARCHAR(80) NOT NULL,
  activo  BOOLEAN     NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_profesion_nombre UNIQUE (nombre)
);

COMMENT ON TABLE  profesion        IS 'Catálogo de profesiones u ocupaciones.';
COMMENT ON COLUMN profesion.id     IS 'Identificador interno.';
COMMENT ON COLUMN profesion.nombre IS 'Nombre de la profesión; "Otra" cubre casos no listados.';
COMMENT ON COLUMN profesion.activo IS 'FALSE oculta la opción sin romper registros existentes.';
