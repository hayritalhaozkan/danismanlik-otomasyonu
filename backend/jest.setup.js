// Yalnızca test ortamı için güvenli, gerçek olmayan değerler.
// Gerçek ortamda bu değerler .env / sürecin ortam değişkenlerinden gelir.
const testDefaults = {
  UNIVERSITY_API_BASE_URL: 'https://tf.selcuk.edu.tr/testapi',
  JWT_SECRET: 'test-only-jwt-secret',
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_USER: 'postgres',
  DB_PASSWORD: 'postgres',
  DB_NAME: 'selcuk_danismanlik'
};

for (const [key, value] of Object.entries(testDefaults)) {
  if (!process.env[key]) process.env[key] = value;
}
