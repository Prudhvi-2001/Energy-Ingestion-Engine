import { Entity, Column, PrimaryGeneratedColumn, Index, CreateDateColumn } from 'typeorm';

/**
 * COLD STORE: Meter Telemetry History
 * 
 * Purpose: Immutable audit trail of all meter readings for analytics.
 * Strategy: INSERT-only (append-only) - Never update, never delete.
 * 
 * Optimization for 14.4M records/day:
 * - Composite index on (meterId, timestamp) for efficient range queries
 * - Partitioning recommendation: RANGE partition by timestamp (monthly/weekly)
 * - The hourBucket column enables pre-aggregation queries
 */
@Entity('meter_telemetry_history')
@Index('idx_meter_history_lookup', ['meterId', 'timestamp'])
@Index('idx_meter_history_time_range', ['timestamp'])
@Index('idx_meter_history_hour_bucket', ['meterId', 'hourBucket'])
export class MeterTelemetryHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  meterId: string;

  @Column({ type: 'decimal', precision: 12, scale: 4 })
  kwhConsumedAc: number;

  @Column({ type: 'decimal', precision: 8, scale: 2 })
  voltage: number;

  @Column({ type: 'timestamptz' })
  timestamp: Date;

  /**
   * Pre-computed hour bucket for efficient aggregation queries.
   * Format: YYYY-MM-DD-HH (e.g., "2026-02-01-14")
   * Enables GROUP BY without date_trunc function overhead.
   */
  @Column({ type: 'varchar', length: 16 })
  hourBucket: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
