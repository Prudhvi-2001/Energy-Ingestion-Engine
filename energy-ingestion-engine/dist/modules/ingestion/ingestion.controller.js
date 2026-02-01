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
exports.IngestionController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const ingestion_service_1 = require("./ingestion.service");
const dto_1 = require("./dto");
let IngestionController = class IngestionController {
    constructor(ingestionService) {
        this.ingestionService = ingestionService;
    }
    async ingestMeterTelemetry(dto) {
        const result = await this.ingestionService.processMeterTelemetry(dto);
        return {
            success: true,
            message: 'Meter telemetry ingested',
            data: result,
        };
    }
    async ingestMeterTelemetryBatch(dto) {
        const result = await this.ingestionService.batchProcessMeterTelemetry(dto.readings);
        return {
            success: true,
            message: 'Meter telemetry batch ingested',
            data: {
                processed: result.processed,
                failed: result.failed,
                total: dto.readings.length,
            },
        };
    }
    async getMeterStatus(meterId) {
        const status = await this.ingestionService.getMeterLiveStatus(meterId);
        if (!status) {
            return {
                success: false,
                message: 'Meter not found',
                data: null,
            };
        }
        return {
            success: true,
            data: status,
        };
    }
    async getAllMeterStatus() {
        const statuses = await this.ingestionService.getAllMeterLiveStatus();
        return {
            success: true,
            count: statuses.length,
            data: statuses,
        };
    }
    async ingestVehicleTelemetry(dto) {
        const result = await this.ingestionService.processVehicleTelemetry(dto);
        return {
            success: true,
            message: 'Vehicle telemetry ingested',
            data: result,
        };
    }
    async ingestVehicleTelemetryBatch(dto) {
        const result = await this.ingestionService.batchProcessVehicleTelemetry(dto.readings);
        return {
            success: true,
            message: 'Vehicle telemetry batch ingested',
            data: {
                processed: result.processed,
                failed: result.failed,
                total: dto.readings.length,
            },
        };
    }
    async getVehicleStatus(vehicleId) {
        const status = await this.ingestionService.getVehicleLiveStatus(vehicleId);
        if (!status) {
            return {
                success: false,
                message: 'Vehicle not found',
                data: null,
            };
        }
        return {
            success: true,
            data: status,
        };
    }
    async getAllVehicleStatus() {
        const statuses = await this.ingestionService.getAllVehicleLiveStatus();
        return {
            success: true,
            count: statuses.length,
            data: statuses,
        };
    }
    async upsertCorrelation(body) {
        const result = await this.ingestionService.upsertDeviceCorrelation(body.vehicleId, body.meterId, body.stationName);
        return {
            success: true,
            message: 'Correlation saved',
            data: result,
        };
    }
    async getCorrelation(vehicleId) {
        const correlation = await this.ingestionService.getDeviceCorrelation(vehicleId);
        return {
            success: correlation !== null,
            data: correlation,
        };
    }
};
exports.IngestionController = IngestionController;
__decorate([
    (0, common_1.Post)('meter'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Ingest single meter telemetry reading' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: 'Telemetry ingested successfully' }),
    (0, swagger_1.ApiResponse)({ status: 400, description: 'Invalid telemetry data' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.MeterTelemetryDto]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "ingestMeterTelemetry", null);
__decorate([
    (0, common_1.Post)('meter/batch'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Ingest batch of meter telemetry readings' }),
    (0, swagger_1.ApiBody)({ type: dto_1.BatchMeterTelemetryDto }),
    (0, swagger_1.ApiResponse)({ status: 201, description: 'Batch ingested successfully' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.BatchMeterTelemetryDto]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "ingestMeterTelemetryBatch", null);
__decorate([
    (0, common_1.Get)('meter/:meterId/status'),
    (0, swagger_1.ApiOperation)({ summary: 'Get current live status for a meter' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Meter live status' }),
    (0, swagger_1.ApiResponse)({ status: 404, description: 'Meter not found' }),
    __param(0, (0, common_1.Param)('meterId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "getMeterStatus", null);
__decorate([
    (0, common_1.Get)('meters/status'),
    (0, swagger_1.ApiOperation)({ summary: 'Get live status for all meters (dashboard)' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'All meters live status' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "getAllMeterStatus", null);
__decorate([
    (0, common_1.Post)('vehicle'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Ingest single vehicle telemetry reading' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: 'Telemetry ingested successfully' }),
    (0, swagger_1.ApiResponse)({ status: 400, description: 'Invalid telemetry data' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.VehicleTelemetryDto]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "ingestVehicleTelemetry", null);
__decorate([
    (0, common_1.Post)('vehicle/batch'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Ingest batch of vehicle telemetry readings' }),
    (0, swagger_1.ApiBody)({ type: dto_1.BatchVehicleTelemetryDto }),
    (0, swagger_1.ApiResponse)({ status: 201, description: 'Batch ingested successfully' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.BatchVehicleTelemetryDto]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "ingestVehicleTelemetryBatch", null);
__decorate([
    (0, common_1.Get)('vehicle/:vehicleId/status'),
    (0, swagger_1.ApiOperation)({ summary: 'Get current live status for a vehicle' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Vehicle live status' }),
    (0, swagger_1.ApiResponse)({ status: 404, description: 'Vehicle not found' }),
    __param(0, (0, common_1.Param)('vehicleId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "getVehicleStatus", null);
__decorate([
    (0, common_1.Get)('vehicles/status'),
    (0, swagger_1.ApiOperation)({ summary: 'Get live status for all vehicles (dashboard)' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'All vehicles live status' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "getAllVehicleStatus", null);
__decorate([
    (0, common_1.Post)('correlation'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Create or update vehicle-meter correlation' }),
    (0, swagger_1.ApiResponse)({ status: 201, description: 'Correlation saved' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "upsertCorrelation", null);
__decorate([
    (0, common_1.Get)('correlation/:vehicleId'),
    (0, swagger_1.ApiOperation)({ summary: 'Get meter correlation for a vehicle' }),
    __param(0, (0, common_1.Param)('vehicleId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], IngestionController.prototype, "getCorrelation", null);
exports.IngestionController = IngestionController = __decorate([
    (0, swagger_1.ApiTags)('ingestion'),
    (0, common_1.Controller)('v1/ingestion'),
    __metadata("design:paramtypes", [ingestion_service_1.IngestionService])
], IngestionController);
//# sourceMappingURL=ingestion.controller.js.map