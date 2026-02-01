-- Energy Fleet Database Initialization Script
-- This script creates the optimized schema for handling
-- 14.4 million records daily (10,000 devices × 1440 readings)

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- HOT STORE: Live Status Tables (Small, Fast Access)
-- These tables use UPSERT strategy - one row per device
-- Maximum size: ~10,000 rows (one per device)
-- Query time: < 1ms for single device, < 10ms for all

-- Meter Live Status
CREATE TABLE IF NOT EXISTS meter_live_status (
    meter_id VARCHAR(64) PRIMARY KEY,
    kwh_consumed_ac DECIMAL(12, 4) NOT NULL,
    voltage DECIMAL(8, 2) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    reading_count BIGINT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_meter_live_updated 
    ON meter_live_status(updated_at DESC);

-- Vehicle Live Status
CREATE TABLE IF NOT EXISTS vehicle_live_status (
    vehicle_id VARCHAR(64) PRIMARY KEY,
    soc DECIMAL(5, 2) NOT NULL,
    kwh_delivered_dc DECIMAL(12, 4) NOT NULL,
    battery_temp DECIMAL(5, 2) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    reading_count BIGINT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_vehicle_live_updated 
    ON vehicle_live_status(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_vehicle_live_soc 
    ON vehicle_live_status(soc);

-- COLD STORE: Historical Telemetry (Append-Only)
-- These tables use INSERT strategy - immutable audit trail
-- Expected size: 14.4M rows/day, ~5.2B rows/year
-- Partitioned by month for efficient data management

-- Meter Telemetry History (Partitioned)
CREATE TABLE IF NOT EXISTS meter_telemetry_history (
    id UUID DEFAULT uuid_generate_v4(),
    meter_id VARCHAR(64) NOT NULL,
    kwh_consumed_ac DECIMAL(12, 4) NOT NULL,
    voltage DECIMAL(8, 2) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    hour_bucket VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Create partitions for current and next month
-- In production, a cron job or pg_partman manages partitions automatically
DO $$
DECLARE
    current_month DATE := date_trunc('month', CURRENT_DATE);
    next_month DATE := current_month + INTERVAL '1 month';
    month_after_next DATE := current_month + INTERVAL '2 months';
BEGIN
    -- Current month partition
    EXECUTE format(
        'CREATE TABLE IF NOT EXISTS meter_telemetry_history_%s 
         PARTITION OF meter_telemetry_history 
         FOR VALUES FROM (%L) TO (%L)',
        to_char(current_month, 'YYYY_MM'),
        current_month,
        next_month
    );
    
    -- Next month partition
    EXECUTE format(
        'CREATE TABLE IF NOT EXISTS meter_telemetry_history_%s 
         PARTITION OF meter_telemetry_history 
         FOR VALUES FROM (%L) TO (%L)',
        to_char(next_month, 'YYYY_MM'),
        next_month,
        month_after_next
    );
END $$;

-- Indexes on historical table (applied to all partitions)
CREATE INDEX IF NOT EXISTS idx_meter_history_lookup 
    ON meter_telemetry_history(meter_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_meter_history_time_range 
    ON meter_telemetry_history(timestamp);
CREATE INDEX IF NOT EXISTS idx_meter_history_hour_bucket 
    ON meter_telemetry_history(meter_id, hour_bucket);

-- Vehicle Telemetry History (Partitioned)
CREATE TABLE IF NOT EXISTS vehicle_telemetry_history (
    id UUID DEFAULT uuid_generate_v4(),
    vehicle_id VARCHAR(64) NOT NULL,
    soc DECIMAL(5, 2) NOT NULL,
    kwh_delivered_dc DECIMAL(12, 4) NOT NULL,
    battery_temp DECIMAL(5, 2) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    hour_bucket VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Create partitions for current and next month
DO $$
DECLARE
    current_month DATE := date_trunc('month', CURRENT_DATE);
    next_month DATE := current_month + INTERVAL '1 month';
    month_after_next DATE := current_month + INTERVAL '2 months';
BEGIN
    -- Current month partition
    EXECUTE format(
        'CREATE TABLE IF NOT EXISTS vehicle_telemetry_history_%s 
         PARTITION OF vehicle_telemetry_history 
         FOR VALUES FROM (%L) TO (%L)',
        to_char(current_month, 'YYYY_MM'),
        current_month,
        next_month
    );
    
    -- Next month partition
    EXECUTE format(
        'CREATE TABLE IF NOT EXISTS vehicle_telemetry_history_%s 
         PARTITION OF vehicle_telemetry_history 
         FOR VALUES FROM (%L) TO (%L)',
        to_char(next_month, 'YYYY_MM'),
        next_month,
        month_after_next
    );
END $$;

-- Indexes on historical table
CREATE INDEX IF NOT EXISTS idx_vehicle_history_lookup 
    ON vehicle_telemetry_history(vehicle_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_vehicle_history_time_range 
    ON vehicle_telemetry_history(timestamp);
CREATE INDEX IF NOT EXISTS idx_vehicle_history_hour_bucket 
    ON vehicle_telemetry_history(vehicle_id, hour_bucket);


-- CORRELATION TABLE: Device Mapping
-- Links vehicles to their associated smart meters
-- Essential for calculating power efficiency (AC vs DC)

CREATE TABLE IF NOT EXISTS device_correlation (
    vehicle_id VARCHAR(64) PRIMARY KEY,
    meter_id VARCHAR(64) NOT NULL,
    station_name VARCHAR(128),
    is_active BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_correlation_meter 
    ON device_correlation(meter_id);

-- HELPER FUNCTIONS
-- Function to automatically create future partitions
CREATE OR REPLACE FUNCTION create_monthly_partition(
    table_name TEXT,
    partition_date DATE
) RETURNS VOID AS $$
DECLARE
    partition_name TEXT;
    start_date DATE;
    end_date DATE;
BEGIN
    start_date := date_trunc('month', partition_date);
    end_date := start_date + INTERVAL '1 month';
    partition_name := table_name || '_' || to_char(start_date, 'YYYY_MM');
    
    EXECUTE format(
        'CREATE TABLE IF NOT EXISTS %I PARTITION OF %I FOR VALUES FROM (%L) TO (%L)',
        partition_name, table_name, start_date, end_date
    );
END;
$$ LANGUAGE plpgsql;

-- SAMPLE DATA FOR TESTING

-- Insert sample device correlations
INSERT INTO device_correlation (vehicle_id, meter_id, station_name, is_active)
VALUES 
    ('VEH-001', 'METER-001', 'Station Alpha', true),
    ('VEH-002', 'METER-002', 'Station Beta', true),
    ('VEH-003', 'METER-003', 'Station Gamma', true),
    ('VEH-004', 'METER-001', 'Station Alpha', true),
    ('VEH-005', 'METER-002', 'Station Beta', true)
ON CONFLICT (vehicle_id) DO NOTHING;

-- Insert sample meter live status
INSERT INTO meter_live_status (meter_id, kwh_consumed_ac, voltage, timestamp, reading_count)
VALUES 
    ('METER-001', 1250.5678, 240.5, NOW(), 100),
    ('METER-002', 980.1234, 238.2, NOW(), 100),
    ('METER-003', 1500.9876, 241.0, NOW(), 100)
ON CONFLICT (meter_id) DO NOTHING;

-- Insert sample vehicle live status
INSERT INTO vehicle_live_status (vehicle_id, soc, kwh_delivered_dc, battery_temp, timestamp, reading_count)
VALUES 
    ('VEH-001', 75.5, 1062.9826, 32.5, NOW(), 100),
    ('VEH-002', 45.2, 832.3049, 28.3, NOW(), 100),
    ('VEH-003', 90.0, 1275.8395, 35.1, NOW(), 100),
    ('VEH-004', 60.8, 1050.4567, 31.2, NOW(), 100),
    ('VEH-005', 80.3, 820.1234, 29.8, NOW(), 100)
ON CONFLICT (vehicle_id) DO NOTHING;

-- STATISTICS AND MONITORING VIEWS


-- View: Telemetry ingestion statistics
CREATE OR REPLACE VIEW v_ingestion_stats AS
SELECT 
    'meter' as device_type,
    COUNT(DISTINCT meter_id) as device_count,
    SUM(reading_count) as total_readings,
    MAX(updated_at) as last_update
FROM meter_live_status
UNION ALL
SELECT 
    'vehicle' as device_type,
    COUNT(DISTINCT vehicle_id) as device_count,
    SUM(reading_count) as total_readings,
    MAX(updated_at) as last_update
FROM vehicle_live_status;

-- View: Daily ingestion volume
CREATE OR REPLACE VIEW v_daily_ingestion AS
SELECT 
    date_trunc('day', timestamp) as day,
    COUNT(*) as meter_readings
FROM meter_telemetry_history
WHERE timestamp >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY date_trunc('day', timestamp)
ORDER BY day DESC;

COMMENT ON TABLE meter_live_status IS 'HOT STORE: Current meter readings, one row per device';
COMMENT ON TABLE vehicle_live_status IS 'HOT STORE: Current vehicle readings, one row per device';
COMMENT ON TABLE meter_telemetry_history IS 'COLD STORE: Immutable meter reading history, partitioned by month';
COMMENT ON TABLE vehicle_telemetry_history IS 'COLD STORE: Immutable vehicle reading history, partitioned by month';
COMMENT ON TABLE device_correlation IS 'Maps vehicles to their associated smart meters for efficiency calculation';
