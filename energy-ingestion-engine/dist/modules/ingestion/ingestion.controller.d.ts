import { IngestionService } from './ingestion.service';
import { MeterTelemetryDto, VehicleTelemetryDto, BatchMeterTelemetryDto, BatchVehicleTelemetryDto } from './dto';
export declare class IngestionController {
    private readonly ingestionService;
    constructor(ingestionService: IngestionService);
    ingestMeterTelemetry(dto: MeterTelemetryDto): Promise<{
        success: boolean;
        message: string;
        data: {
            success: boolean;
            meterId: string;
        };
    }>;
    ingestMeterTelemetryBatch(dto: BatchMeterTelemetryDto): Promise<{
        success: boolean;
        message: string;
        data: {
            processed: number;
            failed: number;
            total: number;
        };
    }>;
    getMeterStatus(meterId: string): Promise<{
        success: boolean;
        message: string;
        data: null;
    } | {
        success: boolean;
        data: import("./entities").MeterLiveStatus;
        message?: undefined;
    }>;
    getAllMeterStatus(): Promise<{
        success: boolean;
        count: number;
        data: import("./entities").MeterLiveStatus[];
    }>;
    ingestVehicleTelemetry(dto: VehicleTelemetryDto): Promise<{
        success: boolean;
        message: string;
        data: {
            success: boolean;
            vehicleId: string;
        };
    }>;
    ingestVehicleTelemetryBatch(dto: BatchVehicleTelemetryDto): Promise<{
        success: boolean;
        message: string;
        data: {
            processed: number;
            failed: number;
            total: number;
        };
    }>;
    getVehicleStatus(vehicleId: string): Promise<{
        success: boolean;
        message: string;
        data: null;
    } | {
        success: boolean;
        data: import("./entities").VehicleLiveStatus;
        message?: undefined;
    }>;
    getAllVehicleStatus(): Promise<{
        success: boolean;
        count: number;
        data: import("./entities").VehicleLiveStatus[];
    }>;
    upsertCorrelation(body: {
        vehicleId: string;
        meterId: string;
        stationName?: string;
    }): Promise<{
        success: boolean;
        message: string;
        data: import("./entities").DeviceCorrelation;
    }>;
    getCorrelation(vehicleId: string): Promise<{
        success: boolean;
        data: import("./entities").DeviceCorrelation | null;
    }>;
}
