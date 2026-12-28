import React, { useEffect, useRef, useState } from 'react';
import { formatCurrency, getMonthName } from '../utils/formatters';

const COLOR = { principal: '#E4572E', suave: '#f0a48e', gris: '#a59c96', linea: '#e9e3de', tinta: '#292320', texto: '#5f5651' };

const useAncho = () => {
  const ref = useRef(null);
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const observador = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)));
    observador.observe(ref.current);
    return () => observador.disconnect();
  }, []);
  return [ref, ancho];
};

// Escala con pasos redondos (1, 2 o 5 × 10ⁿ).
const escala = (maximo) => {
  const bruto = Math.max(maximo, 1) / 3;
  const base = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].map((n) => n * base).find((n) => n >= bruto);
  const tope = Math.ceil(Math.max(maximo, 1) / paso) * paso;
  return { tope, marcas: Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso) };
};

const Marco = ({ alto, descripcion, children }) => {
  const [ref, ancho] = useAncho();
  const [aviso, setAviso] = useState(null);
  const mostrar = (e, texto) => {
    const caja = ref.current.getBoundingClientRect();
    setAviso({ x: e.clientX - caja.left, y: e.clientY - caja.top, texto });
  };
  return (
    <div ref={ref} className="relative mt-3" style={{ height: alto }} onPointerLeave={() => setAviso(null)}>
      {ancho > 0 && (
        <svg width={ancho} height={alto} role="img" aria-label={descripcion} fontSize="11" fill={COLOR.texto} className="block">
          {children(ancho, mostrar)}
        </svg>
      )}
      {aviso && (
        <div
          className="pointer-events-none absolute z-10 whitespace-pre rounded-md bg-neutral-800 px-2 py-1.5 text-xs text-white"
          style={{ top: Math.max(aviso.y - 60, 0), ...(aviso.x > ancho / 2 ? { right: ancho - aviso.x + 12 } : { left: aviso.x + 12 }) }}
        >
          {aviso.texto}
        </div>
      )}
    </div>
  );
};

const Rejilla = ({ marcas, y, x1, x2 }) => marcas.map((v) => (
  <g key={v}>
    <line x1={x1} x2={x2} y1={y(v)} y2={y(v)} stroke={COLOR.linea} />
    <text x={x1 - 6} y={y(v) + 4} textAnchor="end">{v.toLocaleString('en-US')}</text>
  </g>
));

const acumular = (valores) => {
  let suma = 0;
  return valores.map((v) => { suma += v; return suma; });
};

export const GraficoAcumulado = ({ actual, anterior, nombreActual, nombreAnterior }) => {
  const serieActual = acumular(actual);
  const serieAnterior = acumular(anterior || []);
  const dias = Math.max(serieAnterior.length, serieActual.length, 28);
  const { tope, marcas } = escala(Math.max(...serieActual, ...serieAnterior, 0));
  const alto = 190;
  const [marcado, setMarcado] = useState(null);

  return (
    <Marco alto={alto} descripcion={`Gasto acumulado. ${nombreActual}: ${formatCurrency(serieActual[serieActual.length - 1])}.`}>
      {(ancho, mostrar) => {
        const izq = 42; const der = ancho - 8; const base = alto - 22;
        const x = (d) => izq + ((d - 1) / (dias - 1)) * (der - izq);
        const y = (v) => base - (v / tope) * (base - 12);
        const trazo = (serie) => serie.map((v, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)} ${y(v).toFixed(1)}`).join('');
        const ultimo = serieActual.length;
        const alMover = (e) => {
          const caja = e.currentTarget.getBoundingClientRect();
          const d = Math.min(dias, Math.max(1, Math.round(((e.clientX - caja.left) / caja.width) * (dias - 1)) + 1));
          setMarcado(d);
          mostrar(e, [
            `Día ${d}`,
            d <= ultimo && `${nombreActual} ${formatCurrency(serieActual[d - 1])}`,
            serieAnterior[d - 1] !== undefined && `${nombreAnterior} ${formatCurrency(serieAnterior[d - 1])}`,
          ].filter(Boolean).join('\n'));
        };
        return (
          <>
            <Rejilla marcas={marcas} y={y} x1={izq} x2={der} />
            {[1, 10, 20, dias].map((d) => <text key={d} x={x(d)} y={alto - 5} textAnchor="middle">{d}</text>)}
            <path d={trazo(serieAnterior)} fill="none" stroke={COLOR.gris} strokeWidth="2" strokeLinejoin="round" />
            <path d={trazo(serieActual)} fill="none" stroke={COLOR.principal} strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx={x(ultimo)} cy={y(serieActual[ultimo - 1])} r="4.5" fill={COLOR.principal} stroke="#fff" strokeWidth="2" />
            {marcado && <line x1={x(marcado)} x2={x(marcado)} y1="12" y2={base} stroke={COLOR.texto} strokeDasharray="3 3" />}
            <rect x={izq} y="0" width={der - izq} height={base} fill="transparent" onPointerMove={alMover} onPointerLeave={() => setMarcado(null)} />
          </>
        );
      }}
    </Marco>
  );
};

const barra = (x, ancho, base, alto) => {
  const r = Math.min(3, alto, ancho / 2);
  return `M${x} ${base}v${-(alto - r)}q0 ${-r} ${r} ${-r}h${ancho - 2 * r}q${r} 0 ${r} ${r}v${alto - r}z`;
};

export const GraficoMeses = ({ meses, elegido }) => {
  const { tope, marcas } = escala(Math.max(...meses.flatMap((m) => [m.gastos, m.ingresos])));
  const alto = 210;
  return (
    <Marco alto={alto} descripcion={`Gastos e ingresos de ${meses.length} meses`}>
      {(ancho, mostrar) => {
        const izq = 42; const base = alto - 22;
        const paso = (ancho - izq) / meses.length;
        const grosor = Math.min(26, paso * 0.62);
        const y = (v) => base - (v / tope) * (base - 12);
        return (
          <>
            <Rejilla marcas={marcas} y={y} x1={izq} x2={ancho} />
            {meses.map((m, i) => {
              const centro = izq + paso * (i + 0.5);
              const esElegido = m.mes === elegido.mes && m.anio === elegido.anio;
              const nombre = getMonthName(m.mes);
              return (
                <g key={`${m.anio}-${m.mes}`} onPointerMove={(e) => mostrar(e, `${nombre} ${m.anio}\nGastos ${formatCurrency(m.gastos)}\nIngresos ${formatCurrency(m.ingresos)}`)}>
                  <rect x={izq + paso * i} y="0" width={paso} height={base} fill="transparent" />
                  {m.gastos > 0 && <path d={barra(centro - grosor / 2, grosor, base, base - y(m.gastos))} fill={esElegido ? COLOR.principal : COLOR.suave} />}
                  {m.ingresos > 0 && <line x1={centro - paso * 0.42} x2={centro + paso * 0.42} y1={y(m.ingresos)} y2={y(m.ingresos)} stroke={COLOR.tinta} strokeWidth="2.5" />}
                  <text x={centro} y={alto - 5} textAnchor="middle" fontWeight={esElegido ? 600 : 400}>{paso < 26 ? nombre[0] : nombre.slice(0, 3)}</text>
                </g>
              );
            })}
          </>
        );
      }}
    </Marco>
  );
};

export const GraficoDias = ({ valores, dias, mes }) => {
  const maximo = Math.max(...valores);
  const alto = 150;
  return (
    <Marco alto={alto} descripcion={`Gasto por día. El mayor fue ${formatCurrency(maximo)} el día ${valores.indexOf(maximo) + 1}.`}>
      {(ancho, mostrar) => {
        const base = alto - 20; const paso = ancho / dias;
        const altura = (v) => (v > 0 ? Math.max(2, (v / maximo) * (base - 18)) : 0);
        return (
          <>
            {valores.map((v, i) => (
              <g key={i} onPointerMove={(e) => mostrar(e, `${i + 1} de ${getMonthName(mes).toLowerCase()}\n${formatCurrency(v)}`)}>
                <rect x={paso * i} y="0" width={paso} height={base} fill="transparent" />
                {v > 0 && <path d={barra(paso * i + 1, paso - 2, base, altura(v))} fill={v === maximo ? COLOR.principal : COLOR.suave} />}
              </g>
            ))}
            <line x1="0" x2={ancho} y1={base} y2={base} stroke={COLOR.gris} />
            {[1, 8, 15, 22, dias].map((d) => <text key={d} x={paso * (d - 0.5)} y={alto - 4} textAnchor={d === dias ? 'end' : 'middle'} dx={d === dias ? paso / 2 : 0}>{d}</text>)}
          </>
        );
      }}
    </Marco>
  );
};

export const Barra = ({ proporcion, fina }) => (
  <span className={`mt-1.5 block rounded-r bg-neutral-100 ${fina ? 'h-1.5' : 'h-2.5'}`}>
    <span className={`block h-full rounded-r ${fina ? 'bg-[#f0a48e]' : 'bg-primary-500'}`} style={{ width: `${Math.max(proporcion * 100, 0.8)}%` }} />
  </span>
);

export const Leyenda = ({ items }) => (
  <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
    {items.map(({ color, texto, linea }) => (
      <li key={texto} className="flex items-center gap-1.5">
        <span className={linea ? 'h-[3px] w-4 rounded' : 'h-2.5 w-2.5 rounded-sm'} style={{ background: color }} />
        {texto}
      </li>
    ))}
  </ul>
);
