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
Object.defineProperty(exports, "__esModule", { value: true });
exports.BatchVehicleTelemetryDto = exports.VehicleTelemetryDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
class VehicleTelemetryDto {
}
exports.VehicleTelemetryDto = VehicleTelemetryDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Unique identifier for the vehicle',
        example: 'VEH-001',
    }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], VehicleTelemetryDto.prototype, "vehicleId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'State of Charge - Battery percentage (0-100)',
        example: 75.5,
        minimum: 0,
        maximum: 100,
    }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], VehicleTelemetryDto.prototype, "soc", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'DC energy delivered to battery in kilowatt-hours',
        example: 38.2345,
        minimum: 0,
    }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], VehicleTelemetryDto.prototype, "kwhDeliveredDc", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Battery temperature in Celsius',
        example: 32.5,
        minimum: -40,
        maximum: 80,
    }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-40),
    (0, class_validator_1.Max)(80),
    __metadata("design:type", Number)
], VehicleTelemetryDto.prototype, "batteryTemp", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Timestamp of the reading in ISO 8601 format',
        example: '2026-02-01T14:30:00.000Z',
    }),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], VehicleTelemetryDto.prototype, "timestamp", void 0);
class BatchVehicleTelemetryDto {
}
exports.BatchVehicleTelemetryDto = BatchVehicleTelemetryDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Array of vehicle telemetry readings',
        type: [VehicleTelemetryDto],
    }),
    __metadata("design:type", Array)
], BatchVehicleTelemetryDto.prototype, "readings", void 0);
//# sourceMappingURL=vehicle-telemetry.dto.js.map