/** Driving camera modes (key Backslash cycles them): chase (default), cockpit, cinematic. */
export type CameraMode = 'chase' | 'cockpit' | 'cinematic';

export const CAMERA_MODES: readonly CameraMode[] = ['chase', 'cockpit', 'cinematic'];
export const BASE_FOV = 60;
const STORE_KEY = 'gta-kolkata:camera-mode';

export function nextCameraMode(m: CameraMode): CameraMode {
  return CAMERA_MODES[(CAMERA_MODES.indexOf(m) + 1) % CAMERA_MODES.length]!;
}

export function parseCameraMode(v: unknown): CameraMode {
  return CAMERA_MODES.includes(v as CameraMode) ? (v as CameraMode) : 'chase';
}

export const CAMERA_MODE_LABEL: Record<CameraMode, { bn: string; en: string }> = {
  chase: { bn: 'পিছনের ক্যামেরা', en: 'Chase camera' },
  cockpit: { bn: 'চালকের আসন', en: 'Cockpit view' },
  cinematic: { bn: 'সিনেমাটিক ক্যামেরা', en: 'Cinematic camera' },
};

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadCameraMode(store: Store | null = safeStorage()): CameraMode {
  try {
    return parseCameraMode(store?.getItem(STORE_KEY));
  } catch {
    return 'chase';
  }
}

export function saveCameraMode(m: CameraMode, store: Store | null = safeStorage()): void {
  try {
    store?.setItem(STORE_KEY, m);
  } catch {
    /* storage blocked */
  }
}

function safeStorage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export interface Pose {
  /** Camera position. */
  px: number;
  py: number;
  pz: number;
  /** Point the camera looks at. */
  lx: number;
  ly: number;
  lz: number;
  fov: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Inside the vehicle: eye `up` metres above the body centre and `fwd` metres ahead of it, looking
 * down the road. `body` is the body centre, `heading` the vehicle heading (forward = sin h, cos h).
 */
export function cockpitPose(
  body: { x: number; y: number; z: number },
  heading: number,
  eye: { fwd: number; up: number },
  speed: number,
): Pose {
  const fx = Math.sin(heading);
  const fz = Math.cos(heading);
  const py = body.y + eye.up;
  return {
    px: body.x + fx * eye.fwd,
    py,
    pz: body.z + fz * eye.fwd,
    lx: body.x + fx * 30,
    ly: py - 0.5,
    lz: body.z + fz * 30,
    fov: clamp(66 + speed * 0.35, 66, 82),
  };
}

/** Field of view (deg) for the cinematic camera: wider the faster you go. */
export function cinematicFov(speed: number): number {
  return clamp(48 + speed * 1.1, 48, 84);
}

/**
 * Slow orbiting low camera: starts behind the vehicle and drifts around it (about one lap every
 * 70 s), pulling back a little with speed. `t` is seconds since the mode started.
 */
export function cinematicPose(
  body: { x: number; y: number; z: number },
  heading: number,
  speed: number,
  t: number,
): Pose {
  const angle = heading + Math.PI + Math.sin(t * 0.09) * 1.9 + t * 0.02;
  const radius = clamp(6.5 + speed * 0.12, 6.5, 12);
  const height = 1.0 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.21));
  return {
    px: body.x + Math.sin(angle) * radius,
    py: body.y + height,
    pz: body.z + Math.cos(angle) * radius,
    lx: body.x,
    ly: body.y + 0.7,
    lz: body.z,
    fov: cinematicFov(speed),
  };
}
