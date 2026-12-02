/**
 * Kolkata Metro (India's oldest metro, opened 1984), stylised: entrances sit on the Strand Road /
 * GT Road pavements, the train runs underground. The cross-river link is the real idea of an
 * under-river tunnel between Howrah and Esplanade.
 */
export interface MetroStation {
  id: string;
  bengali: string;
  english: string;
  /** Surface entrance (world x, z). */
  x: number;
  z: number;
}

export const METRO_STATIONS: MetroStation[] = [
  { id: 'dakshineswar', bengali: 'দক্ষিণেশ্বর', english: 'Dakshineswar', x: 67, z: -420 },
  { id: 'shyambazar', bengali: 'শ্যামবাজার', english: 'Shyambazar', x: 67, z: -300 },
  { id: 'esplanade', bengali: 'এসপ্ল্যানেড', english: 'Esplanade', x: 67, z: -34 },
  { id: 'maidan', bengali: 'ময়দান', english: 'Maidan', x: 67, z: 108 },
  { id: 'park-street', bengali: 'পার্ক স্ট্রিট', english: 'Park Street', x: 67, z: 172 },
  { id: 'kalighat', bengali: 'কালীঘাট', english: 'Kalighat', x: 67, z: 300 },
  { id: 'kavi-subhash', bengali: 'কবি সুভাষ', english: 'Kavi Subhash', x: 67, z: 420 },
  { id: 'howrah-maidan', bengali: 'হাওড়া ময়দান', english: 'Howrah Maidan', x: -67, z: -40 },
];

/** Lines as ordered station ids (Esplanade is the interchange). */
export const METRO_LINES: {
  id: string;
  names: { bengali: string; english: string };
  stations: string[];
}[] = [
  {
    id: 'north-south',
    names: { bengali: 'উত্তর-দক্ষিণ লাইন', english: 'North-South Line' },
    stations: [
      'dakshineswar',
      'shyambazar',
      'esplanade',
      'maidan',
      'park-street',
      'kalighat',
      'kavi-subhash',
    ],
  },
  {
    id: 'east-west',
    names: { bengali: 'পূর্ব-পশ্চিম লাইন', english: 'East-West Line' },
    stations: ['howrah-maidan', 'esplanade'],
  },
];

/** Depth of the platforms and of the river crossing (world y). */
export const TUNNEL_Y = -9;
export const RIVER_TUNNEL_Y = -14;

export const stationById = (id: string): MetroStation | undefined =>
  METRO_STATIONS.find((s) => s.id === id);
