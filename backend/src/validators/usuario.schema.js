// Validacion de entrada con Zod: si los datos no cumplen, nunca llegan al servicio.
const { z } = require('zod');

function edad(fechaISO) {
  const hoy = new Date();
  const nac = new Date(fechaISO + 'T00:00:00');
  let anios = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) anios--;
  return anios;
}

const usuarioSchema = z.object({
  nombres: z.string({ required_error: 'Los nombres son obligatorios' })
    .trim().min(1, 'Los nombres son obligatorios').min(2, 'Mínimo 2 caracteres').max(60),
  apellidos: z.string({ required_error: 'Los apellidos son obligatorios' })
    .trim().min(1, 'Los apellidos son obligatorios').min(2, 'Mínimo 2 caracteres').max(60),
  fecha_nacimiento: z.string({ required_error: 'La fecha de nacimiento es obligatoria' })
    .superRefine((f, ctx) => {
      const error = (message) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      if (!f) return error('La fecha de nacimiento es obligatoria');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || Number.isNaN(Date.parse(f))) return error('Fecha inválida (AAAA-MM-DD)');
      if (edad(f) < 18) return error('Debe ser mayor de 18 años');
      if (edad(f) > 100) return error('Fecha no realista');
    }),
  profesion_id: z.coerce.number({ invalid_type_error: 'Seleccione una profesión' })
    .int().positive('Seleccione una profesión'),
  nacionalidad_id: z.coerce.number({ invalid_type_error: 'Seleccione una nacionalidad' })
    .int().positive('Seleccione una nacionalidad'),
  telefono: z.string().trim()
    .regex(/^\+?[0-9 -]{7,20}$/, 'Teléfono inválido (solo números, espacios, guiones y +)')
    .optional().nullable().or(z.literal('')).transform((v) => (v ? v : null)),
  correo: z.string({ required_error: 'El correo es obligatorio' })
    .trim().toLowerCase().min(1, 'El correo es obligatorio').email('Correo inválido').max(150),
  sueldo: z.preprocess(
    (v) => (v === '' || v === null ? undefined : Number(v)),
    z.number({ required_error: 'El sueldo es obligatorio', invalid_type_error: 'El sueldo debe ser numérico' })
      .finite('El sueldo debe ser numérico')
      .nonnegative('El sueldo no puede ser negativo')
      .max(9999999999.99)
      .multipleOf(0.01, 'Máximo 2 decimales')
  ),
});

const idSchema = z.coerce.number().int().positive();

const bajaSchema = z.object({
  motivo: z.string().trim().max(200).optional().nullable().transform((v) => v || null),
}).default({});

const listadoSchema = z.object({
  q: z.string().trim().max(100).optional().transform((v) => v || null),
  profesion_id: z.coerce.number().int().positive().optional().catch(undefined),
  nacionalidad_id: z.coerce.number().int().positive().optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = { usuarioSchema, idSchema, listadoSchema, bajaSchema };
