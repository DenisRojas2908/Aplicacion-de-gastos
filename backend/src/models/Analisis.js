const pool = require('../config/database');
const { Ahorro } = require('./Ahorro');
const Presupuesto = require('./Presupuesto');

const LIMITE_HORMIGA = 1000; // S/ 10, en céntimos
const MESES_PROMEDIO = 3;

// Se suma en céntimos para no arrastrar errores de decimales.
const aCentimos = (monto) => Math.round(Number(monto) * 100);
const aSoles = (centimos) => Math.round(centimos) / 100;
const sumar = (filas) => filas.reduce((suma, f) => suma + f.centimos, 0);

const claveMes = (anio, mes) => {
  const total = anio * 12 + mes - 1;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
};
const diasDelMes = (anio, mes) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

const agrupar = (filas, clave) => {
  const grupos = new Map();
  for (const fila of filas) {
    const k = clave(fila);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(fila);
  }
  return grupos;
};

const totales = (filas, clave) =>
  [...agrupar(filas, clave)]
    .map(([nombre, grupo]) => ({ nombre, total: aSoles(sumar(grupo)), cantidad: grupo.length }))
    .sort((a, b) => b.total - a.total);

const mediana = (valores) => {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
};

// Por subcategoría si la persona las usa; si no, los gastos que más pesan.
const detallar = (filas) => {
  if (filas.some((f) => f.subcategoria)) return totales(filas, (f) => f.subcategoria || 'Sin subcategoría');
  const lista = totales(filas, (f) => (f.descripcion || 'Sin descripción').trim().toLowerCase())
    .map((d) => ({ ...d, nombre: d.nombre.charAt(0).toUpperCase() + d.nombre.slice(1) }));
  if (lista.length <= 5) return lista;
  const resto = lista.slice(4);
  return [
    ...lista.slice(0, 4),
    {
      nombre: 'Todo lo demás',
      total: aSoles(resto.reduce((suma, r) => suma + aCentimos(r.total), 0)),
      cantidad: resto.reduce((suma, r) => suma + r.cantidad, 0),
    },
  ];
};

const porCategoria = (filas) =>
  [...agrupar(filas, (g) => g.categoria_id)].map(([id, grupo]) => ({
    id,
    nombre: grupo[0].categoria,
    icono: grupo[0].icono,
    total: aSoles(sumar(grupo)),
    cantidad: grupo.length,
    detalle: detallar(grupo),
  })).sort((a, b) => b.total - a.total);

class Analisis {
  // Un año completo o, si está en curso, lo que va de él hasta hoy.
  static async obtenerAnio(usuarioId, anio, hoy) {
    const desde = `${anio}-01-01`;
    const hasta = `${anio}-12-31` < hoy ? `${anio}-12-31` : hoy;
    const [gastosRes, ingresosRes, historial] = await Promise.all([
      pool.query(
        `SELECT g.monto, g.descripcion, EXTRACT(MONTH FROM g.fecha)::int AS mes, c.id AS categoria_id,
                c.nombre AS categoria, c.icono, s.nombre AS subcategoria
         FROM gastos g
         JOIN categorias c ON c.id = g.categoria_id
         LEFT JOIN subcategorias s ON s.id = g.subcategoria_id
         WHERE g.usuario_id = $1 AND g.fecha BETWEEN $2 AND $3`,
        [usuarioId, desde, hasta]
      ),
      pool.query(
        'SELECT monto, EXTRACT(MONTH FROM fecha)::int AS mes FROM ingresos WHERE usuario_id = $1 AND fecha BETWEEN $2 AND $3',
        [usuarioId, desde, hasta]
      ),
      this.obtenerHistorial(usuarioId, hoy),
    ]);
    const enCentimos = (filas) => filas.map((f) => ({ ...f, centimos: aCentimos(f.monto) }));
    const gastos = enCentimos(gastosRes.rows);
    const ingresos = enCentimos(ingresosRes.rows);
    const delMes = (filas, mes) => aSoles(sumar(filas.filter((f) => f.mes === mes)));
    const meses = Array.from({ length: 12 }, (_, i) => ({
      anio, mes: i + 1, gastos: delMes(gastos, i + 1), ingresos: delMes(ingresos, i + 1),
    }));
    return {
      total: aSoles(sumar(gastos)),
      ingresos: aSoles(sumar(ingresos)),
      saldo: aSoles(sumar(ingresos) - sumar(gastos)),
      mesesConGastos: meses.filter((m) => m.gastos > 0).length,
      meses,
      categorias: porCategoria(gastos),
      historial,
    };
  }

  // Estadísticas de todos los gastos registrados hasta hoy, sin importar el año.
  static async obtenerHistorial(usuarioId, hoy) {
    const [diasRes, categoriaRes] = await Promise.all([
      pool.query(
        `SELECT fecha::text AS fecha, SUM(monto)::float AS total, COUNT(*)::int AS cantidad
         FROM gastos WHERE usuario_id = $1 AND fecha <= $2
         GROUP BY fecha ORDER BY fecha`,
        [usuarioId, hoy]
      ),
      pool.query(
        `SELECT c.nombre, c.icono, SUM(g.monto)::float AS total, COUNT(*)::int AS cantidad
         FROM gastos g JOIN categorias c ON c.id = g.categoria_id
         WHERE g.usuario_id = $1 AND g.fecha <= $2
         GROUP BY c.id ORDER BY 3 DESC, c.nombre LIMIT 1`,
        [usuarioId, hoy]
      ),
    ]);
    const dias = diasRes.rows;
    if (!dias.length) return null;
    const centimos = dias.reduce((suma, d) => suma + aCentimos(d.total), 0);
    return {
      desde: dias[0].fecha,
      dias: dias.length,
      promedioDia: aSoles(centimos / dias.length),
      diaMayor: dias.reduce((mayor, d) => (d.total > mayor.total ? d : mayor)),
      categoriaMayor: categoriaRes.rows[0],
    };
  }

  // hoy: fecha local del usuario (YYYY-MM-DD). El servidor está en UTC.
  static async obtener(usuarioId, mes, anio, hoy) {
    const desde = `${claveMes(anio, mes - 11)}-01`;
    const hasta = `${claveMes(anio, mes)}-${diasDelMes(anio, mes)}`;
    const [gastosRes, mesesRes, ultimoRes, ahorroMes, limites, dineroRes] = await Promise.all([
      pool.query(
        `SELECT g.monto, g.descripcion, g.fecha::text AS fecha, g.con_quien, c.id AS categoria_id,
                c.nombre AS categoria, c.icono, s.nombre AS subcategoria, m.nombre AS medio
         FROM gastos g
         JOIN categorias c ON c.id = g.categoria_id
         LEFT JOIN subcategorias s ON s.id = g.subcategoria_id
         LEFT JOIN metodos_pago m ON m.id = g.metodo_pago_id
         WHERE g.usuario_id = $1 AND g.fecha BETWEEN $2 AND $3
         ORDER BY g.fecha, g.id`,
        [usuarioId, `${claveMes(anio, mes - MESES_PROMEDIO)}-01`, hasta]
      ),
      pool.query(
        `SELECT to_char(fecha, 'YYYY-MM') AS clave,
                COALESCE(SUM(monto) FILTER (WHERE es_gasto), 0) AS gastos,
                COALESCE(SUM(monto) FILTER (WHERE NOT es_gasto), 0) AS ingresos
         FROM (SELECT fecha, monto, TRUE AS es_gasto FROM gastos WHERE usuario_id = $1
               UNION ALL SELECT fecha, monto, FALSE FROM ingresos WHERE usuario_id = $1) t
         WHERE fecha BETWEEN $2 AND $3
         GROUP BY 1 ORDER BY 1`,
        [usuarioId, desde, hasta]
      ),
      pool.query('SELECT MAX(fecha)::text AS fecha FROM gastos WHERE usuario_id = $1 AND fecha <= $2', [usuarioId, hoy]),
      Ahorro.netoEntre(usuarioId, `${claveMes(anio, mes)}-01`, hasta),
      Presupuesto.limitesVigentes(usuarioId, mes, anio),
      // Todo lo que entró menos todo lo que salió hasta hoy. Lo prestado ya no está en mano hasta que lo devuelvan.
      pool.query(
        `SELECT ((SELECT COALESCE(SUM(monto), 0) FROM ingresos WHERE usuario_id = $1 AND fecha <= $2)
               - (SELECT COALESCE(SUM(monto), 0) FROM gastos WHERE usuario_id = $1 AND fecha <= $2)
               - (SELECT COALESCE(SUM(CASE WHEN tipo IN ('preste', 'pague') THEN monto ELSE -monto END), 0)
                  FROM prestamo_movimientos WHERE usuario_id = $1 AND NOT saldado AND fecha <= $2))::float AS total`,
        [usuarioId, hoy]
      ),
    ]);

    const esMesActual = hoy.slice(0, 7) === claveMes(anio, mes);
    const dias = diasDelMes(anio, mes);
    // Un mes en curso se compara hasta el mismo día; uno cerrado, completo.
    const corte = esMesActual ? Number(hoy.slice(8)) : 31;

    const porMes = agrupar(
      gastosRes.rows.map((g) => ({ ...g, centimos: aCentimos(g.monto), dia: Number(g.fecha.slice(8)) })),
      (g) => g.fecha.slice(0, 7)
    );
    const delMes = (atras) => porMes.get(claveMes(anio, mes - atras)) || [];
    const alCorte = (atras) => delMes(atras).filter((g) => g.dia <= corte);

    const actual = alCorte(0);
    const anterior = alCorte(1);
    const total = sumar(actual);
    const mesesConDatos = [1, 2, 3].filter((atras) => delMes(atras).length > 0);

    const porDia = (filas, cantidad) => {
      const lista = Array(cantidad).fill(0);
      filas.forEach((g) => { lista[g.dia - 1] += g.centimos; });
      return lista.map(aSoles);
    };

    const anteriorPorCategoria = agrupar(anterior, (g) => g.categoria_id);
    const categorias = porCategoria(actual);

    const cambios = [...new Set([...categorias.map((c) => c.id), ...anteriorPorCategoria.keys()])].map((id) => {
      const antes = anteriorPorCategoria.get(id) || [];
      const ahora = categorias.find((c) => c.id === id);
      return {
        nombre: ahora?.nombre || antes[0].categoria,
        antes: aSoles(sumar(antes)),
        ahora: ahora?.total || 0,
        diferencia: aSoles(aCentimos(ahora?.total || 0) - sumar(antes)),
      };
    }).filter((c) => c.diferencia !== 0).sort((a, b) => Math.abs(b.diferencia) - Math.abs(a.diferencia));

    const resumenMes = mesesRes.rows.find((m) => m.clave === claveMes(anio, mes));
    const diasContados = Math.min(corte, dias);
    const montos = actual.map((g) => g.centimos);
    const hormiga = actual.filter((g) => g.centimos <= LIMITE_HORMIGA);
    const extremo = (funcion) => {
      const gasto = actual.find((g) => g.centimos === funcion(...montos));
      return { monto: aSoles(gasto.centimos), descripcion: gasto.descripcion, fecha: gasto.fecha };
    };

    return {
      esMesActual,
      corte: diasContados,
      dias,
      total: aSoles(total),
      ingresos: Number(resumenMes?.ingresos || 0),
      conFechaFutura: aSoles(sumar(delMes(0)) - total),
      dineroTotal: dineroRes.rows[0].total,
      ahorroMes,
      presupuesto: limites
        .map((l) => ({ ...l, gastado: categorias.find((c) => c.id === l.id)?.total || 0 }))
        .sort((a, b) => b.gastado / b.limite - a.gastado / a.limite),
      ultimoGasto: ultimoRes.rows[0].fecha,
      porDia: porDia(actual, diasContados),
      anterior: delMes(1).length
        ? {
          total: aSoles(sumar(anterior)),
          porDia: porDia(delMes(1), diasDelMes(...claveMes(anio, mes - 1).split('-').map(Number))),
        }
        : null,
      promedio: mesesConDatos.length > 1
        ? { total: aSoles(mesesConDatos.reduce((s, atras) => s + sumar(alCorte(atras)), 0) / mesesConDatos.length), meses: mesesConDatos.length }
        : null,
      categorias,
      cambios,
      meses: mesesRes.rows.map((m) => ({
        anio: Number(m.clave.slice(0, 4)),
        mes: Number(m.clave.slice(5)),
        gastos: Number(m.gastos),
        ingresos: Number(m.ingresos),
      })),
      estadisticas: actual.length
        ? {
          cantidad: actual.length,
          mediana: aSoles(mediana(montos)),
          promedioDia: aSoles(total / diasContados),
          maximo: extremo(Math.max),
          minimo: extremo(Math.min),
          hormiga: { cantidad: hormiga.length, total: aSoles(sumar(hormiga)), limite: LIMITE_HORMIGA / 100 },
        }
        : null,
      medios: totales(actual, (g) => g.medio || 'Sin medio'),
      conQuien: totales(actual.filter((g) => g.con_quien), (g) => g.con_quien),
    };
  }
}

module.exports = Analisis;
