import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import axios from '../utils/axios';
import GastoModal from '../components/GastoModal';
import IngresoModal from '../components/IngresoModal';
import LoteModal from '../components/LoteModal';
import { formatCurrency, getTodayInputDate } from '../utils/formatters';
import { estadoLimite } from '../utils/presupuesto';
import toast from 'react-hot-toast';

const RegistroContext = createContext();

export const useRegistro = () => useContext(RegistroContext);

// Permite registrar o editar desde cualquier pantalla. `version` cambia al guardar, para que cada una se actualice.
export const RegistroProvider = ({ children }) => {
  const hoy = new Date();
  const [periodo, setPeriodo] = useState({ mes: hoy.getMonth() + 1, anio: hoy.getFullYear() });
  const [abierto, setAbierto] = useState(null); // { tipo: 'gasto' | 'varios' | 'ingreso', registro? }
  const [version, setVersion] = useState(0);
  const [categorias, setCategorias] = useState([]);
  const [metodosPago, setMetodosPago] = useState([]);
  const [sugerencias, setSugerencias] = useState({ sugerencias: [], metodoPagoHabitualId: null });

  const cargarCatalogos = useCallback(async () => {
    try {
      const [categoriasRes, metodosRes] = await Promise.all([axios.get('/categorias'), axios.get('/metodos-pago')]);
      setCategorias(categoriasRes.data.filter((c) => c.tipo === 'gasto'));
      setMetodosPago(metodosRes.data);
    } catch (error) {
      console.error('Error fetching catalogos:', error);
      toast.error('No se pudieron cargar las categorías');
    }
  }, []);

  useEffect(() => { cargarCatalogos(); }, [cargarCatalogos]);

  // Solo agilizan el registro: si fallan, se puede registrar igual.
  useEffect(() => {
    axios.get('/gastos/sugerencias')
      .then((res) => setSugerencias(res.data))
      .catch((error) => console.error('Error fetching sugerencias:', error));
  }, [version]);

  // Avisa cuando un cambio acerca o pasa una categoría de su límite. La primera carga solo sirve de referencia.
  const limitesPrevios = useRef(null);
  useEffect(() => {
    let vigente = true;
    axios.get('/presupuestos', { params: { hoy: getTodayInputDate() } }).then(({ data }) => {
      if (!vigente) return;
      const clave = `${data.anio}-${data.mes}`;
      const previos = limitesPrevios.current?.clave === clave ? limitesPrevios.current.categorias : null;
      limitesPrevios.current = { clave, categorias: data.categorias };
      data.categorias.forEach((c) => {
        const antes = previos?.find((p) => p.id === c.id);
        // Al cambiar el límite no se avisa: la persona ya lo está viendo.
        if (!antes || antes.limite !== c.limite || c.gastado <= antes.gastado) return;
        const estado = estadoLimite(c.gastado, c.limite);
        if (estado === estadoLimite(antes.gastado, antes.limite)) return;
        if (estado === 'pasado') toast(`Te pasaste en ${c.nombre}: ${formatCurrency(c.gastado)} de ${formatCurrency(c.limite)}`, { icon: '🚨', duration: 6000 });
        if (estado === 'cerca') toast(`${c.nombre}: te quedan ${formatCurrency(c.limite - c.gastado)} de ${formatCurrency(c.limite)}`, { icon: '⚠️', duration: 6000 });
      });
    }).catch((error) => console.error('Error fetching presupuestos:', error));
    return () => { vigente = false; };
  }, [version]);

  const abrir = useCallback((tipo, registro = null) => {
    // Si el servidor estaba dormido al entrar, se reintenta aquí.
    if (tipo !== 'ingreso' && categorias.length === 0) cargarCatalogos();
    setAbierto({ tipo, registro });
  }, [categorias.length, cargarCatalogos]);
  const cerrar = useCallback(() => setAbierto(null), []);
  const refrescar = useCallback(() => setVersion((v) => v + 1), []);

  const guardado = ({ mantenerAbierto = false } = {}) => {
    refrescar();
    if (!mantenerAbierto) cerrar();
  };

  const valor = useMemo(
    () => ({ abrir, refrescar, version, categorias, periodo, setPeriodo }),
    [abrir, refrescar, version, categorias, periodo]
  );
  const comunes = { onClose: cerrar, onSave: guardado };
  const registro = abierto?.registro || null;

  return (
    <RegistroContext.Provider value={valor}>
      {children}
      <GastoModal {...comunes} isOpen={abierto?.tipo === 'gasto'} gasto={abierto?.tipo === 'gasto' ? registro : null} categorias={categorias} metodosPago={metodosPago} {...sugerencias} />
      <LoteModal {...comunes} isOpen={abierto?.tipo === 'varios'} categorias={categorias} metodosPago={metodosPago} {...sugerencias} />
      <IngresoModal {...comunes} isOpen={abierto?.tipo === 'ingreso'} ingreso={abierto?.tipo === 'ingreso' ? registro : null} />
    </RegistroContext.Provider>
  );
};
