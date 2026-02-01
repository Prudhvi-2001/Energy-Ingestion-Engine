import {
  Entity,
  Column,
  PrimaryColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * HOT STORE: Vehicle Live Status
 * 
 * Purpose: Fast access to the current state of each EV.
 * Strategy: UPSERT - One row per vehicle, always reflecting latest reading.
 * 
 * Dashboard can instantly show: current SoC, battery temp, last known
 * energy delivered without scanning millions of historical rows.
 */
@Entity('vehicle_live_status')
@Index('idx_vehicle_live_updated', ['updatedAt'])
@Index('idx_vehicle_live_soc', ['soc'])
export class VehicleLiveStatus {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  vehicleId: string;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  soc: number; // State of Charge (0-100%)

  @Column({ type: 'decimal', precision: 12, scale: 4 })
  kwhDeliveredDc: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  batteryTemp: number;

  @Column({ type: 'timestamptz' })
  timestamp: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'bigint', default: 0 })
  readingCount: number;
}
