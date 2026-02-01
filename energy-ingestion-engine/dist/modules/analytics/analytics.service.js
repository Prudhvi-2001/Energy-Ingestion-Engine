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
var AnalyticsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalyticsService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const entities_1 = require("../ingestion/entities");
let AnalyticsService = AnalyticsService_1 = class AnalyticsService {
    constructor(meterHistoryRepo, vehicleHistoryRepo, correlationRepo, dataSource) {
        this.meterHistoryRepo = meterHistoryRepo;
        this.vehicleHistoryRepo = vehicleHistoryRepo;
        this.correlationRepo = correlationRepo;
        this.dataSource = dataSource;
        this.logger = new common_1.Logger(AnalyticsService_1.name);
    }
    async getVehiclePerformance(vehicleId) {
        const periodEnd = new Date();
        const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
        const correlation = await this.correlationRepo.findOne({
            where: { vehicleId, isActive: true },
        });
        const vehicleExists = await this.vehicleHistoryRepo
            .createQueryBuilder('v')
            .where('v.vehicleId = :vehicleId', { vehicleId })
            .limit(1)
            .getOne();
        if (!vehicleExists) {
            throw new common_1.NotFoundException(`Vehicle ${vehicleId} not found in telemetry history`);
        }
        const vehicleStats = await this.vehicleHistoryRepo
            .createQueryBuilder('v')
            .select([
            'SUM(v.kwhDeliveredDc) as total_dc_delivered',
            'AVG(v.batteryTemp) as avg_battery_temp',
            'MIN(v.batteryTemp) as min_battery_temp',
            'MAX(v.batteryTemp) as max_battery_temp',
            'STDDEV(v.batteryTemp) as temp_variance',
            'COUNT(*) as reading_count',
        ])
            .where('v.vehicleId = :vehicleId', { vehicleId })
            .andWhere('v.timestamp >= :periodStart', { periodStart })
            .andWhere('v.timestamp <= :periodEnd', { periodEnd })
            .getRawOne();
        const socStartReading = await this.vehicleHistoryRepo
            .createQueryBuilder('v')
            .where('v.vehicleId = :vehicleId', { vehicleId })
            .andWhere('v.timestamp >= :periodStart', { periodStart })
            .andWhere('v.timestamp <= :periodEnd', { periodEnd })
            .orderBy('v.timestamp', 'ASC')
            .limit(1)
            .getOne();
        const socEndReading = await this.vehicleHistoryRepo
            .createQueryBuilder('v')
            .where('v.vehicleId = :vehicleId', { vehicleId })
            .andWhere('v.timestamp >= :periodStart', { periodStart })
            .andWhere('v.timestamp <= :periodEnd', { periodEnd })
            .orderBy('v.timestamp', 'DESC')
            .limit(1)
            .getOne();
        let meterStats = null;
        if (correlation?.meterId) {
            meterStats = await this.meterHistoryRepo
                .createQueryBuilder('m')
                .select([
                'SUM(m.kwhConsumedAc) as total_ac_consumed',
                'COUNT(*) as reading_count',
            ])
                .where('m.meterId = :meterId', { meterId: correlation.meterId })
                .andWhere('m.timestamp >= :periodStart', { periodStart })
                .andWhere('m.timestamp <= :periodEnd', { periodEnd })
                .getRawOne();
        }
        const totalDcDelivered = parseFloat(vehicleStats?.total_dc_delivered || '0');
        const totalAcConsumed = parseFloat(meterStats?.total_ac_consumed || '0');
        const efficiencyRatio = totalAcConsumed > 0
            ? totalDcDelivered / totalAcConsumed
            : 0;
        let efficiencyStatus;
        if (efficiencyRatio >= 0.90) {
            efficiencyStatus = 'excellent';
        }
        else if (efficiencyRatio >= 0.85) {
            efficiencyStatus = 'good';
        }
        else if (efficiencyRatio >= 0.75) {
            efficiencyStatus = 'warning';
        }
        else {
            efficiencyStatus = 'critical';
        }
        const expectedReadings = 24 * 60;
        const actualVehicleReadings = parseInt(vehicleStats?.reading_count || '0');
        const actualMeterReadings = parseInt(meterStats?.reading_count || '0');
        const dataCompleteness = ((actualVehicleReadings / expectedReadings) * 100).toFixed(1);
        return {
            vehicleId,
            meterId: correlation?.meterId || null,
            periodStart,
            periodEnd,
            energyMetrics: {
                totalAcConsumed: Math.round(totalAcConsumed * 10000) / 10000,
                totalDcDelivered: Math.round(totalDcDelivered * 10000) / 10000,
                efficiencyRatio: Math.round(efficiencyRatio * 10000) / 10000,
                efficiencyPercent: `${(efficiencyRatio * 100).toFixed(2)}%`,
                efficiencyStatus,
            },
            batteryMetrics: {
                averageTemp: parseFloat(parseFloat(vehicleStats?.avg_battery_temp || '0').toFixed(2)),
                minTemp: parseFloat(vehicleStats?.min_battery_temp || '0'),
                maxTemp: parseFloat(vehicleStats?.max_battery_temp || '0'),
                tempVariance: parseFloat(parseFloat(vehicleStats?.temp_variance || '0').toFixed(2)),
            },
            socMetrics: {
                startSoc: socStartReading?.soc || 0,
                endSoc: socEndReading?.soc || 0,
                socChange: (socEndReading?.soc || 0) - (socStartReading?.soc || 0),
            },
            dataQuality: {
                vehicleReadings: actualVehicleReadings,
                meterReadings: actualMeterReadings,
                expectedReadings,
                dataCompleteness: `${dataCompleteness}%`,
            },
        };
    }
    async getHourlyBreakdown(vehicleId, hours = 24) {
        const periodEnd = new Date();
        const periodStart = new Date(periodEnd.getTime() - hours * 60 * 60 * 1000);
        const hourlyData = await this.vehicleHistoryRepo
            .createQueryBuilder('v')
            .select([
            'v.hourBucket as hour_bucket',
            'SUM(v.kwhDeliveredDc) as dc_delivered',
            'AVG(v.batteryTemp) as avg_temp',
            'AVG(v.soc) as avg_soc',
            'COUNT(*) as readings',
        ])
            .where('v.vehicleId = :vehicleId', { vehicleId })
            .andWhere('v.timestamp >= :periodStart', { periodStart })
            .andWhere('v.timestamp <= :periodEnd', { periodEnd })
            .groupBy('v.hourBucket')
            .orderBy('v.hourBucket', 'ASC')
            .getRawMany();
        return hourlyData.map((row) => ({
            hourBucket: row.hour_bucket,
            dcDelivered: parseFloat(row.dc_delivered || '0'),
            avgTemp: parseFloat(parseFloat(row.avg_temp || '0').toFixed(2)),
            avgSoc: parseFloat(parseFloat(row.avg_soc || '0').toFixed(2)),
            readings: parseInt(row.readings),
        }));
    }
    async getFleetSummary() {
        const periodEnd = new Date();
        const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000);
        const vehicleCount = await this.vehicleHistoryRepo
            .createQueryBuilder('v')
            .select('COUNT(DISTINCT v.vehicleId)', 'count')
            .where('v.timestamp >= :periodStart', { periodStart })
            .andWhere('v.timestamp <= :periodEnd', { periodEnd })
            .getRawOne();
        const meterCount = await this.meterHistoryRepo
            .createQueryBuilder('m')
            .select('COUNT(DISTINCT m.meterId)', 'count')
            .where('m.timestamp >= :periodStart', { periodStart })
            .andWhere('m.timestamp <= :periodEnd', { periodEnd })
            .getRawOne();
        const correlations = await this.correlationRepo.find({
            where: { isActive: true },
        });
        let totalEfficiency = 0;
        let efficiencyCount = 0;
        const criticalVehicles = [];
        for (const corr of correlations) {
            try {
                const perf = await this.getVehiclePerformance(corr.vehicleId);
                if (perf.energyMetrics.efficiencyRatio > 0) {
                    totalEfficiency += perf.energyMetrics.efficiencyRatio;
                    efficiencyCount++;
                    if (perf.energyMetrics.efficiencyStatus === 'critical') {
                        criticalVehicles.push(corr.vehicleId);
                    }
                }
            }
            catch {
            }
        }
        return {
            totalVehicles: parseInt(vehicleCount?.count || '0'),
            totalMeters: parseInt(meterCount?.count || '0'),
            averageEfficiency: efficiencyCount > 0
                ? Math.round((totalEfficiency / efficiencyCount) * 10000) / 10000
                : 0,
            criticalVehicles,
            timestamp: new Date(),
        };
    }
};
exports.AnalyticsService = AnalyticsService;
exports.AnalyticsService = AnalyticsService = AnalyticsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(entities_1.MeterTelemetryHistory)),
    __param(1, (0, typeorm_1.InjectRepository)(entities_1.VehicleTelemetryHistory)),
    __param(2, (0, typeorm_1.InjectRepository)(entities_1.DeviceCorrelation)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.DataSource])
], AnalyticsService);
//# sourceMappingURL=analytics.service.js.map