/**
 * Fifty hidden postcards. Positions are fixed data (generated once, then reviewed by
 * postcardData.test.ts): never on a road, never inside a landmark footprint, a sacred place,
 * a pandal clearing, a metro entrance or a taxi stand, and always on the roadside verge or beside
 * a landmark, where the generic buildings keep clear (they stay 3 m back from every road).
 * The first 21 sit next to landmarks, the rest along side streets and lanes.
 */
export const POSTCARD_POSITIONS: readonly (readonly [number, number])[] = [
  [333.5, 55],
  [185.5, 374.5],
  [391, -95.5],
  [290, -41],
  [240.5, 260.5],
  [246.5, 374.5],
  [200.5, -255.5],
  [302.5, -265.5],
  [239.5, 320.5],
  [360.5, 249.5],
  [415, 55],
  [140, -255.5],
  [109.5, 321],
  [67.5, 252],
  [120.5, 80],
  [321, 238],
  [67, 160],
  [359.5, -281.5],
  [370.5, 169.5],
  [129, 375],
  [120.5, -32],
  [-245, -226],
  [360, 25],
  [-355, 190.5],
  [67, -311],
  [415, -38.5],
  [-303, -355],
  [-394.5, 225],
  [-115, 239.5],
  [415, -274],
  [-204, 335],
  [337, -365],
  [-405.5, 65],
  [-125, -348],
  [317.5, 285],
  [-355, 292.5],
  [253.5, -85],
  [314, 181],
  [-125, -383.5],
  [-67, 120],
  [-146, -139],
  [67, -188.5],
  [-395, -365],
  [160, -355],
  [-108.5, 146.5],
  [163.5, -11.5],
  [-125, -80],
  [-77.5, -65],
  [-163, 325],
  [299, -99],
];

export const POSTCARD_COUNT = POSTCARD_POSITIONS.length;

/** Milestones: collecting this many postcards pays out once. */
export const POSTCARD_REWARDS: readonly { at: number; money: number; xp: number }[] = [
  { at: 10, money: 300, xp: 150 },
  { at: 25, money: 800, xp: 400 },
  { at: 50, money: 2500, xp: 1200 },
];
