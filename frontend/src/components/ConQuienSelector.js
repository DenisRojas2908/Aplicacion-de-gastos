import React from 'react';
import { CON_QUIEN } from '../utils/registro';

const ConQuienSelector = ({ value, onChange }) => (
  <div className="flex gap-2">
    {CON_QUIEN.map((opcion) => {
      const activo = value === opcion.value;
      return (
        <button
          key={opcion.value}
          type="button"
          aria-pressed={activo}
          onClick={() => onChange(activo ? '' : opcion.value)}
          className={`flex-1 px-2 py-2 rounded-lg border text-sm transition-colors ${
            activo
              ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
              : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
          }`}
        >
          {opcion.icono} {opcion.label}
        </button>
      );
    })}
  </div>
);

export default ConQuienSelector;
