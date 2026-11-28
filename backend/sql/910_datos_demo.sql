-- Datos de demostración (solo para desarrollo y presentación).
SET search_path TO abm;
SELECT set_config('app.usuario', 'carga_inicial', false);

WITH nuevos AS (
  INSERT INTO usuario (nombres, apellidos, fecha_nacimiento, profesion_id, nacionalidad_id, telefono, correo)
  SELECT d.nombres, d.apellidos, d.fecha::date,
         (SELECT id FROM profesion WHERE nombre = d.profesion),
         (SELECT id FROM nacionalidad WHERE codigo_iso = d.iso),
         d.telefono, d.correo
  FROM (VALUES
    ('María Fernanda', 'Rojas Suárez',  '1992-04-15', 'Contador/a',             'BO', '+591 70012345',  'maria.rojas@ejemplo.com'),
    ('Carlos',         'Gutiérrez Paz', '1988-11-02', 'Ingeniero/a civil',      'BO', '+591 76543210',  'carlos.gutierrez@ejemplo.com'),
    ('Lucía',          'Pereira Costa', '1995-07-23', 'Diseñador/a gráfico/a',  'BR', '+55 11 98765432', 'lucia.pereira@ejemplo.com')
  ) AS d(nombres, apellidos, fecha, profesion, iso, telefono, correo)
  RETURNING id, correo
)
INSERT INTO usuario_sueldo (usuario_id, monto, vigente_desde, vigente_hasta)
SELECT n.id, s.monto, s.desde::date, s.hasta::date
FROM nuevos n
JOIN (VALUES
  ('maria.rojas@ejemplo.com',      7800.00, '2024-01-01', '2025-12-31'),
  ('maria.rojas@ejemplo.com',      8500.00, '2026-01-01', NULL),
  ('carlos.gutierrez@ejemplo.com', 12000.00, '2025-03-01', NULL),
  ('lucia.pereira@ejemplo.com',    6900.50, '2026-06-01', NULL)
) AS s(correo, monto, desde, hasta) ON s.correo = n.correo;
