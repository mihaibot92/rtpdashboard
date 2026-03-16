import db from '../src/storage/database.js';

const DAYS_TO_KEEP = 1;

const cutoff = new Date(Date.now() - DAYS_TO_KEEP * 24 * 60 * 60 * 1000).toISOString();

const deleted = db.prepare('DELETE FROM snapshots WHERE observed_at < ?').run(cutoff);
console.log(`Deleted ${deleted.changes} old snapshots`);

const vacuum = db.database.exec('VACUUM;');
console.log('Database vacuumed');
