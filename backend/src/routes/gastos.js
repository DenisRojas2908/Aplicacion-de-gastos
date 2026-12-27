const express = require('express');
const { body, validationResult } = require('express-validator');
const Gasto = require('../models/Gasto');
const { authenticateToken } = require('../config/auth');

const router = express.Router();

const CON_QUIEN = ['pareja', 'familia', 'amigos'];

// Claves foráneas: la categoría, subcategoría o medio de pago no existe o no corresponde.
const esReferenciaInvalida = (error) => error.code === '23503';

// Obtener todos los gastos del usuario autenticado
router.get('/', authenticateToken, async (req, res) => {
  try {
    const filtros = {};
    
    if (req.query.mes) filtros.mes = parseInt(req.query.mes);
    if (req.query.anio) filtros.anio = parseInt(req.query.anio);
    if (req.query.categoriaId) filtros.categoriaId = parseInt(req.query.categoriaId);
    if (req.query.fechaInicio) filtros.fechaInicio = req.query.fechaInicio;
    if (req.query.fechaFin) filtros.fechaFin = req.query.fechaFin;

    const gastos = await Gasto.obtenerPorUsuario(req.user.id, filtros);
    res.json(gastos);
  } catch (error) {
    console.error('Error obteniendo gastos:', error);
    res.status(500).json({ error: 'Error al obtener los gastos' });
  }
});

// Descripciones frecuentes para autocompletar el registro
router.get('/sugerencias', authenticateToken, async (req, res) => {
  try {
    res.json(await Gasto.obtenerSugerencias(req.user.id));
  } catch (error) {
    console.error('Error obteniendo sugerencias:', error);
    res.status(500).json({ error: 'Error al obtener las sugerencias' });
  }
});

// Crear varios gastos a la vez (todos o ninguno)
router.post('/lote', authenticateToken, [
  body('gastos').isArray({ min: 1, max: 50 }).withMessage('Envía entre 1 y 50 gastos'),
  body('gastos.*.categoriaId').isInt().withMessage('La categoría es requerida'),
  body('gastos.*.metodoPagoId').isInt().withMessage('El método de pago es requerido'),
  body('gastos.*.monto').isFloat({ gt: 0 }).withMessage('El monto debe ser mayor a 0'),
  body('gastos.*.descripcion').trim().isLength({ min: 1, max: 255 }).withMessage('La descripción es requerida'),
  body('gastos.*.fecha').isISO8601({ strict: true }).withMessage('La fecha debe ser válida'),
  body('gastos.*.subcategoriaId').optional({ values: 'null' }).isInt(),
  body('gastos.*.conQuien').optional({ values: 'null' }).isIn(CON_QUIEN)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
    }

    const creados = await Gasto.crearLote(req.user.id, req.body.gastos);
    res.status(201).json({ creados });
  } catch (error) {
    if (esReferenciaInvalida(error)) {
      return res.status(400).json({ error: 'Categoría, subcategoría o método de pago inválido' });
    }
    console.error('Error creando gastos en lote:', error);
    res.status(500).json({ error: 'Error al crear los gastos' });
  }
});

// Crear un nuevo gasto (CORREGIDO)
router.post('/', authenticateToken, [
  body('categoriaId').isInt().withMessage('La categoría es requerida'),
  body('metodoPagoId').isInt().withMessage('El método de pago es requerido'),
  body('monto').isFloat({ min: 0 }).withMessage('El monto debe ser un número positivo'),
  body('descripcion').trim().isLength({ min: 1 }).withMessage('La descripción es requerida'),
  // La fecha es opcional (abajo se usa la actual), pero si llega debe ser válida
  body('fecha').optional({ values: 'falsy' }).isISO8601().withMessage('La fecha debe ser válida'),
  body('subcategoriaId').optional({ values: 'null' }).isInt(),
  body('conQuien').optional({ values: 'null' }).isIn(CON_QUIEN)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { categoriaId, metodoPagoId, monto, descripcion, fecha, subcategoriaId, conQuien } = req.body;

    // Lógica de seguridad: Si no envían fecha, usamos la actual
    const fechaFinal = fecha || new Date();

    const gasto = await Gasto.crear({
      usuarioId: req.user.id,
      categoriaId,
      metodoPagoId,
      monto,
      descripcion,
      fecha: fechaFinal, // Usamos la fecha asegurada
      subcategoriaId,
      conQuien
    });

    res.status(201).json(gasto);
  } catch (error) {
    if (esReferenciaInvalida(error)) {
      return res.status(400).json({ error: 'Categoría, subcategoría o método de pago inválido' });
    }
    console.error('Error creando gasto:', error);
    res.status(500).json({ error: 'Error al crear el gasto' });
  }
});

// Obtener un gasto específico
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const gasto = await Gasto.obtenerPorId(parseInt(req.params.id), req.user.id);
    if (!gasto) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }
    res.json(gasto);
  } catch (error) {
    console.error('Error obteniendo gasto:', error);
    res.status(500).json({ error: 'Error al obtener el gasto' });
  }
});

// Actualizar un gasto
router.put('/:id', authenticateToken, [
  body('monto').optional().isFloat({ min: 0 }).withMessage('El monto debe ser un número positivo'),
  body('descripcion').optional().trim().isLength({ min: 1 }).withMessage('La descripción no puede estar vacía'),
  body('fecha').optional().isISO8601().withMessage('La fecha debe ser válida'),
  body('subcategoriaId').optional({ values: 'null' }).isInt(),
  body('conQuien').optional({ values: 'null' }).isIn(CON_QUIEN)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const datos = {};
    if (req.body.categoriaId !== undefined) datos.categoriaId = req.body.categoriaId;
    if (req.body.metodoPagoId !== undefined) datos.metodoPagoId = req.body.metodoPagoId;
    if (req.body.monto !== undefined) datos.monto = req.body.monto;
    if (req.body.descripcion !== undefined) datos.descripcion = req.body.descripcion;
    if (req.body.fecha !== undefined) datos.fecha = req.body.fecha;
    if (req.body.subcategoriaId !== undefined) datos.subcategoriaId = req.body.subcategoriaId;
    if (req.body.conQuien !== undefined) datos.conQuien = req.body.conQuien;

    const gasto = await Gasto.actualizar(parseInt(req.params.id), req.user.id, datos);
    if (!gasto) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }
    res.json(gasto);
  } catch (error) {
    if (esReferenciaInvalida(error)) {
      return res.status(400).json({ error: 'Categoría, subcategoría o método de pago inválido' });
    }
    console.error('Error actualizando gasto:', error);
    res.status(500).json({ error: 'Error al actualizar el gasto' });
  }
});

// Eliminar un gasto
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const gasto = await Gasto.eliminar(parseInt(req.params.id), req.user.id);
    if (!gasto) {
      return res.status(404).json({ error: 'Gasto no encontrado' });
    }
    res.json({ mensaje: 'Gasto eliminado exitosamente' });
  } catch (error) {
    console.error('Error eliminando gasto:', error);
    res.status(500).json({ error: 'Error al eliminar el gasto' });
  }
});

// Obtener totales por categoría
router.get('/estadisticas/categorias', authenticateToken, async (req, res) => {
  try {
    const { mes, anio } = req.query;
    
    if (!mes || !anio) {
      return res.status(400).json({ error: 'Mes y año son requeridos' });
    }

    const totales = await Gasto.obtenerTotalesPorCategoria(
      req.user.id, 
      parseInt(mes), 
      parseInt(anio)
    );
    res.json(totales);
  } catch (error) {
    console.error('Error obteniendo totales por categoría:', error);
    res.status(500).json({ error: 'Error al obtener los totales por categoría' });
  }
});

// Obtener totales por método de pago
router.get('/estadisticas/metodos-pago', authenticateToken, async (req, res) => {
  try {
    const { mes, anio } = req.query;
    
    if (!mes || !anio) {
      return res.status(400).json({ error: 'Mes y año son requeridos' });
    }

    const totales = await Gasto.obtenerTotalesPorMetodoPago(
      req.user.id, 
      parseInt(mes), 
      parseInt(anio)
    );
    res.json(totales);
  } catch (error) {
    console.error('Error obteniendo totales por método de pago:', error);
    res.status(500).json({ error: 'Error al obtener los totales por método de pago' });
  }
});

module.exports = router;  