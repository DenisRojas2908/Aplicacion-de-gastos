import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from '../utils/axios';
import { Cargando, Encabezado, Nota } from '../components/Encabezado';
import { Barra, GraficoAcumulado, Leyenda } from '../components/Graficos';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, formatDate, getMonthName, getTodayInputDate } from '../utils/formatters';
import { useAnalisis } from '../utils/useAnalisis';

const NARANJA = '#E4572E';
const AZUL = '#0B7BA6';
const GRIS = '#a59c96';
const enSoles = (n) => Math.round(n * 100) / 100;

const Comparacion = ({ total, referencia, texto }) => {
  const diferencia = enSoles(total - referencia);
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

const Categoria = ({ categoria, total, mayor }) => {
  const [abierta, setAbierta] = useState(false);
  const porcentaje = Math.round((categoria.total / total) * 100);
  return (
    <li>
      <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="block w-full py-2 text-left">
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm text-neutral-800 sm:text-base">
            {categoria.icono} {categoria.nombre}
            <span className="ml-2 hidden text-xs text-neutral-500 sm:inline">{categoria.cantidad} {categoria.cantidad === 1 ? 'gasto' : 'gastos'}</span>
          </span>
          <span className="whitespace-nowrap font-semibold tabular-nums">
            {formatCurrency(categoria.total)} <span className="text-xs font-normal text-neutral-500">{porcentaje || '<1'} %</span>
          </span>
        </span>
        <Barra proporcion={categoria.total / mayor} />
      </button>
      {abierta && (
        <ul className="mb-2 ml-1 border-l-2 border-neutral-200 pl-4">
          {categoria.detalle.map((d) => (
            <li key={d.nombre} className="py-1.5 text-sm">
              <span className="flex justify-between gap-2">
                <span className="min-w-0 truncate text-neutral-700">{d.nombre}{d.cantidad > 1 && <span className="text-neutral-500"> × {d.cantidad}</span>}</span>
                <span className="whitespace-nowrap tabular-nums">{formatCurrency(d.total)}</span>
              </span>
              <Barra proporcion={d.total / categoria.total} fina />
            </li>
          ))}
        </ul>
      )}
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

const Inicio = () => {
  const { abrir, version } = useRegistro();
  const { datos, fallo, reintentar } = useAnalisis();
  const [prestamos, setPrestamos] = useState(null);

  useEffect(() => {
    axios.get('/prestamos').then((res) => setPrestamos(res.data)).catch((error) => console.error('Error fetching prestamos:', error));
  }, [version]);

  if (!datos) return <div className="space-y-4"><Encabezado titulo="Inicio" /><Cargando fallo={fallo} reintentar={reintentar} /></div>;

  const { periodo, total, ingresos, corte, esMesActual, anterior, promedio, categorias, cambios } = datos;
  const mes = getMonthName(periodo.mes);
  const mesAnterior = getMonthName(periodo.mes === 1 ? 12 : periodo.mes - 1);
  const alDia = `al ${corte} de ${mesAnterior.toLowerCase()}`;
  const queda = enSoles(ingresos - total);
  const diasSinAnotar = datos.ultimoGasto ? Math.round((Date.parse(getTodayInputDate()) - Date.parse(datos.ultimoGasto)) / 86400000) : 0;

  return (
    <div className="space-y-4">
      <Encabezado titulo={mes} />

      <section className="card">
        <h2 className="font-semibold text-neutral-800">{esMesActual ? '¿Voy bien este mes?' : '¿Cómo me fue?'}</h2>
        <p className="text-sm text-neutral-600">{esMesActual ? `Gastado hasta hoy, día ${corte}` : 'Gastado en todo el mes'}</p>
        <p data-testid="total" className="text-4xl font-bold tracking-tight tabular-nums text-neutral-800">{formatCurrency(total)}</p>
        <ul className="mt-2 space-y-0.5 text-sm">
          {anterior && <Comparacion total={total} referencia={anterior.total} texto={esMesActual ? `lo gastado ${alDia}` : `en ${mesAnterior.toLowerCase()}`} />}
          {promedio && <Comparacion total={total} referencia={promedio.total} texto={`tu promedio de ${promedio.meses} meses${esMesActual ? ' a esta fecha' : ''}`} />}
        </ul>
        {(total > 0 || anterior) && (
          <>
            <Leyenda items={[{ color: NARANJA, texto: mes, linea: true }, ...(anterior ? [{ color: GRIS, texto: mesAnterior, linea: true }] : [])]} />
            <GraficoAcumulado actual={datos.porDia} anterior={anterior?.porDia} nombreActual={mes} nombreAnterior={mesAnterior} />
          </>
        )}
        {esMesActual && diasSinAnotar >= 2 && (
          <Nota>
            Tu último gasto anotado es del {formatDate(datos.ultimoGasto, { year: undefined })}. Si te falta alguno, el total real es mayor.{' '}
            <button type="button" onClick={() => abrir('varios')} className="font-medium underline">Ponerme al día</button>
          </Nota>
        )}
        {datos.conFechaFutura > 0 && <Nota>Hay {formatCurrency(datos.conFechaFutura)} en gastos con fecha futura, que aún no se cuentan aquí.</Nota>}
      </section>

      <section className="card grid grid-cols-3 divide-x divide-neutral-200 px-0 sm:px-0">
        <div className="px-3 sm:px-5">
          <p className="text-sm text-neutral-600">Ingresos</p>
          <p className="whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg">{formatCurrency(ingresos)}</p>
        </div>
        <div className="px-3 sm:px-5">
          <p className="text-sm text-neutral-600">{queda < 0 ? 'Te pasaste' : 'Te queda'}</p>
          <p className={`whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg ${queda < 0 ? 'text-danger-600' : ''}`}>{formatCurrency(Math.abs(queda))}</p>
        </div>
        <Link to="/prestamos" className="px-3 sm:px-5">
          <p className="text-sm text-neutral-600">Te deben</p>
          <p className="whitespace-nowrap text-[15px] font-semibold tabular-nums sm:text-lg">{prestamos ? formatCurrency(prestamos.meDeben) : '—'}</p>
        </Link>
      </section>

      {prestamos?.porRevisar > 0 && (
        <Link to="/prestamos/revisar" className="block rounded-xl border border-primary-200 bg-primary-50 p-4 text-sm text-primary-900 hover:bg-primary-100">
          {prestamos.porRevisar === 1 ? 'Hay 1 registro que podría ser un préstamo' : `Hay ${prestamos.porRevisar} registros que podrían ser préstamos`} y hoy se suman en estos números. <span className="font-medium underline">Revisar</span>
        </Link>
      )}

      {total === 0 && !anterior ? (
        <section className="card py-10 text-center">
          <p className="mb-4 text-neutral-600">No hay gastos en {mes.toLowerCase()}.</p>
          <button type="button" onClick={() => abrir('gasto')} className="btn-primary">Registrar un gasto</button>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <section className="card">
            <h2 className="font-semibold text-neutral-800">¿En qué se va?</h2>
            {categorias.length ? (
              <>
                <p className="text-sm text-neutral-600">Toca una categoría para ver el detalle</p>
                <ul className="mt-2">
                  {categorias.map((c) => <Categoria key={`${periodo.anio}-${periodo.mes}-${c.id}`} categoria={c} total={total} mayor={categorias[0].total} />)}
                </ul>
              </>
            ) : <p className="mt-2 text-sm text-neutral-600">Todavía no hay gastos este mes.</p>}
          </section>
          <section className="card">
            <h2 className="font-semibold text-neutral-800">¿Qué cambió?</h2>
            {anterior && cambios.length > 0 ? (
              <>
                <p className="text-sm text-neutral-600">Frente a {esMesActual ? `lo gastado ${alDia}` : mesAnterior.toLowerCase()}</p>
                <Cambios cambios={cambios} referencia={mesAnterior.toLowerCase()} />
              </>
            ) : <p className="mt-2 text-sm text-neutral-600">{anterior ? 'Nada: gastaste lo mismo en cada categoría.' : 'No hay datos del mes anterior para comparar.'}</p>}
          </section>
        </div>
      )}
    </div>
  );
};

export default Inicio;
