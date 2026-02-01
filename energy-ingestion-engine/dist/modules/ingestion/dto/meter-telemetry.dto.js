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
exports.BatchMeterTelemetryDto = exports.MeterTelemetryDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
class MeterTelemetryDto {
}
exports.MeterTelemetryDto = MeterTelemetryDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Unique identifier for the smart meter',
        example: 'METER-001',
    }),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], MeterTelemetryDto.prototype, "meterId", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Total AC energy consumed in kilowatt-hours',
        example: 45.5678,
        minimum: 0,
    }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], MeterTelemetryDto.prototype, "kwhConsumedAc", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Current voltage reading in volts',
        example: 240.5,
        minimum: 0,
        maximum: 500,
    }),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(500),
    __metadata("design:type", Number)
], MeterTelemetryDto.prototype, "voltage", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Timestamp of the reading in ISO 8601 format',
        example: '2026-02-01T14:30:00.000Z',
    }),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], MeterTelemetryDto.prototype, "timestamp", void 0);
class BatchMeterTelemetryDto {
}
exports.BatchMeterTelemetryDto = BatchMeterTelemetryDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Array of meter telemetry readings',
        type: [MeterTelemetryDto],
    }),
    __metadata("design:type", Array)
], BatchMeterTelemetryDto.prototype, "readings", void 0);
//# sourceMappingURL=meter-telemetry.dto.js.map