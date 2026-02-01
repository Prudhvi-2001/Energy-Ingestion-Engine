import {
  Entity,
  Column,
  PrimaryColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * HOT STORE: Meter Live Status
 * 
 * Purpose: Fast access to the current state of each smart meter.
 * Strategy: UPSERT - One row per meter, always reflecting latest reading.
 * 
 * This table stays small (10,000 rows for 10,000 meters) enabling
 * instant dashboard queries without scanning historical data.
 */
@Entity('meter_live_status')
@Index('idx_meter_live_updated', ['updatedAt'])
export class MeterLiveStatus {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  meterId: string;

  @Column({ type: 'decimal', precision: 12, scale: 4 })
  kwhConsumedAc: number;

  @Column({ type: 'decimal', precision: 8, scale: 2 })
  voltage: number;

  @Column({ type: 'timestamptz' })
  timestamp: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'bigint', default: 0 })
  readingCount: number;
}
