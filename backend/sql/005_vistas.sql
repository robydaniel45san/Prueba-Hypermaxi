-- =====================================================================
-- Migración 005 · Vista de lectura
-- La API lee siempre de esta vista: un solo lugar define qué es
-- "un usuario con su sueldo actual".
-- =====================================================================
SET search_path TO abm;

CREATE VIEW v_usuario AS
SELECT
  u.id,
  u.nombres,
  u.apellidos,
  u.nombres || ' ' || u.apellidos            AS nombre_completo,
  u.fecha_nacimiento,
  date_part('year', age(u.fecha_nacimiento))::int AS edad,
  u.profesion_id,
  p.nombre                                   AS profesion,
  u.nacionalidad_id,
  n.nombre                                   AS nacionalidad,
  u.telefono,
  u.correo,
  s.monto                                    AS sueldo,
  s.moneda,
  s.vigente_desde                            AS sueldo_desde,
  u.activo,
  u.creado_en,
  u.actualizado_en
FROM usuario u
JOIN profesion    p ON p.id = u.profesion_id
JOIN nacionalidad n ON n.id = u.nacionalidad_id
LEFT JOIN usuario_sueldo s ON s.usuario_id = u.id AND s.vigente_hasta IS NULL;

COMMENT ON VIEW v_usuario IS 'Usuario con catálogos resueltos, edad calculada y sueldo vigente.';
