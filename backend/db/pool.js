const { Pool } = require('pg');
const { config } = require('../config');
const { logger } = require('../services/logger');

const dbLogger = logger.child({ module: 'db' });

const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

pool.on('error', (err) => {
  dbLogger.error('Beklenmeyen veritabanı havuzu hatası', { error: err });
});

module.exports = { pool };
