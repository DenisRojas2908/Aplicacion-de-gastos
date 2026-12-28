import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusIcon } from '@heroicons/react/24/outline';
import { Cargando, Encabezado } from '../components/Encabezado';
import { Barra } from '../components/Graficos';
import { useRegistro } from '../contexts/RegistroContext';
import { formatCurrency, getMonthName } from '../utils/formatters';
import { estadoLimite } from '../utils/presupuesto';
import { useAnalisis } from '../utils/useAnalisis';

const AvisoLimite = ({ gastado, limite }) => {
  const estado = estadoLimite(gastado, limite);
  if (estado !== 'cerca' && estado !== 'pasado') return null;
  return (
    <span className={`mt-1 block text-sm ${estado === 'pasado' ? 'font-medium text-danger-600' : 'text-neutral-600'}`}>
      ⚠ {estado === 'pasado' ? `Te pasaste por ${formatCurrency(gastado - limite)}` : `Quedan ${formatCurrency(limite - gastado)}`} de tu límite de {formatCurrency(limite)}
    </span>
  );
};

const Categoria = ({ categoria, total, mayor, limite }) => {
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
        <AvisoLimite gastado={categoria.total} limite={limite} />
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
