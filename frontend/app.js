// Frontend sin framework: estado minimo + fetch a la API REST.
const API = '/api';
const estado = { pagina: 1, porPagina: 10, q: '', total: 0 };

const $ = (sel) => document.querySelector(sel);
const tabla = $('#tabla');
const modal = $('#modal');
const form = $('#formulario');

const moneda = new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' });

// ---------- Acceso a la API ----------
async function api(ruta, opciones = {}) {
  const resp = await fetch(API + ruta, {
    headers: { 'Content-Type': 'application/json' },
    ...opciones,
  });
  if (resp.status === 204) return null;
  const cuerpo = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const error = new Error(cuerpo.error || 'Error inesperado');
    error.detalles = cuerpo.detalles || [];
    throw error;
  }
  return cuerpo;
}

// ---------- Listado ----------
function celda(texto, clase) {
  const td = document.createElement('td');
  td.textContent = texto ?? '—'; // textContent: nunca se interpreta HTML (evita XSS)
  if (clase) td.className = clase;
  return td;
}

function boton(texto, clase, alHacerClic) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${clase}`;
  b.textContent = texto;
  b.addEventListener('click', alHacerClic);
  return b;
}

async function cargarUsuarios() {
  const params = new URLSearchParams({ pagina: estado.pagina, porPagina: estado.porPagina });
  if (estado.q) params.set('q', estado.q);
  try {
    const { datos, total } = await api(`/usuarios?${params}`);
    estado.total = total;
    tabla.replaceChildren(...datos.map(filaUsuario));
    $('#vacio').hidden = datos.length > 0;
    actualizarPaginacion();
  } catch (e) {
    avisar(e.message, true);
  }
}

function filaUsuario(u) {
  const tr = document.createElement('tr');
  tr.append(
    celda(u.nombre_completo),
    celda(u.edad),
    celda(u.profesion),
    celda(u.nacionalidad),
    celda(u.telefono),
    celda(u.correo),
    celda(moneda.format(u.sueldo), 'num'),
  );
  const acciones = document.createElement('td');
  acciones.className = 'acciones-fila';
  acciones.append(
    boton('Editar', 'btn-enlace', () => abrirFormulario(u)),
    boton('Eliminar', 'btn-peligro', () => eliminar(u)),
  );
  tr.append(acciones);
  return tr;
}

function actualizarPaginacion() {
  const paginas = Math.max(1, Math.ceil(estado.total / estado.porPagina));
  $('#pagina').textContent = `Página ${estado.pagina} de ${paginas}`;
  $('#total').textContent = `${estado.total} usuario(s)`;
  $('#anterior').disabled = estado.pagina <= 1;
  $('#siguiente').disabled = estado.pagina >= paginas;
}

// ---------- Formulario (alta y modificacion) ----------
async function cargarCatalogos() {
  const [nacionalidades, profesiones] = await Promise.all([
    api('/catalogos/nacionalidades'), api('/catalogos/profesiones'),
  ]);
  const llenar = (select, lista) =>
    select.replaceChildren(new Option('Seleccione…', ''), ...lista.map((x) => new Option(x.nombre, x.id)));
  llenar(form.elements.nacionalidad_id, nacionalidades);
  llenar(form.elements.profesion_id, profesiones);
}

async function cargarHistorial(id) {
  const fecha = (f) => (f ? new Date(f + 'T00:00:00').toLocaleDateString('es-BO') : 'Vigente');
  const filas = (await api(`/usuarios/${id}/sueldos`)).map((s) => {
    const tr = document.createElement('tr');
    if (!s.vigente_hasta) tr.className = 'vigente';
    tr.append(celda(fecha(s.vigente_desde)), celda(fecha(s.vigente_hasta)), celda(moneda.format(s.monto), 'num'));
    return tr;
  });
  $('#historial-filas').replaceChildren(...filas);
  $('#historial').hidden = false;
}

function limpiarErrores() {
  form.querySelectorAll('[data-error]').forEach((el) => (el.textContent = ''));
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  $('#error-general').textContent = '';
}

function abrirFormulario(usuario = null) {
  form.reset();
  limpiarErrores();
  $('#titulo-form').textContent = usuario ? 'Editar usuario' : 'Nuevo usuario';
  $('#historial').hidden = true;
  if (usuario) {
    for (const campo of ['id', 'nombres', 'apellidos', 'fecha_nacimiento', 'profesion_id', 'nacionalidad_id', 'telefono', 'correo', 'sueldo']) {
      form.elements[campo].value = usuario[campo] ?? '';
    }
    cargarHistorial(usuario.id).catch(() => {});
  }
  modal.showModal();
  form.elements.nombres.focus();
}

function mostrarErrores(error) {
  if (!error.detalles.length) {
    $('#error-general').textContent = error.message;
    return;
  }
  for (const { campo, mensaje } of error.detalles) {
    const destino = form.querySelector(`[data-error="${campo}"]`);
    if (destino) {
      if (destino.textContent) continue; // se muestra el primer error de cada campo
      destino.textContent = mensaje;
      form.elements[campo]?.setAttribute('aria-invalid', 'true');
    } else {
      $('#error-general').textContent = mensaje;
    }
  }
}

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  limpiarErrores();
  const datos = Object.fromEntries(new FormData(form));
  const id = datos.id;
  delete datos.id;
  try {
    if (id) {
      await api(`/usuarios/${id}`, { method: 'PUT', body: JSON.stringify(datos) });
      avisar('Usuario actualizado');
    } else {
      await api('/usuarios', { method: 'POST', body: JSON.stringify(datos) });
      avisar('Usuario creado');
      estado.pagina = 1;
    }
    modal.close();
    cargarUsuarios();
  } catch (e) {
    mostrarErrores(e);
  }
});

// ---------- Baja ----------
async function eliminar(u) {
  const motivo = prompt(`¿Dar de baja a ${u.nombre_completo}?\nMotivo (opcional):`);
  if (motivo === null) return; // Cancelar
  try {
    await api(`/usuarios/${u.id}`, { method: 'DELETE', body: JSON.stringify({ motivo }) });
    avisar('Usuario dado de baja');
    cargarUsuarios();
  } catch (e) {
    avisar(e.message, true);
  }
}

// ---------- Utilidades ----------
let temporizador;
function avisar(mensaje, esError = false) {
  const aviso = $('#aviso');
  aviso.textContent = mensaje;
  aviso.classList.toggle('error-aviso', esError);
  aviso.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (aviso.hidden = true), 3000);
}

let espera;
$('#buscar').addEventListener('input', (e) => {
  clearTimeout(espera); // debounce: no llamar a la API en cada tecla
  espera = setTimeout(() => {
    estado.q = e.target.value.trim();
    estado.pagina = 1;
    cargarUsuarios();
  }, 300);
});

$('#btn-nuevo').addEventListener('click', () => abrirFormulario());
$('#btn-cancelar').addEventListener('click', () => modal.close());
$('#anterior').addEventListener('click', () => { estado.pagina--; cargarUsuarios(); });
$('#siguiente').addEventListener('click', () => { estado.pagina++; cargarUsuarios(); });

cargarCatalogos().then(cargarUsuarios).catch((e) => avisar(e.message, true));
