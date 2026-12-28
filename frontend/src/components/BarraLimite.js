import React from 'react';
import { formatCurrency } from '../utils/formatters';
import { COLOR_ESTADO, estadoLimite } from '../utils/presupuesto';

const BarraLimite = ({ nombre, icono, gastado, limite }) => {
  const estado = estadoLimite(gastado, limite);
  const resto = Math.round((limite - gastado) * 100) / 100;
  return (
    <div>
      <p className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-sm text-neutral-800 sm:text-base">{icono} {nombre}</span>
        <span className="whitespace-nowrap text-sm tabular-nums"><b className="font-semibold">{formatCurrency(gastado)}</b> <span className="text-neutral-500">de {formatCurrency(limite)}</span></span>
      </p>
      <span className="mt-1.5 block h-2.5 rounded-r bg-neutral-100">
        <span className="block h-full rounded-r" style={{ width: `${Math.min((gastado / limite) * 100, 100)}%`, background: COLOR_ESTADO[estado] }} />
      </span>
      <p className={`mt-1 text-sm ${estado === 'pasado' ? 'font-medium text-danger-600' : 'text-neutral-600'}`}>
        {estado === 'pasado' && `⚠ Te pasaste por ${formatCurrency(-resto)}`}
        {estado === 'cerca' && (resto === 0 ? '⚠ Llegaste al límite' : `⚠ Cerca del límite: quedan ${formatCurrency(resto)}`)}
        {estado === 'bien' && `Quedan ${formatCurrency(resto)}`}
      </p>
    </div>
  );
};

export default BarraLimite;
