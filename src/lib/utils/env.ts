import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32),
  SAML_ENTRY_POINT: z.string().url(),
  SAML_ISSUER: z.string(),
  SAML_CALLBACK_URL: z.string().url(),
  SAML_LOGOUT_URL: z.string().url(),
  SAML_LOGOUT_CALLBACK_URL: z.string().url(),
  SAML_CERT_PATH: z.string(),
  SAML_SP_SIGN_REQUESTS: z.string().transform(v => v === 'true'),
  SAML_SP_PRIVATE_KEY_PATH: z.string().optional(),
  SAML_SP_CERT_PATH: z.string().optional(),
  SAML_ATTR_EMAIL: z.string(),
  SAML_ATTR_NAME: z.string(),
  SAML_ATTR_ROLE: z.string(),
  SESSION_MAX_AGE: z.string().transform(Number),
});

export const env = envSchema.parse(process.env);
