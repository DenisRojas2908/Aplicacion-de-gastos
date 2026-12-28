import React from 'react';
import LoadingSpinner from './LoadingSpinner';
import SelectorMes from './SelectorMes';
import { useRegistro } from '../contexts/RegistroContext';

export const Encabezado = ({ titulo, adelante }) => {
  const { periodo, setPeriodo } = useRegistro();
  return (
    <div className="flex items-center justify-between gap-3">
      <h1 className="text-2xl font-bold text-neutral-800">{titulo}</h1>
      <SelectorMes valor={periodo} onChange={setPeriodo} adelante={adelante} />
    </div>
  );
};

export const Cargando = ({ fallo, reintentar }) => (
  <div className="flex justify-center py-16">
    {fallo ? (
      <div className="text-center">
        <p className="mb-4 text-neutral-600">No se pudieron cargar los datos.</p>
        <button type="button" onClick={reintentar} className="btn-primary">Reintentar</button>
      </div>
    ) : <LoadingSpinner size="large" />}
  </div>
);

export const Nota = ({ children }) => (
  <p className="mt-3 rounded-lg bg-primary-50 px-3 py-2.5 text-sm text-primary-900">{children}</p>
);
