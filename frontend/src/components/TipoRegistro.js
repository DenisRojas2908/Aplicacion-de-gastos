import React from 'react';

const TIPOS = [['gasto', 'Un gasto'], ['varios', 'Varios gastos'], ['ingreso', 'Un ingreso']];

const TipoRegistro = ({ actual, onCambiar }) => (
  <div className="mt-4 grid grid-cols-3 rounded-lg bg-neutral-100 p-1 text-sm">
    {TIPOS.map(([tipo, label]) => (
      <button
        key={tipo}
        type="button"
        aria-pressed={actual === tipo}
        onClick={() => actual !== tipo && onCambiar(tipo)}
        className={`rounded-md px-2 py-1.5 transition-colors ${
          actual === tipo ? 'bg-white font-medium text-neutral-800 shadow-sm' : 'text-neutral-600 hover:text-neutral-800'
        }`}
      >
        {label}
      </button>
    ))}
  </div>
);

export default TipoRegistro;
