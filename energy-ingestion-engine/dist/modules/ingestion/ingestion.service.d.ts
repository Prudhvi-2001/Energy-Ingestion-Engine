import { Repository, DataSource } from 'typeorm';
import { MeterLiveStatus, VehicleLiveStatus, MeterTelemetryHistory, VehicleTelemetryHistory, DeviceCorrelation } from './entities';
import { MeterTelemetryDto, VehicleTelemetryDto } from './dto';
export declare class IngestionService {
    private readonly meterLiveRepo;
    private readonly vehicleLiveRepo;
    private readonly meterHistoryRepo;
    private readonly vehicleHistoryRepo;
    private readonly correlationRepo;
    private readonly dataSource;
    private readonly logger;
    constructor(meterLiveRepo: Repository<MeterLiveStatus>, vehicleLiveRepo: Repository<VehicleLiveStatus>, meterHistoryRepo: Repository<MeterTelemetryHistory>, vehicleHistoryRepo: Repository<VehicleTelemetryHistory>, correlationRepo: Repository<DeviceCorrelation>, dataSource: DataSource);
    private generateHourBucket;
    processMeterTelemetry(dto: MeterTelemetryDto): Promise<{
        success: boolean;
        meterId: string;
    }>;
    processVehicleTelemetry(dto: VehicleTelemetryDto): Promise<{
        success: boolean;
        vehicleId: string;
    }>;
    batchProcessMeterTelemetry(readings: MeterTelemetryDto[]): Promise<{
        processed: number;
        failed: number;
    }>;
    batchProcessVehicleTelemetry(readings: VehicleTelemetryDto[]): Promise<{
        processed: number;
        failed: number;
    }>;
    getMeterLiveStatus(meterId: string): Promise<MeterLiveStatus | null>;
    getVehicleLiveStatus(vehicleId: string): Promise<VehicleLiveStatus | null>;
    getAllMeterLiveStatus(): Promise<MeterLiveStatus[]>;
    getAllVehicleLiveStatus(): Promise<VehicleLiveStatus[]>;
    upsertDeviceCorrelation(vehicleId: string, meterId: string, stationName?: string): Promise<DeviceCorrelation>;
    getDeviceCorrelation(vehicleId: string): Promise<DeviceCorrelation | null>;
}
