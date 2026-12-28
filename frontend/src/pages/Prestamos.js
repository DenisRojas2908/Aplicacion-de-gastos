import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUturnLeftIcon, ChevronDownIcon, PencilIcon, PlusIcon, TrashIcon, UsersIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import MovimientoModal from '../components/MovimientoModal';
import { formatCurrency, formatDate, getTodayInputDate } from '../utils/formatters';
import { TIPOS_MOVIMIENTO, haceCuanto } from '../utils/prestamos';
import toast from 'react-hot-toast';

const TarjetaPersona = ({ persona, onMovimiento, onPerdido, onEliminar }) => {
  const [abierta, setAbierta] = useState(false);
  const meDebe = persona.saldo > 0;
  const pendiente = Math.abs(persona.saldo);
  const estado = persona.saldo === 0 ? 'A mano' : `${meDebe ? 'Te debe' : 'Le debes'} ${haceCuanto(persona.desde)}`;

  return (
    <div className="card p-4 sm:p-5" data-testid="persona">
      <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="w-full flex items-center justify-between text-left">
        <span className="min-w-0">
          <span className="block font-medium text-neutral-800 truncate">{persona.nombre}</span>
          <span className="block text-sm text-neutral-500">{estado}</span>
        </span>
        <span className="flex items-center gap-2 pl-3">
          {pendiente > 0 && (
            <span className={`text-lg font-semibold ${meDebe ? 'text-success-600' : 'text-danger-600'}`}>{formatCurrency(pendiente)}</span>
          )}
          <ChevronDownIcon className={`w-4 h-4 text-neutral-400 transition-transform ${abierta ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {pendiente > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => onMovimiento({ tipo: meDebe ? 'me_pago' : 'pague', persona: persona.nombre, pendiente })} className="btn-primary px-4 py-2 text-sm">
            {meDebe ? 'Me pagó' : 'Le pagué'}
          </button>
          <button type="button" onClick={() => onMovimiento({ tipo: meDebe ? 'preste' : 'me_prestaron', persona: persona.nombre })} className="btn-ghost px-4 py-2 text-sm">
            {meDebe ? 'Le presté más' : 'Me prestó más'}
          </button>
          {meDebe && (
            <button type="button" onClick={() => onPerdido(persona)} className="btn-ghost px-4 py-2 text-sm">No me va a pagar</button>
          )}
        </div>
      )}

      {abierta && (
        <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
          {persona.movimientos.map((m) => {
            const { label, signo } = TIPOS_MOVIMIENTO[m.tipo];
            return (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <span className="min-w-0">
                  <span className="block text-neutral-800 truncate">{[label, m.descripcion !== label && m.descripcion].filter(Boolean).join(' · ')}</span>
                  <span className="block text-neutral-500">{formatDate(m.fecha)}</span>
                </span>
                <span className="flex items-center pl-3">
                  <span className={`font-medium whitespace-nowrap ${signo > 0 ? 'text-neutral-800' : 'text-neutral-500'}`}>
                    {signo > 0 ? '+' : '−'} {formatCurrency(m.monto)}
                  </span>
                  {m.tipo !== 'perdonado' && (
                    <button type="button" aria-label="Editar" onClick={() => onMovimiento({ tipo: m.tipo, persona: persona.nombre, movimiento: m })} className="ml-2 p-2 text-neutral-400 hover:text-primary-600">
                      <PencilIcon className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={m.origen_tabla ? 'Devolver' : 'Eliminar'}
                    title={m.origen_tabla ? `Devolver a ${m.origen_tabla === 'gasto' ? 'Gastos' : 'Ingresos'}` : 'Eliminar'}
                    onClick={() => onEliminar(m)}
                    className="p-2 text-neutral-400 hover:text-danger-600"
                  >
                    {m.origen_tabla ? <ArrowUturnLeftIcon className="w-4 h-4" /> : <TrashIcon className="w-4 h-4" />}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const Prestamos = () => {
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [modal, setModal] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await axios.get('/prestamos');
      setDatos(data);
      setFallo(false);
    } catch (error) {
      console.error('Error fetching prestamos:', error);
      setFallo(true);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const ejecutar = async (accion, mensaje) => {
    try {
      await accion();
      toast.success(mensaje);
      cargar();
    } catch (error) {
      console.error('Error en prestamos:', error);
      toast.error(error.response?.data?.error || 'No se pudo completar');
    }
  };

  const darPorPerdido = (persona) => {
    if (window.confirm(`¿Dar por perdidos ${formatCurrency(persona.saldo)} de ${persona.nombre}? Se registrará como gasto de hoy.`)) {
      ejecutar(() => axios.post(`/prestamos/personas/${persona.id}/perdido`, { fecha: getTodayInputDate() }), 'Registrado como gasto');
    }
  };

  const eliminar = (m) => {
    const destino = m.origen_tabla === 'gasto' ? 'Gastos' : 'Ingresos';
    const pregunta = m.origen_tabla
      ? `¿Devolver este registro a ${destino}? Volverá tal como estaba al inicio.`
      : m.tipo === 'perdonado' ? '¿Deshacer? La deuda reaparece y se borra el gasto que se creó.' : '¿Eliminar este movimiento?';
    if (window.confirm(pregunta)) {
      ejecutar(() => axios.delete(`/prestamos/movimientos/${m.id}`), m.origen_tabla ? `Devuelto a ${destino}` : 'Eliminado');
    }
  };

  if (!datos) {
    return (
      <div className="flex items-center justify-center py-12">
        {fallo ? (
          <div className="text-center">
            <p className="mb-4 text-neutral-600">No se pudieron cargar tus préstamos.</p>
            <button type="button" onClick={cargar} className="btn-primary">Reintentar</button>
          </div>
        ) : <LoadingSpinner size="large" />}
      </div>
    );
  }

  const porMonto = (a, b) => Math.abs(b.saldo) - Math.abs(a.saldo);
  const grupos = [
    { titulo: 'Me deben', total: datos.meDeben, color: 'text-success-600', personas: datos.personas.filter((p) => p.saldo > 0).sort(porMonto) },
    { titulo: 'Yo debo', total: datos.debo, color: 'text-danger-600', personas: datos.personas.filter((p) => p.saldo < 0).sort(porMonto) },
  ];
  const aMano = datos.personas.filter((p) => p.saldo === 0);
  const tarjeta = (p) => <TarjetaPersona key={p.id} persona={p} onMovimiento={setModal} onPerdido={darPorPerdido} onEliminar={eliminar} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-800">Préstamos</h1>
          <p className="text-neutral-600 mt-1">No cuentan como gasto ni como ingreso.</p>
        </div>
        <button type="button" onClick={() => setModal({ tipo: 'preste' })} className="btn-primary flex items-center justify-center space-x-2">
          <PlusIcon className="w-5 h-5" />
          <span>Nuevo préstamo</span>
        </button>
      </div>

      {datos.porRevisar > 0 && datos.personas.length > 0 && (
        <Link to="/prestamos/revisar" className="block rounded-xl border border-primary-200 bg-primary-50 p-4 text-primary-800 hover:bg-primary-100 transition-colors">
          <span className="font-medium">
            {datos.porRevisar === 1 ? 'Hay 1 registro que podría ser un préstamo.' : `Hay ${datos.porRevisar} registros que podrían ser préstamos.`}
          </span>{' '}
          Hoy cuentan como gasto o ingreso. <span className="underline">Revisar</span>
        </Link>
      )}

      {datos.personas.length === 0 ? (
        <div className="card text-center py-12">
          <UsersIcon className="w-16 h-16 mx-auto mb-4 text-neutral-300" />
          <h3 className="text-lg font-medium text-neutral-800 mb-2">Aún no hay nadie aquí</h3>
          <p className="mx-auto max-w-md text-neutral-600">
            Cada persona que te deba tendrá su tarjeta, con su saldo y el botón <b className="font-semibold">Me pagó</b>.{' '}
            {datos.porRevisar > 0
              ? 'Tus préstamos anteriores siguen anotados como gastos: revísalos y marca cuáles te deben todavía.'
              : 'Empieza con «Nuevo préstamo».'}
          </p>
          {datos.porRevisar > 0 && <Link to="/prestamos/revisar" className="btn-primary mt-5">Revisar mis préstamos anteriores</Link>}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2 items-start">
          {grupos.map((g) => (
            <section key={g.titulo} aria-label={g.titulo} className="space-y-3">
              <h2 className="flex items-baseline justify-between text-lg font-semibold text-neutral-800">
                {g.titulo} <span className={g.color}>{formatCurrency(g.total)}</span>
              </h2>
              {g.personas.length ? g.personas.map(tarjeta) : <p className="text-sm text-neutral-500">Nada pendiente.</p>}
            </section>
          ))}
        </div>
      )}

      {aMano.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-neutral-600">A mano ({aMano.length})</summary>
          <div className="mt-3 grid gap-3 lg:grid-cols-2 items-start">{aMano.map(tarjeta)}</div>
        </details>
      )}

      <MovimientoModal inicial={modal} personas={datos.personas} onClose={() => setModal(null)} onSave={() => { setModal(null); cargar(); }} />
    </div>
  );
};

export default Prestamos;
