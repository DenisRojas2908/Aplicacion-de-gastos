const pool = require('../config/database');

// Error esperado, con un mensaje apto para el usuario.
class ErrorAhorro extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.status = status;
  }
}

const NO_ENCONTRADA = 'No se encontró la meta';
const NETO = "SUM(CASE WHEN m.tipo = 'retiro' THEN -m.monto ELSE m.monto END)";

const enTransaccion = async (accion) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await accion(client);
    await client.query('COMMIT');
    return resultado;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

// Bloquea la meta: dos retiros simultáneos no pueden dejarla en negativo.
const bloquearMeta = async (client, usuarioId, metaId) => {
  const { rows } = await client.query('SELECT id FROM metas_ahorro WHERE id = $1 AND usuario_id = $2 FOR UPDATE', [metaId, usuarioId]);
  if (!rows.length) throw new ErrorAhorro(NO_ENCONTRADA, 404);
};

const exigirSaldo = async (client, metaId, mensaje) => {
  const { rows } = await client.query(`SELECT COALESCE(${NETO}, 0) < 0 AS negativo FROM ahorro_movimientos m WHERE m.meta_id = $1`, [metaId]);
  if (rows[0].negativo) throw new ErrorAhorro(mensaje);
};

const insertarMovimiento = (client, metaId, { tipo, monto, fecha, descripcion }) => client.query(
  'INSERT INTO ahorro_movimientos (meta_id, tipo, monto, fecha, descripcion) VALUES ($1, $2, $3, $4, $5)',
  [metaId, tipo, monto, fecha, descripcion || null]
);

class Ahorro {
  static async obtener(usuarioId) {
    const { rows: metas } = await pool.query(
      `SELECT a.id, a.nombre, a.lugar, a.objetivo::float AS objetivo, a.fecha_objetivo::text AS fecha_objetivo,
              COALESCE(${NETO}, 0)::float AS ahorrado,
              COALESCE(json_agg(json_build_object('id', m.id, 'tipo', m.tipo, 'monto', m.monto, 'fecha', m.fecha,
                'descripcion', m.descripcion) ORDER BY m.fecha DESC, m.id DESC) FILTER (WHERE m.id IS NOT NULL), '[]') AS movimientos
       FROM metas_ahorro a LEFT JOIN ahorro_movimientos m ON m.meta_id = a.id
       WHERE a.usuario_id = $1
       GROUP BY a.id ORDER BY a.id`,
      [usuarioId]
    );
    return { total: Math.round(metas.reduce((suma, m) => suma + m.ahorrado * 100, 0)) / 100, metas };
  }

  // Aportes menos retiros del periodo. Lo que ya tenía al crear la meta no es ahorro del mes.
  static async netoEntre(usuarioId, desde, hasta) {
    const { rows } = await pool.query(
      `SELECT COALESCE(${NETO}, 0)::float AS neto
       FROM ahorro_movimientos m JOIN metas_ahorro a ON a.id = m.meta_id
       WHERE a.usuario_id = $1 AND m.tipo <> 'inicial' AND m.fecha BETWEEN $2 AND $3`,
      [usuarioId, desde, hasta]
    );
    return rows[0].neto;
  }

  static async crearMeta(usuarioId, { nombre, lugar, objetivo, fechaObjetivo, inicial, fecha }) {
    return enTransaccion(async (client) => {
      const { rows } = await client.query(
        'INSERT INTO metas_ahorro (usuario_id, nombre, lugar, objetivo, fecha_objetivo) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [usuarioId, nombre, lugar || null, objetivo || null, fechaObjetivo || null]
      );
      if (Number(inicial) > 0) await insertarMovimiento(client, rows[0].id, { tipo: 'inicial', monto: inicial, fecha });
      return rows[0];
    });
  }

  static async actualizarMeta(usuarioId, id, { nombre, lugar, objetivo, fechaObjetivo }) {
    const { rowCount } = await pool.query(
      'UPDATE metas_ahorro SET nombre = $3, lugar = $4, objetivo = $5, fecha_objetivo = $6 WHERE id = $1 AND usuario_id = $2',
      [id, usuarioId, nombre, lugar || null, objetivo || null, fechaObjetivo || null]
    );
    if (!rowCount) throw new ErrorAhorro(NO_ENCONTRADA, 404);
  }

  static async eliminarMeta(usuarioId, id) {
    const { rowCount } = await pool.query('DELETE FROM metas_ahorro WHERE id = $1 AND usuario_id = $2', [id, usuarioId]);
    if (!rowCount) throw new ErrorAhorro(NO_ENCONTRADA, 404);
  }

  static async registrar(usuarioId, metaId, movimiento) {
    return enTransaccion(async (client) => {
      await bloquearMeta(client, usuarioId, metaId);
      await insertarMovimiento(client, metaId, movimiento);
      await exigirSaldo(client, metaId, 'No puedes retirar más de lo que tienes en esta meta');
    });
  }

  static async eliminarMovimiento(usuarioId, id) {
    return enTransaccion(async (client) => {
      const { rows } = await client.query(
        'SELECT m.meta_id FROM ahorro_movimientos m JOIN metas_ahorro a ON a.id = m.meta_id WHERE m.id = $1 AND a.usuario_id = $2',
        [id, usuarioId]
      );
      if (!rows.length) throw new ErrorAhorro('No se encontró el movimiento', 404);
      await bloquearMeta(client, usuarioId, rows[0].meta_id);
      await client.query('DELETE FROM ahorro_movimientos WHERE id = $1', [id]);
      await exigirSaldo(client, rows[0].meta_id, 'No se puede eliminar: ya retiraste parte de ese dinero');
    });
  }
}

module.exports = { Ahorro, ErrorAhorro };
