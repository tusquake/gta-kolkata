/**
 * Neighbourhood Durga Puja pandals standing beside the main roads (the big pandal district is
 * SITES.pandal). Each site is the centre of the pandal; (nx, nz) points from the road towards the
 * pandal, so the pandal faces back at the road. Pure data so constants.ts can reserve the land.
 */
export interface PandalSite {
  id: string;
  /** Road it fronts (for the toran gate). */
  road: string;
  x: number;
  z: number;
  nx: number;
  nz: number;
  theme: 'temple' | 'pagoda' | 'rajbari';
  /** Neighbourhood club name (invented), shown in the phrasebook-style label. */
  club: { bengali: string; english: string };
}

const s = (
  id: string,
  road: string,
  x: number,
  z: number,
  nx: number,
  nz: number,
  theme: PandalSite['theme'],
  bengali: string,
  english: string,
): PandalSite => ({ id, road, x, z, nx, nz, theme, club: { bengali, english } });

export const PANDAL_SITES: readonly PandalSite[] = [
  s(
    'p-strand-n',
    'strand-rd-n',
    75,
    -335,
    1,
    0,
    'temple',
    'নদীর ধার সর্বজনীন',
    'Riverside Sarbojanin',
  ),
  s('p-gt-n', 'gt-road-n', -75, -85, -1, 0, 'pagoda', 'হাওড়া পাড়া ক্লাব', 'Howrah Para Club'),
  s('p-gt-s1', 'gt-road-s', -75, 44, -1, 0, 'rajbari', 'পশ্চিম পাড়া সংঘ', 'Poshchim Para Sangha'),
  s('p-gt-s2', 'gt-road-s', -75, 194, -1, 0, 'temple', 'দক্ষিণ হাওড়া ক্লাব', 'South Howrah Club'),
  s(
    'p-park-1',
    'park-street',
    188,
    173,
    0,
    -1,
    'rajbari',
    'পার্ক সার্কাস তরুণ দল',
    'Park Circus Torun Dol',
  ),
  s('p-park-2', 'park-street', 263, 173, 0, -1, 'pagoda', 'আলোর পাড়া', 'Alor Para'),
  s(
    'p-ajc-1',
    'ajc-bose-rd',
    313,
    110,
    -1,
    0,
    'temple',
    'বোস রোড সার্বজনীন',
    'Bose Road Sarbojanin',
  ),
  s('p-ajc-2', 'ajc-bose-rd', 313, 310, -1, 0, 'rajbari', 'নতুন বাজার ক্লাব', 'Notun Bajar Club'),
  s(
    'p-hsr-n',
    'howrah-station-rd',
    -185,
    -113,
    0,
    1,
    'pagoda',
    'স্টেশন পাড়া ক্লাব',
    'Station Para Club',
  ),
  s(
    'p-hsr-s',
    'howrah-south-rd',
    -185,
    155,
    0,
    1,
    'temple',
    'ফোরশোর রোড সংঘ',
    'Foreshore Road Sangha',
  ),
  s('p-strand-s', 'strand-rd-s', 75, 394, 1, 0, 'pagoda', 'গঙ্গাপাড়া ক্লাব', 'Gangapara Club'),
];

/** Half-size of the square kept free of ordinary buildings around each pandal. */
export const PANDAL_CLEAR = 13;
