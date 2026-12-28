import React from 'react';
import { Nota } from './Encabezado';
import { GraficoAcumulado, Leyenda } from './Graficos';
import { formatCurrency, getMonthName } from '../utils/formatters';

const NARANJA = '#E4572E';
const AZUL = '#0B7BA6';
const GRIS = '#a59c96';

const Diferencia = ({ total, referencia, texto }) => {
  const diferencia = Math.round((total - referencia) * 100) / 100;
  const porcentaje = referencia > 0 ? Math.round((Math.abs(diferencia) / referencia) * 100) : null;
  if (diferencia === 0) return <li className="text-neutral-600">Igual que {texto}</li>;
  const mas = diferencia > 0;
  return (
    <li className={mas ? 'text-primary-700' : 'text-[#0a5f80]'}>
      <span aria-hidden="true">{mas ? '▲' : '▼'}</span> <b className="font-semibold">{formatCurrency(Math.abs(diferencia))} {mas ? 'más' : 'menos'}</b> que {texto}
      {porcentaje !== null && porcentaje > 0 && ` (${mas ? '+' : '−'}${porcentaje} %)`}
    </li>
  );
};

const Cambios = ({ cambios, referencia }) => {
  const visibles = cambios.slice(0, 7);
  const mayorBaja = Math.max(...visibles.map((c) => -c.diferencia), 0);
  const mayorAlza = Math.max(...visibles.map((c) => c.diferencia), 0);
  const rango = mayorBaja + mayorAlza;
  const cero = (mayorBaja / rango) * 100;

  const neto = cambios.reduce((suma, c) => suma + c.diferencia, 0);
  const [principal] = cambios;
  const peso = principal.diferencia / neto;
  const explica = peso >= 0.5 && peso <= 1;

  return (
    <>
      <ul className="mt-3 space-y-1">
        {visibles.map((c) => (
          <li key={c.nombre} className="grid grid-cols-[7.5rem_1fr_5.5rem] items-center gap-2 text-sm">
            <span className="truncate text-neutral-800">{c.nombre}</span>
            <span className="relative h-7">
              <span className="absolute inset-y-0 w-px bg-neutral-400" style={{ left: `${cero}%` }} />
              <span
                className={`absolute top-2 h-3 ${c.diferencia > 0 ? 'rounded-r' : 'rounded-l'}`}
                style={{
                  width: `${Math.max((Math.abs(c.diferencia) / rango) * 100, 0.8)}%`,
                  background: c.diferencia > 0 ? NARANJA : AZUL,
                  ...(c.diferencia > 0 ? { left: `${cero}%` } : { right: `${100 - cero}%` }),
                }}
              />
            </span>
            <span className="text-right tabular-nums">{c.diferencia > 0 ? '+' : '−'} {Math.abs(c.diferencia).toFixed(2)}</span>
          </li>
        ))}
      </ul>
      <Leyenda items={[{ color: NARANJA, texto: 'Gastaste más' }, { color: AZUL, texto: 'Gastaste menos' }]} />
      {explica && (
        <Nota>
          {principal.nombre} explica el {Math.round(peso * 100)} % de {neto < 0 ? 'la baja' : 'la subida'}: pasó de {formatCurrency(principal.antes)} ({referencia}) a {formatCurrency(principal.ahora)}.
        </Nota>
      )}
    </>
  );
};

// El mes elegido frente al anterior y al promedio.
const Comparacion = ({ datos }) => {
  const { periodo, total, corte, esMesActual, anterior, promedio, cambios } = datos;
  if (!anterior) return null;
  const mes = getMonthName(periodo.mes);
  const mesAnterior = getMonthName(periodo.mes === 1 ? 12 : periodo.mes - 1);
  const alDia = `al ${corte} de ${mesAnterior.toLowerCase()}`;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <section className="card">
        <h2 className="font-semibold text-neutral-800">{mes} frente a {mesAnterior.toLowerCase()}</h2>
        <ul className="mt-2 space-y-0.5 text-sm">
          <Diferencia total={total} referencia={anterior.total} texto={esMesActual ? `lo gastado ${alDia}` : `en ${mesAnterior.toLowerCase()}`} />
          {promedio && <Diferencia total={total} referencia={promedio.total} texto={`tu promedio de ${promedio.meses} meses${esMesActual ? ' a esta fecha' : ''}`} />}
        </ul>
        <Leyenda items={[{ color: NARANJA, texto: mes, linea: true }, { color: GRIS, texto: mesAnterior, linea: true }]} />
        <GraficoAcumulado actual={datos.porDia} anterior={anterior.porDia} nombreActual={mes} nombreAnterior={mesAnterior} />
      </section>
      {cambios.length > 0 && (
        <section className="card">
          <h2 className="font-semibold text-neutral-800">¿Qué cambió?</h2>
          <p className="text-sm text-neutral-600">Frente a {esMesActual ? `lo gastado ${alDia}` : mesAnterior.toLowerCase()}</p>
          <Cambios cambios={cambios} referencia={mesAnterior.toLowerCase()} />
        </section>
      )}
    </div>
  );
};

export default Comparacion;
