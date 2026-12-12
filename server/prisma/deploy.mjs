// Creates missing tables when the live site is built.
// `prisma db push` stops with an error instead of deleting data, which keeps the previous version online.
import { execSync } from 'node:child_process';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (process.env.VERCEL_ENV !== 'production') {
  console.log('Database setup skipped: not a production build.');
} else if (!url) {
  console.warn('Database setup skipped: DATABASE_URL is missing, so nothing visitors send will be kept.');
} else {
  execSync('npx prisma db push', { stdio: 'inherit' });
}
