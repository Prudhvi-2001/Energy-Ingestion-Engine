import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import {
  MeterLiveStatus,
  VehicleLiveStatus,
  MeterTelemetryHistory,
  VehicleTelemetryHistory,
  DeviceCorrelation,
} from './entities';
import { MeterTelemetryDto, VehicleTelemetryDto } from './dto';

/**
 * Ingestion Service
 * 
 * Handles the dual-path persistence strategy:
 * 1. HOT PATH (UPSERT): Updates live status tables for dashboard queries
 * 2. COLD PATH (INSERT): Appends to history tables for analytics
 * 
 * This separation ensures:
 * - Dashboard queries hit small tables (~10K rows)
 * - Historical queries can leverage indexes and partitioning
 * - No contention between operational and analytical workloads
 */
@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    @InjectRepository(MeterLiveStatus)
    private readonly meterLiveRepo: Repository<MeterLiveStatus>,
    @InjectRepository(VehicleLiveStatus)
    private readonly vehicleLiveRepo: Repository<VehicleLiveStatus>,
    @InjectRepository(MeterTelemetryHistory)
    private readonly meterHistoryRepo: Repository<MeterTelemetryHistory>,
    @InjectRepository(VehicleTelemetryHistory)
    private readonly vehicleHistoryRepo: Repository<VehicleTelemetryHistory>,
    @InjectRepository(DeviceCorrelation)
    private readonly correlationRepo: Repository<DeviceCorrelation>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Generates hour bucket string for pre-aggregation optimization.
   * Format: YYYY-MM-DD-HH (e.g., "2026-02-01-14")
   */
  private generateHourBucket(timestamp: Date): string {
    const year = timestamp.getUTCFullYear();
    const month = String(timestamp.getUTCMonth() + 1).padStart(2, '0');
    const day = String(timestamp.getUTCDate()).padStart(2, '0');
    const hour = String(timestamp.getUTCHours()).padStart(2, '0');
    return `${year}-${month}-${day}-${hour}`;
  }

  /**
   * Process meter telemetry with dual-path persistence.
   * 
   * Uses a transaction to ensure atomicity:
   * 1. UPSERT to live status (hot store)
   * 2. INSERT to history (cold store)
   */
  async processMeterTelemetry(dto: MeterTelemetryDto): Promise<{ success: boolean; meterId: string }> {
    const timestamp = new Date(dto.timestamp);
    const hourBucket = this.generateHourBucket(timestamp);

    await this.dataSource.transaction(async (manager) => {
      // HOT PATH: Upsert live status using PostgreSQL ON CONFLICT
      await manager
        .createQueryBuilder()
        .insert()
        .into(MeterLiveStatus)
        .values({
          meterId: dto.meterId,
          kwhConsumedAc: dto.kwhConsumedAc,
          voltage: dto.voltage,
          timestamp: timestamp,
          readingCount: 1,
        })
        .orUpdate(
          ['kwhConsumedAc', 'voltage', 'timestamp', 'updatedAt'],
          ['meterId'],
        )
        .execute();

      // Increment reading count separately
      await manager
        .createQueryBuilder()
        .update(MeterLiveStatus)
        .set({
          readingCount: () => '"readingCount" + 1',
        })
        .where('"meterId" = :meterId', { meterId: dto.meterId })
        .execute();

      // COLD PATH: Insert into history (append-only)
      await manager
        .createQueryBuilder()
        .insert()
        .into(MeterTelemetryHistory)
        .values({
          meterId: dto.meterId,
          kwhConsumedAc: dto.kwhConsumedAc,
          voltage: dto.voltage,
          timestamp: timestamp,
          hourBucket: hourBucket,
        })
        .execute();
    });

    this.logger.debug(`Processed meter telemetry for ${dto.meterId}`);
    return { success: true, meterId: dto.meterId };
  }

  /**
   * Process vehicle telemetry with dual-path persistence.
   */
  async processVehicleTelemetry(dto: VehicleTelemetryDto): Promise<{ success: boolean; vehicleId: string }> {
    const timestamp = new Date(dto.timestamp);
    const hourBucket = this.generateHourBucket(timestamp);

    await this.dataSource.transaction(async (manager) => {
      // HOT PATH: Upsert live status
      await manager
        .createQueryBuilder()
        .insert()
        .into(VehicleLiveStatus)
        .values({
          vehicleId: dto.vehicleId,
          soc: dto.soc,
          kwhDeliveredDc: dto.kwhDeliveredDc,
          batteryTemp: dto.batteryTemp,
          timestamp: timestamp,
          readingCount: 1,
        })
        .orUpdate(
          ['soc', 'kwhDeliveredDc', 'batteryTemp', 'timestamp', 'updatedAt'],
          ['vehicleId'],
        )
        .execute();

      // Increment reading count using query builder
      await manager
        .createQueryBuilder()
        .update(VehicleLiveStatus)
        .set({
          readingCount: () => '"readingCount" + 1',
        })
        .where('"vehicleId" = :vehicleId', { vehicleId: dto.vehicleId })
        .execute();

      // COLD PATH: Insert into history
      await manager
        .createQueryBuilder()
        .insert()
        .into(VehicleTelemetryHistory)
        .values({
          vehicleId: dto.vehicleId,
          soc: dto.soc,
          kwhDeliveredDc: dto.kwhDeliveredDc,
          batteryTemp: dto.batteryTemp,
          timestamp: timestamp,
          hourBucket: hourBucket,
        })
        .execute();
    });

    this.logger.debug(`Processed vehicle telemetry for ${dto.vehicleId}`);
    return { success: true, vehicleId: dto.vehicleId };
  }

  /**
   * Batch process meter telemetry for high-throughput ingestion.
   * Uses bulk insert for history and batch upserts for live status.
   */
  async batchProcessMeterTelemetry(readings: MeterTelemetryDto[]): Promise<{ processed: number; failed: number }> {
    let processed = 0;
    let failed = 0;

    // Process in chunks of 100 for optimal batch size
    const chunkSize = 100;
    for (let i = 0; i < readings.length; i += chunkSize) {
      const chunk = readings.slice(i, i + chunkSize);
      
      try {
        await this.dataSource.transaction(async (manager) => {
          // Prepare history records
          const historyRecords = chunk.map((dto) => {
            const timestamp = new Date(dto.timestamp);
            return {
              meterId: dto.meterId,
              kwhConsumedAc: dto.kwhConsumedAc,
              voltage: dto.voltage,
              timestamp: timestamp,
              hourBucket: this.generateHourBucket(timestamp),
            };
          });

          // Bulk insert to history
          await manager
            .createQueryBuilder()
            .insert()
            .into(MeterTelemetryHistory)
            .values(historyRecords)
            .execute();

          // Upsert each live status using query builder
          for (const dto of chunk) {
            const timestamp = new Date(dto.timestamp);
            await manager
              .createQueryBuilder()
              .insert()
              .into(MeterLiveStatus)
              .values({
                meterId: dto.meterId,
                kwhConsumedAc: dto.kwhConsumedAc,
                voltage: dto.voltage,
                timestamp: timestamp,
                readingCount: 1,
              })
              .orUpdate(
                ['kwhConsumedAc', 'voltage', 'timestamp', 'updatedAt'],
                ['meterId'],
              )
              .execute();

            // Increment reading count
            await manager
              .createQueryBuilder()
              .update(MeterLiveStatus)
              .set({ readingCount: () => '"readingCount" + 1' })
              .where('"meterId" = :meterId', { meterId: dto.meterId })
              .execute();
          }
        });
        
        processed += chunk.length;
      } catch (error) {
        this.logger.error(`Batch processing failed for chunk: ${error}`);
        failed += chunk.length;
      }
    }

    return { processed, failed };
  }

  /**
   * Batch process vehicle telemetry for high-throughput ingestion.
   */
  async batchProcessVehicleTelemetry(readings: VehicleTelemetryDto[]): Promise<{ processed: number; failed: number }> {
    let processed = 0;
    let failed = 0;

    const chunkSize = 100;
    for (let i = 0; i < readings.length; i += chunkSize) {
      const chunk = readings.slice(i, i + chunkSize);
      
      try {
        await this.dataSource.transaction(async (manager) => {
          // Prepare history records
          const historyRecords = chunk.map((dto) => {
            const timestamp = new Date(dto.timestamp);
            return {
              vehicleId: dto.vehicleId,
              soc: dto.soc,
              kwhDeliveredDc: dto.kwhDeliveredDc,
              batteryTemp: dto.batteryTemp,
              timestamp: timestamp,
              hourBucket: this.generateHourBucket(timestamp),
            };
          });

          // Bulk insert to history
          await manager
            .createQueryBuilder()
            .insert()
            .into(VehicleTelemetryHistory)
            .values(historyRecords)
            .execute();

          // Upsert each live status using query builder
          for (const dto of chunk) {
            const timestamp = new Date(dto.timestamp);
            await manager
              .createQueryBuilder()
              .insert()
              .into(VehicleLiveStatus)
              .values({
                vehicleId: dto.vehicleId,
                soc: dto.soc,
                kwhDeliveredDc: dto.kwhDeliveredDc,
                batteryTemp: dto.batteryTemp,
                timestamp: timestamp,
                readingCount: 1,
              })
              .orUpdate(
                ['soc', 'kwhDeliveredDc', 'batteryTemp', 'timestamp', 'updatedAt'],
                ['vehicleId'],
              )
              .execute();

            // Increment reading count
            await manager
              .createQueryBuilder()
              .update(VehicleLiveStatus)
              .set({ readingCount: () => '"readingCount" + 1' })
              .where('"vehicleId" = :vehicleId', { vehicleId: dto.vehicleId })
              .execute();
          }
        });
        
        processed += chunk.length;
      } catch (error) {
        this.logger.error(`Batch processing failed for chunk: ${error}`);
        failed += chunk.length;
      }
    }

    return { processed, failed };
  }

  /**
   * Get current live status for a meter
   */
  async getMeterLiveStatus(meterId: string): Promise<MeterLiveStatus | null> {
    return this.meterLiveRepo.findOne({ where: { meterId } });
  }

  /**
   * Get current live status for a vehicle
   */
  async getVehicleLiveStatus(vehicleId: string): Promise<VehicleLiveStatus | null> {
    return this.vehicleLiveRepo.findOne({ where: { vehicleId } });
  }

  /**
   * Get all meters' live status (for dashboard)
   */
  async getAllMeterLiveStatus(): Promise<MeterLiveStatus[]> {
    return this.meterLiveRepo.find({
      order: { updatedAt: 'DESC' },
    });
  }

  /**
   * Get all vehicles' live status (for dashboard)
   */
  async getAllVehicleLiveStatus(): Promise<VehicleLiveStatus[]> {
    return this.vehicleLiveRepo.find({
      order: { updatedAt: 'DESC' },
    });
  }

  /**
   * Create or update device correlation (vehicle <-> meter mapping)
   */
  async upsertDeviceCorrelation(
    vehicleId: string,
    meterId: string,
    stationName?: string,
  ): Promise<DeviceCorrelation> {
    let correlation = await this.correlationRepo.findOne({ where: { vehicleId } });
    
    if (correlation) {
      correlation.meterId = meterId;
      correlation.stationName = stationName || correlation.stationName;
    } else {
      correlation = this.correlationRepo.create({
        vehicleId,
        meterId,
        stationName,
        isActive: true,
      });
    }

    return this.correlationRepo.save(correlation);
  }

  /**
   * Get device correlation for a vehicle
   */
  async getDeviceCorrelation(vehicleId: string): Promise<DeviceCorrelation | null> {
    return this.correlationRepo.findOne({ where: { vehicleId, isActive: true } });
  }
}
