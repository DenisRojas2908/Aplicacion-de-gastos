import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BanknotesIcon, MagnifyingGlassIcon, PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import { Cargando, Encabezado } from '../components/Encabezado';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, formatDate, toInputDate } from '../utils/formatters';
import { CON_QUIEN, TIPOS_INGRESO, getLabel } from '../utils/registro';
import toast from 'react-hot-toast';

const sinTildes = (texto) => (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sumar = (filas) => filas.reduce((suma, m) => suma + Math.round(Number(m.monto) * 100), 0) / 100;

const detalleDe = (m) => (m.tipoMovimiento === 'gasto'
  ? [m.categoria_nombre, m.subcategoria_nombre, m.con_quien && `Con ${getLabel(CON_QUIEN, m.con_quien).toLowerCase()}`, m.metodo_pago_nombre]
  : [getLabel(TIPOS_INGRESO, m.tipo) || 'Ingreso']).filter(Boolean).join(' · ');

const TITULOS = { gasto: 'Gastos', ingreso: 'Ingresos' };

const BotonesRegistrar = ({ tipo }) => {
  const { abrir } = useRegistro();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => abrir(tipo)} className="btn-primary flex-1 gap-1.5 whitespace-nowrap px-5 sm:flex-none">
        <PlusIcon className="h-5 w-5" /> {tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso'}
      </button>
      {tipo === 'gasto' && <button type="button" onClick={() => abrir('varios')} className="btn-outline flex-1 whitespace-nowrap px-5 sm:flex-none">Registrar varios</button>}
    </div>
  );
};

const VACIO = { gasto: 'No hay gastos este mes.', ingreso: 'No hay ingresos este mes.' };

// soloTipo: 'gasto' o 'ingreso'. Sin él, muestra todo junto y no se registra desde aquí.
const Movimientos = ({ soloTipo }) => {
  const { abrir, refrescar, version, periodo, categorias } = useRegistro();
  const { mes, anio } = periodo;
  const [estado, setEstado] = useState({ movimientos: null, fallo: false });
  const [categoriaId, setCategoriaId] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const cargar = useCallback(async (sigueVigente = () => true) => {
    try {
      const pedir = (tipo) => (soloTipo && soloTipo !== tipo ? { data: [] } : axios.get(`/${tipo}s`, { params: { mes, anio } }));
      const [gastos, ingresos] = await Promise.all([pedir('gasto'), pedir('ingreso')]);
      if (!sigueVigente()) return;
      setEstado({
        fallo: false,
        movimientos: [
          ...gastos.data.map((g) => ({ ...g, tipoMovimiento: 'gasto' })),
          ...ingresos.data.map((i) => ({ ...i, tipoMovimiento: 'ingreso' })),
        ].sort((a, b) => toInputDate(b.fecha).localeCompare(toInputDate(a.fecha)) || String(b.created_at).localeCompare(String(a.created_at))),
      });
    } catch (error) {
      console.error('Error fetching movimientos:', error);
      if (sigueVigente()) setEstado({ movimientos: null, fallo: true });
    }
  }, [mes, anio, soloTipo]);

  useEffect(() => {
    let vigente = true;
    cargar(() => vigente);
    return () => { vigente = false; };
  }, [cargar, version]);

  const eliminar = async (m) => {
    if (!window.confirm(`¿Eliminar "${m.descripcion}" de ${formatCurrency(m.monto)}?`)) return;
    try {
      await axios.delete(`/${m.tipoMovimiento}s/${m.id}`);
      toast.success('Eliminado');
      refrescar();
    } catch (error) {
      console.error('Error deleting movimiento:', error);
      toast.error('No se pudo eliminar');
    }
  };

  const visibles = useMemo(() => {
    const buscado = sinTildes(busqueda.trim());
    return (estado.movimientos || []).filter((m) =>
      (!categoriaId || m.categoria_id === Number(categoriaId))
      && (!buscado || sinTildes(`${m.descripcion} ${detalleDe(m)}`).includes(buscado)));
  }, [estado.movimientos, categoriaId, busqueda]);

  const gastos = visibles.filter((m) => m.tipoMovimiento === 'gasto');
  const ingresos = visibles.filter((m) => m.tipoMovimiento === 'ingreso');
  const porDia = visibles.reduce((dias, m) => {
    const fecha = toInputDate(m.fecha);
    const ultimo = dias[dias.length - 1];
    if (ultimo?.fecha === fecha) ultimo.items.push(m);
    else dias.push({ fecha, items: [m] });
    return dias;
  }, []);

  return (
    <div className="space-y-4">
      <Encabezado titulo={TITULOS[soloTipo] || 'Movimientos'} adelante={12} />
      {soloTipo && <BotonesRegistrar tipo={soloTipo} />}

      <div className="flex flex-wrap gap-2">
        {soloTipo === 'gasto' && <select aria-label="Categoría" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm sm:flex-none">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.icono} {c.nombre}</option>)}
        </select>}
        <label className="relative w-full sm:w-auto sm:flex-1">
          <MagnifyingGlassIcon className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
          <input type="search" aria-label="Buscar" placeholder="Buscar en el mes" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-sm" />
        </label>
      </div>

      {!estado.movimientos ? <Cargando fallo={estado.fallo} reintentar={() => cargar()} /> : (
        <>
          <p className="text-sm text-neutral-600">
            {soloTipo !== 'ingreso' && <>{soloTipo ? 'Total' : 'Gastos'} <b data-testid="total-gastos" className="font-semibold text-neutral-800">{formatCurrency(sumar(gastos))}</b></>}
            {!soloTipo && ' · '}
            {soloTipo !== 'gasto' && <>{soloTipo ? 'Total' : 'Ingresos'} <b data-testid="total-ingresos" className="font-semibold text-success-700">{formatCurrency(sumar(ingresos))}</b></>}
          </p>

          {visibles.length === 0 && (
            <div className="card py-10 text-center">
              <p className="text-neutral-600">{estado.movimientos.length ? 'Nada coincide con tu búsqueda.' : VACIO[soloTipo] || 'No hay movimientos este mes.'}</p>
            </div>
          )}

          {porDia.map(({ fecha, items }) => {
            const gastado = sumar(items.filter((m) => m.tipoMovimiento === 'gasto'));
            return (
              <section key={fecha} aria-label={formatDate(fecha)}>
                <h2 className="mb-1.5 flex justify-between text-sm text-neutral-600">
                  <span className="font-medium first-letter:uppercase">{formatDate(fecha, { weekday: 'long', year: undefined })}</span>
                  {gastado > 0 && <span className="tabular-nums">{formatCurrency(gastado)}</span>}
                </h2>
                <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
                  {items.map((m) => (
                    <li key={`${m.tipoMovimiento}-${m.id}`} data-testid="movimiento" className="flex items-center gap-3 py-2.5 pl-4 pr-2">
                      <span className="w-6 text-center text-lg" aria-hidden="true">
                        {m.tipoMovimiento === 'gasto' ? m.categoria_icono : <BanknotesIcon className="inline h-5 w-5 text-success-700" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-neutral-800">{m.descripcion}</span>
                        <span className="block truncate text-sm text-neutral-500">{detalleDe(m)}</span>
                      </span>
                      <span className={`whitespace-nowrap font-semibold tabular-nums ${m.tipoMovimiento === 'ingreso' ? 'text-success-700' : 'text-neutral-800'}`}>
                        {m.tipoMovimiento === 'ingreso' && '+ '}{formatCurrency(m.monto)}
                      </span>
                      <span className="flex">
                        <button type="button" aria-label={`Editar ${m.descripcion}`} onClick={() => abrir(m.tipoMovimiento, m)} className="p-2 text-neutral-400 hover:text-primary-600"><PencilIcon className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Eliminar ${m.descripcion}`} onClick={() => eliminar(m)} className="p-2 text-neutral-400 hover:text-danger-600"><TrashIcon className="h-4 w-4" /></button>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </>
      )}
    </div>
  );
};

export default Movimientos;
