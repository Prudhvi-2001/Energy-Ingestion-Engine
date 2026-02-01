import { Entity, Column, PrimaryGeneratedColumn, Index, CreateDateColumn } from 'typeorm';

/**
 * COLD STORE: Vehicle Telemetry History
 * 
 * Purpose: Immutable audit trail of all vehicle readings for analytics.
 * Strategy: INSERT-only (append-only) - Never update, never delete.
 * 
 * Optimization for 14.4M records/day:
 * - Composite index on (vehicleId, timestamp) for efficient range queries
 * - Partitioning recommendation: RANGE partition by timestamp (monthly/weekly)
 * - The hourBucket column enables pre-aggregation queries
 */
@Entity('vehicle_telemetry_history')
@Index('idx_vehicle_history_lookup', ['vehicleId', 'timestamp'])
@Index('idx_vehicle_history_time_range', ['timestamp'])
@Index('idx_vehicle_history_hour_bucket', ['vehicleId', 'hourBucket'])
export class VehicleTelemetryHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64 })
  vehicleId: string;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  soc: number;

  @Column({ type: 'decimal', precision: 12, scale: 4 })
  kwhDeliveredDc: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  batteryTemp: number;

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
