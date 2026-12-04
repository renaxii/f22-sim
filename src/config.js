// constants
export const AIRCRAFT = {
  emptyMass: 19700,      // kg
  fuelStart: 6500,       // kg
  wingArea: 78,          // m^2
  idleThrust: 12e3,      // N (total, 2 engines)
  milThrust: 210e3,      // N at 80% throttle
  abThrust: 312e3,       // N at 100% throttle (afterburner)
  gLimit: 9.5,           // flight-control-system g limit
  maxRollRate: 3.2,      // rad/s
  maxPitchRate: 1.15,    // rad/s (at low speed)
  maxYawRate: 0.45,      // rad/s
  startAlt: 3300,        // m
  startSpeed: 250,       // m/s
};
export const WORLD = { chunkSize: 1600, chunkRes: 24, chunkRadius: 4, fogNear: 700, fogFar: 6300 };