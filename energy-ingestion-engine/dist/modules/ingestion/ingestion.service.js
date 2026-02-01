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
var IngestionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.IngestionService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("./entities");
let IngestionService = IngestionService_1 = class IngestionService {
    constructor(meterLiveRepo, vehicleLiveRepo, meterHistoryRepo, vehicleHistoryRepo, correlationRepo, dataSource) {
        this.meterLiveRepo = meterLiveRepo;
        this.vehicleLiveRepo = vehicleLiveRepo;
        this.meterHistoryRepo = meterHistoryRepo;
        this.vehicleHistoryRepo = vehicleHistoryRepo;
        this.correlationRepo = correlationRepo;
        this.dataSource = dataSource;
        this.logger = new common_1.Logger(IngestionService_1.name);
    }
    generateHourBucket(timestamp) {
        const year = timestamp.getUTCFullYear();
        const month = String(timestamp.getUTCMonth() + 1).padStart(2, '0');
        const day = String(timestamp.getUTCDate()).padStart(2, '0');
        const hour = String(timestamp.getUTCHours()).padStart(2, '0');
        return `${year}-${month}-${day}-${hour}`;
    }
    async processMeterTelemetry(dto) {
        const timestamp = new Date(dto.timestamp);
        const hourBucket = this.generateHourBucket(timestamp);
        await this.dataSource.transaction(async (manager) => {
            await manager
                .createQueryBuilder()
                .insert()
                .into(entities_1.MeterLiveStatus)
                .values({
                meterId: dto.meterId,
                kwhConsumedAc: dto.kwhConsumedAc,
                voltage: dto.voltage,
                timestamp: timestamp,
                readingCount: 1,
            })
                .orUpdate(['kwhConsumedAc', 'voltage', 'timestamp', 'updatedAt'], ['meterId'])
                .execute();
            await manager
                .createQueryBuilder()
                .update(entities_1.MeterLiveStatus)
                .set({
                readingCount: () => '"readingCount" + 1',
            })
                .where('"meterId" = :meterId', { meterId: dto.meterId })
                .execute();
            await manager
                .createQueryBuilder()
                .insert()
                .into(entities_1.MeterTelemetryHistory)
                .values({
                meterId: dto.meterId,
                kwhConsumedAc: dto.kwhConsumedAc,
                voltage: dto.voltage,
                timestamp: timestamp,
                hourBucket: hourBucket,
            })
                .execute();
        });
        this.logger.debug(`Processed meter telemetry for ${dto.meterId}`);
        return { success: true, meterId: dto.meterId };
    }
    async processVehicleTelemetry(dto) {
        const timestamp = new Date(dto.timestamp);
        const hourBucket = this.generateHourBucket(timestamp);
        await this.dataSource.transaction(async (manager) => {
            await manager
                .createQueryBuilder()
                .insert()
                .into(entities_1.VehicleLiveStatus)
                .values({
                vehicleId: dto.vehicleId,
                soc: dto.soc,
                kwhDeliveredDc: dto.kwhDeliveredDc,
                batteryTemp: dto.batteryTemp,
                timestamp: timestamp,
                readingCount: 1,
            })
                .orUpdate(['soc', 'kwhDeliveredDc', 'batteryTemp', 'timestamp', 'updatedAt'], ['vehicleId'])
                .execute();
            await manager
                .createQueryBuilder()
                .update(entities_1.VehicleLiveStatus)
                .set({
                readingCount: () => '"readingCount" + 1',
            })
                .where('"vehicleId" = :vehicleId', { vehicleId: dto.vehicleId })
                .execute();
            await manager
                .createQueryBuilder()
                .insert()
                .into(entities_1.VehicleTelemetryHistory)
                .values({
                vehicleId: dto.vehicleId,
                soc: dto.soc,
                kwhDeliveredDc: dto.kwhDeliveredDc,
                batteryTemp: dto.batteryTemp,
                timestamp: timestamp,
                hourBucket: hourBucket,
            })
                .execute();
        });
        this.logger.debug(`Processed vehicle telemetry for ${dto.vehicleId}`);
        return { success: true, vehicleId: dto.vehicleId };
    }
    async batchProcessMeterTelemetry(readings) {
        let processed = 0;
        let failed = 0;
        const chunkSize = 100;
        for (let i = 0; i < readings.length; i += chunkSize) {
            const chunk = readings.slice(i, i + chunkSize);
            try {
                await this.dataSource.transaction(async (manager) => {
                    const historyRecords = chunk.map((dto) => {
                        const timestamp = new Date(dto.timestamp);
                        return {
                            meterId: dto.meterId,
                            kwhConsumedAc: dto.kwhConsumedAc,
                            voltage: dto.voltage,
                            timestamp: timestamp,
                            hourBucket: this.generateHourBucket(timestamp),
                        };
                    });
                    await manager
                        .createQueryBuilder()
                        .insert()
                        .into(entities_1.MeterTelemetryHistory)
                        .values(historyRecords)
                        .execute();
                    for (const dto of chunk) {
                        const timestamp = new Date(dto.timestamp);
                        await manager
                            .createQueryBuilder()
                            .insert()
                            .into(entities_1.MeterLiveStatus)
                            .values({
                            meterId: dto.meterId,
                            kwhConsumedAc: dto.kwhConsumedAc,
                            voltage: dto.voltage,
                            timestamp: timestamp,
                            readingCount: 1,
                        })
                            .orUpdate(['kwhConsumedAc', 'voltage', 'timestamp', 'updatedAt'], ['meterId'])
                            .execute();
                        await manager
                            .createQueryBuilder()
                            .update(entities_1.MeterLiveStatus)
                            .set({ readingCount: () => '"readingCount" + 1' })
                            .where('"meterId" = :meterId', { meterId: dto.meterId })
                            .execute();
                    }
                });
                processed += chunk.length;
            }
            catch (error) {
                this.logger.error(`Batch processing failed for chunk: ${error}`);
                failed += chunk.length;
            }
        }
        return { processed, failed };
    }
    async batchProcessVehicleTelemetry(readings) {
        let processed = 0;
        let failed = 0;
        const chunkSize = 100;
        for (let i = 0; i < readings.length; i += chunkSize) {
            const chunk = readings.slice(i, i + chunkSize);
            try {
                await this.dataSource.transaction(async (manager) => {
                    const historyRecords = chunk.map((dto) => {
                        const timestamp = new Date(dto.timestamp);
                        return {
                            vehicleId: dto.vehicleId,
                            soc: dto.soc,
                            kwhDeliveredDc: dto.kwhDeliveredDc,
                            batteryTemp: dto.batteryTemp,
                            timestamp: timestamp,
                            hourBucket: this.generateHourBucket(timestamp),
                        };
                    });
                    await manager
                        .createQueryBuilder()
                        .insert()
                        .into(entities_1.VehicleTelemetryHistory)
                        .values(historyRecords)
                        .execute();
                    for (const dto of chunk) {
                        const timestamp = new Date(dto.timestamp);
                        await manager
                            .createQueryBuilder()
                            .insert()
                            .into(entities_1.VehicleLiveStatus)
                            .values({
                            vehicleId: dto.vehicleId,
                            soc: dto.soc,
                            kwhDeliveredDc: dto.kwhDeliveredDc,
                            batteryTemp: dto.batteryTemp,
                            timestamp: timestamp,
                            readingCount: 1,
                        })
                            .orUpdate(['soc', 'kwhDeliveredDc', 'batteryTemp', 'timestamp', 'updatedAt'], ['vehicleId'])
                            .execute();
                        await manager
                            .createQueryBuilder()
                            .update(entities_1.VehicleLiveStatus)
                            .set({ readingCount: () => '"readingCount" + 1' })
                            .where('"vehicleId" = :vehicleId', { vehicleId: dto.vehicleId })
                            .execute();
                    }
                });
                processed += chunk.length;
            }
            catch (error) {
                this.logger.error(`Batch processing failed for chunk: ${error}`);
                failed += chunk.length;
            }
        }
        return { processed, failed };
    }
    async getMeterLiveStatus(meterId) {
        return this.meterLiveRepo.findOne({ where: { meterId } });
    }
    async getVehicleLiveStatus(vehicleId) {
        return this.vehicleLiveRepo.findOne({ where: { vehicleId } });
    }
    async getAllMeterLiveStatus() {
        return this.meterLiveRepo.find({
            order: { updatedAt: 'DESC' },
        });
    }
    async getAllVehicleLiveStatus() {
        return this.vehicleLiveRepo.find({
            order: { updatedAt: 'DESC' },
        });
    }
    async upsertDeviceCorrelation(vehicleId, meterId, stationName) {
        let correlation = await this.correlationRepo.findOne({ where: { vehicleId } });
        if (correlation) {
            correlation.meterId = meterId;
            correlation.stationName = stationName || correlation.stationName;
        }
        else {
            correlation = this.correlationRepo.create({
                vehicleId,
                meterId,
                stationName,
                isActive: true,
            });
        }
        return this.correlationRepo.save(correlation);
    }
    async getDeviceCorrelation(vehicleId) {
        return this.correlationRepo.findOne({ where: { vehicleId, isActive: true } });
    }
};
exports.IngestionService = IngestionService;
exports.IngestionService = IngestionService = IngestionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.MeterLiveStatus)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.VehicleLiveStatus)),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.MeterTelemetryHistory)),
    __param(3, (0, typeorm_1.InjectRepository)(entities_1.VehicleTelemetryHistory)),
    __param(4, (0, typeorm_1.InjectRepository)(entities_1.DeviceCorrelation)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.DataSource])
], IngestionService);
//# sourceMappingURL=ingestion.service.js.map