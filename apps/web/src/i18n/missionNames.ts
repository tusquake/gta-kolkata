// Mission names in Bengali with an English subtitle. Other engineers add new missions with
// registerMissionName(); until then unknown ids fall back to the id itself.
export interface MissionName {
  bengali: string;
  romanised: string;
  english: string;
}

const NAMES = new Map<string, MissionName>([
  ['taxi-delivery', { bengali: 'ট্যাক্সি যাত্রা', romanised: 'Taxi Jatra', english: 'Taxi Run' }],
  [
    'howrah-race',
    {
      bengali: 'হাওড়া ব্রিজের দৌড়',
      romanised: 'Howrah Bridger dour',
      english: 'Howrah Bridge Dash',
    },
  ],
  [
    'landmark-collect',
    {
      bengali: 'কলকাতার পোস্টকার্ড',
      romanised: 'Kolkatar postcard',
      english: 'Postcards from Kolkata',
    },
  ],
  ['runaway-auto', { bengali: 'পালানো অটো', romanised: 'Palano auto', english: 'Runaway Auto' }],
  [
    'durga-puja-night',
    { bengali: 'দুর্গাপুজোর রাত', romanised: 'Durgapujor raat', english: 'Durga Puja Night' },
  ],
]);

export function registerMissionName(id: string, name: MissionName): void {
  NAMES.set(id, name);
}

export function getMissionName(id: string): MissionName | null {
  return NAMES.get(id) ?? null;
}

export function missionIds(): string[] {
  return [...NAMES.keys()];
}
