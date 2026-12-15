const { pool, universityApi, ensureDatabaseTables } = require('./index');
const { seedAllDemoData } = require('./seedDemoForms');
const { seedDemoArchivedStudent } = require('./seedArchiveDemo');
const { logger } = require('./services/logger');

const seedLogger = logger.child({ module: 'seed' });

async function main() {
  try {
    seedLogger.info('Veritabanı tabloları kontrol ediliyor...');
    await ensureDatabaseTables();
    seedLogger.info('Demo veriler yükleniyor...');
    const summary = await seedAllDemoData(pool, universityApi);
    const archiveDemo = await seedDemoArchivedStudent(pool);
    seedLogger.info('Seed tamamlandı', { summary: { ...summary, archiveDemo } });
  } catch (error) {
    seedLogger.error('Seed hatası', { error });
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
