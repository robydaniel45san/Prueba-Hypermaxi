-- Datos de catálogo (necesarios en todos los ambientes).
SET search_path TO abm;

INSERT INTO nacionalidad (nombre, codigo_iso) VALUES
  ('Argentina', 'AR'), ('Boliviana', 'BO'), ('Brasileña', 'BR'), ('Chilena', 'CL'),
  ('Colombiana', 'CO'), ('Española', 'ES'), ('Paraguaya', 'PY'), ('Peruana', 'PE'),
  ('Uruguaya', 'UY'), ('Venezolana', 'VE')
ON CONFLICT DO NOTHING;

INSERT INTO profesion (nombre) VALUES
  ('Abogado/a'), ('Administrador/a de empresas'), ('Arquitecto/a'), ('Contador/a'),
  ('Diseñador/a gráfico/a'), ('Docente'), ('Enfermero/a'), ('Ingeniero/a civil'),
  ('Ingeniero/a de sistemas'), ('Médico/a'), ('Técnico/a'), ('Otra')
ON CONFLICT DO NOTHING;
