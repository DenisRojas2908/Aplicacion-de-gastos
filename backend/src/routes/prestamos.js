const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { Prestamo, ErrorPrestamo } = require('../models/Prestamo');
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
    if (error instanceof ErrorPrestamo) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error('Error en préstamos:', error);
    res.status(500).json({ error: 'Error al procesar el préstamo' });
  }
};

const validarId = param('id').isInt({ min: 1, max: 2147483647 }).withMessage('Id inválido').toInt();
const validarFecha = body('fecha').isISO8601({ strict: true }).withMessage('La fecha debe ser válida')
  .isLength({ min: 10, max: 10 }).withMessage('La fecha debe ser válida');
const validarMovimiento = [
  body('monto').isFloat({ min: 0.01, max: 99999999 }).withMessage('El monto debe ser mayor a 0')
    .isDecimal({ decimal_digits: '0,2' }).withMessage('El monto admite hasta 2 decimales'),
  body('descripcion').optional({ values: 'falsy' }).isString().trim().isLength({ max: 255 }).withMessage('La descripción es muy larga'),
  validarFecha,
];
const NOMBRE_INVALIDO = 'Indica la persona (máximo 60 caracteres)';

router.get('/', manejar(async (req, res) => {
  res.json(await Prestamo.obtenerResumen(req.user.id));
}));

router.post('/movimientos', [
  body('persona').isString().withMessage(NOMBRE_INVALIDO).trim().isLength({ min: 1, max: 60 }).withMessage(NOMBRE_INVALIDO),
  body('tipo').isIn(['preste', 'me_pago', 'me_prestaron', 'pague']).withMessage('Tipo de movimiento inválido'),
  ...validarMovimiento,
], manejar(async (req, res) => {
  res.status(201).json(await Prestamo.registrar(req.user.id, req.body));
}));

router.put('/movimientos/:id', [validarId, ...validarMovimiento], manejar(async (req, res) => {
  res.json(await Prestamo.actualizar(req.user.id, req.params.id, req.body));
}));

router.delete('/movimientos/:id', [validarId], manejar(async (req, res) => {
  res.json(await Prestamo.eliminar(req.user.id, req.params.id));
}));

router.post('/personas/:id/perdido', [validarId, validarFecha], manejar(async (req, res) => {
  res.status(201).json(await Prestamo.darPorPerdido(req.user.id, req.params.id, req.body.fecha));
}));

// Gastos e ingresos antiguos que podrían ser préstamos
router.get('/revision', manejar(async (req, res) => {
  res.json(await Prestamo.obtenerRevision(req.user.id));
}));

router.post('/revision', [
  body('items').isArray({ min: 1, max: 200 }).withMessage('Envía entre 1 y 200 registros'),
  body('items.*.origen').isIn(['gasto', 'ingreso']).withMessage('Origen inválido'),
  body('items.*.id').isInt({ min: 1, max: 2147483647 }).withMessage('Id inválido').toInt(),
  body('items.*.decision').isIn(['pendiente', 'saldado', 'normal']).withMessage('Decisión inválida'),
  body('items.*.persona').if((_, { req, path }) => {
    const indice = Number(path.match(/\[(\d+)\]/)[1]);
    return req.body.items[indice]?.decision === 'pendiente';
  }).isString().withMessage(NOMBRE_INVALIDO).trim().isLength({ min: 1, max: 60 }).withMessage(NOMBRE_INVALIDO),
], manejar(async (req, res) => {
  res.json({ guardados: await Prestamo.guardarRevision(req.user.id, req.body.items) });
}));

router.post('/revision/deshacer', [
  body('origen').isIn(['gasto', 'ingreso']).withMessage('Origen inválido'),
  body('id').isInt({ min: 1, max: 2147483647 }).withMessage('Id inválido').toInt(),
], manejar(async (req, res) => {
  await Prestamo.volverARevisar(req.user.id, req.body.origen, req.body.id);
  res.json({ ok: true });
}));

module.exports = router;
