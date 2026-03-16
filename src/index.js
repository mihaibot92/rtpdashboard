import 'dotenv/config';
import { startServer } from './server.js';
import { createAppContext } from './lib/context.js';
import { MonitorEngine } from './monitor/engine.js';

// Global error handlers to prevent crashes
process.on('uncaughtException', (err) => {
  console.error('[FATAL] Uncaught exception:', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('[ERROR] Unhandled rejection:', reason);
});

const ctx = createAppContext();
const engine = new MonitorEngine(ctx);

await engine.bootstrap();
const server = startServer(ctx, engine);
engine.start();

// Auto cleanup every 30 minutes
setInterval(() => {
  ctx.db.autoCleanup();
}, 30 * 60 * 1000);

// Memory monitoring - log if too high
setInterval(() => {
  const used = process.memoryUsage();
  const mb = Math.round(used.heapUsed / 1024 / 1024);
  if (mb > 500) {
    console.log(`[WARN] High memory: ${mb}MB`);
  }
}, 60 * 1000);

const shutdown = () => {
  engine.stop();
  server.close(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
