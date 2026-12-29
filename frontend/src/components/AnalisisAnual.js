import React, { useEffect, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import axios from '../utils/axios';
import Categoria from './Categoria';
import { Cargando } from './Encabezado';
import { GraficoMeses, Leyenda } from './Graficos';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, formatDate, getMonthName, getTodayInputDate } from '../utils/formatters';

const conSigno = (monto) => formatCurrency(monto).replace('-', '−');

// Sin "S/" en cada celda: así entran las cuatro columnas en un teléfono.
const numero = (monto) => monto.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace('-', '−');

const TablaMeses = ({ meses }) => (
  <table className="mt-4 w-full text-right text-sm tabular-nums">
    <thead className="text-neutral-600">
      <tr className="border-b border-neutral-200">
        <th scope="col" className="py-2 text-left font-medium">Mes</th>
        <th scope="col" className="py-2 font-medium">Ingresos</th>
        <th scope="col" className="py-2 font-medium">Gastos</th>
        <th scope="col" className="py-2 font-medium">Saldo</th>
      </tr>
    </thead>
    <tbody>
      {meses.filter((m) => m.gastos > 0 || m.ingresos > 0).map((m) => {
        const saldo = Math.round((m.ingresos - m.gastos) * 100) / 100;
        return (
          <tr key={m.mes} data-testid="saldo-mes" className="border-b border-neutral-100 last:border-0">
            <th scope="row" className="py-2 text-left font-normal text-neutral-800"><span className="sm:hidden">{getMonthName(m.mes).slice(0, 3)}</span><span className="hidden sm:inline">{getMonthName(m.mes)}</span></th>
            <td className="py-2 text-neutral-600">{numero(m.ingresos)}</td>
            <td className="py-2 text-neutral-600">{numero(m.gastos)}</td>
            <td className={`py-2 font-semibold ${saldo < 0 ? 'text-danger-700' : 'text-neutral-800'}`}>{numero(saldo)}</td>
          </tr>
        );
      })}
    </tbody>
  </table>
);

const cuantos = (n) => `${n} ${n === 1 ? 'gasto' : 'gastos'}`;

const Historial = ({ historial: h }) => (
  <section className="card">
    <h2 className="font-semibold text-neutral-800">Todo tu historial</h2>
    <p className="text-sm text-neutral-600">Desde tu primer gasto, el {formatDate(h.desde)}</p>
    <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
      {[
        ['Promedio por día', formatCurrency(h.promedioDia), h.dias === 1 ? 'en 1 día con gastos' : `contando los ${h.dias} días con gastos`],
        ['Día que más gastaste', formatCurrency(h.diaMayor.total), `${formatDate(h.diaMayor.fecha)} · ${cuantos(h.diaMayor.cantidad)}`],
        ['Categoría con más gasto', formatCurrency(h.categoriaMayor.total), `${h.categoriaMayor.icono || ''} ${h.categoriaMayor.nombre} · ${cuantos(h.categoriaMayor.cantidad)}`],
      ].map(([titulo, valor, detalle]) => (
        <div key={titulo}>
          <dt className="text-sm text-neutral-600">{titulo}</dt>
          <dd data-testid={titulo} className="text-xl font-semibold tabular-nums text-neutral-800">{valor}</dd>
          <dd className="text-sm text-neutral-500">{detalle}</dd>
        </div>
      ))}
    </dl>
  </section>
);

const Total = ({ titulo, valor, color }) => (
  <div className="card min-w-0">
    <p className="text-sm text-neutral-600">{titulo}</p>
    <p data-testid={titulo} className="whitespace-nowrap text-xl font-bold tabular-nums sm:text-2xl" style={{ color }}>{conSigno(valor)}</p>
  </div>
);

const AnalisisAnual = () => {
  const { periodo, version } = useRegistro();
  const actual = Number(getTodayInputDate().slice(0, 4));
  const [anio, setAnio] = useState(Math.min(periodo.anio, actual));
  const [datos, setDatos] = useState(null);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setFallo(false);
    axios.get('/dashboard/analisis-anual', { params: { anio, hoy: getTodayInputDate() } })
      .then(({ data }) => vigente && setDatos({ ...data, anio }))
      .catch((error) => {
        console.error('Error fetching analisis anual:', error);
        if (vigente) { setDatos(null); setFallo(true); }
      });
    return () => { vigente = false; };
  }, [anio, version, intento]);

  const boton = 'p-2 text-neutral-600 hover:text-primary-600 disabled:opacity-30';
  return (
    <div className="space-y-4">
      <div className="flex w-fit items-center rounded-lg border border-neutral-200 bg-white">
        <button type="button" aria-label="Año anterior" onClick={() => setAnio(anio - 1)} disabled={anio <= 2021} className={boton}><ChevronLeftIcon className="h-4 w-4" /></button>
        <span className="w-14 text-center text-sm font-medium text-neutral-800">{anio}</span>
        <button type="button" aria-label="Año siguiente" onClick={() => setAnio(anio + 1)} disabled={anio >= actual} className={boton}><ChevronRightIcon className="h-4 w-4" /></button>
      </div>

      {datos?.anio !== anio ? <Cargando fallo={fallo} reintentar={() => setIntento(intento + 1)} /> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <Total titulo="Gastos del año" valor={datos.total} color="#c94420" />
            <Total titulo="Ingresos del año" valor={datos.ingresos} color="#1f7a4d" />
            <Total titulo="Saldo del año" valor={datos.saldo} color={datos.saldo < 0 ? '#b91c1c' : '#292320'} />
          </div>

          <section className="card">
            <h2 className="font-semibold text-neutral-800">¿Cuánto gasté en cada categoría en {anio}?</h2>
            {datos.categorias.length ? (
              <>
                <p className="text-sm text-neutral-600">
                  {datos.mesesConGastos === 1 ? 'Con gastos en 1 mes.' : `El promedio cuenta los ${datos.mesesConGastos} meses con gastos.`} Toca una para ver el detalle.
                </p>
                <ul className="mt-2">
                  {datos.categorias.map((c) => (
                    <Categoria
                      key={`${anio}-${c.id}`}
                      categoria={c}
                      total={datos.total}
                      mayor={datos.categorias[0].total}
                      nota={datos.mesesConGastos > 1 ? `${formatCurrency(c.total / datos.mesesConGastos)} al mes en promedio` : undefined}
                    />
                  ))}
                </ul>
              </>
            ) : <p className="mt-2 text-sm text-neutral-600">No hay gastos en {anio}.</p>}
          </section>

          {(datos.total > 0 || datos.ingresos > 0) && (
            <section className="card">
              <h2 className="font-semibold text-neutral-800">Mes a mes en {anio}</h2>
              <p className="text-sm text-neutral-600">Si la barra supera la línea, gastaste más de lo que ingresó</p>
              <Leyenda items={[{ color: '#E4572E', texto: 'Gastos' }, { color: '#292320', texto: 'Ingresos', linea: true }]} />
              <GraficoMeses meses={datos.meses} elegido={periodo} />
              <TablaMeses meses={datos.meses} />
            </section>
          )}

          {datos.historial && <Historial historial={datos.historial} />}
        </>
      )}
    </div>
  );
};

export default AnalisisAnual;
