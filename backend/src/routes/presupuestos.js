const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Presupuesto = require('../models/Presupuesto');
const { authenticateToken } = require('../config/auth');

const router = express.Router();
router.use(authenticateToken);

const manejar = (accion) => async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
  }
  try {
    await accion(req, res);
  } catch (error) {
    console.error('Error en presupuestos:', error);
    res.status(500).json({ error: 'Error al procesar el presupuesto' });
  }
};

// Fecha local del usuario: el servidor está en UTC.
const validarHoy = (campo) => campo.isISO8601({ strict: true }).withMessage('La fecha debe ser válida')
  .isLength({ min: 10, max: 10 }).withMessage('La fecha debe ser válida');

router.get('/', [validarHoy(query('hoy'))], manejar(async (req, res) => {
  res.json(await Presupuesto.obtener(req.user.id, req.query.hoy));
}));

router.put('/', [
  validarHoy(body('hoy')),
  body('limites').isArray({ min: 1, max: 100 }).withMessage('Envía al menos un límite'),
  body('limites').custom((limites) => new Set(limites.map((l) => Number(l?.categoriaId))).size === limites.length).withMessage('Hay categorías repetidas'),
  body('limites.*.categoriaId').isInt({ min: 1, max: 2147483647 }).withMessage('Categoría inválida').toInt(),
  body('limites.*.monto').isFloat({ min: 0, max: 99999999 }).withMessage('El límite no puede ser negativo')
    .isDecimal({ decimal_digits: '0,2' }).withMessage('El límite admite hasta 2 decimales'),
], manejar(async (req, res) => {
  const { hoy, limites } = req.body;
  await Presupuesto.guardar(req.user.id, Number(hoy.slice(5, 7)), Number(hoy.slice(0, 4)), limites);
  res.json(await Presupuesto.obtener(req.user.id, hoy));
}));

module.exports = router;
