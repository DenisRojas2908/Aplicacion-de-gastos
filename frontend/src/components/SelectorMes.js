import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { getMonthName } from '../utils/formatters';

const indice = ({ mes, anio }) => anio * 12 + mes - 1;
const desdeIndice = (i) => ({ mes: (i % 12) + 1, anio: Math.floor(i / 12) });

// adelante: cuántos meses futuros se pueden elegir.
const SelectorMes = ({ valor, onChange, adelante = 0 }) => {
  const hoy = new Date();
  const ultimo = hoy.getFullYear() * 12 + hoy.getMonth() + adelante;
  const actual = indice(valor);
  const primero = Math.min(actual, 2021 * 12);
  const opciones = Array.from({ length: Math.max(ultimo, actual) - primero + 1 }, (_, k) => Math.max(ultimo, actual) - k);
  const boton = 'p-2 text-neutral-600 hover:text-primary-600 disabled:opacity-30';

  return (
    <div className="flex w-fit items-center rounded-lg border border-neutral-200 bg-white">
      <button type="button" aria-label="Mes anterior" disabled={actual <= primero} onClick={() => onChange(desdeIndice(actual - 1))} className={boton}>
        <ChevronLeftIcon className="w-4 h-4" />
      </button>
      <select aria-label="Mes" value={actual} onChange={(e) => onChange(desdeIndice(Number(e.target.value)))} className="appearance-none bg-transparent py-2 text-center text-sm font-medium text-neutral-800 cursor-pointer focus:outline-none focus:underline">
        {opciones.map((i) => {
          const { mes, anio } = desdeIndice(i);
          return <option key={i} value={i}>{getMonthName(mes).slice(0, 3)} {anio}</option>;
        })}
      </select>
      <button type="button" aria-label="Mes siguiente" disabled={actual >= ultimo} onClick={() => onChange(desdeIndice(actual + 1))} className={boton}>
        <ChevronRightIcon className="w-4 h-4" />
      </button>
    </div>
  );
};

export default SelectorMes;
