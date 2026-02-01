import { Repository, DataSource } from 'typeorm';
import { MeterTelemetryHistory, VehicleTelemetryHistory, DeviceCorrelation } from '../ingestion/entities';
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
export declare class AnalyticsService {
    private readonly meterHistoryRepo;
    private readonly vehicleHistoryRepo;
    private readonly correlationRepo;
    private readonly dataSource;
    private readonly logger;
    constructor(meterHistoryRepo: Repository<MeterTelemetryHistory>, vehicleHistoryRepo: Repository<VehicleTelemetryHistory>, correlationRepo: Repository<DeviceCorrelation>, dataSource: DataSource);
    getVehiclePerformance(vehicleId: string): Promise<PerformanceSummary>;
    getHourlyBreakdown(vehicleId: string, hours?: number): Promise<any[]>;
    getFleetSummary(): Promise<{
        totalVehicles: number;
        totalMeters: number;
        averageEfficiency: number;
        criticalVehicles: string[];
        timestamp: Date;
    }>;
}
