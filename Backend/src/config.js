import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8000),
  FRONTEND_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  DATA_DIR: z.string().min(1).default('./data'),
  DB_PATH: z.string().min(1).default('./storage/tapsi.db'),

  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  ID_PEPPER: z.string().min(32, 'must be at least 32 characters'),
  OTP_PEPPER: z.string().min(32, 'must be at least 32 characters'),
  DATA_ENC_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'must be exactly 64 hex characters'),

  ACCESS_TTL_MIN: z.coerce.number().int().positive().default(15),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(14),
  OTP_TTL_MIN: z.coerce.number().int().positive().default(5),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_LOCK_MIN: z.coerce.number().int().positive().default(15),
  OTP_RESEND_SEC: z.coerce.number().int().positive().default(30),
  OTP_MAX_PER_HOUR: z.coerce.number().int().positive().default(5),

  DEFAULT_COUNTRY_CODE: z
    .string()
    .regex(/^\+\d{1,3}$/, 'must match ^\\+\\d{1,3}$ (e.g. +91)')
    .default('+91'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  SMS_PROVIDER: z.enum(['console', 'twilio']).default('console'),
  TWILIO_ACCOUNT_SID: z.string().default(''),
  TWILIO_AUTH_TOKEN: z.string().default(''),
  TWILIO_FROM: z.string().default(''),

  EMAIL_PROVIDER: z.enum(['console', 'smtp']).default('console'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  EMAIL_FROM: z.string().min(1).default('TAPSI <no-reply@example.com>'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    const key = issue.path.join('.') || 'ENV';
    console.error(`  - ${key}: ${issue.message}`);
  }
  console.error('Run "npm run setup" to create a .env with random secrets.');
  process.exit(1);
}

export const config = parsed.data;
export const isProd = config.NODE_ENV === 'production';
export const isTest = config.NODE_ENV === 'test';

if (isProd) {
  const prodErrors = [];

  if (config.SMS_PROVIDER === 'console') {
    prodErrors.push('SMS_PROVIDER cannot be "console" in production.');
  }
  if (config.EMAIL_PROVIDER === 'console') {
    prodErrors.push('EMAIL_PROVIDER cannot be "console" in production.');
  }
  if (
    config.SMS_PROVIDER === 'twilio' &&
    (!config.TWILIO_ACCOUNT_SID ||
      !config.TWILIO_AUTH_TOKEN ||
      !config.TWILIO_FROM)
  ) {
    prodErrors.push(
      'TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM are required when SMS_PROVIDER=twilio.'
    );
  }
  if (
    config.EMAIL_PROVIDER === 'smtp' &&
    (!config.SMTP_HOST || !config.SMTP_USER || !config.SMTP_PASS)
  ) {
    prodErrors.push(
      'SMTP_HOST, SMTP_USER, and SMTP_PASS are required when EMAIL_PROVIDER=smtp.'
    );
  }
  if (
    config.COOKIE_SAMESITE === 'none' &&
    !config.FRONTEND_ORIGIN.startsWith('https://')
  ) {
    prodErrors.push(
      'FRONTEND_ORIGIN must start with https:// when COOKIE_SAMESITE=none.'
    );
  }

  if (prodErrors.length > 0) {
    console.error('Invalid production configuration:');
    for (const msg of prodErrors) {
      console.error(`  - ${msg}`);
    }
    process.exit(1);
  }
}