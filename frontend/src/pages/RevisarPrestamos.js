import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from '../utils/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatCurrency, formatDate } from '../utils/formatters';
import { reconocerPersona } from '../utils/prestamos';
import toast from 'react-hot-toast';

const OPCIONES = {
  gasto: { pendiente: 'Aún me lo deben', saldado: 'Ya está saldado', normal: 'Fue un gasto' },
  ingreso: { pendiente: 'Aún lo debo', saldado: 'Ya está saldado', normal: 'Fue un ingreso' },
};
// En préstamos a terceros se entiende mejor "Ya me pagó"; en deudas propias no aplica.
const opcionesDe = (r) => (r.grupo === 'Préstamos a terceros' ? { ...OPCIONES.gasto, saldado: 'Ya me pagó' } : OPCIONES[r.origen]);
const claveDe = (r) => `${r.origen}-${r.id}`;

const RevisarPrestamos = () => {
  const [datos, setDatos] = useState(null);
  const [conocidos, setConocidos] = useState([]);
  const [decisiones, setDecisiones] = useState({});
  const [personas, setPersonas] = useState({});
  const [marcarFaltantes, setMarcarFaltantes] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [loading, setLoading] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [revision, resumen] = await Promise.all([axios.get('/prestamos/revision'), axios.get('/prestamos')]);
      setDatos(revision.data);
      setConocidos(resumen.data.personas.map((p) => p.nombre));
      setFallo(false);
    } catch (error) {
      console.error('Error fetching revision:', error);
      setFallo(true);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  if (!datos) {
    return (
      <div className="flex items-center justify-center py-12">
        {fallo ? <button type="button" onClick={cargar} className="btn-primary">Reintentar</button> : <LoadingSpinner size="large" />}
      </div>
    );
  }

  // Lo escrito en una fila sirve para reconocer a la misma persona en las demás.
  const nombres = [...new Set([...conocidos, ...Object.values(personas).map((n) => n.trim()).filter((n) => n.length >= 3)])];
  const personaDe = (r) => personas[claveDe(r)] ?? reconocerPersona(r.descripcion, nombres);

  const elegidos = datos.pendientes.filter((r) => decisiones[claveDe(r)]);
  const sinPersona = elegidos.filter((r) => decisiones[claveDe(r)] === 'pendiente' && !personaDe(r).trim());
  const salen = (origen) => elegidos
    .filter((r) => r.origen === origen && decisiones[claveDe(r)] !== 'normal')
    .reduce((suma, r) => suma + Number(r.monto), 0);

  const gastosPrimero = [...datos.pendientes].sort((a, b) => a.origen.localeCompare(b.origen));
  const grupos = gastosPrimero.reduce((acc, r) => ({ ...acc, [r.grupo]: [...(acc[r.grupo] || []), r] }), {});

  const marcarResto = (registros, decision) =>
    setDecisiones((prev) => ({
      ...prev,
      ...Object.fromEntries(registros.map((r) => [claveDe(r), prev[claveDe(r)] || decision])),
    }));

  const guardar = async () => {
    if (sinPersona.length > 0) {
      setMarcarFaltantes(true);
      return;
    }
    setLoading(true);
    try {
      const { data } = await axios.post('/prestamos/revision', {
        items: elegidos.slice(0, 200).map((r) => {
          const decision = decisiones[claveDe(r)];
          return { origen: r.origen, id: r.id, decision, ...(decision === 'pendiente' && { persona: personaDe(r).trim() }) };
        }),
      });
      toast.success(data.guardados === 1 ? '1 registro revisado' : `${data.guardados} registros revisados`);
      setDecisiones({});
      setPersonas({});
      setMarcarFaltantes(false);
      await cargar();
    } catch (error) {
      console.error('Error saving revision:', error);
      toast.error(error.response?.data?.error || 'No se pudo guardar. No se cambió nada.');
    } finally {
      setLoading(false);
    }
  };

  const deshacer = async (r) => {
    try {
      if (r.movimiento_id) await axios.delete(`/prestamos/movimientos/${r.movimiento_id}`);
      else await axios.post('/prestamos/revision/deshacer', { origen: r.origen, id: r.id });
      toast.success('Volvió a la lista');
      cargar();
    } catch (error) {
      console.error('Error undoing revision:', error);
      toast.error(error.response?.data?.error || 'No se pudo deshacer');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <Link to="/prestamos" className="text-sm text-primary-600 hover:underline">← Préstamos</Link>
        <h1 className="mt-1 text-2xl font-bold text-neutral-800">Revisar registros antiguos</h1>
        <p className="mt-1 text-neutral-600">
          Marca qué fue cada uno. Lo que te deben o ya te pagaron deja de contar como gasto o ingreso. Puedes guardar por partes y deshacer cuando quieras.
        </p>
      </div>

      {datos.pendientes.length === 0 && <div className="card text-center text-neutral-600">No queda nada por revisar. 🎉</div>}

      {Object.entries(grupos).map(([grupo, registros]) => (
        <section key={grupo} aria-label={grupo} className="card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-neutral-800">{grupo} ({registros.length})</h2>
            <span className="text-sm text-neutral-600">
              Marcar el resto:{' '}
              <button type="button" onClick={() => marcarResto(registros, 'saldado')} className="text-primary-600 underline">
                {opcionesDe(registros[0]).saldado.toLowerCase()}
              </button>
              {' · '}
              <button type="button" onClick={() => marcarResto(registros, 'normal')} className="text-primary-600 underline">
                {registros[0].origen === 'gasto' ? 'fue un gasto' : 'fue un ingreso'}
              </button>
            </span>
          </div>
          <ul className="mt-3 divide-y divide-neutral-100">
            {registros.map((r) => {
              const clave = claveDe(r);
              const decision = decisiones[clave];
              return (
                <li key={clave} data-testid="por-revisar" className="py-3 flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
                  <div className="flex-1 min-w-0 flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-medium text-neutral-800 truncate">{r.descripcion}</span>
                      <span className="block text-sm text-neutral-500">{formatDate(r.fecha)}</span>
                    </span>
                    <span className="font-semibold text-neutral-800 whitespace-nowrap">{formatCurrency(r.monto)}</span>
                  </div>
                  <div className="md:w-[26rem]">
                    <div className="grid grid-cols-3 gap-1">
                      {Object.entries(opcionesDe(r)).map(([valor, label]) => (
                        <button
                          key={valor}
                          type="button"
                          aria-pressed={decision === valor}
                          onClick={() => setDecisiones((prev) => ({ ...prev, [clave]: prev[clave] === valor ? undefined : valor }))}
                          className={`rounded-lg border px-2 py-2 text-xs sm:text-sm transition-colors ${
                            decision === valor
                              ? 'border-primary-500 bg-primary-50 text-primary-700 font-medium'
                              : 'border-neutral-300 text-neutral-600 hover:bg-neutral-50'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    {decision === 'pendiente' && (
                      <input
                        aria-label="Persona"
                        value={personaDe(r)}
                        onChange={(e) => setPersonas((prev) => ({ ...prev, [clave]: e.target.value }))}
                        maxLength={60}
                        placeholder={r.origen === 'gasto' ? '¿Quién te debe?' : '¿A quién le debes?'}
                        className={`form-input mt-2 py-2 text-sm ${marcarFaltantes && !personaDe(r).trim() ? '!border-danger-500 !bg-danger-50' : ''}`}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {elegidos.length > 0 && (
        <div className="sticky bottom-24 lg:bottom-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-neutral-600">
            {marcarFaltantes && sinPersona.length > 0
              ? <span role="alert" className="text-danger-600">Falta la persona en {sinPersona.length === 1 ? '1 registro' : `${sinPersona.length} registros`}.</span>
              : <>Dejarán de contar: <b>{formatCurrency(salen('gasto'))}</b> en gastos y <b>{formatCurrency(salen('ingreso'))}</b> en ingresos.</>}
          </p>
          <button type="button" onClick={guardar} disabled={loading} className="btn-primary py-2 whitespace-nowrap">
            {loading ? 'Guardando…' : `Guardar (${elegidos.length})`}
          </button>
        </div>
      )}

      {datos.revisados.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-neutral-600">Ya revisados ({datos.revisados.length})</summary>
          <ul className="card mt-3 p-4 divide-y divide-neutral-100">
            {datos.revisados.map((r) => (
              <li key={`${r.origen}-${r.movimiento_id ? `m${r.movimiento_id}` : r.id}`} className="py-2 flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="block text-neutral-800 truncate">{r.descripcion} · {formatCurrency(r.monto)}</span>
                  <span className="block text-neutral-500">{[formatDate(r.fecha), OPCIONES[r.origen][r.decision], r.persona].filter(Boolean).join(' • ')}</span>
                </span>
                <button type="button" onClick={() => deshacer(r)} className="text-primary-600 underline">Deshacer</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};

export default RevisarPrestamos;
