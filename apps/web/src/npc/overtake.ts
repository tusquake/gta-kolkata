/**
 * TR06: when may a car overtake a slower road user? Traffic keeps left; an overtake swings out
 * to the right lane, so it needs a clear opposite lane for the whole manoeuvre.
 */
export interface OvertakeInput {
  /** The overtaking car's cruise speed and the obstacle's speed (m/s). */
  ownSpeed: number;
  obstacleSpeed: number;
  /** Bumper-to-bumper gap to the obstacle (m). */
  gap: number;
  ownLength: number;
  obstacleLength: number;
  /** Metres to the nearest oncoming vehicle in the right lane ahead (Infinity when clear). */
  oncomingGap: number;
  oncomingSpeed: number;
  /** Metres to the next signal or zebra the car must obey (Infinity when none). */
  lightAhead: number;
  /** Half the road width (m): there must be room for a second lane. */
  roadHalf: number;
  /** Car is already yielding to an emergency vehicle, or stopped. */
  yielding: boolean;
}

export const MIN_SPEED_ADVANTAGE = 1.5;
export const MAX_START_GAP = 16;
export const MIN_START_GAP = 1.5;
/** Safe margin (m) kept in front of and behind the obstacle while passing. */
export const PASS_MARGIN = 3;

/** Distance (m) the car travels from starting the swing-out until it is back in lane. */
export function passDistance(gap: number, ownLength: number, obstacleLength: number): number {
  return gap + ownLength + obstacleLength + 2 * PASS_MARGIN;
}

export function canOvertake(i: OvertakeInput): boolean {
  if (i.yielding || i.roadHalf < 3) return false;
  const adv = i.ownSpeed - i.obstacleSpeed;
  if (adv < MIN_SPEED_ADVANTAGE) return false;
  if (i.gap < MIN_START_GAP || i.gap > MAX_START_GAP) return false;
  const dPass = passDistance(i.gap, i.ownLength, i.obstacleLength);
  if (i.lightAhead < dPass + 10) return false;
  const time = dPass / adv;
  // The oncoming car and we close at the sum of our speeds while we are in its lane.
  const needed = (i.ownSpeed + Math.max(0, i.oncomingSpeed)) * time + 20;
  return i.oncomingGap > needed;
}
