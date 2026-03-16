import fs from 'fs';
import path from 'path';
import { loadConfig } from './config.js';
import { Database } from '../storage/database.js';
import { TelegramNotifier } from '../services/telegram.js';

export function createAppContext() {
  const config = loadConfig();
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const db = new Database(config.dbPath);
  const notifier = new TelegramNotifier(config);
  return { config, db, notifier, startedAt: new Date().toISOString() };
}
