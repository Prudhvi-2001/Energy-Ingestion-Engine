export declare class VehicleTelemetryDto {
    vehicleId: string;
    soc: number;
    kwhDeliveredDc: number;
    batteryTemp: number;
    timestamp: string;
}
export declare class BatchVehicleTelemetryDto {
    readings: VehicleTelemetryDto[];
}
