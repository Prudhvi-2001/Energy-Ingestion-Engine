import { AnalyticsService } from './analytics.service';
export declare class AnalyticsController {
    private readonly analyticsService;
    constructor(analyticsService: AnalyticsService);
    getVehiclePerformance(vehicleId: string): Promise<{
        success: boolean;
        data: import("./analytics.service").PerformanceSummary;
    }>;
    getHourlyBreakdown(vehicleId: string, hours?: number): Promise<{
        success: boolean;
        vehicleId: string;
        hours: number;
        data: any[];
    }>;
    getFleetSummary(): Promise<{
        success: boolean;
        data: {
            totalVehicles: number;
            totalMeters: number;
            averageEfficiency: number;
            criticalVehicles: string[];
            timestamp: Date;
        };
    }>;
}
