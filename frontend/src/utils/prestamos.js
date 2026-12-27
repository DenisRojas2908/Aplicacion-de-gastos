import { getTodayInputDate } from './formatters';

export const TIPOS_MOVIMIENTO = {
  preste: { label: 'Le presté', signo: 1 },
  me_pago: { label: 'Me pagó', signo: -1 },
  me_prestaron: { label: 'Me prestó', signo: -1 },
  pague: { label: 'Le pagué', signo: 1 },
  perdonado: { label: 'No me pagó', signo: -1 },
};

export const haceCuanto = (fecha) => {
  const dias = Math.round((Date.parse(getTodayInputDate()) - Date.parse(fecha)) / 86400000);
  if (dias <= 0) return 'desde hoy';
  if (dias === 1) return 'desde ayer';
  if (dias < 60) return `desde hace ${dias} días`;
  return `desde hace ${Math.floor(dias / 30)} meses`;
};

const palabras = (texto) =>
  (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9ñ]+/).filter(Boolean);

// "Linea peña" → "Peña"; "jozabet" → "Joza".
export const reconocerPersona = (descripcion, nombres) => {
  const enTexto = palabras(descripcion);
  return nombres.find((nombre) => {
    const [clave] = palabras(nombre);
    return clave && enTexto.some((p) => p === clave || (clave.length >= 4 && p.startsWith(clave)));
  }) || '';
};
