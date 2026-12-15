const { config } = require('./config');
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const openapiSpec = require('./openapi.json');

const { pool } = require('./db/pool');
const { ensureDatabaseTables } = require('./db/schema');
const { seedDemoArchivedStudent } = require('./seedArchiveDemo');
const { loadSavedDataApiUrl } = require('./services/systemSettingsService');
const { universityApi } = require('./services/universityClient');
const { logger } = require('./services/logger');
const { requestLogger } = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const advisorsRoutes = require('./routes/advisors.routes');
const scholarshipRoutes = require('./routes/scholarship.routes');
const officeHoursRoutes = require('./routes/officeHours.routes');
const documentsRoutes = require('./routes/documents.routes');
const archiveRoutes = require('./routes/archive.routes');
const logsRoutes = require('./routes/logs.routes');
const systemSettingsRoutes = require('./routes/systemSettings.routes');
const studentsRoutes = require('./routes/students.routes');

const app = express();
const PORT = config.port;
const appLogger = logger.child({ module: 'app' });

ensureDatabaseTables()
  .then(async () => {
    if (require.main === module) {
      await loadSavedDataApiUrl();
      if (
        process.env.NODE_ENV !== 'production' &&
        process.env.DISABLE_DEMO_SEED !== 'true'
      ) {
        await seedDemoArchivedStudent(pool);
      }
    }
  })
  .catch((error) => {
    appLogger.error('Veritabanı şeması hazırlanırken hata oluştu', { error });
  });

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id', 'Content-Disposition']
}));

app.use(requestLogger);
app.use(express.json({ limit: '10mb' }));

// Swagger UI
app.get('/api-docs/openapi.json', (req, res) => {
  res.json(openapiSpec);
});
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(null, {
  swaggerOptions: {
    urls: [
      { url: '/api-docs/openapi.json', name: 'Uygulama API’si (Frontend ↔ Backend)' },
      { url: config.universityApiOpenApiUrl, name: 'Selçuk Test API' }
    ],
    'urls.primaryName': 'Uygulama API’si (Frontend ↔ Backend)'
  }
}));

// Routes (studentsRoutes must be mounted after specific /students/me/* routers)
app.use(authRoutes);
app.use(advisorsRoutes);
app.use(scholarshipRoutes);
app.use(officeHoursRoutes);
app.use(documentsRoutes);
app.use(archiveRoutes);
app.use(logsRoutes);
app.use(systemSettingsRoutes);
app.use(studentsRoutes);

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  process.on('unhandledRejection', (reason) => {
    appLogger.error('Yakalanmamış Promise reddi (unhandledRejection)', {
      error: reason instanceof Error ? reason : new Error(String(reason))
    });
  });

  process.on('uncaughtException', (error) => {
    appLogger.error('Yakalanmamış istisna (uncaughtException)', { error });
  });

  app.listen(PORT, () => {
    appLogger.info('Selçuk Danışmanlık API servisi başlatıldı', {
      port: PORT,
      nodeEnv: config.nodeEnv,
      url: `http://localhost:${PORT}`,
      swaggerUrl: `http://localhost:${PORT}/api-docs/`,
      logLevel: config.logging.level,
      logFormat: config.logging.format,
      logToFile: config.logging.toFile,
      auditLogEnabled: config.logging.auditEnabled
    });
  });
}

module.exports = { app, pool, universityApi, ensureDatabaseTables };
