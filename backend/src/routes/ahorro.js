const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { Ahorro, ErrorAhorro } = require('../models/Ahorro');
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
    if (error instanceof ErrorAhorro) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error('Error en ahorro:', error);
    res.status(500).json({ error: 'Error al procesar el ahorro' });
  }
};

const opcional = (campo) => body(campo).optional({ values: 'falsy' });
const esMonto = (campo, nombre) => campo.isFloat({ min: 0.01, max: 99999999 }).withMessage(`${nombre} debe ser mayor a 0`)
  .isDecimal({ decimal_digits: '0,2' }).withMessage(`${nombre} admite hasta 2 decimales`);
const esFecha = (campo) => campo.isISO8601({ strict: true }).withMessage('La fecha debe ser válida')
  .isLength({ min: 10, max: 10 }).withMessage('La fecha debe ser válida');

const validarId = param('id').isInt({ min: 1, max: 2147483647 }).withMessage('Id inválido').toInt();
const validarMeta = [
  body('nombre').isString().withMessage('Indica un nombre').trim().isLength({ min: 1, max: 60 }).withMessage('Indica un nombre (máximo 60 caracteres)'),
  opcional('lugar').isString().trim().isLength({ max: 60 }).withMessage('El lugar es muy largo'),
  esMonto(opcional('objetivo'), 'El objetivo'),
  esFecha(opcional('fechaObjetivo')),
];

router.get('/', manejar(async (req, res) => {
  res.json(await Ahorro.obtener(req.user.id));
}));

router.post('/metas', [...validarMeta, esMonto(opcional('inicial'), 'Lo que ya tienes'), esFecha(body('fecha'))], manejar(async (req, res) => {
  res.status(201).json(await Ahorro.crearMeta(req.user.id, req.body));
}));

router.put('/metas/:id', [validarId, ...validarMeta], manejar(async (req, res) => {
  await Ahorro.actualizarMeta(req.user.id, req.params.id, req.body);
  res.json({ ok: true });
}));

router.delete('/metas/:id', [validarId], manejar(async (req, res) => {
  await Ahorro.eliminarMeta(req.user.id, req.params.id);
  res.json({ ok: true });
}));

router.post('/metas/:id/movimientos', [
  validarId,
  body('tipo').isIn(['aporte', 'retiro']).withMessage('Tipo de movimiento inválido'),
  esMonto(body('monto'), 'El monto'),
  esFecha(body('fecha')),
  opcional('descripcion').isString().trim().isLength({ max: 255 }).withMessage('La descripción es muy larga'),
], manejar(async (req, res) => {
  await Ahorro.registrar(req.user.id, req.params.id, req.body);
  res.status(201).json({ ok: true });
}));

router.delete('/movimientos/:id', [validarId], manejar(async (req, res) => {
  await Ahorro.eliminarMovimiento(req.user.id, req.params.id);
  res.json({ ok: true });
}));

module.exports = router;
