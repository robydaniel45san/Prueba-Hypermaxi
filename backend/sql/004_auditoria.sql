-- =====================================================================
-- Migración 004 · Auditoría
-- Cada alta, modificación o baja queda registrada con el antes y el después,
-- desde la base de datos misma (un trigger), sin depender de la API.
-- =====================================================================
SET search_path TO abm;

CREATE TABLE auditoria (
  id                BIGSERIAL   PRIMARY KEY,
  tabla             VARCHAR(40) NOT NULL,
  registro_id       INTEGER     NOT NULL,
  accion            VARCHAR(6)  NOT NULL,
  datos_anteriores  JSONB,
  datos_nuevos      JSONB,
  realizado_por     VARCHAR(60) NOT NULL,
  realizado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ck_auditoria_accion CHECK (accion IN ('INSERT', 'UPDATE', 'DELETE'))
);

CREATE INDEX ix_auditoria_registro ON auditoria (tabla, registro_id, realizado_en DESC);

-- realizado_por toma la variable de sesión app.usuario (la API la fija por
-- transacción); si nadie la fijó, se registra 'sistema'.
CREATE FUNCTION fn_auditar() RETURNS trigger AS $$
DECLARE
  autor TEXT := COALESCE(NULLIF(current_setting('app.usuario', TRUE), ''), 'sistema');
BEGIN
  INSERT INTO abm.auditoria (tabla, registro_id, accion, datos_anteriores, datos_nuevos, realizado_por)
  VALUES (
    TG_TABLE_NAME,
    COALESCE(NEW.id, OLD.id),
    TG_OP,
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) END,
    autor
  );
  RETURN NULL;
END $$ LANGUAGE plpgsql SET search_path = abm, pg_temp;

CREATE TRIGGER tg_auditar_usuario
  AFTER INSERT OR UPDATE OR DELETE ON usuario
  FOR EACH ROW EXECUTE FUNCTION fn_auditar();

CREATE TRIGGER tg_auditar_sueldo
  AFTER INSERT OR UPDATE OR DELETE ON usuario_sueldo
  FOR EACH ROW EXECUTE FUNCTION fn_auditar();

COMMENT ON TABLE  auditoria               IS 'Bitácora de cambios generada por triggers.';
COMMENT ON COLUMN auditoria.tabla         IS 'Tabla afectada: usuario o usuario_sueldo.';
COMMENT ON COLUMN auditoria.accion        IS 'INSERT = alta, UPDATE = modificación o baja lógica, DELETE = borrado físico.';
COMMENT ON COLUMN auditoria.realizado_por IS 'Valor de app.usuario en la sesión, o sistema.';
COMMENT ON COLUMN auditoria.id               IS 'Identificador interno.';
COMMENT ON COLUMN auditoria.registro_id      IS 'id del registro afectado en la tabla indicada.';
COMMENT ON COLUMN auditoria.datos_anteriores IS 'Fila completa antes del cambio (JSON).';
COMMENT ON COLUMN auditoria.datos_nuevos     IS 'Fila completa después del cambio (JSON).';
COMMENT ON COLUMN auditoria.realizado_en     IS 'Fecha y hora del cambio.';
