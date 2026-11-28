// Frontend con Vue 3 (Composition API, sin compilación).
// Vue mantiene la pantalla sincronizada con el estado; las reglas viven en la API.
// Las interpolaciones {{ }} escapan el HTML: no hay riesgo de XSS con datos del usuario.
const { createApp, ref, reactive, computed, watch, onMounted } = Vue;

const POR_PAGINA = 10;
const CAMPOS = ['nombres', 'apellidos', 'fecha_nacimiento', 'profesion_id', 'nacionalidad_id', 'telefono', 'correo', 'sueldo'];
const ETIQUETAS = {
  nombres: 'Nombres', apellidos: 'Apellidos', fecha_nacimiento: 'Fecha de nacimiento',
  profesion_id: 'Profesión', nacionalidad_id: 'Nacionalidad', telefono: 'Teléfono', correo: 'Correo',
};

const formatoBs = new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB' });
const bs = (v) => formatoBs.format(Number(v || 0));
const fecha = (f) => (f ? new Date(f.slice(0, 10) + 'T00:00:00').toLocaleDateString('es-BO') : '—');
const fechaHora = (f) => new Date(f).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });

function calcularEdad(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
  const hoy = new Date();
  const nac = new Date(iso + 'T00:00:00');
  let anios = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) anios--;
  return anios >= 0 ? anios : null;
}

// ---------- Acceso a la API ----------
async function api(ruta, opciones = {}) {
  const resp = await fetch('/api' + ruta, { headers: { 'Content-Type': 'application/json' }, ...opciones });
  if (resp.status === 204) return null;
  const cuerpo = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const error = new Error(cuerpo.error || 'Error inesperado');
    error.detalles = cuerpo.detalles || [];
    throw error;
  }
  return cuerpo;
}

createApp({
  setup() {
    // ---------- Estado ----------
    const usuarios = ref([]);
    const total = ref(0);
    const pagina = ref(1);
    const cargando = ref(false);
    const resumen = ref({ activos: 0, bajas: 0, sueldo_promedio: 0, planilla_total: 0, nacionalidades: 0 });
    const catalogos = reactive({ profesiones: [], nacionalidades: [] });
    const filtros = reactive({ q: '', profesion_id: '', nacionalidad_id: '' });

    const dlgForm = ref(null);
    const dlgBaja = ref(null);
    const form = reactive({ abierto: false, id: null, original: null, datos: {} });
    const errores = ref({});
    const guardando = ref(false);
    const pestana = ref('datos');
    const sueldos = ref([]);
    const auditoria = ref([]);
    const baja = reactive({ usuario: null, motivo: '' });
    const aviso = reactive({ texto: '', error: false });

    const paginas = computed(() => Math.max(1, Math.ceil(total.value / POR_PAGINA)));
    const hayFiltros = computed(() => !!(filtros.q || filtros.profesion_id || filtros.nacionalidad_id));
    const edadFormulario = computed(() => calcularEdad(form.datos.fecha_nacimiento));
    const cambiaSueldo = computed(() =>
      !!form.id && form.datos.sueldo !== '' && Number(form.datos.sueldo) !== Number(form.original?.sueldo));

    // ---------- Carga de datos ----------
    async function cargarUsuarios() {
      cargando.value = true;
      const params = new URLSearchParams({ pagina: pagina.value, porPagina: POR_PAGINA });
      for (const [clave, valor] of Object.entries(filtros)) if (valor !== '') params.set(clave, String(valor).trim());
      try {
        const r = await api(`/usuarios?${params}`);
        usuarios.value = r.datos;
        total.value = r.total;
      } catch (e) {
        avisar(e.message, true);
      } finally {
        cargando.value = false;
      }
    }

    async function cargarResumen() {
      resumen.value = await api('/usuarios/resumen');
    }

    const refrescar = () => Promise.all([cargarUsuarios(), cargarResumen()]);

    // Búsqueda con espera (debounce): no se llama a la API en cada tecla.
    let espera;
    watch(() => filtros.q, () => {
      clearTimeout(espera);
      espera = setTimeout(() => { pagina.value = 1; cargarUsuarios(); }, 300);
    });
    watch(() => [filtros.profesion_id, filtros.nacionalidad_id], () => { pagina.value = 1; cargarUsuarios(); });
    watch(pagina, cargarUsuarios);

    function limpiarFiltros() {
      Object.assign(filtros, { q: '', profesion_id: '', nacionalidad_id: '' });
    }

    // ---------- Alta y modificación ----------
    async function abrirFormulario(u = null) {
      errores.value = {};
      pestana.value = 'datos';
      sueldos.value = [];
      auditoria.value = [];
      form.id = u?.id ?? null;
      form.original = u;
      form.datos = Object.fromEntries(CAMPOS.map((c) => [c, u?.[c] ?? '']));
      if (u) form.datos.sueldo = Number(u.sueldo);
      form.abierto = true;
      dlgForm.value.showModal();
      if (u) {
        const [s, a] = await Promise.all([api(`/usuarios/${u.id}/sueldos`), api(`/usuarios/${u.id}/auditoria`)]);
        sueldos.value = s;
        auditoria.value = a;
      }
    }

    async function guardar() {
      errores.value = {};
      guardando.value = true;
      try {
        const cuerpo = JSON.stringify(form.datos);
        if (form.id) {
          await api(`/usuarios/${form.id}`, { method: 'PUT', body: cuerpo });
          avisar(cambiaSueldo.value ? 'Usuario actualizado · nuevo sueldo en el historial' : 'Usuario actualizado');
        } else {
          await api('/usuarios', { method: 'POST', body: cuerpo });
          avisar('Usuario creado');
          pagina.value = 1;
        }
        dlgForm.value.close();
        refrescar();
      } catch (e) {
        const mapa = {};
        for (const { campo, mensaje } of e.detalles) mapa[campo] ??= mensaje; // primer error de cada campo
        if (!e.detalles.length) {
          // 409 por correo en uso: se muestra en su campo; cualquier otro error, arriba de los botones
          if (e.message.includes('correo')) mapa.correo = e.message;
          else mapa._general = e.message;
        }
        errores.value = mapa;
        pestana.value = 'datos';
      } finally {
        guardando.value = false;
      }
    }

    // ---------- Baja ----------
    function pedirBaja(u) {
      baja.usuario = u;
      baja.motivo = '';
      dlgBaja.value.showModal();
    }

    // Desde el panel de edición: se cierra el panel y se pide la confirmación.
    function bajaDesdeFormulario() {
      dlgForm.value.close();
      pedirBaja(form.original);
    }

    async function confirmarBaja() {
      try {
        await api(`/usuarios/${baja.usuario.id}`, { method: 'DELETE', body: JSON.stringify({ motivo: baja.motivo }) });
        dlgBaja.value.close();
        avisar(`${baja.usuario.nombre_completo} fue dado de baja`);
        refrescar();
      } catch (e) {
        avisar(e.message, true);
      }
    }

    // ---------- Auditoría en lenguaje simple ----------
    const nombreCatalogo = (lista, id) => lista.find((x) => x.id === Number(id))?.nombre ?? id;
    function valorLegible(campo, v) {
      if (v === null || v === '') return '—';
      if (campo === 'profesion_id') return nombreCatalogo(catalogos.profesiones, v);
      if (campo === 'nacionalidad_id') return nombreCatalogo(catalogos.nacionalidades, v);
      if (campo === 'fecha_nacimiento') return fecha(v);
      return v;
    }

    const cambios = computed(() => auditoria.value.map((e) => {
      const antes = e.datos_anteriores || {};
      const despues = e.datos_nuevos || {};
      let titulo = 'Cambio';
      let detalles = [];
      if (e.tabla === 'usuario' && e.accion === 'INSERT') {
        titulo = 'Alta del usuario';
      } else if (e.tabla === 'usuario' && antes.activo && !despues.activo) {
        titulo = 'Baja del usuario';
        if (despues.motivo_baja) detalles = [`Motivo: ${despues.motivo_baja}`];
      } else if (e.tabla === 'usuario') {
        titulo = 'Modificación de datos';
        detalles = Object.keys(ETIQUETAS)
          .filter((c) => String(antes[c] ?? '') !== String(despues[c] ?? ''))
          .map((c) => `${ETIQUETAS[c]}: ${valorLegible(c, antes[c])} → ${valorLegible(c, despues[c])}`);
      } else if (e.accion === 'INSERT') {
        titulo = `Sueldo asignado: ${bs(despues.monto)}`;
        detalles = [`Vigente desde ${fecha(despues.vigente_desde)}`];
      } else if (!antes.vigente_hasta && despues.vigente_hasta) {
        titulo = `Sueldo cerrado: ${bs(despues.monto)}`;
        detalles = [`Vigente hasta ${fecha(despues.vigente_hasta)}`];
      } else {
        titulo = `Sueldo corregido: ${bs(antes.monto)} → ${bs(despues.monto)}`;
      }
      return { ...e, titulo, detalles, vacio: titulo === 'Modificación de datos' && !detalles.length };
    }).filter((c) => !c.vacio) // guardar sin cambiar datos personales no aporta nada al historial
      .reverse()); // lo más reciente primero

    // ---------- Utilidades ----------
    let temporizador;
    function avisar(texto, error = false) {
      Object.assign(aviso, { texto, error });
      clearTimeout(temporizador);
      temporizador = setTimeout(() => (aviso.texto = ''), 3500);
    }

    const iniciales = (u) => (u ? (u.nombres[0] + u.apellidos[0]).toUpperCase() : '');

    // Color de avatar estable por usuario (mismo id -> mismo color), en tonos suaves.
    const TONOS = [['#dbeafe', '#1e40af'], ['#dcfce7', '#166534'], ['#ede9fe', '#5b21b6'],
      ['#fef3c7', '#92400e'], ['#fce7f3', '#9d174d'], ['#e0f2fe', '#075985']];
    const colorAvatar = (u) => {
      const [fondo, texto] = TONOS[(u?.id ?? 0) % TONOS.length];
      return { background: fondo, color: texto };
    };

    const isoDe = (u) => catalogos.nacionalidades.find((n) => n.id === u.nacionalidad_id)?.codigo_iso ?? '';

    onMounted(async () => {
      try {
        const [n, p] = await Promise.all([api('/catalogos/nacionalidades'), api('/catalogos/profesiones')]);
        catalogos.nacionalidades = n;
        catalogos.profesiones = p;
        await refrescar();
      } catch (e) {
        avisar(e.message, true);
      }
    });

    return {
      usuarios, total, pagina, paginas, cargando, resumen, catalogos, filtros, hayFiltros, limpiarFiltros,
      dlgForm, dlgBaja, form, errores, guardando, pestana, sueldos, cambios, edadFormulario, cambiaSueldo,
      abrirFormulario, guardar, baja, pedirBaja, bajaDesdeFormulario, confirmarBaja, aviso,
      bs, fecha, fechaHora, iniciales, colorAvatar, isoDe,
    };
  },
}).mount('#app');
