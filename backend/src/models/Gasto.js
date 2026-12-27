const pool = require('../config/database');

class Gasto {
  static async crear({ usuarioId, categoriaId, metodoPagoId, monto, descripcion, fecha, subcategoriaId, conQuien }) {
    // CORRECCIÓN 1: Manejo robusto de fechas
    // Si no hay fecha, usamos la de hoy.
    const fechaInput = fecha || new Date();
    const fechaObj = new Date(fechaInput);

    // CORRECCIÓN 2: Usamos UTC para extraer mes y año
    // Esto evita que "1 de Agosto" se convierta en "31 de Julio" por culpa de la zona horaria.
    const mes = fechaObj.getUTCMonth() + 1; 
    const anio = fechaObj.getUTCFullYear();

    const query = `
      INSERT INTO gastos (usuario_id, categoria_id, metodo_pago_id, monto, descripcion, fecha, mes, anio, subcategoria_id, con_quien)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;
    // Usamos fechaInput directo
    const values = [usuarioId, categoriaId, metodoPagoId, monto, descripcion, fechaInput, mes, anio, subcategoriaId || null, conQuien || null];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  // Un solo INSERT: se guardan todos los gastos o ninguno.
  static async crearLote(usuarioId, gastos) {
    const values = [usuarioId];
    const filas = gastos.map((g) => {
      const p = [g.categoriaId, g.metodoPagoId, g.monto, g.descripcion, g.fecha, g.subcategoriaId || null, g.conQuien || null]
        .map((valor) => `$${values.push(valor)}`);
      return `($1, ${p[0]}, ${p[1]}, ${p[2]}, ${p[3]}, ${p[4]}::date,
        EXTRACT(MONTH FROM ${p[4]}::date), EXTRACT(YEAR FROM ${p[4]}::date), ${p[5]}, ${p[6]})`;
    });
    const query = `
      INSERT INTO gastos (usuario_id, categoria_id, metodo_pago_id, monto, descripcion, fecha, mes, anio, subcategoria_id, con_quien)
      VALUES ${filas.join(', ')}
      RETURNING id
    `;
    const result = await pool.query(query, values);
    return result.rowCount;
  }

  // Descripciones ya usadas, con su clasificación más reciente, para autocompletar.
  static async obtenerSugerencias(usuarioId) {
    const sugerenciasQuery = `
      SELECT DISTINCT ON (LOWER(TRIM(descripcion)))
             TRIM(descripcion) AS descripcion, monto, categoria_id, subcategoria_id, con_quien,
             COUNT(*) FILTER (WHERE fecha >= CURRENT_DATE - 90)
               OVER (PARTITION BY LOWER(TRIM(descripcion)))::int AS usos_recientes
      FROM gastos
      WHERE usuario_id = $1 AND fecha >= CURRENT_DATE - 365 AND TRIM(descripcion) <> ''
      ORDER BY LOWER(TRIM(descripcion)), fecha DESC, id DESC
    `;
    // El medio de pago cambia con el tiempo: se sugiere el más usado del último mes.
    const metodoQuery = `
      SELECT metodo_pago_id
      FROM gastos
      WHERE usuario_id = $1 AND fecha >= CURRENT_DATE - 30
      GROUP BY metodo_pago_id
      ORDER BY COUNT(*) DESC
      LIMIT 1
    `;
    const [sugerencias, metodo] = await Promise.all([
      pool.query(sugerenciasQuery, [usuarioId]),
      pool.query(metodoQuery, [usuarioId])
    ]);
    return {
      sugerencias: sugerencias.rows.sort((a, b) => b.usos_recientes - a.usos_recientes),
      metodoPagoHabitualId: metodo.rows[0]?.metodo_pago_id || null
    };
  }

  static async obtenerPorUsuario(usuarioId, filtros = {}) {
    let query = `
      SELECT g.*, c.nombre as categoria_nombre, c.icono as categoria_icono, c.color as categoria_color,
             mp.nombre as metodo_pago_nombre, mp.icono as metodo_pago_icono, s.nombre as subcategoria_nombre
      FROM gastos g
      JOIN categorias c ON g.categoria_id = c.id
      LEFT JOIN subcategorias s ON g.subcategoria_id = s.id
      JOIN metodos_pago mp ON g.metodo_pago_id = mp.id
      WHERE g.usuario_id = $1
    `;
    const values = [usuarioId];
    let paramIndex = 1;

    if (filtros.mes && filtros.anio) {
      paramIndex++;
      query += ` AND g.mes = $${paramIndex}`;
      values.push(filtros.mes);
      paramIndex++;
      query += ` AND g.anio = $${paramIndex}`;
      values.push(filtros.anio);
    }

    if (filtros.categoriaId) {
      paramIndex++;
      query += ` AND g.categoria_id = $${paramIndex}`;
      values.push(filtros.categoriaId);
    }

    if (filtros.fechaInicio && filtros.fechaFin) {
      paramIndex++;
      query += ` AND g.fecha >= $${paramIndex}`;
      values.push(filtros.fechaInicio);
      paramIndex++;
      query += ` AND g.fecha <= $${paramIndex}`;
      values.push(filtros.fechaFin);
    }

    // Ordenamos por fecha descendente (lo más nuevo primero)
    query += ' ORDER BY g.fecha DESC, g.created_at DESC';

    const result = await pool.query(query, values);
    return result.rows;
  }

  static async obtenerPorId(id, usuarioId) {
    const query = `
      SELECT g.*, c.nombre as categoria_nombre, c.icono as categoria_icono, c.color as categoria_color,
             mp.nombre as metodo_pago_nombre, mp.icono as metodo_pago_icono, s.nombre as subcategoria_nombre
      FROM gastos g
      JOIN categorias c ON g.categoria_id = c.id
      LEFT JOIN subcategorias s ON g.subcategoria_id = s.id
      JOIN metodos_pago mp ON g.metodo_pago_id = mp.id
      WHERE g.id = $1 AND g.usuario_id = $2
    `;
    const result = await pool.query(query, [id, usuarioId]);
    return result.rows[0];
  }

  static async actualizar(id, usuarioId, datos) {
    const campos = [];
    const values = [];
    let paramIndex = 0;

    if (datos.categoriaId !== undefined) {
      paramIndex++;
      campos.push(`categoria_id = $${paramIndex}`);
      values.push(datos.categoriaId);

      // Clientes sin subcategorías (app Android anterior): al cambiar de categoría, la anterior ya no aplica.
      if (datos.subcategoriaId === undefined) {
        campos.push(`subcategoria_id = CASE WHEN categoria_id = $${paramIndex} THEN subcategoria_id END`);
      }
    }

    if (datos.subcategoriaId !== undefined) {
      paramIndex++;
      campos.push(`subcategoria_id = $${paramIndex}`);
      values.push(datos.subcategoriaId);
    }

    if (datos.conQuien !== undefined) {
      paramIndex++;
      campos.push(`con_quien = $${paramIndex}`);
      values.push(datos.conQuien);
    }

    if (datos.metodoPagoId !== undefined) {
      paramIndex++;
      campos.push(`metodo_pago_id = $${paramIndex}`);
      values.push(datos.metodoPagoId);
    }

    if (datos.monto !== undefined) {
      paramIndex++;
      campos.push(`monto = $${paramIndex}`);
      values.push(datos.monto);
    }

    if (datos.descripcion !== undefined) {
      paramIndex++;
      campos.push(`descripcion = $${paramIndex}`);
      values.push(datos.descripcion);
    }

    if (datos.fecha !== undefined) {
      paramIndex++;
      campos.push(`fecha = $${paramIndex}`);
      values.push(datos.fecha);
      
      const fechaObj = new Date(datos.fecha);
      paramIndex++;
      campos.push(`mes = $${paramIndex}`);
      values.push(fechaObj.getUTCMonth() + 1); // CORREGIDO: UTC
      
      paramIndex++;
      campos.push(`anio = $${paramIndex}`);
      values.push(fechaObj.getUTCFullYear()); // CORREGIDO: UTC
    }

    if (campos.length === 0) {
      throw new Error('No hay campos para actualizar');
    }

    paramIndex++;
    campos.push(`updated_at = CURRENT_TIMESTAMP`);
    
    paramIndex++;
    const query = `UPDATE gastos SET ${campos.join(', ')} WHERE id = $${paramIndex - 1} AND usuario_id = $${paramIndex} RETURNING *`;
    values.push(id, usuarioId);

    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async eliminar(id, usuarioId) {
    const query = 'DELETE FROM gastos WHERE id = $1 AND usuario_id = $2 RETURNING id';
    const result = await pool.query(query, [id, usuarioId]);
    return result.rows[0];
  }

  static async obtenerTotalesPorCategoria(usuarioId, mes, anio) {
    const query = `
      SELECT c.id, 
             c.nombre as categoria_nombre, 
             c.icono as categoria_icono, 
             c.color as categoria_color, 
             SUM(g.monto) as total, 
             COUNT(g.id) as cantidad
      FROM categorias c
      LEFT JOIN gastos g ON c.id = g.categoria_id AND g.usuario_id = $1 AND g.mes = $2 AND g.anio = $3
      WHERE c.tipo = 'gasto'
      GROUP BY c.id, c.nombre, c.icono, c.color
      ORDER BY total DESC NULLS LAST
    `;
    const result = await pool.query(query, [usuarioId, mes, anio]);
    return result.rows;
  }

  static async obtenerTotalesPorMetodoPago(usuarioId, mes, anio) {
    const query = `
      SELECT mp.id, mp.nombre, mp.icono, SUM(g.monto) as total, COUNT(g.id) as cantidad
      FROM metodos_pago mp
      LEFT JOIN gastos g ON mp.id = g.metodo_pago_id AND g.usuario_id = $1 AND g.mes = $2 AND g.anio = $3
      WHERE mp.activo = TRUE
      GROUP BY mp.id, mp.nombre, mp.icono
      ORDER BY total DESC NULLS LAST
    `;
    const result = await pool.query(query, [usuarioId, mes, anio]);
    return result.rows;
  }
}

module.exports = Gasto;