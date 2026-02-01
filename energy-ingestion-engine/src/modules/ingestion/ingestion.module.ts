import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IngestionController } from './ingestion.controller';
import { IngestionService } from './ingestion.service';
import {
  MeterLiveStatus,
  VehicleLiveStatus,
  MeterTelemetryHistory,
  VehicleTelemetryHistory,
  DeviceCorrelation,
} from './entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MeterLiveStatus,
      VehicleLiveStatus,
      MeterTelemetryHistory,
      VehicleTelemetryHistory,
      DeviceCorrelation,
    ]),
  ],
  controllers: [IngestionController],
  providers: [IngestionService],
  exports: [IngestionService, TypeOrmModule],
})
export class IngestionModule {}
