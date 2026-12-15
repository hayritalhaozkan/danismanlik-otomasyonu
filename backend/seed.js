const { pool, universityApi, ensureDatabaseTables } = require('./index');
const { seedAllDemoData } = require('./seedDemoForms');
const { seedDemoArchivedStudent } = require('./seedArchiveDemo');

async function main() {
  try {
    console.log('[Seed]: Veritabanı tabloları kontrol ediliyor...');
    await ensureDatabaseTables();
    console.log('[Seed]: Demo veriler yükleniyor...');
    const summary = await seedAllDemoData(pool, universityApi);
    const archiveDemo = await seedDemoArchivedStudent(pool);
    console.log('[Seed]: Tamamlandı:', JSON.stringify({ ...summary, archiveDemo }));
  } catch (error) {
    console.error('[Seed Hatası]:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
