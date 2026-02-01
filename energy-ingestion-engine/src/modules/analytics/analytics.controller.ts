import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

/**
 * Analytics Controller
 * 
 * Provides performance analytics endpoints for vehicles and fleet.
 * All queries are optimized to avoid full table scans on historical data.
 */
@ApiTags('analytics')
@Controller('v1/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('performance/:vehicleId')
  @ApiOperation({
    summary: 'Get 24-hour performance summary for a vehicle',
    description: `Returns comprehensive energy efficiency metrics including:
    - Total AC consumed (from meter) vs DC delivered (to battery)
    - Efficiency ratio and status (excellent/good/warning/critical)
    - Battery temperature statistics
    - State of Charge changes
    - Data quality metrics`,
  })
  @ApiParam({ name: 'vehicleId', description: 'Vehicle identifier' })
  @ApiResponse({
    status: 200,
    description: '24-hour performance summary',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        data: {
          type: 'object',
          properties: {
            vehicleId: { type: 'string' },
            meterId: { type: 'string', nullable: true },
            periodStart: { type: 'string', format: 'date-time' },
            periodEnd: { type: 'string', format: 'date-time' },
            energyMetrics: {
              type: 'object',
              properties: {
                totalAcConsumed: { type: 'number' },
                totalDcDelivered: { type: 'number' },
                efficiencyRatio: { type: 'number' },
                efficiencyPercent: { type: 'string' },
                efficiencyStatus: { type: 'string', enum: ['excellent', 'good', 'warning', 'critical'] },
              },
            },
            batteryMetrics: {
              type: 'object',
              properties: {
                averageTemp: { type: 'number' },
                minTemp: { type: 'number' },
                maxTemp: { type: 'number' },
                tempVariance: { type: 'number' },
              },
            },
            socMetrics: {
              type: 'object',
              properties: {
                startSoc: { type: 'number' },
                endSoc: { type: 'number' },
                socChange: { type: 'number' },
              },
            },
            dataQuality: {
              type: 'object',
              properties: {
                vehicleReadings: { type: 'number' },
                meterReadings: { type: 'number' },
                expectedReadings: { type: 'number' },
                dataCompleteness: { type: 'string' },
              },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  async getVehiclePerformance(@Param('vehicleId') vehicleId: string) {
    const data = await this.analyticsService.getVehiclePerformance(vehicleId);
    return {
      success: true,
      data,
    };
  }

  @Get('performance/:vehicleId/hourly')
  @ApiOperation({
    summary: 'Get hourly breakdown of energy metrics',
    description: 'Returns per-hour aggregated metrics for the specified time window',
  })
  @ApiParam({ name: 'vehicleId', description: 'Vehicle identifier' })
  @ApiQuery({ name: 'hours', required: false, description: 'Number of hours (default: 24)' })
  @ApiResponse({ status: 200, description: 'Hourly breakdown' })
  async getHourlyBreakdown(
    @Param('vehicleId') vehicleId: string,
    @Query('hours') hours?: number,
  ) {
    const data = await this.analyticsService.getHourlyBreakdown(vehicleId, hours || 24);
    return {
      success: true,
      vehicleId,
      hours: hours || 24,
      data,
    };
  }

  @Get('fleet/summary')
  @ApiOperation({
    summary: 'Get fleet-wide performance summary',
    description: 'Aggregated metrics across all vehicles and meters',
  })
  @ApiResponse({ status: 200, description: 'Fleet summary' })
  async getFleetSummary() {
    const data = await this.analyticsService.getFleetSummary();
    return {
      success: true,
      data,
    };
  }
}
