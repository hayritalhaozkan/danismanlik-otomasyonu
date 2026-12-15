const { loadConfig, ConfigError } = require('./config');

const validEnv = {
  NODE_ENV: 'development',
  UNIVERSITY_API_BASE_URL: 'https://api.example.edu.tr/testapi/',
  JWT_SECRET: 'dev-secret',
  DB_HOST: 'db',
  DB_USER: 'user',
  DB_PASSWORD: 'pass',
  DB_NAME: 'name'
};

describe('loadConfig', () => {
  it('reads the university API base URL from env and strips trailing slashes', () => {
    const config = loadConfig(validEnv);
    expect(config.universityApiBaseUrl).toBe('https://api.example.edu.tr/testapi');
    expect(config.universityApiOpenApiUrl).toBe('https://api.example.edu.tr/testapi/openapi.json');
    expect(config.port).toBe(3000);
    expect(config.db.port).toBe(5432);
  });

  it('lets UNIVERSITY_API_OPENAPI_URL override the derived OpenAPI address', () => {
    const config = loadConfig({
      ...validEnv,
      UNIVERSITY_API_OPENAPI_URL: 'https://docs.example.edu.tr/openapi.json'
    });
    expect(config.universityApiOpenApiUrl).toBe('https://docs.example.edu.tr/openapi.json');
  });

  it('fails with a clear message when required variables are missing', () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/UNIVERSITY_API_BASE_URL/);
    expect(() => loadConfig({})).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({})).toThrow(/DB_PASSWORD/);
  });

  it('rejects non-http base URLs', () => {
    expect(() => loadConfig({ ...validEnv, UNIVERSITY_API_BASE_URL: 'ftp://x.edu.tr' }))
      .toThrow(/http:\/\/ veya https:\/\//);
    expect(() => loadConfig({ ...validEnv, UNIVERSITY_API_BASE_URL: 'not-a-url' }))
      .toThrow(/geçerli bir URL/);
  });

  it('requires a long JWT secret in production', () => {
    expect(() => loadConfig({ ...validEnv, NODE_ENV: 'production' }))
      .toThrow(/en az 32 karakter/);
    expect(loadConfig({
      ...validEnv,
      NODE_ENV: 'production',
      JWT_SECRET: 'x'.repeat(32)
    }).isProduction).toBe(true);
  });

  it('provides environment-aware logging defaults and validates logging options', () => {
    const devConfig = loadConfig(validEnv);
    expect(devConfig.logging.level).toBe('debug');
    expect(devConfig.logging.format).toBe('pretty');
    expect(devConfig.logging.toFile).toBe(true);
    expect(devConfig.logging.auditEnabled).toBe(true);
    expect(devConfig.logging.maxSizeMb).toBe(10);
    expect(devConfig.logging.retentionDays).toBe(30);
    expect(devConfig.logging.auditRetentionDays).toBe(180);

    const testConfig = loadConfig({ ...validEnv, NODE_ENV: 'test' });
    expect(testConfig.logging.level).toBe('silent');
    expect(testConfig.logging.toFile).toBe(false);
    expect(testConfig.logging.auditEnabled).toBe(false);

    const prodConfig = loadConfig({
      ...validEnv,
      NODE_ENV: 'production',
      JWT_SECRET: 'x'.repeat(32)
    });
    expect(prodConfig.logging.level).toBe('info');
    expect(prodConfig.logging.format).toBe('json');

    expect(() => loadConfig({ ...validEnv, LOG_LEVEL: 'verbose' })).toThrow(/LOG_LEVEL/);
    expect(() => loadConfig({ ...validEnv, LOG_FORMAT: 'xml' })).toThrow(/LOG_FORMAT/);
    expect(() => loadConfig({ ...validEnv, LOG_MAX_SIZE_MB: '0' })).toThrow(/LOG_MAX_SIZE_MB/);
    expect(() => loadConfig({ ...validEnv, LOG_RETENTION_DAYS: '9999' })).toThrow(/LOG_RETENTION_DAYS/);
  });
});
