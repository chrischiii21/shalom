import { z } from 'zod';

const ConfigSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/setflow'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGINS: z.string().default('*'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  PASTOR_APP_URL: z.string().url().default('http://localhost:5174'),
  /** Where uploaded sermon files and converted slides are kept (served at /uploads). */
  UPLOAD_DIR: z.string().default('uploads'),
  /** Public-domain Bible JSON files (see data/bible/README.md). */
  BIBLE_DIR: z.string().default('../data/bible'),
  /** LibreOffice (PPTX to PDF) and Poppler's pdftoppm (PDF to PNG), for slide uploads. */
  SOFFICE_PATH: z.string().default('soffice'),
  PDFTOPPM_PATH: z.string().default('pdftoppm'),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Invalid server configuration. Check server/.env:\n${problems}`);
  }
  return parsed.data;
}

export function corsOrigins(config: Config): string[] | '*' {
  if (config.CORS_ORIGINS.trim() === '*') return '*';
  return config.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
