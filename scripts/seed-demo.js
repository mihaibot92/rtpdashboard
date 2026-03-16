import { createAppContext } from '../src/lib/context.js';
import { MonitorEngine } from '../src/monitor/engine.js';

const ctx = createAppContext();
const engine = new MonitorEngine(ctx);
await engine.bootstrap();
for (let i = 0; i < 4; i += 1) {
  await engine.runCycle();
}
console.log('Seeded demo data into', ctx.config.dbPath);
