# Energy Ingestion Engine

A high-scale telemetry ingestion system designed to handle **14.4 million records daily** from Smart Meters and EV Fleets. Built with Node.js/NestJS and PostgreSQL, optimized for write-heavy ingestion and read-heavy analytics.

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Quick Start](#quick-start)
- [API Endpoints & Testing Examples](#api-endpoints--testing-examples)
- [Database Schema](#database-schema)
- [Scaling Strategy](#scaling-strategy)
- [Performance Optimizations](#performance-optimizations)

---

## Architecture Overview

### Domain Context

The system manages telemetry from two hardware sources:

```
┌─────────────────────┐    AC Power    ┌─────────────────────┐    DC Power    ┌─────────────────────┐
│    Utility Grid     │ ───────────────▶│    Smart Meter      │ ───────────────▶│    EV Charger       │
│                     │                 │  (kwhConsumedAc)    │                 │  (kwhDeliveredDc)   │
└─────────────────────┘                 └─────────────────────┘                 └─────────────────────┘
                                                 │                                        │
                                                 ▼                                        ▼
                                        ┌───────────────────────────────────────────────────────────┐
                                        │                ENERGY INGESTION ENGINE                     │
                                        │  ┌─────────────────┐       ┌─────────────────┐           │
                                        │  │   Meter Stream  │       │  Vehicle Stream │           │
                                        │  │  (60s interval) │       │  (60s interval) │           │
                                        │  └────────┬────────┘       └────────┬────────┘           │
                                        │           │                         │                     │
                                        │           ▼                         ▼                     │
                                        │  ┌─────────────────────────────────────────────┐         │
                                        │  │         POLYMORPHIC INGESTION LAYER          │         │
                                        │  │   - Validation (class-validator)             │         │
                                        │  │   - Type recognition                         │         │
                                        │  │   - Dual-path persistence                    │         │
                                        │  └─────────────────────────────────────────────┘         │
                                        │                        │                                  │
                                        │           ┌────────────┴────────────┐                    │
                                        │           ▼                         ▼                    │
                                        │  ┌─────────────────┐       ┌─────────────────┐          │
                                        │  │    HOT STORE    │       │   COLD STORE    │          │
                                        │  │    (UPSERT)     │       │    (INSERT)     │          │
                                        │  │  ~10,000 rows   │       │  ~5.2B rows/yr  │          │
                                        │  │   < 1ms query   │       │   Partitioned   │          │
                                        │  └─────────────────┘       └─────────────────┘          │
                                        └───────────────────────────────────────────────────────────┘
```

### Power Efficiency Thesis

In the real world, **AC Consumed > DC Delivered** due to heat and conversion losses.

```
Efficiency Ratio = DC Delivered / AC Consumed

| Efficiency | Status    | Interpretation                    |
|------------|-----------|-----------------------------------|
| ≥ 90%      | Excellent | Optimal charging performance      |
| 85-90%     | Good      | Normal operation                  |
| 75-85%     | Warning   | Check charger calibration         |
| < 75%      | Critical  | Hardware fault or energy leakage  |
```

---

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 20+ (for local development)

### Run with Docker

```bash
# Clone and enter directory
cd energy-ingestion-engine

# Start PostgreSQL and API
docker-compose up -d

# Check logs
docker-compose logs -f api

# API is now running at http://localhost:3000
# Swagger documentation at http://localhost:3000/api
```

### Local Development

```bash
# Install dependencies
npm install

# Start PostgreSQL (Docker)
docker-compose up -d postgres

# Run in development mode
npm run start:dev

# Seed sample data (optional)
npm run db:seed
```

---

## API Endpoints & Testing Examples

### Base URL
```
http://localhost:3000
```

### Swagger Documentation
```
http://localhost:3000/api
```

---

## 1. Meter Ingestion Endpoints

### 1.1 Ingest Single Meter Reading

**Endpoint:** `POST /v1/ingestion/meter`

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/meter \
  -H "Content-Type: application/json" \
  -d '{
    "meterId": "METER-001",
    "kwhConsumedAc": 1250.5678,
    "voltage": 240.5,
    "timestamp": "2026-02-01T14:30:00.000Z"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Meter telemetry ingested",
  "data": {
    "success": true,
    "meterId": "METER-001"
  }
}
```

### 1.2 Ingest Batch of Meter Readings

**Endpoint:** `POST /v1/ingestion/meter/batch`

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/meter/batch \
  -H "Content-Type: application/json" \
  -d '{
    "readings": [
      {
        "meterId": "METER-001",
        "kwhConsumedAc": 1250.5678,
        "voltage": 240.5,
        "timestamp": "2026-02-01T14:30:00.000Z"
      },
      {
        "meterId": "METER-002",
        "kwhConsumedAc": 980.1234,
        "voltage": 238.2,
        "timestamp": "2026-02-01T14:30:00.000Z"
      },
      {
        "meterId": "METER-003",
        "kwhConsumedAc": 1500.9876,
        "voltage": 241.0,
        "timestamp": "2026-02-01T14:30:00.000Z"
      }
    ]
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Meter telemetry batch ingested",
  "data": {
    "processed": 3,
    "failed": 0,
    "total": 3
  }
}
```

### 1.3 Get Single Meter Live Status

**Endpoint:** `GET /v1/ingestion/meter/:meterId/status`

**Request:**
```bash
curl http://localhost:3000/v1/ingestion/meter/METER-001/status
```

**Response:**
```json
{
  "success": true,
  "data": {
    "meterId": "METER-001",
    "kwhConsumedAc": "1250.5678",
    "voltage": "240.50",
    "timestamp": "2026-02-01T14:30:00.000Z",
    "updatedAt": "2026-02-01T14:30:05.123Z",
    "readingCount": "5"
  }
}
```

### 1.4 Get All Meters Live Status (Dashboard)

**Endpoint:** `GET /v1/ingestion/meters/status`

**Request:**
```bash
curl http://localhost:3000/v1/ingestion/meters/status
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "data": [
    {
      "meterId": "METER-001",
      "kwhConsumedAc": "1250.5678",
      "voltage": "240.50",
      "timestamp": "2026-02-01T14:30:00.000Z",
      "updatedAt": "2026-02-01T14:30:05.123Z",
      "readingCount": "100"
    },
    {
      "meterId": "METER-002",
      "kwhConsumedAc": "980.1234",
      "voltage": "238.20",
      "timestamp": "2026-02-01T14:29:00.000Z",
      "updatedAt": "2026-02-01T14:29:05.456Z",
      "readingCount": "95"
    }
  ]
}
```

---

## 2. Vehicle Ingestion Endpoints

### 2.1 Ingest Single Vehicle Reading

**Endpoint:** `POST /v1/ingestion/vehicle`

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/vehicle \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleId": "VEH-001",
    "soc": 75.5,
    "kwhDeliveredDc": 1062.9826,
    "batteryTemp": 32.5,
    "timestamp": "2026-02-01T14:30:00.000Z"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Vehicle telemetry ingested",
  "data": {
    "success": true,
    "vehicleId": "VEH-001"
  }
}
```

### 2.2 Ingest Batch of Vehicle Readings

**Endpoint:** `POST /v1/ingestion/vehicle/batch`

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/vehicle/batch \
  -H "Content-Type: application/json" \
  -d '{
    "readings": [
      {
        "vehicleId": "VEH-001",
        "soc": 75.5,
        "kwhDeliveredDc": 1062.9826,
        "batteryTemp": 32.5,
        "timestamp": "2026-02-01T14:30:00.000Z"
      },
      {
        "vehicleId": "VEH-002",
        "soc": 45.2,
        "kwhDeliveredDc": 832.3049,
        "batteryTemp": 28.3,
        "timestamp": "2026-02-01T14:30:00.000Z"
      },
      {
        "vehicleId": "VEH-003",
        "soc": 90.0,
        "kwhDeliveredDc": 1275.8395,
        "batteryTemp": 35.1,
        "timestamp": "2026-02-01T14:30:00.000Z"
      }
    ]
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Vehicle telemetry batch ingested",
  "data": {
    "processed": 3,
    "failed": 0,
    "total": 3
  }
}
```

### 2.3 Get Single Vehicle Live Status

**Endpoint:** `GET /v1/ingestion/vehicle/:vehicleId/status`

**Request:**
```bash
curl http://localhost:3000/v1/ingestion/vehicle/VEH-001/status
```

**Response:**
```json
{
  "success": true,
  "data": {
    "vehicleId": "VEH-001",
    "soc": "75.50",
    "kwhDeliveredDc": "1062.9826",
    "batteryTemp": "32.50",
    "timestamp": "2026-02-01T14:30:00.000Z",
    "updatedAt": "2026-02-01T14:30:05.789Z",
    "readingCount": "10"
  }
}
```

### 2.4 Get All Vehicles Live Status (Dashboard)

**Endpoint:** `GET /v1/ingestion/vehicles/status`

**Request:**
```bash
curl http://localhost:3000/v1/ingestion/vehicles/status
```

**Response:**
```json
{
  "success": true,
  "count": 3,
  "data": [
    {
      "vehicleId": "VEH-001",
      "soc": "75.50",
      "kwhDeliveredDc": "1062.9826",
      "batteryTemp": "32.50",
      "timestamp": "2026-02-01T14:30:00.000Z",
      "updatedAt": "2026-02-01T14:30:05.789Z",
      "readingCount": "100"
    },
    {
      "vehicleId": "VEH-002",
      "soc": "45.20",
      "kwhDeliveredDc": "832.3049",
      "batteryTemp": "28.30",
      "timestamp": "2026-02-01T14:29:00.000Z",
      "updatedAt": "2026-02-01T14:29:05.123Z",
      "readingCount": "95"
    }
  ]
}
```

---

## 3. Device Correlation Endpoints

### 3.1 Create/Update Vehicle-Meter Correlation

**Endpoint:** `POST /v1/ingestion/correlation`

This links a vehicle to its associated smart meter for efficiency calculations.

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/correlation \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleId": "VEH-001",
    "meterId": "METER-001",
    "stationName": "Station Alpha"
  }'
```

**Response:**
```json
{
  "success": true,
  "message": "Correlation saved",
  "data": {
    "vehicleId": "VEH-001",
    "meterId": "METER-001",
    "stationName": "Station Alpha",
    "isActive": true,
    "updatedAt": "2026-02-01T14:30:00.000Z"
  }
}
```

### 3.2 Get Vehicle-Meter Correlation

**Endpoint:** `GET /v1/ingestion/correlation/:vehicleId`

**Request:**
```bash
curl http://localhost:3000/v1/ingestion/correlation/VEH-001
```

**Response:**
```json
{
  "success": true,
  "data": {
    "vehicleId": "VEH-001",
    "meterId": "METER-001",
    "stationName": "Station Alpha",
    "isActive": true,
    "updatedAt": "2026-02-01T14:30:00.000Z"
  }
}
```

---

## 4. Analytics Endpoints

### 4.1 Get 24-Hour Vehicle Performance Summary

**Endpoint:** `GET /v1/analytics/performance/:vehicleId`

This is the main analytics endpoint that calculates power efficiency by comparing AC consumed (from meter) vs DC delivered (to vehicle).

**Request:**
```bash
curl http://localhost:3000/v1/analytics/performance/VEH-001
```

**Response:**
```json
{
  "success": true,
  "data": {
    "vehicleId": "VEH-001",
    "meterId": "METER-001",
    "periodStart": "2026-01-31T14:30:00.000Z",
    "periodEnd": "2026-02-01T14:30:00.000Z",
    "energyMetrics": {
      "totalAcConsumed": 6151.65,
      "totalDcDelivered": 5221.65,
      "efficiencyRatio": 0.8488,
      "efficiencyPercent": "84.88%",
      "efficiencyStatus": "warning"
    },
    "batteryMetrics": {
      "averageTemp": 33.3,
      "minTemp": 31.1,
      "maxTemp": 35.5,
      "tempVariance": 1.74
    },
    "socMetrics": {
      "startSoc": 20.5,
      "endSoc": 95.2,
      "socChange": 74.7
    },
    "dataQuality": {
      "vehicleReadings": 1440,
      "meterReadings": 1440,
      "expectedReadings": 1440,
      "dataCompleteness": "100.0%"
    }
  }
}
```

**Efficiency Status Interpretation:**
- `excellent`: ≥ 90% - Optimal charging performance
- `good`: 85-90% - Normal operation
- `warning`: 75-85% - Check charger calibration
- `critical`: < 75% - Hardware fault or energy leakage

### 4.2 Get Hourly Breakdown

**Endpoint:** `GET /v1/analytics/performance/:vehicleId/hourly`

**Request (default 24 hours):**
```bash
curl http://localhost:3000/v1/analytics/performance/VEH-001/hourly
```

**Request (custom hours):**
```bash
curl "http://localhost:3000/v1/analytics/performance/VEH-001/hourly?hours=12"
```

**Response:**
```json
{
  "success": true,
  "vehicleId": "VEH-001",
  "hours": 24,
  "data": [
    {
      "hourBucket": "2026-02-01-10",
      "dcDelivered": 45.67,
      "avgTemp": 31.2,
      "avgSoc": 55.3,
      "readings": 60
    },
    {
      "hourBucket": "2026-02-01-11",
      "dcDelivered": 48.23,
      "avgTemp": 32.1,
      "avgSoc": 62.8,
      "readings": 60
    },
    {
      "hourBucket": "2026-02-01-12",
      "dcDelivered": 52.89,
      "avgTemp": 33.5,
      "avgSoc": 71.4,
      "readings": 60
    }
  ]
}
```

### 4.3 Get Fleet-Wide Summary

**Endpoint:** `GET /v1/analytics/fleet/summary`

**Request:**
```bash
curl http://localhost:3000/v1/analytics/fleet/summary
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalVehicles": 10,
    "totalMeters": 5,
    "averageEfficiency": 0.87,
    "criticalVehicles": ["VEH-007", "VEH-009"],
    "timestamp": "2026-02-01T14:30:00.000Z"
  }
}
```

---

## 5. Complete Test Workflow

Here's a complete workflow to test the entire system:

```bash
#!/bin/bash
# Complete API Test Workflow

BASE_URL="http://localhost:3000"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%S.000Z")

echo "=== 1. Create Device Correlation ==="
curl -s -X POST "$BASE_URL/v1/ingestion/correlation" \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleId": "VEH-TEST-001",
    "meterId": "METER-TEST-001",
    "stationName": "Test Station"
  }' | jq .

echo ""
echo "=== 2. Ingest Meter Readings ==="
for i in {1..5}; do
  curl -s -X POST "$BASE_URL/v1/ingestion/meter" \
    -H "Content-Type: application/json" \
    -d "{
      \"meterId\": \"METER-TEST-001\",
      \"kwhConsumedAc\": $((1200 + i * 10)).$i$i,
      \"voltage\": 240.$i,
      \"timestamp\": \"$TIMESTAMP\"
    }" | jq .
done

echo ""
echo "=== 3. Ingest Vehicle Readings ==="
for i in {1..5}; do
  curl -s -X POST "$BASE_URL/v1/ingestion/vehicle" \
    -H "Content-Type: application/json" \
    -d "{
      \"vehicleId\": \"VEH-TEST-001\",
      \"soc\": $((70 + i)).$i,
      \"kwhDeliveredDc\": $((1020 + i * 8)).$i$i,
      \"batteryTemp\": $((30 + i)).$i,
      \"timestamp\": \"$TIMESTAMP\"
    }" | jq .
done

echo ""
echo "=== 4. Check Meter Live Status ==="
curl -s "$BASE_URL/v1/ingestion/meter/METER-TEST-001/status" | jq .

echo ""
echo "=== 5. Check Vehicle Live Status ==="
curl -s "$BASE_URL/v1/ingestion/vehicle/VEH-TEST-001/status" | jq .

echo ""
echo "=== 6. Get All Meters Status ==="
curl -s "$BASE_URL/v1/ingestion/meters/status" | jq .

echo ""
echo "=== 7. Get All Vehicles Status ==="
curl -s "$BASE_URL/v1/ingestion/vehicles/status" | jq .

echo ""
echo "=== 8. Get Performance Analytics ==="
curl -s "$BASE_URL/v1/analytics/performance/VEH-TEST-001" | jq .

echo ""
echo "=== 9. Get Hourly Breakdown ==="
curl -s "$BASE_URL/v1/analytics/performance/VEH-TEST-001/hourly?hours=12" | jq .

echo ""
echo "=== 10. Get Fleet Summary ==="
curl -s "$BASE_URL/v1/analytics/fleet/summary" | jq .

echo ""
echo "=== Test Complete! ==="
```

Save as `test-api.sh` and run:
```bash
chmod +x test-api.sh
./test-api.sh
```

---

## 6. Validation Errors

The API validates all input. Here are examples of validation error responses:

### Invalid Meter Reading (missing required field)

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/meter \
  -H "Content-Type: application/json" \
  -d '{
    "meterId": "METER-001",
    "voltage": 240.5
  }'
```

**Response:**
```json
{
  "statusCode": 400,
  "message": [
    "kwhConsumedAc must be a number",
    "timestamp must be a valid ISO 8601 date string"
  ],
  "error": "Bad Request"
}
```

### Invalid Vehicle Reading (value out of range)

**Request:**
```bash
curl -X POST http://localhost:3000/v1/ingestion/vehicle \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleId": "VEH-001",
    "soc": 150,
    "kwhDeliveredDc": 1000,
    "batteryTemp": 32.5,
    "timestamp": "2026-02-01T14:30:00.000Z"
  }'
```

**Response:**
```json
{
  "statusCode": 400,
  "message": [
    "soc must not be greater than 100"
  ],
  "error": "Bad Request"
}
```

---

## Database Schema

### Data Temperature Strategy

The schema separates data by "temperature" (access frequency):

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              HOT STORE                                       │
│  Purpose: Dashboard queries ("What's the current SoC of VEH-001?")          │
│  Strategy: UPSERT (one row per device)                                       │
│  Size: ~10,000 rows (constant)                                              │
│  Query Time: < 1ms                                                          │
│                                                                              │
│  ┌─────────────────────────┐    ┌─────────────────────────┐                 │
│  │   meter_live_status     │    │  vehicle_live_status    │                 │
│  ├─────────────────────────┤    ├─────────────────────────┤                 │
│  │ meter_id (PK)           │    │ vehicle_id (PK)         │                 │
│  │ kwh_consumed_ac         │    │ soc                     │                 │
│  │ voltage                 │    │ kwh_delivered_dc        │                 │
│  │ timestamp               │    │ battery_temp            │                 │
│  │ updated_at              │    │ timestamp               │                 │
│  │ reading_count           │    │ updated_at              │                 │
│  └─────────────────────────┘    │ reading_count           │                 │
│                                  └─────────────────────────┘                 │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                              COLD STORE                                      │
│  Purpose: Historical analytics ("Total energy last 24 hours")               │
│  Strategy: INSERT-only (append-only audit trail)                            │
│  Size: ~14.4M rows/day, ~5.2B rows/year                                     │
│  Optimization: Time-range partitioning + composite indexes                  │
│                                                                              │
│  ┌─────────────────────────────┐    ┌─────────────────────────────┐        │
│  │ meter_telemetry_history     │    │ vehicle_telemetry_history   │        │
│  │ (Partitioned by month)      │    │ (Partitioned by month)      │        │
│  ├─────────────────────────────┤    ├─────────────────────────────┤        │
│  │ id (UUID)                   │    │ id (UUID)                   │        │
│  │ meter_id                    │    │ vehicle_id                  │        │
│  │ kwh_consumed_ac             │    │ soc                         │        │
│  │ voltage                     │    │ kwh_delivered_dc            │        │
│  │ timestamp (partition key)   │    │ battery_temp                │        │
│  │ hour_bucket                 │    │ timestamp (partition key)   │        │
│  │ created_at                  │    │ hour_bucket                 │        │
│  └─────────────────────────────┘    │ created_at                  │        │
│                                      └─────────────────────────────┘        │
│  Indexes:                                                                    │
│  - (device_id, timestamp) → Efficient device + time range queries           │
│  - (timestamp) → Time-range scans                                           │
│  - (device_id, hour_bucket) → Pre-aggregated hourly queries                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Partitioning Strategy

Historical tables are partitioned by **month**:

```sql
-- Automatic partition creation
meter_telemetry_history_2026_01
meter_telemetry_history_2026_02
meter_telemetry_history_2026_03
...
```

Benefits:
- **Partition pruning**: Queries only scan relevant partitions
- **Easy archival**: Drop old partitions without affecting performance
- **Parallel vacuum**: Each partition vacuumed independently

---

## Scaling Strategy

### Handling 14.4 Million Records Daily

```
10,000 devices × 1 reading/minute × 60 minutes × 24 hours = 14,400,000 readings/day
```

#### Write Path Optimizations

1. **Batch Inserts**: Group readings (100 per batch) for reduced round-trips
2. **Connection Pooling**: 50 connections with keep-alive
3. **Async Processing**: Non-blocking I/O with PostgreSQL
4. **Dual-Path Separation**: Live updates don't block history appends

#### Read Path Optimizations

1. **Hot Store Separation**: Dashboard queries hit small tables
2. **Composite Indexes**: `(device_id, timestamp)` for efficient lookups
3. **Hour Bucket Pre-computation**: Avoid `date_trunc()` in queries
4. **Partition Pruning**: Time-bounded queries only scan relevant partitions

### Query Execution Plan

The analytics query uses index scans, not sequential scans:

```sql
EXPLAIN ANALYZE
SELECT SUM(kwh_delivered_dc), AVG(battery_temp)
FROM vehicle_telemetry_history
WHERE vehicle_id = 'VEH-001'
  AND timestamp >= NOW() - INTERVAL '24 hours';

-- Result: Index Scan using idx_vehicle_history_lookup
-- Rows scanned: ~1,440 (24 hours × 60 minutes)
-- Time: < 10ms
```

---

## Performance Optimizations

### PostgreSQL Configuration

The `docker-compose.yml` includes tuned PostgreSQL settings:

```yaml
postgres:
  command: >
    postgres
    -c max_connections=200
    -c shared_buffers=256MB
    -c effective_cache_size=768MB
    -c wal_buffers=16MB
    -c min_wal_size=1GB
    -c max_wal_size=4GB
```

### Connection Pooling

```typescript
// app.module.ts
TypeOrmModule.forRoot({
  extra: {
    max: 50,  // Pool size
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  },
})
```

### Batch Processing

```typescript
// ingestion.service.ts
async batchProcessMeterTelemetry(readings: MeterTelemetryDto[]) {
  const chunkSize = 100;  // Optimal batch size
  for (const chunk of chunks(readings, chunkSize)) {
    await this.dataSource.transaction(async (manager) => {
      // Bulk insert to history
      await manager.insert(MeterTelemetryHistory, chunk);
      // Batch upsert to live status
      for (const reading of chunk) {
        await manager.query(`INSERT ... ON CONFLICT ... DO UPDATE`);
      }
    });
  }
}
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | API server port |
| `NODE_ENV` | development | Environment mode |
| `DB_HOST` | localhost | PostgreSQL host |
| `DB_PORT` | 5432 | PostgreSQL port |
| `DB_USERNAME` | postgres | Database user |
| `DB_PASSWORD` | postgres | Database password |
| `DB_DATABASE` | energy_fleet | Database name |

---

## Project Structure

```
energy-ingestion-engine/
├── src/
│   ├── main.ts                     # Application entry point
│   ├── app.module.ts               # Root module
│   └── modules/
│       ├── ingestion/
│       │   ├── ingestion.module.ts
│       │   ├── ingestion.controller.ts
│       │   ├── ingestion.service.ts
│       │   ├── dto/
│       │   │   ├── meter-telemetry.dto.ts
│       │   │   └── vehicle-telemetry.dto.ts
│       │   └── entities/
│       │       ├── meter-live-status.entity.ts
│       │       ├── vehicle-live-status.entity.ts
│       │       ├── meter-telemetry-history.entity.ts
│       │       ├── vehicle-telemetry-history.entity.ts
│       │       └── device-correlation.entity.ts
│       └── analytics/
│           ├── analytics.module.ts
│           ├── analytics.controller.ts
│           └── analytics.service.ts
├── scripts/
│   ├── init-db.sql                 # Database initialization
│   └── seed-data.ts                # Sample data generator
├── docker-compose.yml
├── Dockerfile
├── package.json
└── README.md
```

---

## Future Enhancements

1. **TimescaleDB**: Replace PostgreSQL partitioning with hypertables for automatic compression
2. **Redis Cache**: Cache hot store data for sub-millisecond reads
3. **Kafka/RabbitMQ**: Message queue for async ingestion at higher scale
4. **Grafana Dashboards**: Real-time monitoring of fleet performance
5. **Alerting**: Notify operators when efficiency drops below threshold

---

## License

ISC
