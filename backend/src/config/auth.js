const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

// Valor de ejemplo, solo para desarrollo: es público porque está en este repositorio.
const JWT_SECRET_EJEMPLO = 'tu_secreto_jwt_muy_seguro';
const JWT_SECRET = process.env.JWT_SECRET || JWT_SECRET_EJEMPLO;

// Con el valor de ejemplo, cualquiera podría falsificar tokens y entrar a una cuenta.
if (process.env.NODE_ENV === 'production' && JWT_SECRET === JWT_SECRET_EJEMPLO) {
  throw new Error('Configura JWT_SECRET con un valor propio y aleatorio');
}

const JWT_EXPIRES_IN = '7d';

const hashPassword = async (password) => {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
};

const comparePassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

const generateToken = (payload) => {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
};

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Token no proporcionado' });
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }

  req.user = decoded;
  next();
};

module.exports = {
  hashPassword,
  comparePassword,
  generateToken,
  verifyToken,
  authenticateToken
};