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
 * Vehicle Telemetry DTO
 * 
 * Represents a reading from the EV (Vehicle Side).
 * Reports DC energy delivered to battery and state of charge.
 */
export class VehicleTelemetryDto {
  @ApiProperty({
    description: 'Unique identifier for the vehicle',
    example: 'VEH-001',
  })
  @IsString()
  @IsNotEmpty()
  vehicleId: string;

  @ApiProperty({
    description: 'State of Charge - Battery percentage (0-100)',
    example: 75.5,
    minimum: 0,
    maximum: 100,
  })
  @IsNumber()
  @Min(0)
  @Max(100)
  soc: number;

  @ApiProperty({
    description: 'DC energy delivered to battery in kilowatt-hours',
    example: 38.2345,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  kwhDeliveredDc: number;

  @ApiProperty({
    description: 'Battery temperature in Celsius',
    example: 32.5,
    minimum: -40,
    maximum: 80,
  })
  @IsNumber()
  @Min(-40)
  @Max(80)
  batteryTemp: number;

  @ApiProperty({
    description: 'Timestamp of the reading in ISO 8601 format',
    example: '2026-02-01T14:30:00.000Z',
  })
  @IsDateString()
  timestamp: string;
}

/**
 * Batch Vehicle Telemetry DTO
 * 
 * For high-throughput scenarios where multiple readings
 * are submitted in a single request.
 */
export class BatchVehicleTelemetryDto {
  @ApiProperty({
    description: 'Array of vehicle telemetry readings',
    type: [VehicleTelemetryDto],
  })
  readings: VehicleTelemetryDto[];
}
