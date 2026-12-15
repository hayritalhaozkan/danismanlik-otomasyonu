const jwt = require('jsonwebtoken');
const { config } = require('../config');

const JWT_SECRET = config.jwtSecret;

function isDepartmentHead(user) {
  return Boolean(user && (user.is_department_head || user.rol === 'BOLUM_BASKANI'));
}

function isAdvisorUser(user) {
  return Boolean(user && (user.is_advisor || user.rol === 'DANISMAN' || user.rol === 'BOLUM_BASKANI'));
}

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Erişim engellendi: Oturum anahtarı (JWT token) bulunamadı.'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, decodedUser) => {
    if (err) {
      return res.status(403).json({
        success: false,
        error: 'Geçersiz veya süresi dolmuş oturum anahtarı.'
      });
    }
    req.user = decodedUser;
    next();
  });
};

module.exports = {
  authenticateToken,
  isDepartmentHead,
  isAdvisorUser
};
