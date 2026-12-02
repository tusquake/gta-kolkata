import { SITES } from '../world/constants';
import type { MissionDef } from './runner';

/** The five missions: cartoon-style, no violence. Positions follow the landmarks in world/. */
export const MISSIONS: MissionDef[] = [
  {
    id: 'taxi-delivery',
    title: 'Taxi Run',
    blurb: 'Pick up passengers in a taxi and get them to their destination on time.',
    start: { x: 71, z: 48 },
    reward: 300,
    timeLimit: 170,
    steps: [
      {
        id: 'enter',
        text: 'Get in the taxi',
        kind: 'goto',
        target: { x: 58, z: 40, r: 5 },
        vehicle: 'taxi',
      },
      {
        id: 'pickup',
        text: 'Pick up the passenger on Park Street',
        kind: 'goto',
        target: { x: 150, z: 190, r: 9 },
        vehicle: 'taxi',
      },
      {
        id: 'board',
        text: 'Wait while the passenger boards',
        kind: 'dwell',
        target: { x: 150, z: 190, r: 9 },
        vehicle: 'taxi',
        seconds: 2,
      },
      {
        id: 'drop-1',
        text: 'Drop the passenger at Victoria Memorial',
        kind: 'goto',
        target: { x: SITES.victoria.x, z: SITES.victoria.z + 50, r: 10 },
        vehicle: 'taxi',
      },
      {
        id: 'drop-2',
        text: 'Next fare: take them to Science City',
        kind: 'goto',
        target: { x: SITES.scienceCity.x - 20, z: SITES.scienceCity.z + 40, r: 12 },
        vehicle: 'taxi',
      },
    ],
  },
  {
    id: 'howrah-race',
    title: 'Howrah Bridge Dash',
    blurb: 'Race across Howrah Bridge through every checkpoint before time runs out.',
    start: { x: 150, z: -9 },
    reward: 400,
    timeLimit: 50,
    steps: [
      {
        id: 'cp1',
        text: 'Checkpoint 1: head for the bridge',
        kind: 'goto',
        target: { x: 85, z: 0, r: 8 },
      },
      { id: 'cp2', text: 'Checkpoint 2: east tower', kind: 'goto', target: { x: 38, z: 0, r: 8 } },
      { id: 'cp3', text: 'Checkpoint 3: mid-span', kind: 'goto', target: { x: 0, z: 0, r: 8 } },
      { id: 'cp4', text: 'Checkpoint 4: west tower', kind: 'goto', target: { x: -38, z: 0, r: 8 } },
      { id: 'cp5', text: 'Finish: Howrah side!', kind: 'goto', target: { x: -130, z: 0, r: 10 } },
    ],
  },
  {
    id: 'landmark-collect',
    title: 'Postcards from Kolkata',
    blurb: 'Collect the postcards waiting at six landmarks. Walk, run or drive.',
    start: { x: 210, z: 168 },
    reward: 350,
    steps: [
      {
        id: 'cards',
        text: 'Collect the postcards at all six landmarks',
        kind: 'collect',
        radius: 5,
        points: [
          { x: SITES.victoria.x, z: SITES.victoria.z + 24 },
          { x: SITES.princep.x - 8, z: SITES.princep.z },
          { x: SITES.scienceCity.x, z: SITES.scienceCity.z - 34 },
          { x: SITES.stadium.x, z: SITES.stadium.z + 36 },
          { x: SITES.pandal.x, z: SITES.pandal.z + 4 },
          { x: 0, z: 0 },
        ],
      },
    ],
  },
  {
    id: 'runaway-auto',
    title: 'Runaway Auto',
    blurb: 'An auto-rickshaw has rolled away down Park Street. Catch up and stay beside it!',
    start: { x: 85, z: 176 },
    reward: 450,
    timeLimit: 110,
    steps: [
      { id: 'go', text: 'Get to Park Street', kind: 'goto', target: { x: 100, z: 190, r: 12 } },
      {
        id: 'chase',
        text: 'Catch the runaway auto - stay close!',
        kind: 'chase',
        seconds: 3,
      },
    ],
  },
  {
    id: 'durga-puja-night',
    title: 'Durga Puja Night',
    blurb: 'Join the festival: visit the pandal, gather prasad and dance with the dhunuchi.',
    start: { x: 62, z: 120 },
    reward: 500,
    setHour: 19.3,
    steps: [
      {
        id: 'visit',
        text: 'Visit the Durga Puja pandal',
        kind: 'goto',
        target: { x: SITES.pandal.x, z: SITES.pandal.z + 14, r: 10 },
      },
      {
        id: 'prasad',
        text: 'Collect the prasad offerings around the plaza',
        kind: 'collect',
        radius: 3.5,
        points: [
          { x: SITES.pandal.x - 26, z: SITES.pandal.z + 4 },
          { x: SITES.pandal.x + 26, z: SITES.pandal.z + 6 },
          { x: SITES.pandal.x, z: SITES.pandal.z - 22 },
        ],
      },
      {
        id: 'dance',
        text: 'Join the dhunuchi dance: stand in the glowing circle',
        kind: 'dwell',
        target: { x: SITES.pandal.x, z: SITES.pandal.z + 4, r: 6 },
        seconds: 10,
      },
    ],
  },
];
