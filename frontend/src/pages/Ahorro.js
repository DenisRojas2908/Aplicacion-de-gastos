import React, { useCallback, useEffect, useState } from 'react';
import { PencilIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import AhorroModal from '../components/AhorroModal';
import { Cargando, Nota } from '../components/Encabezado';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, formatDate, getTodayInputDate } from '../utils/formatters';
import toast from 'react-hot-toast';

const TIPOS = { inicial: 'Ya lo tenía', aporte: 'Aporte', retiro: 'Retiro' };

// Meses para aportar, contando el actual.
const mesesHasta = (fecha) => {
  const indice = (f) => Number(f.slice(0, 4)) * 12 + Number(f.slice(5, 7));
  return indice(fecha) - indice(getTodayInputDate()) + 1;
};

const Consejo = ({ meta }) => {
  if (!meta.objetivo) return null;
  const falta = Math.round((meta.objetivo - meta.ahorrado) * 100) / 100;
  if (falta <= 0) return <Nota>🎉 ¡Meta cumplida!</Nota>;
  if (!meta.fecha_objetivo) return <p className="mt-2 text-sm text-neutral-600">Te faltan {formatCurrency(falta)}.</p>;
  if (meta.fecha_objetivo < getTodayInputDate()) return <Nota>La fecha ya pasó y te faltan {formatCurrency(falta)}. Edita la meta para darle una fecha nueva.</Nota>;
  const meses = mesesHasta(meta.fecha_objetivo);
  return (
    <Nota>
      Te faltan {formatCurrency(falta)} para el {formatDate(meta.fecha_objetivo)}. {meses === 1 ? 'Es este mes.' : <>Aporta unos <b className="font-semibold">{formatCurrency(Math.ceil((falta / meses) * 100) / 100)} al mes</b>, contando este.</>}
    </Nota>
  );
};

const Meta = ({ meta, onAccion, onEliminar, onEliminarMovimiento }) => {
  const [historial, setHistorial] = useState(false);
  const avance = meta.objetivo ? Math.floor((meta.ahorrado / meta.objetivo) * 100) : null;
  return (
    <section className="card" data-testid="meta">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-neutral-800">{meta.nombre}</h2>
          {meta.lugar && <p className="truncate text-sm text-neutral-600">En {meta.lugar}</p>}
        </div>
        <div className="flex">
          <button type="button" aria-label={`Editar ${meta.nombre}`} onClick={() => onAccion('editar', meta)} className="p-2 text-neutral-400 hover:text-primary-600"><PencilIcon className="h-4 w-4" /></button>
          <button type="button" aria-label={`Eliminar ${meta.nombre}`} onClick={() => onEliminar(meta)} className="p-2 text-neutral-400 hover:text-danger-600"><TrashIcon className="h-4 w-4" /></button>
        </div>
      </div>
      <p className="mt-2 flex items-baseline justify-between gap-2">
        <span><b className="text-2xl font-bold tabular-nums text-neutral-800">{formatCurrency(meta.ahorrado)}</b>{meta.objetivo && <span className="text-sm text-neutral-600"> de {formatCurrency(meta.objetivo)}</span>}</span>
        {avance !== null && <span className="text-sm font-medium tabular-nums">{avance} %</span>}
      </p>
      {avance !== null && <span className="mt-2 block h-2.5 rounded-r bg-neutral-100"><span className="block h-full rounded-r bg-[#0B7BA6]" style={{ width: `${Math.min(avance, 100)}%` }} /></span>}
      <Consejo meta={meta} />
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => onAccion('aporte', meta)} className="btn-primary flex-1 py-2">Aportar</button>
        <button type="button" disabled={meta.ahorrado <= 0} onClick={() => onAccion('retiro', meta)} className="btn-outline flex-1 py-2 disabled:opacity-40">Retirar</button>
      </div>
      {meta.movimientos.length > 0 && (
        <button type="button" aria-expanded={historial} onClick={() => setHistorial(!historial)} className="mt-3 text-sm text-primary-700 underline">{historial ? 'Ocultar historial' : `Ver historial (${meta.movimientos.length})`}</button>
      )}
      {historial && (
        <ul className="mt-2 divide-y divide-neutral-100">
          {meta.movimientos.map((m) => (
            <li key={m.id} className="flex items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-neutral-800">{m.descripcion || TIPOS[m.tipo]}</span>
                <span className="text-neutral-500">{m.descripcion && `${TIPOS[m.tipo]} · `}{formatDate(m.fecha)}</span>
              </span>
              <span className="whitespace-nowrap font-medium tabular-nums">{m.tipo === 'retiro' ? '−' : '+'} {formatCurrency(m.monto)}</span>
              <button type="button" aria-label={`Eliminar ${TIPOS[m.tipo].toLowerCase()} de ${formatCurrency(m.monto)}`} onClick={() => onEliminarMovimiento(m)} className="p-2 text-neutral-400 hover:text-danger-600"><TrashIcon className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

const Ahorro = () => {
  const { refrescar, version } = useRegistro();
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [abierto, setAbierto] = useState(null);

  const cargar = useCallback(async () => {
    try {
      setDatos((await axios.get('/ahorro')).data);
      setFallo(false);
    } catch (error) {
      console.error('Error fetching ahorro:', error);
      setFallo(true);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar, version]);

  const eliminar = async (ruta, pregunta) => {
    if (!window.confirm(pregunta)) return;
    try {
      await axios.delete(ruta);
      toast.success('Eliminado');
      refrescar();
    } catch (error) {
      console.error('Error deleting ahorro:', error);
      toast.error(error.response?.data?.error || 'No se pudo eliminar');
    }
  };

  if (!datos) return <div className="space-y-4"><h1 className="text-2xl font-bold text-neutral-800">Ahorro</h1><Cargando fallo={fallo} reintentar={cargar} /></div>;

  const nueva = () => setAbierto({ accion: 'nueva' });
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-800">Ahorro</h1>
        {datos.metas.length > 0 && <button type="button" onClick={nueva} className="btn-outline gap-1 px-4 py-2 text-sm"><PlusIcon className="h-4 w-4" /> Nueva meta</button>}
      </div>
      {datos.metas.length === 0 ? (
        <section className="card py-10 text-center">
          <h2 className="mb-2 text-lg font-medium text-neutral-800">¿Para qué estás ahorrando?</h2>
          <p className="mx-auto mb-5 max-w-md text-neutral-600">Crea una meta, anota lo que vas guardando y verás cuánto te falta y cuánto aportar al mes. No se cuenta como gasto.</p>
          <button type="button" onClick={nueva} className="btn-primary">Crear mi primera meta</button>
        </section>
      ) : (
        <>
          {datos.metas.length > 1 && <p className="text-neutral-600">Tienes ahorrado <b data-testid="ahorro-total" className="font-semibold text-neutral-800">{formatCurrency(datos.total)}</b> en total.</p>}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {datos.metas.map((meta) => (
              <Meta
                key={meta.id}
                meta={meta}
                onAccion={(accion, m) => setAbierto({ accion, meta: m })}
                onEliminar={(m) => eliminar(`/ahorro/metas/${m.id}`, `¿Eliminar "${m.nombre}" y todo su historial?`)}
                onEliminarMovimiento={(m) => eliminar(`/ahorro/movimientos/${m.id}`, `¿Eliminar este movimiento de ${formatCurrency(m.monto)}?`)}
              />
            ))}
          </div>
        </>
      )}
      <AhorroModal abierto={abierto} onClose={() => setAbierto(null)} onSave={() => { setAbierto(null); refrescar(); }} />
    </div>
  );
};

export default Ahorro;
