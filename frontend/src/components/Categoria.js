import React, { useState } from 'react';
import { Barra } from './Graficos';
import { formatCurrency } from '../utils/formatters';
import { estadoLimite } from '../utils/presupuesto';

const AvisoLimite = ({ gastado, limite }) => {
  const estado = estadoLimite(gastado, limite);
  if (estado !== 'cerca' && estado !== 'pasado') return null;
  return (
    <span className={`mt-1 block text-sm ${estado === 'pasado' ? 'font-medium text-danger-600' : 'text-neutral-600'}`}>
      ⚠ {estado === 'pasado' ? `Te pasaste por ${formatCurrency(gastado - limite)}` : `Quedan ${formatCurrency(limite - gastado)}`} de tu límite de {formatCurrency(limite)}
    </span>
  );
};

const Categoria = ({ categoria, total, mayor, limite, nota }) => {
  const [abierta, setAbierta] = useState(false);
  const porcentaje = Math.round((categoria.total / total) * 100);
  return (
    <li>
      <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="block w-full py-2 text-left">
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm text-neutral-800 sm:text-base">
            {categoria.icono} {categoria.nombre}
            <span className="ml-2 hidden text-xs text-neutral-500 sm:inline">{categoria.cantidad} {categoria.cantidad === 1 ? 'gasto' : 'gastos'}</span>
          </span>
          <span className="whitespace-nowrap font-semibold tabular-nums">
            {formatCurrency(categoria.total)} <span className="text-xs font-normal text-neutral-500">{porcentaje || '<1'} %</span>
          </span>
        </span>
        <Barra proporcion={categoria.total / mayor} />
        {nota && <span className="mt-1 block text-sm text-neutral-600">{nota}</span>}
        <AvisoLimite gastado={categoria.total} limite={limite} />
      </button>
      {abierta && (
        <ul className="mb-2 ml-1 border-l-2 border-neutral-200 pl-4">
          {categoria.detalle.map((d) => (
            <li key={d.nombre} className="py-1.5 text-sm">
              <span className="flex justify-between gap-2">
                <span className="min-w-0 truncate text-neutral-700">{d.nombre}{d.cantidad > 1 && <span className="text-neutral-500"> × {d.cantidad}</span>}</span>
                <span className="whitespace-nowrap tabular-nums">{formatCurrency(d.total)}</span>
              </span>
              <Barra proporcion={d.total / categoria.total} fina />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export default Categoria;
