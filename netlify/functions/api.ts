/**
 * Visas Express API kaip viena Netlify funkcija.
 * netlify.toml nukreipia /api/* → /.netlify/functions/api/*.
 */
import serverless from 'serverless-http';

process.env.NODE_ENV ||= 'production';

type Handler = ReturnType<typeof serverless>;
let ready: Promise<Handler> | null = null;

async function init(): Promise<Handler> {
  // Dinaminis importas – NODE_ENV nustatomas anksčiau, nei nuskaitoma konfigūracija.
  const { default: express } = await import('express');
  const { createApp } = await import('../../apps/api/src/app');
  const { createDb } = await import('../../apps/api/src/db/client');
  const app = createApp(createDb().db);
  const outer = express();
  // Priklausomai nuo to, kaip Netlify perduoda kelią, gauname /api/... arba /.netlify/functions/api/...
  outer.use((req, _res, next) => {
    if (req.url.startsWith('/.netlify/functions/api')) req.url = '/api' + req.url.slice('/.netlify/functions/api'.length);
    next();
  });
  outer.use(app);
  return serverless(outer);
}

export const handler = async (event: object, context: object) => {
  ready ??= init();
  return (await ready)(event, context);
};
