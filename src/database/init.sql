-- RTP Monitor Database Schema
-- Created: 2026-03-12

-- Enable UUID extension if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Games table
CREATE TABLE games (
    id SERIAL PRIMARY KEY,
    casino_id VARCHAR(50) NOT NULL,
    game_id VARCHAR(100) NOT NULL,
    game_name VARCHAR(200),
    source_family VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(casino_id, game_id)
);

-- RTP readings table
CREATE TABLE rtp_readings (
    id SERIAL PRIMARY KEY,
    game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,
    rtp_percentage DECIMAL(5,2) NOT NULL CHECK (rtp_percentage >= 0 AND rtp_percentage <= 2000),
    reading_time TIMESTAMP NOT NULL,
    source_url TEXT,
    confidence_score DECIMAL(3,2) DEFAULT 1.0 CHECK (confidence_score >= 0 AND confidence_score <= 1),
    created_at TIMESTAMP DEFAULT NOW(),
    data_hash VARCHAR(64) -- For deduplication
);

-- Alerts table
CREATE TABLE alerts (
    id SERIAL PRIMARY KEY,
    game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL CHECK (alert_type IN ('threshold_500', 'threshold_1000', 'trend_3x10')),
    alert_value DECIMAL(5,2),
    triggered_at TIMESTAMP NOT NULL,
    resolved_at TIMESTAMP,
    cooldown_until TIMESTAMP,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW()
);

-- Source families table
CREATE TABLE source_families (
    id SERIAL PRIMARY KEY,
    family_name VARCHAR(50) UNIQUE NOT NULL,
    priority INTEGER DEFAULT 1 CHECK (priority >= 1),
    is_active BOOLEAN DEFAULT true,
    rate_limit_per_minute INTEGER DEFAULT 2,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Alert cooldowns table (for tracking active cooldowns)
CREATE TABLE alert_cooldowns (
    id SERIAL PRIMARY KEY,
    game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL,
    cooldown_until TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(game_id, alert_type)
);

-- Source performance metrics
CREATE TABLE source_metrics (
    id SERIAL PRIMARY KEY,
    source_family VARCHAR(50) NOT NULL,
    requests_total INTEGER DEFAULT 0,
    requests_failed INTEGER DEFAULT 0,
    last_success TIMESTAMP,
    last_failure TIMESTAMP,
    circuit_state VARCHAR(20) DEFAULT 'closed',
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_rtp_readings_game_time ON rtp_readings(game_id, reading_time DESC);
CREATE INDEX idx_rtp_readings_time ON rtp_readings(reading_time DESC);
CREATE INDEX idx_alerts_triggered ON alerts(triggered_at DESC);
CREATE INDEX idx_alerts_game_type ON alerts(game_id, alert_type);
CREATE INDEX idx_cooldowns_until ON alert_cooldowns(cooldown_until);
CREATE INDEX idx_games_casino ON games(casino_id);
CREATE UNIQUE INDEX idx_rtp_dedup ON rtp_readings(game_id, data_hash) WHERE data_hash IS NOT NULL;

-- Insert default source families
INSERT INTO source_families (family_name, priority, rate_limit_per_minute) VALUES
    ('primary_api', 1, 2),
    ('secondary_api', 2, 1),
    ('scraping', 3, 1)
ON CONFLICT (family_name) DO NOTHING;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger for games table
CREATE TRIGGER update_games_updated_at BEFORE UPDATE ON games
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- View for current alerts (not resolved, not in cooldown)
CREATE VIEW current_alerts AS
SELECT 
    a.*,
    g.casino_id,
    g.game_id as external_game_id,
    g.game_name
FROM alerts a
JOIN games g ON a.game_id = g.id
WHERE a.resolved_at IS NULL
AND (a.cooldown_until IS NULL OR a.cooldown_until < NOW())
ORDER BY a.triggered_at DESC;

-- View for latest RTP readings
CREATE VIEW latest_rtp_readings AS
SELECT DISTINCT ON (r.game_id)
    r.*,
    g.casino_id,
    g.game_id as external_game_id,
    g.game_name,
    g.source_family
FROM rtp_readings r
JOIN games g ON r.game_id = g.id
WHERE r.reading_time > NOW() - INTERVAL '15 minutes'
ORDER BY r.game_id, r.reading_time DESC;