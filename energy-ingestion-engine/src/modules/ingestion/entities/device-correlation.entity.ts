import { Entity, Column, PrimaryColumn, UpdateDateColumn, Index } from 'typeorm';

/**
 * Device Correlation Mapping
 * 
 * Purpose: Links vehicles to their associated smart meters for
 * calculating power efficiency (AC consumed vs DC delivered).
 * 
 * A vehicle charges at a station connected to a specific meter.
 * This correlation is essential for the analytics endpoint.
 */
@Entity('device_correlation')
@Index('idx_correlation_meter', ['meterId'])
export class DeviceCorrelation {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  vehicleId: string;

  @Column({ type: 'varchar', length: 64 })
  meterId: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  stationName: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
