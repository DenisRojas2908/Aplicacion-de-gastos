const express = require('express');
const Dashboard = require('../models/Dashboard');
const Analisis = require('../models/Analisis');
const { authenticateToken } = require('../config/auth');

const router = express.Router();

// Obtener resumen mensual
router.get('/mensual', authenticateToken, async (req, res) => {
  try {
    const { mes, anio } = req.query;
    
    const fechaActual = new Date();
    const mesActual = mes ? parseInt(mes) : fechaActual.getMonth() + 1;
    const anioActual = anio ? parseInt(anio) : fechaActual.getFullYear();

    const resumen = await Dashboard.obtenerResumenMensual(req.user.id, mesActual, anioActual);
    res.json(resumen);
  } catch (error) {
    console.error('Error obteniendo resumen mensual:', error);
    res.status(500).json({ error: 'Error al obtener el resumen mensual' });
  }
});

// Fecha local del usuario: el servidor está en UTC.
const leerHoy = (req) => (/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(req.query.hoy)
  ? req.query.hoy
  : new Date().toISOString().slice(0, 10));

// Totales y categorías de un año
router.get('/analisis-anual', authenticateToken, async (req, res) => {
  try {
    const anio = Number(req.query.anio);
    if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
      return res.status(400).json({ error: 'Año inválido' });
    }
    res.json(await Analisis.obtenerAnio(req.user.id, anio, leerHoy(req)));
  } catch (error) {
    console.error('Error obteniendo análisis anual:', error);
    res.status(500).json({ error: 'Error al obtener el análisis anual' });
  }
});

// Todo lo que muestran Inicio y Análisis para un mes
router.get('/analisis', authenticateToken, async (req, res) => {
  try {
    const mes = Number(req.query.mes);
    const anio = Number(req.query.anio);
    const hoy = leerHoy(req);
    if (!Number.isInteger(mes) || mes < 1 || mes > 12 || !Number.isInteger(anio) || anio < 2000 || anio > 2100) {
      return res.status(400).json({ error: 'Mes o año inválido' });
    }
    res.json(await Analisis.obtener(req.user.id, mes, anio, hoy));
  } catch (error) {
    console.error('Error obteniendo análisis:', error);
    res.status(500).json({ error: 'Error al obtener el análisis' });
  }
});

// Obtener resumen anual
router.get('/anual', authenticateToken, async (req, res) => {
  try {
    const { anio } = req.query;
    const anioActual = anio ? parseInt(anio) : new Date().getFullYear();

    const resumen = await Dashboard.obtenerResumenAnual(req.user.id, anioActual);
    res.json(resumen);
  } catch (error) {
    console.error('Error obteniendo resumen anual:', error);
    res.status(500).json({ error: 'Error al obtener el resumen anual' });
  }
});

// Obtener estadísticas generales
router.get('/estadisticas', authenticateToken, async (req, res) => {
  try {
    const estadisticas = await Dashboard.obtenerEstadisticasGenerales(req.user.id);
    res.json(estadisticas);
  } catch (error) {
    console.error('Error obteniendo estadísticas:', error);
    res.status(500).json({ error: 'Error al obtener las estadísticas' });
  }
});

module.exports = router;