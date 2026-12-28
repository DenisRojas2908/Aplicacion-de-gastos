import React, { useCallback, useEffect, useState } from 'react';
import axios from '../utils/axios';
import BarraLimite from '../components/BarraLimite';
import { Cargando, Nota } from '../components/Encabezado';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, getMonthName, getTodayInputDate } from '../utils/formatters';
import toast from 'react-hot-toast';

const sumar = (filas, campo) => Math.round(filas.reduce((suma, c) => suma + c[campo] * 100, 0)) / 100;

const Presupuesto = () => {
  const { refrescar, version } = useRegistro();
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [limites, setLimites] = useState(null); // { [id]: texto } mientras se edita
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const { data } = await axios.get('/presupuestos', { params: { hoy: getTodayInputDate() } });
      setDatos(data);
      setFallo(false);
    } catch (error) {
      console.error('Error fetching presupuesto:', error);
      setFallo(true);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar, version]);

  if (!datos) return <div className="space-y-4"><h1 className="text-2xl font-bold text-neutral-800">Presupuesto</h1><Cargando fallo={fallo} reintentar={cargar} /></div>;

  const { categorias, diasRestantes } = datos;
  const conLimite = categorias.filter((c) => c.limite).sort((a, b) => b.gastado / b.limite - a.gastado / a.limite);
  const editar = () => setLimites(Object.fromEntries(categorias.map((c) => [c.id, c.limite ? String(c.limite) : ''])));
  const editando = limites !== null || conLimite.length === 0;
  const valores = limites || {};

  const guardar = async (e) => {
    e.preventDefault();
    const cambios = categorias
      .map((c) => ({ categoriaId: c.id, monto: Number(valores[c.id] || 0), antes: c.limite || 0 }))
      .filter((c) => c.monto !== c.antes)
      .map(({ categoriaId, monto }) => ({ categoriaId, monto }));
    if (!cambios.length) return conLimite.length ? setLimites(null) : toast.error('Pon un límite en al menos una categoría');
    if (cambios.some((c) => !(c.monto >= 0))) return toast.error('El límite no puede ser negativo');
    setGuardando(true);
    try {
      const { data } = await axios.put('/presupuestos', { hoy: getTodayInputDate(), limites: cambios });
      setDatos(data);
      setLimites(null);
      refrescar();
      toast.success('Presupuesto guardado');
    } catch (error) {
      console.error('Error saving presupuesto:', error);
      toast.error(error.response?.data?.error || 'No se pudo guardar');
    } finally {
      setGuardando(false);
    }
  };

  const totalLimite = sumar(conLimite, 'limite');
  const totalGastado = sumar(conLimite, 'gastado');
  const resto = totalLimite - totalGastado;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-800">Presupuesto</h1>
        {!editando && <button type="button" onClick={editar} className="btn-outline px-4 py-2 text-sm">Cambiar límites</button>}
      </div>

      {editando ? (
        <form onSubmit={guardar} noValidate className="card">
          <h2 className="font-semibold text-neutral-800">¿Cuánto quieres gastar como máximo?</h2>
          <p className="text-sm text-neutral-600">Por mes. Puedes empezar solo con una o dos categorías; deja en blanco las que no quieras limitar.</p>
          <ul className="mt-3 divide-y divide-neutral-100">
            {categorias.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                <label htmlFor={`limite-${c.id}`} className="min-w-0">
                  <span className="block text-neutral-800">{c.icono} {c.nombre}</span>
                  {c.habitual > 0 && <span className="text-sm text-neutral-500">Sueles gastar {formatCurrency(c.habitual)}</span>}
                </label>
                <input
                  id={`limite-${c.id}`} type="number" min="0" step="0.01" inputMode="decimal" placeholder="Sin límite"
                  value={valores[c.id] ?? ''} onChange={(e) => setLimites({ ...valores, [c.id]: e.target.value })}
                  className="form-input w-32 flex-none px-3 py-2 text-right"
                />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-neutral-500">"Sueles gastar" es tu promedio de los últimos 3 meses.</p>
          <div className="mt-4 flex gap-3">
            {conLimite.length > 0 && <button type="button" onClick={() => setLimites(null)} className="btn-outline flex-1 py-2">Cancelar</button>}
            <button type="submit" disabled={guardando} className="btn-primary flex-1 py-2">{guardando ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </form>
      ) : (
        <>
          <section className="card">
            <p className="text-sm text-neutral-600">{resto >= 0 ? `Te queda para ${getMonthName(datos.mes).toLowerCase()}` : 'Te pasaste por'}</p>
            <p data-testid="resto" className={`text-4xl font-bold tracking-tight tabular-nums ${resto < 0 ? 'text-danger-600' : 'text-neutral-800'}`}>{formatCurrency(Math.abs(resto))}</p>
            <p className="mt-1 text-sm text-neutral-600">Gastaste {formatCurrency(totalGastado)} de {formatCurrency(totalLimite)} en las categorías con límite.</p>
            {resto > 0 && <Nota>{diasRestantes === 1 ? 'Hoy es el último día del mes.' : `Quedan ${diasRestantes} días contando hoy: unos ${formatCurrency(resto / diasRestantes)} por día.`}</Nota>}
          </section>
          <section className="card">
            <ul className="space-y-4">{conLimite.map((c) => <li key={c.id} data-testid="limite"><BarraLimite {...c} /></li>)}</ul>
          </section>
          <p className="text-sm text-neutral-500">Los límites se repiten cada mes hasta que los cambies. Te avisamos al llegar al 80 % y al pasarte.</p>
        </>
      )}
    </div>
  );
};

export default Presupuesto;
