import './config/env.js';
import app from './app.js';
import { closeDatabasePool } from './config/database.js';

const port = Number(process.env.PORT ?? 5001);
const host = process.env.HOST ?? '0.0.0.0';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const server = app.listen(port, host, () => {
  console.log(`RetailShop API listening on http://${host}:${port}`);
});

let shutdownPromise;

function shutdown(signal = 'shutdown') {
  if (shutdownPromise) return shutdownPromise;
  shutdownPromise = (async () => {
    let failed = false;
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
        server.closeIdleConnections?.();
      });
    } catch (error) {
      failed = true;
      console.error(`Could not close the HTTP server after ${signal}.`, error);
    }

    try {
      await closeDatabasePool();
    } catch (error) {
      failed = true;
      console.error(`Could not close the SQL Server pool after ${signal}.`, error);
    }

    process.exitCode = failed ? 1 : 0;
  })();
  return shutdownPromise;
}

server.on('error', (error) => {
  console.error('RetailShop API server error.', error);
  process.exitCode = 1;
  void shutdown('server error');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void shutdown(signal);
  });
}