import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app';
import { createDb } from './db/client';
import { env } from './env';

const { db } = createDb();
const app = createApp(db);

// Produkcijoje tas pats serveris atiduoda ir sukompiliuotą React programą.
const here = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(here, '../../web/dist');
if (env.isProd && existsSync(webDist)) {
  app.use(express.static(webDist, { maxAge: '1h', index: false }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
}

app.listen(env.port, () => {
  console.log(`API veikia: http://localhost:${env.port}`);
});
