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
exports.VehicleTelemetryHistory = void 0;
const typeorm_1 = require("typeorm");
let VehicleTelemetryHistory = class VehicleTelemetryHistory {
};
exports.VehicleTelemetryHistory = VehicleTelemetryHistory;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], VehicleTelemetryHistory.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 64 }),
    __metadata("design:type", String)
], VehicleTelemetryHistory.prototype, "vehicleId", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 5, scale: 2 }),
    __metadata("design:type", Number)
], VehicleTelemetryHistory.prototype, "soc", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 12, scale: 4 }),
    __metadata("design:type", Number)
], VehicleTelemetryHistory.prototype, "kwhDeliveredDc", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 5, scale: 2 }),
    __metadata("design:type", Number)
], VehicleTelemetryHistory.prototype, "batteryTemp", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz' }),
    __metadata("design:type", Date)
], VehicleTelemetryHistory.prototype, "timestamp", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', length: 16 }),
    __metadata("design:type", String)
], VehicleTelemetryHistory.prototype, "hourBucket", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ type: 'timestamptz' }),
    __metadata("design:type", Date)
], VehicleTelemetryHistory.prototype, "createdAt", void 0);
exports.VehicleTelemetryHistory = VehicleTelemetryHistory = __decorate([
    (0, typeorm_1.Entity)('vehicle_telemetry_history'),
    (0, typeorm_1.Index)('idx_vehicle_history_lookup', ['vehicleId', 'timestamp']),
    (0, typeorm_1.Index)('idx_vehicle_history_time_range', ['timestamp']),
    (0, typeorm_1.Index)('idx_vehicle_history_hour_bucket', ['vehicleId', 'hourBucket'])
], VehicleTelemetryHistory);
//# sourceMappingURL=vehicle-telemetry-history.entity.js.map