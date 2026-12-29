const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const pool = require('./config/database');
require('dotenv').config();

// Importar rutas
const authRoutes = require('./routes/auth');
const gastosRoutes = require('./routes/gastos');
const ingresosRoutes = require('./routes/ingresos');
const categoriasRoutes = require('./routes/categorias');
const metodosPagoRoutes = require('./routes/metodos-pago');
const dashboardRoutes = require('./routes/dashboard');
const prestamosRoutes = require('./routes/prestamos');
const ahorroRoutes = require('./routes/ahorro');
const presupuestosRoutes = require('./routes/presupuestos');

const app = express();
const PORT = process.env.PORT || 3001;

// SOLUCIÓN AL ERROR ROJO (Trust Proxy)
// Esto es obligatorio cuando usas rate-limit detrás de un proxy (como Render)
app.set('trust proxy', 1);

// Configuración de rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 600, // cada pantalla hace varias solicitudes
  message: { error: 'Demasiadas solicitudes. Intenta de nuevo en unos minutos.' }
});

// Más estricto donde se prueban contraseñas
const limiterAcceso = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Demasiados intentos. Intenta de nuevo en unos minutos.' }
});

// Middlewares
app.use(helmet());

// --- INICIO DE CONFIGURACIÓN CORS CORREGIDA ---
// Lista blanca de orígenes permitidos
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://finanzas-frontend-49li.onrender.com',
  'http://localhost:3000',
  'capacitor://localhost',
  'http://localhost',       // El que tenías
  'https://localhost',      // <--- ¡AGREGA ESTA LÍNEA NUEVA! (Android Capacitor Secure)
  'http://localhost:3001' 
];

app.use(cors({
  origin: function (origin, callback) {
    // Permitir solicitudes sin origen (como Apps móviles nativas o Postman)
    if (!origin) return callback(null, true);
    
    // Verificar si el origen está en la lista blanca
    if (allowedOrigins.indexOf(origin) !== -1) {
      return callback(null, true);
    } else {
      // Opcional: Para desarrollo, puedes descomentar la siguiente línea para ver quién está fallando
      // console.log('Origen bloqueado por CORS:', origin);
      
      // Si quieres ser estricto, devuelve error. 
      // Si quieres que funcione SÍ o SÍ, cambia el error por 'return callback(null, true);'
      return callback(new Error('No permitido por CORS (Origen: ' + origin + ')'));
    }
  },
  credentials: true
}));
// --- FIN DE CONFIGURACIÓN CORS ---

app.use(morgan('combined'));
app.use(limiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use(['/api/auth/login', '/api/auth/register'], limiterAcceso);
app.use('/api/auth', authRoutes);
app.use('/api/gastos', gastosRoutes);
app.use('/api/ingresos', ingresosRoutes);
app.use('/api/categorias', categoriasRoutes);
app.use('/api/metodos-pago', metodosPagoRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/prestamos', prestamosRoutes);
app.use('/api/ahorro', ahorroRoutes);
app.use('/api/presupuestos', presupuestosRoutes);

// Ruta de prueba
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API de Finanzas Personales funcionando correctamente',
    timestamp: new Date().toISOString()
  });
});

// La visita un cron externo para que ni Render ni Supabase se pausen por inactividad.
// Consulta la base a propósito (/api/health no lo hace) y no expone datos.
app.get('/api/activo', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await pool.query('SELECT id FROM categorias LIMIT 1');
    res.json({ ok: true });
  } catch (error) {
    console.error('Error consultando la base:', error);
    res.status(503).json({ ok: false });
  }
});

// Manejo de errores 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores global
app.use((err, req, res, next) => {
  console.error('Error no manejado:', err);
  res.status(500).json({ 
    error: 'Error interno del servidor',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`📊 API disponible en http://localhost:${PORT}/api`);
});

module.exports = app;