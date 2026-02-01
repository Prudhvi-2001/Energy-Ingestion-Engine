/**
 * Seed Script: Generate sample telemetry data for testing
 * 
 * This script simulates 24 hours of telemetry data for
 * the configured number of meters and vehicles.
 * 
 * Usage: npm run db:seed
 */

import { Client } from 'pg';

const NUM_METERS = 10;
const NUM_VEHICLES = 10;
const HOURS_OF_DATA = 24;
const READINGS_PER_HOUR = 60; // 1 per minute


async function seed() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'energy_fleet',
  });

  await client.connect();
  console.log('Connected to database');

  const now = new Date();
  const totalReadings = HOURS_OF_DATA * READINGS_PER_HOUR;

  console.log(`Generating ${totalReadings} readings for ${NUM_METERS} meters and ${NUM_VEHICLES} vehicles...`);

  // Generate meter data
  for (let m = 1; m <= NUM_METERS; m++) {
    const meterId = `METER-${String(m).padStart(3, '0')}`;
    let cumulativeKwh = 1000 + Math.random() * 500;

    for (let r = 0; r < totalReadings; r++) {
      const timestamp = new Date(now.getTime() - (totalReadings - r) * 60 * 1000);
      const hourBucket = formatHourBucket(timestamp);
      
      // Simulate realistic power consumption (0.5-2 kWh per minute during charging)
      const consumption = Math.random() * 1.5 + 0.5;
      cumulativeKwh += consumption;
      const voltage = 235 + Math.random() * 10; // 235-245V

      await client.query(
        `INSERT INTO meter_telemetry_history 
         (meter_id, kwh_consumed_ac, voltage, timestamp, hour_bucket)
         VALUES ($1, $2, $3, $4, $5)`,
        [meterId, cumulativeKwh.toFixed(4), voltage.toFixed(2), timestamp, hourBucket]
      );
    }

    // Update live status
    await client.query(
      `INSERT INTO meter_live_status (meter_id, kwh_consumed_ac, voltage, timestamp, reading_count)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (meter_id) DO UPDATE SET
         kwh_consumed_ac = EXCLUDED.kwh_consumed_ac,
         voltage = EXCLUDED.voltage,
         timestamp = EXCLUDED.timestamp,
         reading_count = $5`,
      [meterId, cumulativeKwh.toFixed(4), 240, now, totalReadings]
    );

    console.log(`  Seeded ${meterId}: ${totalReadings} readings`);
  }

  // Generate vehicle data
  for (let v = 1; v <= NUM_VEHICLES; v++) {
    const vehicleId = `VEH-${String(v).padStart(3, '0')}`;
    const meterId = `METER-${String(((v - 1) % NUM_METERS) + 1).padStart(3, '0')}`;
    
    let soc = 20 + Math.random() * 30; // Start between 20-50%
    let cumulativeDc = 800 + Math.random() * 400;

    for (let r = 0; r < totalReadings; r++) {
      const timestamp = new Date(now.getTime() - (totalReadings - r) * 60 * 1000);
      const hourBucket = formatHourBucket(timestamp);
      
      // Simulate charging: DC delivery is ~85% of AC consumed (efficiency loss)
      const dcDelivery = (Math.random() * 1.5 + 0.5) * 0.85;
      cumulativeDc += dcDelivery;
      
      // SoC increases with charging (simplified)
      soc = Math.min(100, soc + dcDelivery * 0.1);
      
      // Battery temperature fluctuates between 25-40°C
      const batteryTemp = 30 + Math.random() * 10 - 5;

      await client.query(
        `INSERT INTO vehicle_telemetry_history 
         (vehicle_id, soc, kwh_delivered_dc, battery_temp, timestamp, hour_bucket)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [vehicleId, soc.toFixed(2), cumulativeDc.toFixed(4), batteryTemp.toFixed(2), timestamp, hourBucket]
      );
    }

    // Update live status
    await client.query(
      `INSERT INTO vehicle_live_status (vehicle_id, soc, kwh_delivered_dc, battery_temp, timestamp, reading_count)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (vehicle_id) DO UPDATE SET
         soc = EXCLUDED.soc,
         kwh_delivered_dc = EXCLUDED.kwh_delivered_dc,
         battery_temp = EXCLUDED.battery_temp,
         timestamp = EXCLUDED.timestamp,
         reading_count = $6`,
      [vehicleId, soc.toFixed(2), cumulativeDc.toFixed(4), 32, now, totalReadings]
    );

    // Create correlation
    await client.query(
      `INSERT INTO device_correlation (vehicle_id, meter_id, station_name, is_active)
       VALUES ($1, $2, $3, true)
       ON CONFLICT (vehicle_id) DO UPDATE SET
         meter_id = EXCLUDED.meter_id`,
      [vehicleId, meterId, `Station ${String.fromCharCode(64 + ((v - 1) % 5) + 1)}`]
    );

    console.log(`  Seeded ${vehicleId}: ${totalReadings} readings, correlated with ${meterId}`);
  }

  await client.end();
  console.log('\n✅ Seeding complete!');
  console.log(`   Total meter readings: ${NUM_METERS * totalReadings}`);
  console.log(`   Total vehicle readings: ${NUM_VEHICLES * totalReadings}`);
}

function formatHourBucket(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  const hour = String(date.getUTCHours()).padStart(2, '0');
  return `${year}-${month}-${day}-${hour}`;
}

seed().catch(console.error);
