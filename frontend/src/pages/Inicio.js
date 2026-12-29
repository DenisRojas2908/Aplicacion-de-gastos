import React from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon } from '@heroicons/react/24/outline';
import { Cargando, Encabezado } from '../components/Encabezado';
import Categoria from '../components/Categoria';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, getMonthName } from '../utils/formatters';
import { useAnalisis } from '../utils/useAnalisis';

const Tarjeta = ({ titulo, valor, color, proporcion, ruta, detalle }) => {
  const Caja = ruta ? Link : 'div';
  return (
    <Caja {...(ruta && { to: ruta })} className={`card block min-w-0 ${ruta ? 'hover:border-neutral-300' : ''}`}>
      <span className="block text-sm text-neutral-600">{titulo}</span>
      <span data-testid={titulo} className="block whitespace-nowrap text-xl font-bold tabular-nums sm:text-2xl" style={{ color }}>{valor}</span>
      {proporcion !== undefined && (
        <span className="mt-3 block h-2.5 rounded-r bg-neutral-100">
          <span className="block h-full rounded-r" style={{ width: `${proporcion * 100}%`, background: color }} />
        </span>
      )}
      {detalle && <span className="mt-2 block text-sm text-neutral-600">{detalle}</span>}
    </Caja>
  );
};

const VERDE = '#1f7a4d';
const NARANJA = '#c94420';
const ROJO = '#b91c1c';
const TINTA = '#292320';
const conSigno = (monto) => formatCurrency(monto).replace('-', '−');

const Inicio = () => {
  const { abrir } = useRegistro();
  const { datos, fallo, reintentar } = useAnalisis();

  if (!datos) return <div className="space-y-4"><Encabezado titulo="Inicio" /><Cargando fallo={fallo} reintentar={reintentar} /></div>;

  const { periodo, total, ingresos, categorias, conFechaFutura, presupuesto, ahorroMes, dineroTotal } = datos;
  const saldo = Math.round((ingresos - total) * 100) / 100;
  // Ingresos y gastos comparten escala: se ve de un vistazo cuál es mayor.
  const mayor = Math.max(ingresos, total, 1);

  return (
    <div className="space-y-4">
      <Encabezado titulo={getMonthName(periodo.mes)} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tarjeta titulo="Mi dinero total" valor={conSigno(dineroTotal)} color={dineroTotal < 0 ? ROJO : TINTA} detalle="Todo lo que te queda hasta hoy" />
        <Tarjeta
          titulo="Saldo del mes"
          valor={conSigno(saldo)}
          color={saldo < 0 ? ROJO : TINTA}
          detalle={saldo < 0 ? 'Gastaste más de lo que ingresó' : ahorroMes > 0 ? `De eso, ${formatCurrency(ahorroMes)} ya lo ahorraste` : 'Ingresos menos gastos'}
        />
        <Tarjeta titulo="Ingresos" ruta="/ingresos" valor={formatCurrency(ingresos)} color={VERDE} proporcion={ingresos / mayor} />
        <Tarjeta titulo="Gastos" ruta="/gastos" valor={formatCurrency(total)} color={NARANJA} proporcion={total / mayor} detalle={conFechaFutura > 0 ? `Sin contar ${formatCurrency(conFechaFutura)} con fecha futura` : undefined} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:flex sm:gap-4">
        <button type="button" onClick={() => abrir('gasto')} className="btn-primary gap-1.5 whitespace-nowrap px-3 sm:px-6"><PlusIcon className="h-5 w-5" /> Nuevo gasto</button>
        <button type="button" onClick={() => abrir('ingreso')} className="btn-outline gap-1.5 whitespace-nowrap px-3 sm:px-6"><PlusIcon className="h-5 w-5" /> Nuevo ingreso</button>
      </div>

      <section className="card">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold text-neutral-800">Gastos por categoría</h2>
          <Link to="/presupuesto" className="text-sm text-primary-700 underline">{presupuesto.length ? 'Mis límites' : 'Poner límites'}</Link>
        </div>
        {categorias.length ? (
          <ul className="mt-2">
            {categorias.map((c) => <Categoria key={`${periodo.anio}-${periodo.mes}-${c.id}`} categoria={c} total={total} mayor={categorias[0].total} limite={presupuesto.find((p) => p.id === c.id)?.limite} />)}
          </ul>
        ) : <p className="mt-2 text-sm text-neutral-600">Todavía no hay gastos este mes.</p>}
      </section>

      <div className="grid grid-cols-2 gap-3 text-center text-sm font-medium text-neutral-700 lg:hidden">
        <Link to="/movimientos" className="rounded-xl border border-neutral-200 bg-white py-3">Movimientos</Link>
        <Link to="/ahorro" className="rounded-xl border border-neutral-200 bg-white py-3">Ahorro</Link>
      </div>
    </div>
  );
};

export default Inicio;
