-- =====================================================================
-- Migración 003 · Historial de sueldos
-- Un sueldo no se sobrescribe: se cierra el vigente y se abre uno nuevo.
-- Así se puede responder "¿cuánto ganaba en marzo?".
-- =====================================================================
SET search_path TO abm;

CREATE TABLE usuario_sueldo (
  id             SERIAL PRIMARY KEY,
  usuario_id     INTEGER       NOT NULL,
  monto          NUMERIC(12,2) NOT NULL,
  moneda         CHAR(3)       NOT NULL DEFAULT 'BOB',
  vigente_desde  DATE          NOT NULL DEFAULT CURRENT_DATE,
  vigente_hasta  DATE,
  registrado_en  TIMESTAMPTZ   NOT NULL DEFAULT now(),

  CONSTRAINT fk_sueldo_usuario FOREIGN KEY (usuario_id) REFERENCES usuario(id) ON DELETE RESTRICT,
  CONSTRAINT ck_sueldo_monto   CHECK (monto >= 0),
  CONSTRAINT ck_sueldo_moneda  CHECK (moneda IN ('BOB', 'USD')),
  CONSTRAINT ck_sueldo_periodo CHECK (vigente_hasta IS NULL OR vigente_hasta >= vigente_desde)
);

-- Regla clave: como máximo UN sueldo vigente por usuario.
CREATE UNIQUE INDEX uq_sueldo_vigente ON usuario_sueldo (usuario_id) WHERE vigente_hasta IS NULL;
CREATE INDEX ix_sueldo_usuario ON usuario_sueldo (usuario_id, vigente_desde DESC);

COMMENT ON TABLE  usuario_sueldo               IS 'Historial de sueldos por usuario; el vigente tiene vigente_hasta NULL.';
COMMENT ON COLUMN usuario_sueldo.monto         IS 'NUMERIC exacto: el dinero nunca se guarda como float.';
COMMENT ON COLUMN usuario_sueldo.moneda        IS 'ISO 4217. Por ahora BOB o USD.';
COMMENT ON COLUMN usuario_sueldo.vigente_desde IS 'Primer día en que aplica el monto.';
COMMENT ON COLUMN usuario_sueldo.vigente_hasta IS 'Último día en que aplicó; NULL = vigente.';
COMMENT ON COLUMN usuario_sueldo.id            IS 'Identificador interno.';
COMMENT ON COLUMN usuario_sueldo.usuario_id    IS 'FK a usuario.';
COMMENT ON COLUMN usuario_sueldo.registrado_en IS 'Momento en que se cargó el registro.';
