import { createAppContext } from '../src/lib/context.js';
import { MonitorEngine } from '../src/monitor/engine.js';

const ctx = createAppContext();
const engine = new MonitorEngine(ctx);
await engine.bootstrap();

for (const source of engine.sources) {
  if (typeof source.collect !== 'function') continue;
  try {
    const items = await source.collect();
    await engine.processItems(source, items, { mode: 'check' });
  } catch (error) {
    const state = ctx.db.getSource(source.sourceKey);
    const failures = (state?.consecutive_failures || 0) + 1;
    ctx.db.markSourceFailure(source.sourceKey, error.message, failures, null, { mode: 'check' });
  }
}

console.log(JSON.stringify(ctx.db.getOverview(), null, 2));
