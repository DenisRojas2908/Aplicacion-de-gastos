const pool = require('../config/database');

// Saldo positivo: la persona me debe. Saldo negativo: yo le debo.
const SIGNO = { preste: 1, pague: 1, me_pago: -1, me_prestaron: -1, perdonado: -1 };

const CATEGORIAS_PRESTAMO = ['préstamos a terceros', 'deudas'];
const PALABRAS_PRESTAMO = '\\m(presta|prestamo|préstamo|paga|pagó|debe|deuda)\\M|\\mdevol';

// Error esperado, con un mensaje apto para el usuario.
class ErrorPrestamo extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje);
    this.status = status;
  }
}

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

const aCentimos = (monto) => Math.round(Number(monto) * 100);

const calcularSaldo = (movimientos) =>
  movimientos.reduce((suma, m) => suma + SIGNO[m.tipo] * aCentimos(m.monto), 0);

// Los pagos cubren primero lo más antiguo: devuelve la fecha del primer monto aún sin cubrir.
const calcularDesde = (movimientos, saldo) => {
  if (saldo === 0) return null;
  const aFavor = movimientos.filter((m) => SIGNO[m.tipo] === Math.sign(saldo));
  let cubierto = movimientos
    .filter((m) => SIGNO[m.tipo] !== Math.sign(saldo))
    .reduce((suma, m) => suma + aCentimos(m.monto), 0);
  for (const m of aFavor) {
    cubierto -= aCentimos(m.monto);
    if (cubierto < 0) return m.fecha;
  }
  return null;
};

// El UPDATE bloquea la fila: dos pagos simultáneos no pueden superar el saldo.
const obtenerOCrearPersona = async (client, usuarioId, nombre) => {
  const { rows } = await client.query(
    `INSERT INTO personas (usuario_id, nombre) VALUES ($1, $2)
     ON CONFLICT (usuario_id, LOWER(nombre)) DO UPDATE SET nombre = personas.nombre
     RETURNING id, nombre`,
    [usuarioId, nombre]
  );
  return rows[0];
};

const saldoDePersona = async (client, personaId) => {
  const { rows } = await client.query(
    'SELECT tipo, monto FROM prestamo_movimientos WHERE persona_id = $1 AND NOT saldado',
    [personaId]
  );
  return calcularSaldo(rows);
};

const borrarPersonaSinMovimientos = (client, usuarioId, personaId) =>
  client.query(
    `DELETE FROM personas p WHERE id = $1 AND usuario_id = $2
     AND NOT EXISTS (SELECT 1 FROM prestamo_movimientos m WHERE m.persona_id = p.id)`,
    [personaId, usuarioId]
  );

const CANDIDATOS = `
  SELECT 'gasto' AS origen, g.id, g.fecha::text AS fecha, g.monto, g.descripcion, c.nombre AS grupo
  FROM gastos g JOIN categorias c ON c.id = g.categoria_id
  WHERE g.usuario_id = $1 AND NOT g.prestamo_revisado AND LOWER(c.nombre) = ANY($2)
  UNION ALL
  SELECT 'ingreso', i.id, i.fecha::text, i.monto, i.descripcion, 'Ingresos'
  FROM ingresos i
  WHERE i.usuario_id = $1 AND NOT i.prestamo_revisado
    AND (i.descripcion ~* $3 OR i.tipo = 'devolucion' OR EXISTS (
      SELECT 1 FROM personas p WHERE p.usuario_id = $1 AND starts_with(LOWER(i.descripcion), LOWER(p.nombre))))
`;

const RESTAURAR = {
  gasto: `
    INSERT INTO gastos (id, usuario_id, categoria_id, metodo_pago_id, monto, descripcion, fecha, mes, anio,
                        es_recurrente, created_at, subcategoria_id, con_quien)
    SELECT id, usuario_id, categoria_id, metodo_pago_id, monto, descripcion, fecha, mes, anio,
           es_recurrente, created_at, subcategoria_id, con_quien
    FROM jsonb_populate_record(NULL::gastos, $1)`,
  ingreso: `
    INSERT INTO ingresos (id, usuario_id, monto, descripcion, fecha, mes, anio, created_at, tipo)
    SELECT id, usuario_id, monto, descripcion, fecha, mes, anio, created_at, tipo
    FROM jsonb_populate_record(NULL::ingresos, $1)`,
};

const TABLA = { gasto: 'gastos', ingreso: 'ingresos' };

class Prestamo {
  static async obtenerResumen(usuarioId) {
    const [personas, movimientos, porRevisar] = await Promise.all([
      pool.query('SELECT id, nombre FROM personas WHERE usuario_id = $1 ORDER BY LOWER(nombre)', [usuarioId]),
      pool.query(
        `SELECT id, persona_id, tipo, monto, descripcion, fecha::text AS fecha, origen_tabla
         FROM prestamo_movimientos
         WHERE usuario_id = $1 AND NOT saldado
         ORDER BY fecha, id`,
        [usuarioId]
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM (${CANDIDATOS}) c`, [usuarioId, CATEGORIAS_PRESTAMO, PALABRAS_PRESTAMO]),
    ]);

    const lista = personas.rows.map((persona) => {
      const propios = movimientos.rows.filter((m) => m.persona_id === persona.id);
      const saldo = calcularSaldo(propios);
      return { ...persona, saldo: saldo / 100, desde: calcularDesde(propios, saldo), movimientos: propios.reverse() };
    });
    const sumar = (signo) =>
      lista.reduce((suma, p) => suma + (Math.sign(p.saldo) === signo ? aCentimos(Math.abs(p.saldo)) : 0), 0) / 100;

    return { meDeben: sumar(1), debo: sumar(-1), personas: lista, porRevisar: porRevisar.rows[0].total };
  }

  static async registrar(usuarioId, { persona, tipo, monto, descripcion, fecha }) {
    return enTransaccion(async (client) => {
      const { id, nombre } = await obtenerOCrearPersona(client, usuarioId, persona);
      if (tipo === 'me_pago' || tipo === 'pague') {
        const saldo = await saldoDePersona(client, id);
        const pendiente = tipo === 'me_pago' ? saldo : -saldo;
        if (aCentimos(monto) > pendiente) {
          throw new ErrorPrestamo(
            pendiente > 0
              ? `El pago supera lo pendiente con ${nombre} (S/ ${(pendiente / 100).toFixed(2)})`
              : `No hay nada pendiente con ${nombre}`
          );
        }
      }
      const { rows } = await client.query(
        `INSERT INTO prestamo_movimientos (usuario_id, persona_id, tipo, monto, descripcion, fecha)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, persona_id, tipo, monto, descripcion, fecha::text AS fecha`,
        [usuarioId, id, tipo, monto, descripcion || null, fecha]
      );
      return rows[0];
    });
  }

  static async actualizar(usuarioId, id, { monto, descripcion, fecha }) {
    const { rows } = await pool.query(
      `UPDATE prestamo_movimientos SET monto = $3, descripcion = $4, fecha = $5
       WHERE id = $1 AND usuario_id = $2 AND tipo <> 'perdonado'
       RETURNING id, persona_id, tipo, monto, descripcion, fecha::text AS fecha`,
      [id, usuarioId, monto, descripcion || null, fecha]
    );
    if (!rows[0]) throw new ErrorPrestamo('Movimiento no encontrado', 404);
    return rows[0];
  }

  // Si salió de un gasto o ingreso, lo devuelve a su lugar tal como estaba.
  static async eliminar(usuarioId, id) {
    return enTransaccion(async (client) => {
      const { rows } = await client.query(
        `DELETE FROM prestamo_movimientos WHERE id = $1 AND usuario_id = $2
         RETURNING persona_id, gasto_id, origen_tabla, origen`,
        [id, usuarioId]
      );
      const movimiento = rows[0];
      if (!movimiento) throw new ErrorPrestamo('Movimiento no encontrado', 404);
      if (movimiento.gasto_id) {
        await client.query('DELETE FROM gastos WHERE id = $1 AND usuario_id = $2', [movimiento.gasto_id, usuarioId]);
      }
      if (movimiento.origen) {
        await client.query(RESTAURAR[movimiento.origen_tabla], [movimiento.origen]);
      }
      if (movimiento.persona_id) await borrarPersonaSinMovimientos(client, usuarioId, movimiento.persona_id);
      return { restaurado: movimiento.origen_tabla };
    });
  }

  // El dinero que no volverá pasa a ser un gasto real y la deuda queda en cero.
  static async darPorPerdido(usuarioId, personaId, fecha) {
    return enTransaccion(async (client) => {
      const persona = (await client.query(
        'SELECT id, nombre FROM personas WHERE id = $1 AND usuario_id = $2 FOR UPDATE',
        [personaId, usuarioId]
      )).rows[0];
      if (!persona) throw new ErrorPrestamo('Persona no encontrada', 404);
      const saldo = await saldoDePersona(client, personaId);
      if (saldo <= 0) throw new ErrorPrestamo(`${persona.nombre} no te debe nada`);

      const gasto = await client.query(
        `INSERT INTO gastos (usuario_id, categoria_id, metodo_pago_id, monto, descripcion, fecha, mes, anio, prestamo_revisado)
         SELECT $1,
                (SELECT id FROM categorias WHERE tipo = 'gasto' AND LOWER(nombre) IN ('préstamos a terceros', 'otros')
                 ORDER BY LOWER(nombre) = 'otros' LIMIT 1),
                COALESCE((SELECT metodo_pago_id FROM gastos WHERE usuario_id = $1 AND metodo_pago_id IS NOT NULL ORDER BY fecha DESC, id DESC LIMIT 1),
                         (SELECT id FROM metodos_pago ORDER BY orden, id LIMIT 1)),
                $2, $3, $4::date, EXTRACT(MONTH FROM $4::date), EXTRACT(YEAR FROM $4::date), TRUE
         RETURNING id`,
        [usuarioId, saldo / 100, `Préstamo no devuelto: ${persona.nombre}`, fecha]
      );
      await client.query(
        `INSERT INTO prestamo_movimientos (usuario_id, persona_id, tipo, monto, descripcion, fecha, gasto_id)
         VALUES ($1, $2, 'perdonado', $3, 'No me pagó', $4, $5)`,
        [usuarioId, personaId, saldo / 100, fecha, gasto.rows[0].id]
      );
      return { monto: saldo / 100 };
    });
  }

  static async obtenerRevision(usuarioId) {
    const [pendientes, movidos, confirmados] = await Promise.all([
      pool.query(`${CANDIDATOS} ORDER BY fecha DESC, id DESC`, [usuarioId, CATEGORIAS_PRESTAMO, PALABRAS_PRESTAMO]),
      pool.query(
        `SELECT m.id AS movimiento_id, m.origen_tabla AS origen, m.fecha::text AS fecha, m.monto, m.descripcion,
                CASE WHEN m.saldado THEN 'saldado' ELSE 'pendiente' END AS decision, p.nombre AS persona
         FROM prestamo_movimientos m LEFT JOIN personas p ON p.id = m.persona_id
         WHERE m.usuario_id = $1 AND m.origen IS NOT NULL`,
        [usuarioId]
      ),
      pool.query(
        `SELECT 'gasto' AS origen, id, fecha::text AS fecha, monto, descripcion, 'normal' AS decision
         FROM gastos g WHERE usuario_id = $1 AND prestamo_revisado
           AND NOT EXISTS (SELECT 1 FROM prestamo_movimientos m WHERE m.gasto_id = g.id)
         UNION ALL
         SELECT 'ingreso', id, fecha::text, monto, descripcion, 'normal'
         FROM ingresos WHERE usuario_id = $1 AND prestamo_revisado`,
        [usuarioId]
      ),
    ]);
    const revisados = [...movidos.rows, ...confirmados.rows].sort((a, b) => b.fecha.localeCompare(a.fecha));
    return { pendientes: pendientes.rows, revisados };
  }

  // Todas las decisiones se guardan juntas o ninguna.
  static async guardarRevision(usuarioId, items) {
    return enTransaccion(async (client) => {
      for (const { origen, id, decision, persona } of items) {
        const tabla = TABLA[origen];
        if (decision === 'normal') {
          const { rowCount } = await client.query(
            `UPDATE ${tabla} SET prestamo_revisado = TRUE WHERE id = $1 AND usuario_id = $2`,
            [id, usuarioId]
          );
          if (!rowCount) throw new ErrorPrestamo('Un registro ya no existe. Recarga la página.', 409);
          continue;
        }
        const { rows } = await client.query(
          `DELETE FROM ${tabla} t WHERE id = $1 AND usuario_id = $2 RETURNING to_jsonb(t) AS fila`,
          [id, usuarioId]
        );
        if (!rows[0]) throw new ErrorPrestamo('Un registro ya no existe. Recarga la página.', 409);
        const { fila } = rows[0];
        const saldado = decision === 'saldado';
        const personaId = saldado ? null : (await obtenerOCrearPersona(client, usuarioId, persona)).id;
        const tipo = origen === 'gasto' ? 'preste' : saldado ? 'me_pago' : 'me_prestaron';
        await client.query(
          `INSERT INTO prestamo_movimientos (usuario_id, persona_id, tipo, monto, descripcion, fecha, saldado, origen_tabla, origen)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [usuarioId, personaId, tipo, fila.monto, fila.descripcion, fila.fecha, saldado, origen, fila]
        );
      }
      return items.length;
    });
  }

  static async volverARevisar(usuarioId, origen, id) {
    const { rowCount } = await pool.query(
      `UPDATE ${TABLA[origen]} SET prestamo_revisado = FALSE WHERE id = $1 AND usuario_id = $2`,
      [id, usuarioId]
    );
    if (!rowCount) throw new ErrorPrestamo('Registro no encontrado', 404);
  }
}

module.exports = { Prestamo, ErrorPrestamo };
