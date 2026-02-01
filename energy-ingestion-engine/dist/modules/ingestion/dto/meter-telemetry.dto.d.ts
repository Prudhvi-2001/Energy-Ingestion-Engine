export declare class MeterTelemetryDto {
    meterId: string;
    kwhConsumedAc: number;
    voltage: number;
    timestamp: string;
}
export declare class BatchMeterTelemetryDto {
    readings: MeterTelemetryDto[];
}
