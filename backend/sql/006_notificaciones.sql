-- =====================================================================
-- Migración 006 · Notificaciones en tiempo real
-- Cada fila nueva en auditoría (alta, modificación, baja, sueldo) emite un
-- aviso por el canal "abm_cambios". La API lo escucha (LISTEN) y lo reenvía
-- a las pantallas abiertas. Funciona aunque el cambio se haga directo en SQL.
-- =====================================================================
SET search_path TO abm;

CREATE FUNCTION fn_notificar_cambio() RETURNS trigger AS $$
BEGIN
  PERFORM pg_notify('abm_cambios', json_build_object(
    'tabla',  NEW.tabla,
    'accion', NEW.accion,
    'usuario_id', CASE WHEN NEW.tabla = 'usuario' THEN NEW.registro_id
                       ELSE COALESCE(NEW.datos_nuevos->>'usuario_id', NEW.datos_anteriores->>'usuario_id')::int END
  )::text);
  RETURN NULL;
END $$ LANGUAGE plpgsql SET search_path = abm, pg_temp;

CREATE TRIGGER tg_notificar_cambio
  AFTER INSERT ON auditoria
  FOR EACH ROW EXECUTE FUNCTION fn_notificar_cambio();

COMMENT ON FUNCTION fn_notificar_cambio() IS 'Avisa por NOTIFY abm_cambios cada cambio auditado (tiempo real).';
