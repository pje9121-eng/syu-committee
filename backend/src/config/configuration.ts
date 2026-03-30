const configuration = () => ({
  app: {
    port: parseInt(process.env.PORT ?? '3022', 10),
    corsOrigins: process.env.CORS_ORIGINS,
    globalPrefix: process.env.GLOBAL_PREFIX ?? 'api',
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? 'change-me-change-me',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
  },
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '3306', 10),
    username: process.env.DATABASE_USERNAME ?? 'syu9121',
    password: process.env.DATABASE_PASSWORD ?? 'dgaXQLQP',
    name: process.env.DATABASE_NAME ?? 'syu9121_db',
    synchronize: process.env.TYPEORM_SYNC === 'true',
    logging: process.env.TYPEORM_LOGGING === 'true',
  },
});

export type AppConfig = ReturnType<typeof configuration>;
export type AppSettingsConfig = AppConfig['app'];
export type AuthConfig = AppConfig['auth'];
export type DatabaseConfig = AppConfig['database'];

export default configuration;

