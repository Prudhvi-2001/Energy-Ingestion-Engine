import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { IngestionService } from './ingestion.service';
import {
  MeterTelemetryDto,
  VehicleTelemetryDto,
  BatchMeterTelemetryDto,
  BatchVehicleTelemetryDto,
} from './dto';

/**
 * Ingestion Controller
 * 
 * Polymorphic ingestion layer that handles two distinct telemetry streams:
 * 1. Meter Stream: Smart meter readings (AC consumption)
 * 2. Vehicle Stream: EV readings (DC delivery, SoC, battery temp)
 * 
 * Each endpoint performs dual-path persistence (hot + cold stores).
 */
@ApiTags('ingestion')
@Controller('v1/ingestion')
export class IngestionController {
  constructor(private readonly ingestionService: IngestionService) {}

  // ==================== METER ENDPOINTS ====================

  @Post('meter')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Ingest single meter telemetry reading' })
  @ApiResponse({ status: 201, description: 'Telemetry ingested successfully' })
  @ApiResponse({ status: 400, description: 'Invalid telemetry data' })
  async ingestMeterTelemetry(@Body() dto: MeterTelemetryDto) {
    const result = await this.ingestionService.processMeterTelemetry(dto);
    return {
      success: true,
      message: 'Meter telemetry ingested',
      data: result,
    };
  }

  @Post('meter/batch')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Ingest batch of meter telemetry readings' })
  @ApiBody({ type: BatchMeterTelemetryDto })
  @ApiResponse({ status: 201, description: 'Batch ingested successfully' })
  async ingestMeterTelemetryBatch(@Body() dto: BatchMeterTelemetryDto) {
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

  @Get('meter/:meterId/status')
  @ApiOperation({ summary: 'Get current live status for a meter' })
  @ApiResponse({ status: 200, description: 'Meter live status' })
  @ApiResponse({ status: 404, description: 'Meter not found' })
  async getMeterStatus(@Param('meterId') meterId: string) {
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

  @Get('meters/status')
  @ApiOperation({ summary: 'Get live status for all meters (dashboard)' })
  @ApiResponse({ status: 200, description: 'All meters live status' })
  async getAllMeterStatus() {
    const statuses = await this.ingestionService.getAllMeterLiveStatus();
    return {
      success: true,
      count: statuses.length,
      data: statuses,
    };
  }

  // ==================== VEHICLE ENDPOINTS ====================

  @Post('vehicle')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Ingest single vehicle telemetry reading' })
  @ApiResponse({ status: 201, description: 'Telemetry ingested successfully' })
  @ApiResponse({ status: 400, description: 'Invalid telemetry data' })
  async ingestVehicleTelemetry(@Body() dto: VehicleTelemetryDto) {
    const result = await this.ingestionService.processVehicleTelemetry(dto);
    return {
      success: true,
      message: 'Vehicle telemetry ingested',
      data: result,
    };
  }

  @Post('vehicle/batch')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Ingest batch of vehicle telemetry readings' })
  @ApiBody({ type: BatchVehicleTelemetryDto })
  @ApiResponse({ status: 201, description: 'Batch ingested successfully' })
  async ingestVehicleTelemetryBatch(@Body() dto: BatchVehicleTelemetryDto) {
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

  @Get('vehicle/:vehicleId/status')
  @ApiOperation({ summary: 'Get current live status for a vehicle' })
  @ApiResponse({ status: 200, description: 'Vehicle live status' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  async getVehicleStatus(@Param('vehicleId') vehicleId: string) {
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

  @Get('vehicles/status')
  @ApiOperation({ summary: 'Get live status for all vehicles (dashboard)' })
  @ApiResponse({ status: 200, description: 'All vehicles live status' })
  async getAllVehicleStatus() {
    const statuses = await this.ingestionService.getAllVehicleLiveStatus();
    return {
      success: true,
      count: statuses.length,
      data: statuses,
    };
  }

  // ==================== CORRELATION ENDPOINTS ====================

  @Post('correlation')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create or update vehicle-meter correlation' })
  @ApiResponse({ status: 201, description: 'Correlation saved' })
  async upsertCorrelation(
    @Body() body: { vehicleId: string; meterId: string; stationName?: string },
  ) {
    const result = await this.ingestionService.upsertDeviceCorrelation(
      body.vehicleId,
      body.meterId,
      body.stationName,
    );
    return {
      success: true,
      message: 'Correlation saved',
      data: result,
    };
  }

  @Get('correlation/:vehicleId')
  @ApiOperation({ summary: 'Get meter correlation for a vehicle' })
  async getCorrelation(@Param('vehicleId') vehicleId: string) {
    const correlation = await this.ingestionService.getDeviceCorrelation(vehicleId);
    return {
      success: correlation !== null,
      data: correlation,
    };
  }
}
