import { ICONIC_B_SITES } from '../../iconicSitesB';
import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { buildGpo, buildHighCourt, buildPresidency, buildTownHall, buildWriters } from './civic';
import { buildAcademy, buildMuseum, buildNandan, buildRabindraSadan } from './culture';
import { type Kit, makeKit } from './kit';
import { buildCoffeeHouse, buildHogg, buildKumartuli, buildMullickGhat } from './markets';
import {
  buildBanyan,
  buildDhakuria,
  buildEcoPark,
  buildMillennium,
  buildSarobar,
  buildZooGate,
} from './nature';
import { buildGariahat, buildShyambazar, buildTangra } from './streets';
import { buildHowrahStation, buildSealdah, buildSetu } from './transport';

type LandmarkBuilder = (k: Kit, s: LandmarkSite) => Builder;

const BUILDERS: Record<string, LandmarkBuilder> = {
  'writers-building': buildWriters,
  'general-post-office': buildGpo,
  'calcutta-high-court': buildHighCourt,
  'town-hall': buildTownHall,
  'rabindra-sadan': buildRabindraSadan,
  nandan: buildNandan,
  'academy-of-fine-arts': buildAcademy,
  'indian-museum': buildMuseum,
  'sealdah-station': buildSealdah,
  'howrah-station': buildHowrahStation,
  'vidyasagar-setu': buildSetu,
  'millennium-park': buildMillennium,
  'mullick-ghat': buildMullickGhat,
  kumartuli: buildKumartuli,
  'hogg-market': buildHogg,
  'coffee-house': buildCoffeeHouse,
  'presidency-senate-house': buildPresidency,
  'alipore-zoo-gate': buildZooGate,
  'great-banyan': buildBanyan,
  'eco-park': buildEcoPark,
  'rabindra-sarobar': buildSarobar,
  'tangra-chinatown': buildTangra,
  'gariahat-crossing': buildGariahat,
  'shyambazar-crossing': buildShyambazar,
  'dhakuria-rowing': buildDhakuria,
};

/**
 * Civic, culture and nature landmarks (workstream B). Returns one Builder per landmark, in the
 * order of ICONIC_B_SITES. Each builder's group is already positioned at its site centre and its
 * `boxes` are world-space colliders. Name boards need the Bengali font loaded first.
 */
export function buildIconicB(glow: GlowSet): Builder[] {
  const kit = makeKit(glow);
  return ICONIC_B_SITES.map((site) => {
    const build = BUILDERS[site.id];
    if (!build) throw new Error(`No builder for landmark ${site.id}`);
    return build(kit, site);
  });
}
