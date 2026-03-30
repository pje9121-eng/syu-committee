import * as Joi from 'joi';

export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3022),
  GLOBAL_PREFIX: Joi.string(),
  CORS_ORIGINS: Joi.string(),

  JWT_SECRET: Joi.string().min(16).default('change-me-change-me'),
  JWT_EXPIRES_IN: Joi.string().default('1h'),

  DATABASE_HOST: Joi.string().default('localhost'),
  DATABASE_PORT: Joi.number().default(3306),
  DATABASE_USERNAME: Joi.string().default('syu9121'),
  DATABASE_PASSWORD: Joi.string().default('dgaXQLQP'),
  DATABASE_NAME: Joi.string().default('syu9121_db'),

  TYPEORM_SYNC: Joi.boolean().default(false),
  TYPEORM_LOGGING: Joi.boolean().default(false),
});

