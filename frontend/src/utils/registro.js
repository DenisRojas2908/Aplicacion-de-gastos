import { getTodayInputDate } from './formatters';

export const CON_QUIEN = [
  { value: 'pareja', label: 'Pareja', icono: '💝' },
  { value: 'familia', label: 'Familia', icono: '🏠' },
  { value: 'amigos', label: 'Amigos', icono: '🍻' },
];

export const TIPOS_INGRESO = [
  { value: 'fijo', label: 'Fijo' },
  { value: 'extra', label: 'Extra' },
  { value: 'regalo', label: 'Regalo' },
  { value: 'devolucion', label: 'Devolución' },
];

export const getLabel = (opciones, value) => opciones.find((o) => o.value === value)?.label || '';

// "Pasáje " y "pasaje" deben encontrar la misma sugerencia.
const normalizar = (texto) =>
  (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export const buscarSugerencia = (descripcion, sugerencias) => {
  const buscada = normalizar(descripcion);
  return buscada ? sugerencias.find((s) => normalizar(s.descripcion) === buscada) : undefined;
};

// En la carga de varios también sirve la primera palabra: "taxi a casa" se clasifica como "taxi".
// Es seguro porque cada fila se revisa antes de guardar.
const buscarSugerenciaParecida = (descripcion, sugerencias) => {
  const exacta = buscarSugerencia(descripcion, sugerencias);
  if (exacta) return exacta;
  const [primera] = normalizar(descripcion).split(/\s+/);
  if (primera.length < 4) return undefined;
  return sugerencias.find((s) => normalizar(s.descripcion).split(/\s+/)[0] === primera);
};

const aFechaInput = (fecha) =>
  [fecha.getFullYear(), String(fecha.getMonth() + 1).padStart(2, '0'), String(fecha.getDate()).padStart(2, '0')].join('-');

// Devuelve null si la línea no es una fecha: "hoy", "ayer", "26/12" o "26/12/2026".
const leerFecha = (linea) => {
  const texto = linea.toLowerCase().replace(/:$/, '');
  const hoy = new Date();
  if (texto === 'hoy') return aFechaInput(hoy);
  if (texto === 'ayer') return aFechaInput(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1));

  const partes = texto.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (!partes) return null;
  const dia = Number(partes[1]);
  const mes = Number(partes[2]) - 1;
  let fecha = new Date(partes[3] ? Number(partes[3]) : hoy.getFullYear(), mes, dia);
  // Sin año, "28/12" escrito en enero es del año pasado.
  if (!partes[3] && fecha > hoy) fecha = new Date(hoy.getFullYear() - 1, mes, dia);
  return fecha.getDate() === dia && fecha.getMonth() === mes ? aFechaInput(fecha) : null;
};

// Convierte texto libre en gastos por revisar. Una fecha sola en una línea aplica a las siguientes.
export const leerLote = (texto, { sugerencias, metodoPagoId }) => {
  const gastos = [];
  const errores = [];
  let fecha = getTodayInputDate();

  texto.split('\n').map((l) => l.trim()).filter(Boolean).forEach((linea) => {
    const nuevaFecha = leerFecha(linea);
    if (nuevaFecha) {
      fecha = nuevaFecha;
      return;
    }
    const partes = linea.match(/^(.*?\S)\s+(?:s\/\.?\s*)?(\d+(?:[.,]\d{1,2})?)$/i);
    const monto = partes ? Number(partes[2].replace(',', '.')) : 0;
    if (!partes || monto <= 0) {
      errores.push(linea);
      return;
    }
    const sugerencia = buscarSugerenciaParecida(partes[1], sugerencias);
    gastos.push({
      descripcion: partes[1],
      monto,
      fecha,
      categoriaId: sugerencia?.categoria_id || '',
      subcategoriaId: sugerencia?.subcategoria_id || '',
      conQuien: sugerencia?.con_quien || '',
      metodoPagoId: metodoPagoId || '',
    });
  });

  return { gastos, errores };
};
