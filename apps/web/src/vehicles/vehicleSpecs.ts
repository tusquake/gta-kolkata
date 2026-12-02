/**
 * Data describing how a vehicle looks and handles. Bus, auto and rickshaw (M5) are just more
 * entries with different numbers; the physics and drive code is shared.
 *
 * Conventions: body-local +z is forward, +y up, driver's right is -x. Units: metres, kg, N.
 */
export interface WheelDef {
  x: number;
  z: number;
  steer: boolean;
  drive: boolean;
}

/** Standard 4-wheel layout: front axle steers, rear axle drives. */
export const fourWheels = (trackHalf: number, frontZ: number, rearZ: number): WheelDef[] => [
  { x: trackHalf, z: frontZ, steer: true, drive: false },
  { x: -trackHalf, z: frontZ, steer: true, drive: false },
  { x: trackHalf, z: rearZ, steer: false, drive: true },
  { x: -trackHalf, z: rearZ, steer: false, drive: true },
];

/** 3-wheel layout (auto / rickshaw): one steered front wheel, two driven rear wheels. */
export const threeWheels = (trackHalf: number, frontZ: number, rearZ: number): WheelDef[] => [
  { x: 0, z: frontZ, steer: true, drive: false },
  { x: trackHalf, z: rearZ, steer: false, drive: true },
  { x: -trackHalf, z: rearZ, steer: false, drive: true },
];

export interface VehicleSpec {
  id: string;
  name: string;
  mass: number;
  /** Half extents of the chassis collider. */
  half: { x: number; y: number; z: number };
  /** Principal moments of inertia (kept fat for arcade stability). */
  inertia: { x: number; y: number; z: number };
  /** Centre of mass relative to the body origin (below the origin = stable). */
  comY: number;
  wheelRadius: number;
  /** Wheel hard-point height relative to body origin. */
  wheelY: number;
  /** Wheel layout (body space). Front/steered wheels and driven wheels are flagged per wheel. */
  wheels: WheelDef[];
  bodyLength: number;
  suspension: {
    rest: number;
    stiffness: number;
    compression: number;
    relaxation: number;
    maxTravel: number;
    maxForce: number;
  };
  frictionSlip: number;
  sideFriction: number;
  /** Rear-wheel friction multiplier while the handbrake is held (smaller = easier drifts). */
  handbrakeSlipScale: number;
  engineForce: number; // per rear wheel, at standstill
  maxSpeed: number; // m/s forward
  reverseMaxSpeed: number;
  brakeForce: number;
  handbrakeForce: number;
  coastBrake: number; // gentle drag when no pedal is pressed
  maxSteer: number; // rad at standstill
  steerSpeed: number; // rad/s the wheel can turn
  downforce: number; // extra grip: N per (m/s)^2
  /** Self-righting assist strength (arcade: stops silly rollovers). */
  antiRoll: number;
  paint: number;
  /** Two-wheelers: lock pitch/roll so the body can't tip (arcade balance). */
  lockTilt?: boolean;
  /** Raycast road vehicle or a boat that floats on the river (see vehicles/boat.ts). */
  category: 'road' | 'boat';
  /** Engine sound for the audio system: pitch = idleHz + hzPerMs * speed (m/s). gain 0 = silent. */
  engine: EngineSound;
  /** Sounds a siren while driven (ambulance); traffic yields to it. */
  siren?: boolean;
  /** Tyre width in metres (default 0.22); thin for bicycles and carriage wheels. */
  wheelWidth?: number;
  /** Boat handling (only when category is 'boat'). */
  boat?: BoatParams;
}

export interface EngineSound {
  idleHz: number;
  hzPerMs: number;
  wave: 'sine' | 'square' | 'sawtooth' | 'triangle';
  gain: number;
}

/** Arcade boat handling numbers (metres, seconds). */
export interface BoatParams {
  /** Peak forward acceleration at standstill (m/s^2). */
  accel: number;
  maxSpeed: number;
  reverseMaxSpeed: number;
  /** Linear water drag on forward motion (1/s). */
  drag: number;
  /** Sideways (keel) drag (1/s): larger = grips the water. */
  keel: number;
  /** Max yaw rate in rad/s at cruising speed. */
  turnRate: number;
  /** How quickly the yaw rate follows the wheel (1/s). */
  yawResponse: number;
  /** Cosmetic bob height (m) and roll amount (rad). */
  bob: number;
  roll: number;
}

/** Yellow Ambassador-style Kolkata taxi: rear-wheel drive, soft and a bit floaty. */
export const TAXI: VehicleSpec = {
  id: 'taxi',
  name: 'Taxi',
  mass: 1100,
  half: { x: 0.83, y: 0.3, z: 2.1 },
  inertia: { x: 1500, y: 1900, z: 900 },
  comY: -0.2,
  wheelRadius: 0.33,
  wheelY: -0.15,
  wheels: fourWheels(0.8, 1.3, -1.25),
  bodyLength: 4.3,
  suspension: {
    rest: 0.25,
    stiffness: 30,
    compression: 2.4,
    relaxation: 2.8,
    maxTravel: 0.3,
    maxForce: 30000,
  },
  frictionSlip: 3.2,
  sideFriction: 1,
  handbrakeSlipScale: 0.45,
  engineForce: 3200,
  maxSpeed: 26,
  reverseMaxSpeed: 8,
  brakeForce: 55,
  handbrakeForce: 90,
  coastBrake: 4,
  maxSteer: 0.5,
  steerSpeed: 2.6,
  downforce: 6,
  antiRoll: 2200,
  category: 'road',
  engine: { idleHz: 38, hzPerMs: 3.2, wave: 'sawtooth', gain: 0.5 },
  paint: 0xf2b705,
};

/** Height of the ground below the body origin when the suspension is at rest. */
export const groundOffset = (s: VehicleSpec): number =>
  s.wheelY - s.suspension.rest - s.wheelRadius;

/** Heavy city bus: slow to accelerate, wide turning circle, long and stable. */
export const BUS: VehicleSpec = {
  id: 'bus',
  name: 'Bus',
  mass: 6000,
  half: { x: 1.2, y: 0.4, z: 4.8 },
  inertia: { x: 14000, y: 22000, z: 9000 },
  comY: -0.35,
  wheelRadius: 0.5,
  wheelY: -0.2,
  wheels: fourWheels(1.1, 3.4, -3.0),
  bodyLength: 10,
  suspension: {
    rest: 0.35,
    stiffness: 55,
    compression: 4.5,
    relaxation: 5.2,
    maxTravel: 0.35,
    maxForce: 140000,
  },
  frictionSlip: 2.8,
  sideFriction: 1,
  handbrakeSlipScale: 0.7,
  engineForce: 11000,
  maxSpeed: 17,
  reverseMaxSpeed: 5,
  brakeForce: 140,
  handbrakeForce: 200,
  coastBrake: 10,
  maxSteer: 0.36,
  steerSpeed: 1.5,
  downforce: 10,
  antiRoll: 22000,
  category: 'road',
  engine: { idleHz: 28, hzPerMs: 2.4, wave: 'sawtooth', gain: 0.6 },
  paint: 0x1f5fa8,
};

/** Auto-rickshaw: light, zippy and tippy-looking, tight turns, three wheels. */
export const AUTO: VehicleSpec = {
  id: 'auto',
  name: 'Auto',
  mass: 420,
  half: { x: 0.6, y: 0.3, z: 1.3 },
  inertia: { x: 380, y: 420, z: 260 },
  comY: -0.2,
  wheelRadius: 0.26,
  wheelY: -0.1,
  wheels: threeWheels(0.62, 1.0, -0.85),
  bodyLength: 2.7,
  suspension: {
    rest: 0.2,
    stiffness: 18,
    compression: 1.2,
    relaxation: 1.4,
    maxTravel: 0.25,
    maxForce: 9000,
  },
  frictionSlip: 2.6,
  sideFriction: 1,
  handbrakeSlipScale: 0.4,
  engineForce: 1500,
  maxSpeed: 19,
  reverseMaxSpeed: 6,
  brakeForce: 30,
  handbrakeForce: 55,
  coastBrake: 2,
  maxSteer: 0.62,
  steerSpeed: 3.2,
  downforce: 5,
  antiRoll: 900,
  category: 'road',
  engine: { idleHz: 55, hzPerMs: 5, wave: 'square', gain: 0.35 },
  paint: 0x2e7d32,
};

/** Cycle/hand rickshaw cart: very light and slow, turns on a sixpence. */
export const RICKSHAW: VehicleSpec = {
  id: 'rickshaw',
  name: 'Rickshaw',
  mass: 230,
  half: { x: 0.55, y: 0.25, z: 1.1 },
  inertia: { x: 200, y: 230, z: 140 },
  comY: -0.2,
  wheelRadius: 0.33,
  wheelY: -0.1,
  wheels: threeWheels(0.6, 0.95, -0.7),
  bodyLength: 2.4,
  suspension: {
    rest: 0.2,
    stiffness: 14,
    compression: 1,
    relaxation: 1.2,
    maxTravel: 0.25,
    maxForce: 5000,
  },
  frictionSlip: 2.2,
  sideFriction: 1,
  handbrakeSlipScale: 0.5,
  engineForce: 520,
  maxSpeed: 8.5,
  reverseMaxSpeed: 3,
  brakeForce: 14,
  handbrakeForce: 28,
  coastBrake: 2,
  maxSteer: 0.75,
  steerSpeed: 3.8,
  downforce: 3,
  antiRoll: 500,
  category: 'road',
  engine: { idleHz: 0, hzPerMs: 0, wave: 'sine', gain: 0 },
  paint: 0xb71c1c,
};

/** Battery e-rickshaw ("toto"): small, slow, nimble, three wheels. */
export const TOTO: VehicleSpec = {
  id: 'toto',
  name: 'Toto',
  mass: 380,
  half: { x: 0.7, y: 0.3, z: 1.3 },
  inertia: { x: 360, y: 400, z: 250 },
  comY: -0.2,
  wheelRadius: 0.26,
  wheelY: -0.1,
  wheels: threeWheels(0.7, 1.05, -0.85),
  bodyLength: 2.8,
  suspension: {
    rest: 0.2,
    stiffness: 18,
    compression: 1.2,
    relaxation: 1.4,
    maxTravel: 0.25,
    maxForce: 9000,
  },
  frictionSlip: 2.6,
  sideFriction: 1,
  handbrakeSlipScale: 0.45,
  engineForce: 1100,
  maxSpeed: 11,
  reverseMaxSpeed: 4,
  brakeForce: 28,
  handbrakeForce: 50,
  coastBrake: 3,
  maxSteer: 0.6,
  steerSpeed: 3.2,
  downforce: 4,
  antiRoll: 800,
  category: 'road',
  engine: { idleHz: 120, hzPerMs: 6, wave: 'sine', gain: 0.18 },
  paint: 0xe53935,
};

/** Motorbike: quick and agile; the body is balanced for you (pitch/roll locked). */
export const BIKE: VehicleSpec = {
  id: 'bike',
  name: 'Bike',
  mass: 190,
  half: { x: 0.25, y: 0.3, z: 0.9 },
  inertia: { x: 70, y: 80, z: 45 },
  comY: -0.15,
  wheelRadius: 0.3,
  wheelY: -0.1,
  wheels: [
    { x: 0, z: 0.7, steer: true, drive: false },
    { x: 0, z: -0.7, steer: false, drive: true },
  ],
  bodyLength: 2,
  suspension: {
    rest: 0.2,
    stiffness: 16,
    compression: 1.2,
    relaxation: 1.4,
    maxTravel: 0.25,
    maxForce: 7000,
  },
  frictionSlip: 3,
  sideFriction: 1,
  handbrakeSlipScale: 0.5,
  engineForce: 950,
  maxSpeed: 30,
  reverseMaxSpeed: 3,
  brakeForce: 22,
  handbrakeForce: 40,
  coastBrake: 2,
  maxSteer: 0.5,
  steerSpeed: 4,
  downforce: 2,
  antiRoll: 0,
  category: 'road',
  engine: { idleHz: 60, hzPerMs: 4.5, wave: 'sawtooth', gain: 0.4 },
  paint: 0xb71c1c,
  lockTilt: true,
};

/** Painted cargo truck: heavy, slow to get going, wide turning circle. */
export const TRUCK: VehicleSpec = {
  id: 'truck',
  name: 'Truck',
  mass: 7500,
  half: { x: 1.3, y: 0.45, z: 3.6 },
  inertia: { x: 20000, y: 28000, z: 11000 },
  comY: -0.4,
  wheelRadius: 0.55,
  wheelY: -0.2,
  wheels: fourWheels(1.15, 3.0, -2.6),
  bodyLength: 9,
  suspension: {
    rest: 0.35,
    stiffness: 60,
    compression: 5,
    relaxation: 5.6,
    maxTravel: 0.35,
    maxForce: 160000,
  },
  frictionSlip: 2.8,
  sideFriction: 1,
  handbrakeSlipScale: 0.7,
  engineForce: 12500,
  maxSpeed: 16,
  reverseMaxSpeed: 5,
  brakeForce: 150,
  handbrakeForce: 220,
  coastBrake: 10,
  maxSteer: 0.34,
  steerSpeed: 1.4,
  downforce: 10,
  antiRoll: 26000,
  category: 'road',
  engine: { idleHz: 26, hzPerMs: 2.2, wave: 'sawtooth', gain: 0.6 },
  paint: 0xf9a825,
};

const NO_SUSPENSION = {
  rest: 0,
  stiffness: 0,
  compression: 0,
  relaxation: 0,
  maxTravel: 0,
  maxForce: 0,
};

/** Light scooter: gentler and slower than the motorbike, tight turns. */
export const SCOOTER: VehicleSpec = {
  ...BIKE,
  id: 'scooter',
  name: 'Scooter',
  mass: 120,
  half: { x: 0.22, y: 0.3, z: 0.8 },
  inertia: { x: 45, y: 55, z: 30 },
  wheelRadius: 0.22,
  wheels: [
    { x: 0, z: 0.6, steer: true, drive: false },
    { x: 0, z: -0.6, steer: false, drive: true },
  ],
  bodyLength: 1.8,
  engineForce: 480,
  maxSpeed: 17,
  reverseMaxSpeed: 2.5,
  brakeForce: 16,
  maxSteer: 0.55,
  steerSpeed: 4.4,
  engine: { idleHz: 70, hzPerMs: 7, wave: 'square', gain: 0.25 },
  paint: 0x1e88e5,
};

/**
 * Bicycle: pedal power, slow to get going, nimble. maxSpeed is the engine fade-out speed; the
 * measured top speed settles around 6.8 m/s (the shared drive model never quite reaches it).
 */
export const BICYCLE: VehicleSpec = {
  ...BIKE,
  id: 'bicycle',
  name: 'Bicycle',
  mass: 90,
  half: { x: 0.2, y: 0.3, z: 0.85 },
  inertia: { x: 40, y: 45, z: 25 },
  wheelRadius: 0.34,
  wheelY: -0.05,
  wheels: [
    { x: 0, z: 0.65, steer: true, drive: false },
    { x: 0, z: -0.65, steer: false, drive: true },
  ],
  bodyLength: 1.8,
  suspension: { ...BIKE.suspension, stiffness: 16, maxForce: 4000 },
  frictionSlip: 2.4,
  engineForce: 240,
  maxSpeed: 10.5,
  reverseMaxSpeed: 1.5,
  brakeForce: 10,
  handbrakeForce: 20,
  coastBrake: 1,
  maxSteer: 0.6,
  steerSpeed: 4.5,
  downforce: 1,
  wheelWidth: 0.05,
  engine: { idleHz: 0, hzPerMs: 0, wave: 'sine', gain: 0 },
  paint: 0x2e7d32,
};

/** Cycle-rickshaw: pedalled three-wheeler with a canopy; tall, slow, wide-ish turns. */
export const CYCLE_RICKSHAW: VehicleSpec = {
  ...RICKSHAW,
  id: 'cycle-rickshaw',
  name: 'Cycle Rickshaw',
  mass: 280,
  half: { x: 0.6, y: 0.3, z: 1.35 },
  inertia: { x: 260, y: 300, z: 180 },
  wheelRadius: 0.33,
  wheels: threeWheels(0.62, 1.05, -0.6),
  bodyLength: 2.9,
  suspension: { ...RICKSHAW.suspension, maxForce: 6500 },
  engineForce: 320,
  maxSpeed: 7.5,
  reverseMaxSpeed: 1.5,
  brakeForce: 14,
  coastBrake: 1.5,
  maxSteer: 0.6,
  steerSpeed: 2.8,
  antiRoll: 1400,
  wheelWidth: 0.07,
  engine: { idleHz: 0, hzPerMs: 0, wave: 'sine', gain: 0 },
  paint: 0xd81b60,
};

/** Cycle-van: pedalled cargo tricycle with a flat bed; heavier and slower. */
export const CYCLE_VAN: VehicleSpec = {
  ...RICKSHAW,
  id: 'cycle-van',
  name: 'Cycle Van',
  mass: 340,
  half: { x: 0.6, y: 0.25, z: 1.5 },
  inertia: { x: 300, y: 340, z: 200 },
  wheelRadius: 0.3,
  wheels: threeWheels(0.62, 1.15, -0.8),
  bodyLength: 3.1,
  suspension: { ...RICKSHAW.suspension, maxForce: 7500 },
  engineForce: 360,
  maxSpeed: 7,
  reverseMaxSpeed: 1.5,
  brakeForce: 16,
  coastBrake: 1.5,
  maxSteer: 0.55,
  steerSpeed: 2.6,
  antiRoll: 1500,
  wheelWidth: 0.08,
  engine: { idleHz: 0, hzPerMs: 0, wave: 'sine', gain: 0 },
  paint: 0x00897b,
};

/** Minibus: a smaller, livelier bus. */
export const MINIBUS: VehicleSpec = {
  ...BUS,
  id: 'minibus',
  name: 'Minibus',
  mass: 3000,
  half: { x: 1.0, y: 0.35, z: 3.0 },
  inertia: { x: 4200, y: 6200, z: 2800 },
  comY: -0.3,
  wheelRadius: 0.4,
  wheels: fourWheels(0.9, 2.1, -1.9),
  bodyLength: 6.4,
  suspension: {
    rest: 0.3,
    stiffness: 40,
    compression: 3.2,
    relaxation: 3.8,
    maxTravel: 0.3,
    maxForce: 60000,
  },
  engineForce: 5400,
  maxSpeed: 21,
  reverseMaxSpeed: 6,
  brakeForce: 90,
  handbrakeForce: 140,
  coastBrake: 6,
  maxSteer: 0.42,
  steerSpeed: 2,
  antiRoll: 8000,
  engine: { idleHz: 32, hzPerMs: 2.8, wave: 'sawtooth', gain: 0.5 },
  paint: 0xef6c00,
};

/** Private Ambassador-style car: the taxi chassis with softer, floatier suspension. */
export const AMBASSADOR: VehicleSpec = {
  ...TAXI,
  id: 'ambassador',
  name: 'Ambassador',
  mass: 1150,
  suspension: { ...TAXI.suspension, stiffness: 24, compression: 2, relaxation: 2.3 },
  engineForce: 3000,
  maxSpeed: 25,
  steerSpeed: 2.4,
  antiRoll: 2000,
  paint: 0xf3ead2,
};

/** Ambulance: a white van with a light bar; quick, stable, sirens while driven. */
export const AMBULANCE: VehicleSpec = {
  ...TAXI,
  id: 'ambulance',
  name: 'Ambulance',
  mass: 2200,
  half: { x: 0.95, y: 0.4, z: 2.6 },
  inertia: { x: 2800, y: 3600, z: 1700 },
  comY: -0.3,
  wheelRadius: 0.38,
  wheels: fourWheels(0.9, 1.7, -1.5),
  bodyLength: 5.3,
  suspension: {
    rest: 0.28,
    stiffness: 34,
    compression: 2.8,
    relaxation: 3.2,
    maxTravel: 0.3,
    maxForce: 50000,
  },
  engineForce: 4800,
  maxSpeed: 29,
  reverseMaxSpeed: 8,
  brakeForce: 80,
  handbrakeForce: 120,
  maxSteer: 0.45,
  steerSpeed: 2.6,
  antiRoll: 5000,
  siren: true,
  engine: { idleHz: 34, hzPerMs: 2.8, wave: 'sawtooth', gain: 0.55 },
  paint: 0xf5f5f5,
};

/** Horse-drawn Victoria carriage: slow, wide turns, big wooden wheels. The horse is in front. */
export const VICTORIA: VehicleSpec = {
  ...TAXI,
  id: 'victoria',
  name: 'Victoria Carriage',
  mass: 700,
  half: { x: 0.8, y: 0.3, z: 2.7 },
  inertia: { x: 900, y: 1300, z: 600 },
  comY: -0.25,
  wheelRadius: 0.5,
  wheelY: -0.05,
  wheels: fourWheels(0.85, 0.5, -1.4),
  bodyLength: 5.4,
  suspension: {
    rest: 0.25,
    stiffness: 20,
    compression: 1.8,
    relaxation: 2.2,
    maxTravel: 0.3,
    maxForce: 18000,
  },
  frictionSlip: 2.6,
  engineForce: 900,
  maxSpeed: 9,
  reverseMaxSpeed: 2,
  brakeForce: 30,
  handbrakeForce: 50,
  coastBrake: 3,
  maxSteer: 0.3,
  steerSpeed: 1.3,
  downforce: 3,
  antiRoll: 3500,
  wheelWidth: 0.07,
  engine: { idleHz: 0, hzPerMs: 0, wave: 'sine', gain: 0 },
  paint: 0x4a148c,
};

const boatBase = {
  mass: 1000,
  inertia: { x: 1000, y: 1000, z: 1000 },
  comY: 0,
  wheelRadius: 0,
  wheelY: 0,
  wheels: [],
  suspension: NO_SUSPENSION,
  frictionSlip: 0,
  sideFriction: 0,
  handbrakeSlipScale: 1,
  engineForce: 0,
  reverseMaxSpeed: 0,
  brakeForce: 0,
  handbrakeForce: 0,
  coastBrake: 0,
  maxSteer: 0,
  steerSpeed: 0,
  downforce: 0,
  antiRoll: 0,
  category: 'boat' as const,
};

/** Nouka: a country rowing boat with a woven canopy. Light, quick to turn, slow. */
export const NOUKA: VehicleSpec = {
  ...boatBase,
  id: 'nouka',
  name: 'Nouka',
  mass: 300,
  half: { x: 0.8, y: 0.4, z: 2.8 },
  bodyLength: 5.6,
  maxSpeed: 4.5,
  engine: { idleHz: 0, hzPerMs: 0, wave: 'sine', gain: 0 },
  boat: {
    accel: 1.1,
    maxSpeed: 4.5,
    reverseMaxSpeed: 1.5,
    drag: 0.35,
    keel: 3,
    turnRate: 0.9,
    yawResponse: 2.5,
    bob: 0.06,
    roll: 0.05,
  },
  paint: 0xd84315,
};

/** Hooghly ferry: big, heavy, slow to turn, throbbing diesel. */
export const FERRY: VehicleSpec = {
  ...boatBase,
  id: 'ferry',
  name: 'Ferry',
  mass: 40000,
  half: { x: 2.4, y: 1.5, z: 8 },
  bodyLength: 16,
  maxSpeed: 8,
  engine: { idleHz: 24, hzPerMs: 3, wave: 'sawtooth', gain: 0.6 },
  boat: {
    accel: 0.7,
    maxSpeed: 8,
    reverseMaxSpeed: 2.5,
    drag: 0.2,
    keel: 2,
    turnRate: 0.38,
    yawResponse: 1.1,
    bob: 0.08,
    roll: 0.025,
  },
  paint: 0xf5f5f5,
};

/** Every raycast road vehicle that is driven by the shared physics (police excluded). */
export const VEHICLE_SPECS: Record<string, VehicleSpec> = {
  taxi: TAXI,
  bus: BUS,
  auto: AUTO,
  rickshaw: RICKSHAW,
  toto: TOTO,
  bike: BIKE,
  truck: TRUCK,
  scooter: SCOOTER,
  bicycle: BICYCLE,
  'cycle-rickshaw': CYCLE_RICKSHAW,
  'cycle-van': CYCLE_VAN,
  minibus: MINIBUS,
  ambassador: AMBASSADOR,
  ambulance: AMBULANCE,
  victoria: VICTORIA,
};

/** Boats (not raycast vehicles): see vehicles/boat.ts. */
export const BOAT_SPECS: Record<string, VehicleSpec> = {
  nouka: NOUKA,
  ferry: FERRY,
};

/** Road vehicles and boats together, keyed by id. */
export const ALL_SPECS: Record<string, VehicleSpec> = { ...VEHICLE_SPECS, ...BOAT_SPECS };

/** Friendly cartoon police car: a taxi chassis with a bit more punch, blue-and-white livery. */
export const POLICE: VehicleSpec = {
  ...TAXI,
  id: 'police',
  name: 'Police Car',
  engineForce: 3500,
  maxSpeed: 27,
  paint: 0x2f5fd0,
};
