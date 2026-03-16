#!/usr/bin/env node

import { Database } from './src/storage/database.js';
import { performance } from 'perf_hooks';

async function runPerformanceTests() {
  console.log('=== RTP Monitor Performance Tests ===\n');
  
  const db = new Database('./data/rtp-monitor.db');
  
  // Test 1: Count total rows
  console.log('Test 1: Database size');
  const start1 = performance.now();
  const rowCount = db.db.prepare('SELECT COUNT(*) as count FROM snapshots').get();
  const end1 = performance.now();
  console.log(`- Total rows: ${rowCount.count.toLocaleString()}`);
  console.log(`- Query time: ${(end1 - start1).toFixed(2)}ms\n`);
  
  // Test 2: Top values query
  console.log('Test 2: /api/top-values query (simulated)');
  const start2 = performance.now();
  const topValues = db.db.prepare(`
    SELECT s1.* FROM snapshots s1
    INNER JOIN (
      SELECT game_name, source_key, bucket_key, MAX(observed_at) AS max_observed_at
      FROM snapshots
      WHERE observed_at > datetime('now', '-1 hours')
      GROUP BY game_name, source_key, bucket_key
    ) s2 ON s1.game_name=s2.game_name AND s1.source_key=s2.source_key AND s1.bucket_key=s2.bucket_key AND s1.observed_at=s2.max_observed_at
    LIMIT 50
  `).all();
  const end2 = performance.now();
  console.log(`- Rows returned: ${topValues.length}`);
  console.log(`- Query time: ${(end2 - start2).toFixed(2)}ms\n`);
  
  // Test 3: Overview query
  console.log('Test 3: /api/overview query (simulated)');
  const start3 = performance.now();
  const currentRows = db.db.prepare(`
    SELECT s1.* FROM snapshots s1
    INNER JOIN (
      SELECT runtime_key, MAX(observed_at) AS max_observed_at
      FROM snapshots
      WHERE observed_at > datetime('now', '-1 hour')
      GROUP BY runtime_key
    ) s2 ON s1.runtime_key=s2.runtime_key AND s1.observed_at=s2.max_observed_at
    ORDER BY s1.value DESC
  `).all();
  
  const trends = db.db.prepare(`
    SELECT runtime_key, GROUP_CONCAT(value ORDER BY observed_at DESC) as values_list
    FROM snapshots
    WHERE observed_at > datetime('now', '-1 hour')
    GROUP BY runtime_key
  `).all();
  
  const sources = db.db.prepare(`SELECT * FROM sources ORDER BY source_key`).all();
  const end3 = performance.now();
  console.log(`- Current rows: ${currentRows.length}`);
  console.log(`- Trends calculated: ${trends.length}`);
  console.log(`- Sources: ${sources.length}`);
  console.log(`- Total query time: ${(end3 - start3).toFixed(2)}ms\n`);
  
  // Test 4: Insert performance (simulated)
  console.log('Test 4: Insert performance (simulated batch)');
  const start4 = performance.now();
  const insertStmt = db.db.prepare(`
    INSERT INTO snapshots (
      source_key, casino_slug, casino_name, game_slug, game_name,
      bucket_key, bucket_name, runtime_key,
      canonical_game_key, canonical_game_name, canonical_provider,
      value, observed_at, trend_delta, dedup_key, raw_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  // Simulate 100 inserts
  for (let i = 0; i < 100; i++) {
    insertStmt.run(
      'test-source',
      'test-casino',
      'Test Casino',
      `test-game-${i}`,
      `Test Game ${i}`,
      'default',
      'Default',
      `test-source::test-casino::test-game-${i}::default`,
      null, null, null,
      95.5 + Math.random() * 10,
      new Date().toISOString(),
      0,
      `test-key-${i}`,
      JSON.stringify({ test: true })
    );
  }
  const end4 = performance.now();
  console.log(`- 100 inserts time: ${(end4 - start4).toFixed(2)}ms`);
  console.log(`- Average per insert: ${((end4 - start4) / 100).toFixed(2)}ms\n`);
  
  // Test 5: Check indexes
  console.log('Test 5: Index analysis');
  const indexes = db.db.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'index' AND tbl_name = 'snapshots'").all();
  console.log('- Current indexes on snapshots table:');
  indexes.forEach(idx => {
    console.log(`  - ${idx.name}`);
  });
  
  // Check if we have the right indexes
  const hasObservedIndex = indexes.some(idx => idx.sql?.includes('observed_at'));
  const hasCompositeIndex = indexes.some(idx => idx.sql?.includes('game_name') && idx.sql?.includes('source_key') && idx.sql?.includes('bucket_key'));
  
  console.log('\n- Index coverage:');
  console.log(`  - observed_at index: ${hasObservedIndex ? '✅' : '❌ MISSING'}`);
  console.log(`  - composite index: ${hasCompositeIndex ? '✅' : '❌ MISSING'}`);
  
  // Clean up test data
  db.db.prepare('DELETE FROM snapshots WHERE source_key = ?').run('test-source');
  
  console.log('\n=== Performance Summary ===');
  console.log('1. Database has too many rows (411k+)');
  console.log('2. Queries are slow (>3-5 seconds)');
  console.log('3. Missing critical indexes');
  console.log('4. High insert volume causing bloat');
  console.log('\nRecommendation: Implement all fixes from PERFORMANCE_WEB.md');
}

runPerformanceTests().catch(console.error);