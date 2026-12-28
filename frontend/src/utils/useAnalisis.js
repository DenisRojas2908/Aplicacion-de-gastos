import { useCallback, useEffect, useState } from 'react';
import axios from './axios';
import { getTodayInputDate } from './formatters';
import { useRegistro } from '../contexts/RegistroContext';

export const useAnalisis = () => {
  const { periodo, version } = useRegistro();
  const { mes, anio } = periodo;
  const [estado, setEstado] = useState({ datos: null, fallo: false });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    axios.get('/dashboard/analisis', { params: { mes, anio, hoy: getTodayInputDate() } })
      // Se guarda el periodo junto a los datos: así nunca se rotula un mes con cifras de otro.
      .then(({ data }) => vigente && setEstado({ datos: { ...data, periodo: { mes, anio } }, fallo: false }))
      .catch((error) => {
        console.error('Error fetching analisis:', error);
        if (vigente) setEstado({ datos: null, fallo: true });
      });
    return () => { vigente = false; };
  }, [mes, anio, version, intento]);

  const reintentar = useCallback(() => {
    setEstado({ datos: null, fallo: false });
    setIntento((n) => n + 1);
  }, []);
  return { ...estado, reintentar };
};
