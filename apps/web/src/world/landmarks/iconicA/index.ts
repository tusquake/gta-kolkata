import { ICONIC_A_SITES } from '../../iconicSitesA';
import type { LandmarkSite } from '../../landmarkTypes';
import type { Builder } from '../builder';
import type { GlowSet } from '../glow';
import { buildArmenianChurch } from './armenianChurch';
import { buildBelurMath } from './belurMath';
import { buildBirla } from './birla';
import { buildDakshineswar } from './dakshineswar';
import { buildFortWilliam } from './fortWilliam';
import { buildJorasanko } from './jorasanko';
import { buildKalighat } from './kalighat';
import { buildMarblePalace } from './marblePalace';
import { buildMotherHouse } from './motherHouse';
import { buildNakhoda } from './nakhoda';
import { buildPareshnath } from './pareshnath';
import { buildRajBhavan } from './rajBhavan';
import { buildShahidMinar } from './shahidMinar';
import { buildStPauls } from './stPauls';

type Make = (glow: GlowSet, site: LandmarkSite) => Builder;

const MAKERS: Record<string, Make> = {
  'birla-planetarium': buildBirla,
  'st-pauls-cathedral': buildStPauls,
  'marble-palace': buildMarblePalace,
  'jorasanko-thakurbari': buildJorasanko,
  'dakshineswar-kali-temple': buildDakshineswar,
  'belur-math': buildBelurMath,
  'kalighat-temple': buildKalighat,
  'nakhoda-mosque': buildNakhoda,
  'pareshnath-jain-temple': buildPareshnath,
  'armenian-church': buildArmenianChurch,
  'mother-house': buildMotherHouse,
  'shahid-minar': buildShahidMinar,
  'fort-william': buildFortWilliam,
  'raj-bhavan': buildRajBhavan,
};

/** Religious and heritage landmarks (workstream A). Returns one Builder per landmark. */
export function buildIconicA(glow: GlowSet): Builder[] {
  return ICONIC_A_SITES.map((site) => {
    const make = MAKERS[site.id];
    if (!make) throw new Error(`No builder for landmark ${site.id}`);
    return make(glow, site);
  });
}
