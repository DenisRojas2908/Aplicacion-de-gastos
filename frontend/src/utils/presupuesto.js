// Avisa desde el 80 % del límite.
export const estadoLimite = (gastado, limite) => {
  if (!limite) return 'libre';
  if (gastado > limite) return 'pasado';
  return gastado >= limite * 0.8 ? 'cerca' : 'bien';
};

export const COLOR_ESTADO = { bien: '#0B7BA6', cerca: '#d98a00', pasado: '#dc2626' };
