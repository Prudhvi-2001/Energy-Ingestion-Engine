import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import {
  MeterTelemetryHistory,
  VehicleTelemetryHistory,
  DeviceCorrelation,
} from '../ingestion/entities';

/**
 * Performance Summary Response Interface
 */
export interface PerformanceSummary {
  vehicleId: string;
  meterId: string | null;
  periodStart: Date;
  periodEnd: Date;
  energyMetrics: {
    totalAcConsumed: number;
    totalDcDelivered: number;
    efficiencyRatio: number;
    efficiencyPercent: string;
    efficiencyStatus: 'excellent' | 'good' | 'warning' | 'critical';
  };
  batteryMetrics: {
    averageTemp: number;
    minTemp: number;
    maxTemp: number;
    tempVariance: number;
  };
  socMetrics: {
    startSoc: number;
    endSoc: number;
    socChange: number;
  };
  dataQuality: {
    vehicleReadings: number;
    meterReadings: number;
    expectedReadings: number;
    dataCompleteness: string;
  };
}

/**
 * Analytics Service
 * 
 * Provides efficient analytical queries over historical telemetry data.
 * Key optimizations:
 * 1. Uses indexed timestamp ranges (no full table scan)
 * 2. Leverages hourBucket for pre-aggregation
 * 3. Joins with correlation table for AC/DC comparison
 */
@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectRepository(MeterTelemetryHistory)
    private readonly meterHistoryRepo: Repository<MeterTelemetryHistory>,
    @InjectRepository(VehicleTelemetryHistory)
    private readonly vehicleHistoryRepo: Repository<VehicleTelemetryHistory>,
    @InjectRepository(DeviceCorrelation)
    private readonly correlationRepo: Repository<DeviceCorrelation>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Get 24-hour performance summary for a vehicle.
   * 
   * Query Strategy (avoids full table scan):
   * 1. Uses composite index on (vehicleId, timestamp) for vehicle history
   * 2. Uses composite index on (meterId, timestamp) for meter history
   * 3. Time-bounded WHERE clause ensures index usage
   * 4. Pre-computed hourBucket enables efficient GROUP BY
   * 
   * @param vehicleId - The vehicle identifier
   * @returns PerformanceSummary - 24-hour metrics
   */
  async getVehiclePerformance(vehicleId: string): Promise<PerformanceSummary> {
    // Calculate 24-hour window
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);

    // Get device correlation (vehicle -> meter mapping)
    const correlation = await this.correlationRepo.findOne({
      where: { vehicleId, isActive: true },
    });

    // Verify vehicle exists in history
    const vehicleExists = await this.vehicleHistoryRepo
      .createQueryBuilder('v')
      .where('v.vehicleId = :vehicleId', { vehicleId })
      .limit(1)
      .getOne();

    if (!vehicleExists) {
      throw new NotFoundException(`Vehicle ${vehicleId} not found in telemetry history`);
    }

    // Optimized query: Uses index on (vehicleId, timestamp)
    const vehicleStats = await this.vehicleHistoryRepo
      .createQueryBuilder('v')
      .select([
        'SUM(v.kwhDeliveredDc) as total_dc_delivered',
        'AVG(v.batteryTemp) as avg_battery_temp',
        'MIN(v.batteryTemp) as min_battery_temp',
        'MAX(v.batteryTemp) as max_battery_temp',
        'STDDEV(v.batteryTemp) as temp_variance',
        'COUNT(*) as reading_count',
      ])
      .where('v.vehicleId = :vehicleId', { vehicleId })
      .andWhere('v.timestamp >= :periodStart', { periodStart })
      .andWhere('v.timestamp <= :periodEnd', { periodEnd })
      .getRawOne();

    // Get SoC at start and end of period
    const socStartReading = await this.vehicleHistoryRepo
      .createQueryBuilder('v')
      .where('v.vehicleId = :vehicleId', { vehicleId })
      .andWhere('v.timestamp >= :periodStart', { periodStart })
      .andWhere('v.timestamp <= :periodEnd', { periodEnd })
      .orderBy('v.timestamp', 'ASC')
      .limit(1)
      .getOne();

    const socEndReading = await this.vehicleHistoryRepo
      .createQueryBuilder('v')
      .where('v.vehicleId = :vehicleId', { vehicleId })
      .andWhere('v.timestamp >= :periodStart', { periodStart })
      .andWhere('v.timestamp <= :periodEnd', { periodEnd })
      .orderBy('v.timestamp', 'DESC')
      .limit(1)
      .getOne();

    // Get meter data if correlation exists
    let meterStats: any = null;
    if (correlation?.meterId) {
      // Optimized query: Uses index on (meterId, timestamp)
      meterStats = await this.meterHistoryRepo
        .createQueryBuilder('m')
        .select([
          'SUM(m.kwhConsumedAc) as total_ac_consumed',
          'COUNT(*) as reading_count',
        ])
        .where('m.meterId = :meterId', { meterId: correlation.meterId })
        .andWhere('m.timestamp >= :periodStart', { periodStart })
        .andWhere('m.timestamp <= :periodEnd', { periodEnd })
        .getRawOne();
    }

    // Calculate efficiency metrics
    const totalDcDelivered = parseFloat(vehicleStats?.total_dc_delivered || '0');
    const totalAcConsumed = parseFloat(meterStats?.total_ac_consumed || '0');
    
    // Efficiency = DC Delivered / AC Consumed (should be < 1.0 due to conversion loss)
    const efficiencyRatio = totalAcConsumed > 0 
      ? totalDcDelivered / totalAcConsumed 
      : 0;

    // Determine efficiency status based on power loss thesis
    let efficiencyStatus: 'excellent' | 'good' | 'warning' | 'critical';
    if (efficiencyRatio >= 0.90) {
      efficiencyStatus = 'excellent';
    } else if (efficiencyRatio >= 0.85) {
      efficiencyStatus = 'good';
    } else if (efficiencyRatio >= 0.75) {
      efficiencyStatus = 'warning';
    } else {
      efficiencyStatus = 'critical'; // Below 75% indicates hardware fault
    }

    // Calculate expected readings (1 per minute for 24 hours = 1440)
    const expectedReadings = 24 * 60;
    const actualVehicleReadings = parseInt(vehicleStats?.reading_count || '0');
    const actualMeterReadings = parseInt(meterStats?.reading_count || '0');
    const dataCompleteness = ((actualVehicleReadings / expectedReadings) * 100).toFixed(1);

    return {
      vehicleId,
      meterId: correlation?.meterId || null,
      periodStart,
      periodEnd,
      energyMetrics: {
        totalAcConsumed: Math.round(totalAcConsumed * 10000) / 10000,
        totalDcDelivered: Math.round(totalDcDelivered * 10000) / 10000,
        efficiencyRatio: Math.round(efficiencyRatio * 10000) / 10000,
        efficiencyPercent: `${(efficiencyRatio * 100).toFixed(2)}%`,
        efficiencyStatus,
      },
      batteryMetrics: {
        averageTemp: parseFloat(parseFloat(vehicleStats?.avg_battery_temp || '0').toFixed(2)),
        minTemp: parseFloat(vehicleStats?.min_battery_temp || '0'),
        maxTemp: parseFloat(vehicleStats?.max_battery_temp || '0'),
        tempVariance: parseFloat(parseFloat(vehicleStats?.temp_variance || '0').toFixed(2)),
      },
      socMetrics: {
        startSoc: socStartReading?.soc || 0,
        endSoc: socEndReading?.soc || 0,
        socChange: (socEndReading?.soc || 0) - (socStartReading?.soc || 0),
      },
      dataQuality: {
        vehicleReadings: actualVehicleReadings,
        meterReadings: actualMeterReadings,
        expectedReadings,
        dataCompleteness: `${dataCompleteness}%`,
      },
    };
  }

  /**
   * Get hourly breakdown of energy metrics for a vehicle.
   * Uses hourBucket index for efficient aggregation.
   */
  async getHourlyBreakdown(vehicleId: string, hours: number = 24): Promise<any[]> {
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - hours * 60 * 60 * 1000);

    // Query uses hourBucket index for efficient GROUP BY
    const hourlyData = await this.vehicleHistoryRepo
      .createQueryBuilder('v')
      .select([
        'v.hourBucket as hour_bucket',
        'SUM(v.kwhDeliveredDc) as dc_delivered',
        'AVG(v.batteryTemp) as avg_temp',
        'AVG(v.soc) as avg_soc',
        'COUNT(*) as readings',
      ])
      .where('v.vehicleId = :vehicleId', { vehicleId })
      .andWhere('v.timestamp >= :periodStart', { periodStart })
      .andWhere('v.timestamp <= :periodEnd', { periodEnd })
      .groupBy('v.hourBucket')
      .orderBy('v.hourBucket', 'ASC')
      .getRawMany();

    return hourlyData.map((row) => ({
      hourBucket: row.hour_bucket,
      dcDelivered: parseFloat(row.dc_delivered || '0'),
      avgTemp: parseFloat(parseFloat(row.avg_temp || '0').toFixed(2)),
      avgSoc: parseFloat(parseFloat(row.avg_soc || '0').toFixed(2)),
      readings: parseInt(row.readings),
    }));
  }

  /**
   * Get fleet-wide efficiency summary.
   * Aggregates all vehicles' performance metrics.
   */
  async getFleetSummary(): Promise<{
    totalVehicles: number;
    totalMeters: number;
    averageEfficiency: number;
    criticalVehicles: string[];
    timestamp: Date;
  }> {
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);

    // Count unique vehicles and meters in the period
    const vehicleCount = await this.vehicleHistoryRepo
      .createQueryBuilder('v')
      .select('COUNT(DISTINCT v.vehicleId)', 'count')
      .where('v.timestamp >= :periodStart', { periodStart })
      .andWhere('v.timestamp <= :periodEnd', { periodEnd })
      .getRawOne();

    const meterCount = await this.meterHistoryRepo
      .createQueryBuilder('m')
      .select('COUNT(DISTINCT m.meterId)', 'count')
      .where('m.timestamp >= :periodStart', { periodStart })
      .andWhere('m.timestamp <= :periodEnd', { periodEnd })
      .getRawOne();

    // Get all active correlations to calculate fleet efficiency
    const correlations = await this.correlationRepo.find({
      where: { isActive: true },
    });

    let totalEfficiency = 0;
    let efficiencyCount = 0;
    const criticalVehicles: string[] = [];

    for (const corr of correlations) {
      try {
        const perf = await this.getVehiclePerformance(corr.vehicleId);
        if (perf.energyMetrics.efficiencyRatio > 0) {
          totalEfficiency += perf.energyMetrics.efficiencyRatio;
          efficiencyCount++;
          
          if (perf.energyMetrics.efficiencyStatus === 'critical') {
            criticalVehicles.push(corr.vehicleId);
          }
        }
      } catch {
        // Vehicle may not have data in the period
      }
    }

    return {
      totalVehicles: parseInt(vehicleCount?.count || '0'),
      totalMeters: parseInt(meterCount?.count || '0'),
      averageEfficiency: efficiencyCount > 0 
        ? Math.round((totalEfficiency / efficiencyCount) * 10000) / 10000 
        : 0,
      criticalVehicles,
      timestamp: new Date(),
    };
  }
}
