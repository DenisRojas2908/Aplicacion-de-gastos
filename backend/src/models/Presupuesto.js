const pool = require('../config/database');

const MESES_HABITUAL = 3;

class Presupuesto {
  // Límites que rigen en un mes: el más reciente de cada categoría hasta esa fecha.
  static async limitesVigentes(usuarioId, mes, anio) {
    const { rows } = await pool.query(
      `SELECT p.categoria_id AS id, c.nombre, c.icono, p.monto_presupuestado::float AS limite
       FROM (SELECT DISTINCT ON (categoria_id) categoria_id, monto_presupuestado
             FROM presupuestos
             WHERE usuario_id = $1 AND anio * 12 + mes <= $2::int
             ORDER BY categoria_id, anio DESC, mes DESC) p
       JOIN categorias c ON c.id = p.categoria_id
       WHERE p.monto_presupuestado > 0`,
      [usuarioId, anio * 12 + mes]
    );
    return rows;
  }

  // Todas las categorías con su límite, lo gastado este mes y lo que se suele gastar.
  static async obtener(usuarioId, hoy) {
    const [anio, mes, dia] = hoy.split('-').map(Number);
    const inicio = `${hoy.slice(0, 7)}-01`;
    const [limites, categorias] = await Promise.all([
      this.limitesVigentes(usuarioId, mes, anio),
      pool.query(
        `WITH g AS (
           SELECT categoria_id, monto, fecha FROM gastos
           WHERE usuario_id = $1 AND fecha >= $2::date - make_interval(months => $4) AND fecha <= $3::date
         ), m AS (
           SELECT COUNT(DISTINCT date_trunc('month', fecha)) AS n FROM g WHERE fecha < $2::date
         )
         SELECT c.id, c.nombre, c.icono,
                COALESCE(SUM(g.monto) FILTER (WHERE g.fecha >= $2::date), 0)::float AS gastado,
                COALESCE(ROUND(SUM(g.monto) FILTER (WHERE g.fecha < $2::date) / NULLIF((SELECT n FROM m), 0), 2), 0)::float AS habitual
         FROM categorias c LEFT JOIN g ON g.categoria_id = c.id
         WHERE c.tipo = 'gasto'
         GROUP BY c.id ORDER BY habitual DESC, gastado DESC, c.nombre`,
        [usuarioId, inicio, hoy, MESES_HABITUAL]
      ),
    ]);
    return {
      mes,
      anio,
      diasRestantes: new Date(Date.UTC(anio, mes, 0)).getUTCDate() - dia + 1,
      categorias: categorias.rows.map((c) => ({ ...c, limite: limites.find((l) => l.id === c.id)?.limite ?? null })),
    };
  }

  // Rige desde el mes indicado; los meses anteriores conservan el límite que tenían.
  static async guardar(usuarioId, mes, anio, limites) {
    await pool.query(
      `INSERT INTO presupuestos (usuario_id, categoria_id, monto_presupuestado, mes, anio)
       SELECT $1, l.id, l.monto, $4, $5
       FROM unnest($2::int[], $3::numeric[]) AS l(id, monto)
       JOIN categorias c ON c.id = l.id AND c.tipo = 'gasto'
       ON CONFLICT (usuario_id, categoria_id, anio, mes)
       DO UPDATE SET monto_presupuestado = EXCLUDED.monto_presupuestado, updated_at = CURRENT_TIMESTAMP`,
      [usuarioId, limites.map((l) => l.categoriaId), limites.map((l) => l.monto), mes, anio]
    );
  }
}

module.exports = Presupuesto;
