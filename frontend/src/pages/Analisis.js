import React, { useState } from 'react';
import AnalisisAnual from '../components/AnalisisAnual';
import Comparacion from '../components/Comparacion';
import { Cargando, Nota } from '../components/Encabezado';
import { Barra, GraficoDias, GraficoMeses, Leyenda } from '../components/Graficos';
import SelectorMes from '../components/SelectorMes';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, formatDate, getMonthName } from '../utils/formatters';
import { CON_QUIEN, getLabel } from '../utils/registro';
import { useAnalisis } from '../utils/useAnalisis';

const Dato = ({ titulo, valor, detalle }) => (
  <div className="min-w-0">
    <p className="text-sm text-neutral-600">{titulo}</p>
    <p className="text-xl font-semibold tabular-nums text-neutral-800">{valor}</p>
    <p className="truncate text-sm text-neutral-500" title={detalle}>{detalle}</p>
  </div>
);

const Ranking = ({ items, campo, formato }) => {
  const orden = [...items].sort((a, b) => b[campo] - a[campo]);
  return (
    <ul className="mt-2">
      {orden.map((i) => (
        <li key={i.nombre} className="py-2">
          <span className="flex justify-between gap-2">
            <span className="truncate text-neutral-800">{i.nombre}</span>
            <span className="whitespace-nowrap font-semibold tabular-nums">{formato(i[campo])}</span>
          </span>
          <Barra proporcion={i[campo] / orden[0][campo]} />
        </li>
      ))}
    </ul>
  );
};

const veces = (n) => `${n} ${n === 1 ? 'vez' : 'veces'}`;

const AnalisisMensual = () => {
  const { datos, fallo, reintentar } = useAnalisis();
  const { periodo: elegido, setPeriodo } = useRegistro();
  const [campo, setCampo] = useState('total');

  if (!datos) return <Cargando fallo={fallo} reintentar={reintentar} />;

  const { periodo, estadisticas: e, medios, meses, porDia, corte, conQuien } = datos;
  const mes = getMonthName(periodo.mes).toLowerCase();
  const diaMayor = Math.max(...porDia);

  return (
    <div className="space-y-4">
      <SelectorMes valor={elegido} onChange={setPeriodo} />

      {meses.length > 0 && (
        <section className="card">
          <h2 className="font-semibold text-neutral-800">Mes a mes</h2>
          <p className="text-sm text-neutral-600">Si la barra supera la línea, gastaste más de lo que ingresó</p>
          <Leyenda items={[{ color: '#E4572E', texto: 'Gastos' }, { color: '#292320', texto: 'Ingresos', linea: true }]} />
          <GraficoMeses meses={meses} elegido={periodo} />
        </section>
      )}

      <Comparacion datos={datos} />

      {!e ? <section className="card py-10 text-center text-neutral-600">No hay gastos en {mes}.</section> : (
        <>
          <section className="card">
            <h2 className="font-semibold text-neutral-800">Tus gastos en números</h2>
            <p className="text-sm text-neutral-600">{e.cantidad} {e.cantidad === 1 ? 'gasto' : 'gastos'} en {mes}</p>
            <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Dato titulo="Gasto típico (mediana)" valor={formatCurrency(e.mediana)} detalle="la mitad cuesta menos" />
              <Dato titulo="Promedio por día" valor={formatCurrency(e.promedioDia)} detalle={`contando los ${corte} días`} />
              <Dato titulo="Más alto" valor={formatCurrency(e.maximo.monto)} detalle={e.maximo.descripcion} />
              <Dato titulo="Más bajo" valor={formatCurrency(e.minimo.monto)} detalle={e.minimo.descripcion} />
            </div>
            {e.hormiga.cantidad > 0 && (
              <Nota>
                <b className="font-semibold">Gastos hormiga:</b> {e.hormiga.cantidad} de {e.cantidad} gastos fueron de S/ {e.hormiga.limite} o menos. Juntos suman {formatCurrency(e.hormiga.total)}, el {Math.round((e.hormiga.total / datos.total) * 100)} % de lo gastado.
              </Nota>
            )}
          </section>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <section className="card">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold text-neutral-800">¿Con qué pago?</h2>
                <div className="flex rounded-lg border border-neutral-200 text-sm">
                  {[['total', 'Soles'], ['cantidad', 'Veces']].map(([valor, label]) => (
                    <button key={valor} type="button" aria-pressed={campo === valor} onClick={() => setCampo(valor)} className={`rounded-lg px-3 py-1 ${campo === valor ? 'bg-primary-50 font-medium text-primary-700' : 'text-neutral-600'}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <Ranking items={medios} campo={campo} formato={campo === 'total' ? formatCurrency : veces} />
            </section>
            <section className="card">
              <h2 className="font-semibold text-neutral-800">Día por día</h2>
              <p className="text-sm text-neutral-600">
                El día más caro fue el {formatDate(`${periodo.anio}-${String(periodo.mes).padStart(2, '0')}-${String(porDia.indexOf(diaMayor) + 1).padStart(2, '0')}`, { year: undefined })}: {formatCurrency(diaMayor)}
              </p>
              <GraficoDias valores={porDia} dias={datos.dias} mes={periodo.mes} />
            </section>
            {conQuien.length > 0 && (
              <section className="card">
                <h2 className="font-semibold text-neutral-800">¿Con quién gasto?</h2>
                <p className="text-sm text-neutral-600">Solo los gastos donde lo marcaste</p>
                <Ranking items={conQuien.map((c) => ({ ...c, nombre: getLabel(CON_QUIEN, c.nombre) || c.nombre }))} campo="total" formato={formatCurrency} />
              </section>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const Analisis = () => {
  const [vista, setVista] = useState('mes');
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-800">Análisis</h1>
        <div className="flex rounded-lg border border-neutral-200 bg-white text-sm">
          {[['mes', 'Por mes'], ['anio', 'Por año']].map(([valor, label]) => (
            <button key={valor} type="button" aria-pressed={vista === valor} onClick={() => setVista(valor)} className={`rounded-lg px-4 py-2 ${vista === valor ? 'bg-primary-50 font-medium text-primary-700' : 'text-neutral-600'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {vista === 'mes' ? <AnalisisMensual /> : <AnalisisAnual />}
    </div>
  );
};

export default Analisis;
