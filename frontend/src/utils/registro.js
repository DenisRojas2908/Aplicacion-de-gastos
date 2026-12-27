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

// Al registrar varios también sirve la primera palabra: "taxi a casa" se clasifica como "taxi".
// Es seguro porque la categoría queda a la vista en cada fila antes de guardar.
export const buscarSugerenciaParecida = (descripcion, sugerencias) => {
  const exacta = buscarSugerencia(descripcion, sugerencias);
  if (exacta) return exacta;
  const [primera] = normalizar(descripcion).split(/\s+/);
  if (primera.length < 4) return undefined;
  return sugerencias.find((s) => normalizar(s.descripcion).split(/\s+/)[0] === primera);
};
