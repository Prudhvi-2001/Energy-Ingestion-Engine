"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const analytics_service_1 = require("./analytics.service");
let AnalyticsController = class AnalyticsController {
    constructor(analyticsService) {
        this.analyticsService = analyticsService;
    }
    async getVehiclePerformance(vehicleId) {
        const data = await this.analyticsService.getVehiclePerformance(vehicleId);
        return {
            success: true,
            data,
        };
    }
    async getHourlyBreakdown(vehicleId, hours) {
        const data = await this.analyticsService.getHourlyBreakdown(vehicleId, hours || 24);
        return {
            success: true,
            vehicleId,
            hours: hours || 24,
            data,
        };
    }
    async getFleetSummary() {
        const data = await this.analyticsService.getFleetSummary();
        return {
            success: true,
            data,
        };
    }
};
exports.AnalyticsController = AnalyticsController;
__decorate([
    (0, common_1.Get)('performance/:vehicleId'),
    (0, swagger_1.ApiOperation)({
        summary: 'Get 24-hour performance summary for a vehicle',
        description: `Returns comprehensive energy efficiency metrics including:
    - Total AC consumed (from meter) vs DC delivered (to battery)
    - Efficiency ratio and status (excellent/good/warning/critical)
    - Battery temperature statistics
    - State of Charge changes
    - Data quality metrics`,
    }),
    (0, swagger_1.ApiParam)({ name: 'vehicleId', description: 'Vehicle identifier' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: '24-hour performance summary',
        schema: {
            type: 'object',
            properties: {
                success: { type: 'boolean' },
                data: {
                    type: 'object',
                    properties: {
                        vehicleId: { type: 'string' },
                        meterId: { type: 'string', nullable: true },
                        periodStart: { type: 'string', format: 'date-time' },
                        periodEnd: { type: 'string', format: 'date-time' },
                        energyMetrics: {
                            type: 'object',
                            properties: {
                                totalAcConsumed: { type: 'number' },
                                totalDcDelivered: { type: 'number' },
                                efficiencyRatio: { type: 'number' },
                                efficiencyPercent: { type: 'string' },
                                efficiencyStatus: { type: 'string', enum: ['excellent', 'good', 'warning', 'critical'] },
                            },
                        },
                        batteryMetrics: {
                            type: 'object',
                            properties: {
                                averageTemp: { type: 'number' },
                                minTemp: { type: 'number' },
                                maxTemp: { type: 'number' },
                                tempVariance: { type: 'number' },
                            },
                        },
                        socMetrics: {
                            type: 'object',
                            properties: {
                                startSoc: { type: 'number' },
                                endSoc: { type: 'number' },
                                socChange: { type: 'number' },
                            },
                        },
                        dataQuality: {
                            type: 'object',
                            properties: {
                                vehicleReadings: { type: 'number' },
                                meterReadings: { type: 'number' },
                                expectedReadings: { type: 'number' },
                                dataCompleteness: { type: 'string' },
                            },
                        },
                    },
                },
            },
        },
    }),
    (0, swagger_1.ApiResponse)({ status: 404, description: 'Vehicle not found' }),
    __param(0, (0, common_1.Param)('vehicleId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getVehiclePerformance", null);
__decorate([
    (0, common_1.Get)('performance/:vehicleId/hourly'),
    (0, swagger_1.ApiOperation)({
        summary: 'Get hourly breakdown of energy metrics',
        description: 'Returns per-hour aggregated metrics for the specified time window',
    }),
    (0, swagger_1.ApiParam)({ name: 'vehicleId', description: 'Vehicle identifier' }),
    (0, swagger_1.ApiQuery)({ name: 'hours', required: false, description: 'Number of hours (default: 24)' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Hourly breakdown' }),
    __param(0, (0, common_1.Param)('vehicleId')),
    __param(1, (0, common_1.Query)('hours')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number]),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getHourlyBreakdown", null);
__decorate([
    (0, common_1.Get)('fleet/summary'),
    (0, swagger_1.ApiOperation)({
        summary: 'Get fleet-wide performance summary',
        description: 'Aggregated metrics across all vehicles and meters',
    }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Fleet summary' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AnalyticsController.prototype, "getFleetSummary", null);
exports.AnalyticsController = AnalyticsController = __decorate([
    (0, swagger_1.ApiTags)('analytics'),
    (0, common_1.Controller)('v1/analytics'),
    __metadata("design:paramtypes", [analytics_service_1.AnalyticsService])
], AnalyticsController);
//# sourceMappingURL=analytics.controller.js.map