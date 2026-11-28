-- Datos de demostración (solo para desarrollo y presentación).
-- 12 usuarios: más de una página (10 por página), varias profesiones y nacionalidades,
-- y algunos con historial de sueldo para mostrar la regla "no se sobrescribe".
SET search_path TO abm;
SELECT set_config('app.usuario', 'carga_inicial', false);

WITH nuevos AS (
  INSERT INTO usuario (nombres, apellidos, fecha_nacimiento, profesion_id, nacionalidad_id, telefono, correo)
  SELECT d.nombres, d.apellidos, d.fecha::date,
         (SELECT id FROM profesion WHERE nombre = d.profesion),
         (SELECT id FROM nacionalidad WHERE codigo_iso = d.iso),
         d.telefono, d.correo
  FROM (VALUES
    ('María Fernanda', 'Rojas Suárez',    '1992-04-15', 'Contador/a',                  'BO', '+591 70012345',   'maria.rojas@ejemplo.com'),
    ('Carlos',         'Gutiérrez Paz',   '1988-11-02', 'Ingeniero/a civil',           'BO', '+591 76543210',   'carlos.gutierrez@ejemplo.com'),
    ('Lucía',          'Pereira Costa',   '1995-07-23', 'Diseñador/a gráfico/a',       'BR', '+55 11 98765432', 'lucia.pereira@ejemplo.com'),
    ('Jorge Luis',     'Mamani Quispe',   '1985-02-10', 'Ingeniero/a de sistemas',     'BO', '+591 71234567',   'jorge.mamani@ejemplo.com'),
    ('Ana Sofía',      'Vargas Méndez',   '1998-09-30', 'Abogado/a',                   'BO', '+591 72345678',   'ana.vargas@ejemplo.com'),
    ('Diego',          'Fernández Ruiz',  '1990-12-05', 'Arquitecto/a',                'AR', '+54 11 55551234', 'diego.fernandez@ejemplo.com'),
    ('Valentina',      'Torres Salinas',  '1993-06-18', 'Médico/a',                    'PE', '+51 987654321',   'valentina.torres@ejemplo.com'),
    ('Roberto',        'Choque Mamani',   '1979-03-22', 'Docente',                     'BO', '+591 73456789',   'roberto.choque@ejemplo.com'),
    ('Camila',         'Herrera López',   '2000-01-14', 'Enfermero/a',                 'CL', '+56 9 87654321',  'camila.herrera@ejemplo.com'),
    ('Andrés',         'Molina Castro',   '1987-08-09', 'Administrador/a de empresas', 'CO', '+57 300 1234567', 'andres.molina@ejemplo.com'),
    ('Gabriela',       'Flores Arce',     '1996-10-27', 'Técnico/a',                   'BO', NULL,              'gabriela.flores@ejemplo.com'),
    ('Martín',         'Sánchez Vega',    '1983-05-03', 'Ingeniero/a de sistemas',     'ES', '+34 612 345 678', 'martin.sanchez@ejemplo.com')
  ) AS d(nombres, apellidos, fecha, profesion, iso, telefono, correo)
  RETURNING id, correo
)
INSERT INTO usuario_sueldo (usuario_id, monto, vigente_desde, vigente_hasta)
SELECT n.id, s.monto, s.desde::date, s.hasta::date
FROM nuevos n
JOIN (VALUES
  ('maria.rojas@ejemplo.com',      7800.00,  '2024-01-01', '2025-12-31'),
  ('maria.rojas@ejemplo.com',      8500.00,  '2026-01-01', NULL),
  ('carlos.gutierrez@ejemplo.com', 12000.00, '2025-03-01', NULL),
  ('lucia.pereira@ejemplo.com',    6900.50,  '2026-06-01', NULL),
  ('jorge.mamani@ejemplo.com',     9000.00,  '2023-02-01', '2024-06-30'),
  ('jorge.mamani@ejemplo.com',     11500.00, '2024-07-01', '2025-12-31'),
  ('jorge.mamani@ejemplo.com',     14000.00, '2026-01-01', NULL),
  ('ana.vargas@ejemplo.com',       7200.00,  '2025-09-01', NULL),
  ('diego.fernandez@ejemplo.com',  10500.00, '2024-04-01', NULL),
  ('valentina.torres@ejemplo.com', 15800.00, '2025-01-15', NULL),
  ('roberto.choque@ejemplo.com',   5400.00,  '2022-02-01', '2025-01-31'),
  ('roberto.choque@ejemplo.com',   6100.00,  '2025-02-01', NULL),
  ('camila.herrera@ejemplo.com',   4800.00,  '2026-03-01', NULL),
  ('andres.molina@ejemplo.com',    9800.00,  '2025-06-01', NULL),
  ('gabriela.flores@ejemplo.com',  3600.00,  '2026-02-01', NULL),
  ('martin.sanchez@ejemplo.com',   13200.00, '2024-11-01', NULL)
) AS s(correo, monto, desde, hasta) ON s.correo = n.correo;
