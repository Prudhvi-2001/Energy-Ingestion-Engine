import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNumber,
  IsDateString,
  Min,
  Max,
  IsNotEmpty,
} from 'class-validator';

/**
 * Meter Telemetry DTO
 * 
 * Represents a reading from the Smart Meter (Grid Side).
 * Measures AC power pulled from the utility grid.
 */
export class MeterTelemetryDto {
  @ApiProperty({
    description: 'Unique identifier for the smart meter',
    example: 'METER-001',
  })
  @IsString()
  @IsNotEmpty()
  meterId: string;

  @ApiProperty({
    description: 'Total AC energy consumed in kilowatt-hours',
    example: 45.5678,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  kwhConsumedAc: number;

  @ApiProperty({
    description: 'Current voltage reading in volts',
    example: 240.5,
    minimum: 0,
    maximum: 500,
  })
  @IsNumber()
  @Min(0)
  @Max(500)
  voltage: number;

  @ApiProperty({
    description: 'Timestamp of the reading in ISO 8601 format',
    example: '2026-02-01T14:30:00.000Z',
  })
  @IsDateString()
  timestamp: string;
}

/**
 * Batch Meter Telemetry DTO
 * 
 * For high-throughput scenarios where multiple readings
 * are submitted in a single request.
 */
export class BatchMeterTelemetryDto {
  @ApiProperty({
    description: 'Array of meter telemetry readings',
    type: [MeterTelemetryDto],
  })
  readings: MeterTelemetryDto[];
}
