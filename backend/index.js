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
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth.routes');
const advisorsRoutes = require('./routes/advisors.routes');
const scholarshipRoutes = require('./routes/scholarship.routes');
const officeHoursRoutes = require('./routes/officeHours.routes');
const documentsRoutes = require('./routes/documents.routes');
const archiveRoutes = require('./routes/archive.routes');
const systemSettingsRoutes = require('./routes/systemSettings.routes');
const studentsRoutes = require('./routes/students.routes');

const app = express();
const PORT = config.port;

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
    console.error('[DB Şema Hazırlama Hatası]:', error.message);
  });

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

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

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

// Routes (studentsRoutes must be mounted after specific /students/me/* routers)
app.use(authRoutes);
app.use(advisorsRoutes);
app.use(scholarshipRoutes);
app.use(officeHoursRoutes);
app.use(documentsRoutes);
app.use(archiveRoutes);
app.use(systemSettingsRoutes);
app.use(studentsRoutes);

// Error handlers
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(` Selçuk Danışmanlık API Servisi Aktif!              `);
    console.log(` Port        : ${PORT}                             `);
    console.log(` URL         : http://localhost:${PORT}             `);
    console.log(` Swagger     : http://localhost:${PORT}/api-docs/    `);
    console.log(` Form API    : http://localhost:${PORT}/api/v1/students/me/form`);
    console.log(`====================================================`);
  });
}

module.exports = { app, pool, universityApi, ensureDatabaseTables };
