# Kolkata Kothakata (codex) and culture content

Code lives in `apps/web/src/culture/` (pure logic and data plus small DOM panels; no game wiring).
Cards: `codex/landmarkCards.ts` (one per id in `world/landmarkIds.ts`), `codex/otherCards.ts`
(transport, adda, festivals, people), and food cards generated from `food/foods.ts`.

**Honest status:** all text was written without a native-speaker review or an external fact-check.
Only well-known facts are stated; anything uncertain was kept general. Please have a Bengali
speaker proofread before release.

## Confidence notes

Legend: **A** = universally documented (founding or opening years, what a place is); **B** = widely
reported, but wording is deliberately general (no precise date or figure); **C** = cultural
description (what people do), not a verifiable fact.

### Landmarks
| Card | Facts used | Conf. |
|---|---|---|
| victoria-memorial | white marble, opened 1921, museum | A |
| howrah-bridge | cantilever over the Hooghly, opened 1943, renamed Rabindra Setu, riveted | A |
| eden-gardens | cricket ground, est. 1864, Bengal team home | A |
| science-city | opened 1997 | A |
| princep-ghat | named for James Prinsep, built in the 1840s | A (decade only) |
| puja-pandals | temporary themed structures | C |
| birla-planetarium | opened in the 1960s, one of the biggest in Asia | B |
| st-pauls-cathedral | Anglican, Indo-Gothic, consecrated 1847 | A |
| marble-palace | built 1835 by the Mullick family; entry by permission | A / B |
| jorasanko-thakurbari | Tagore family home and birthplace, museum | A |
| dakshineswar-kali-temple | 1855, Rani Rashmoni, Sri Ramakrishna was priest | A |
| belur-math | Ramakrishna Math and Mission HQ, west bank, founded by Vivekananda | A |
| kalighat-temple | Kali temple, Shakti Peetha; name link to the city is "often said" | A / B |
| nakhoda-mosque | largest mosque in Kolkata, red sandstone, construction began 1926 | A |
| pareshnath-jain-temple | Belgachia, 19th century, mirrors and glass | B |
| armenian-church | Our Lady of Nazareth, 1724 | A |
| mother-house | Missionaries of Charity HQ (1950), Mother Teresa's tomb | A |
| shahid-minar | column, 1828, formerly the Ochterlony Monument | A |
| fort-william | star-shaped, late 18th century, used by the Army | A |
| raj-bhavan | built about 1800, former Government House, Governor's residence | A |
| writers-building | begun in the 18th century for East India Company "writers" | A |
| general-post-office | BBD Bagh, 1860s | A (decade only) |
| calcutta-high-court | est. 1862, Gothic Revival | A |
| town-hall | 1813, Doric columns, museum | A |
| rabindra-sadan | opened 1961, auditorium | A |
| nandan | film centre, film festival | A |
| academy-of-fine-arts | founded 1933, Cathedral Road | A |
| indian-museum | founded 1814, oldest in India | A |
| sealdah-station | one of the busiest stations | B |
| howrah-station | opened 1854 | A |
| vidyasagar-setu | cable-stayed, 1992, "Second Hooghly Bridge" | A |
| millennium-park | riverside park on Strand Road | B |
| mullick-ghat | large wholesale flower market near Howrah Bridge | A (no size claim) |
| kumartuli | potters' quarter, Durga idols | A |
| hogg-market | New Market, 1874, named after Sir Stuart Hogg | A |
| coffee-house | College Street, since the 1940s, adda | A / B |
| presidency-senate-house | Hindu College 1817; Calcutta University founded 1857 | A |
| alipore-zoo-gate | opened 1876, among the oldest zoos in India | A |
| great-banyan | in the Acharya J.C. Bose Indian Botanic Garden, about 250 years old | B |
| eco-park | large urban park in New Town | B |
| rabindra-sarobar | lake in south Kolkata named for Tagore | A |
| tangra-chinatown | Chinese-Indian community, Indo-Chinese food | B |
| gariahat-crossing | street shopping crossing | B |
| shyambazar-crossing | five-way junction in north Kolkata | A |
| dhakuria-rowing | lake and rowing clubs (Rabindra Sarobar area) | B |
| metro-station | India's oldest metro, first stretch Esplanade to Bhowanipore, 24 Oct 1984 | A |

Any landmark id added later without text gets a neutral fallback card; a test requires hand-written
text for every id currently in the registry.

### Transport, adda, culture, festivals
| Card | Facts used | Conf. |
|---|---|---|
| tram | since 1873 (horse-drawn, later electric); only tram network in India | A |
| yellow-taxi | iconic; no brand named | C |
| hand-rickshaw | tana rickshaw survives in a few areas; respectful of pullers | B |
| ferry | crossings of the Hooghly | A |
| adda | culture of conversation | C |
| college-street | "Boi Para", large second-hand book market | A |
| boi-mela | since 1976, late Jan-Feb, among the largest for general readers | A / B |
| durga-puja | five days Shashthi-Dashami, UNESCO Intangible Heritage 2021 | A |
| mahalaya | start of the season, pre-dawn radio chanting, tarpan | A |
| poila-boishakh | mid-April, halkhata | A |
| rath-yatra | Jagannath, Balaram, Subhadra, chariot | A |
| vishwakarma-puja | 17 Sept, craftsmen, kites | A |
| kali-puja | new-moon night, same night as Diwali | A |
| bhai-phonta | a few days after Kali Puja | A |
| christmas / new-year | Park Street lights | C |
| saraswati-puja | late Jan or early Feb, students | A |
| rabindra-jayanti | 25 Boishakh, about 8 or 9 May | A |
| eid / iftar-nights | prayers, sharing meals, evening iftar | A |
| tagore | 1861-1941, Nobel 1913, first non-European laureate, Rabindra Sangeet, Visva-Bharati | A |
| nazrul | 1899-1976, "Rebel Poet", Nazrul Geeti, honoured in India and Bangladesh | A |
| satyajit-ray | 1921-1992, Pather Panchali 1955, Feluda, Professor Shonku | A |
| vivekananda | 1863-1902, Chicago 1893, Ramakrishna Mission 1897 | A |
| mother-teresa | 1910-1997, Skopje, India 1929, Missionaries of Charity 1950, Nobel Peace 1979, canonised 2016 | A |

People cards are short factual notes only: no quotes, no speech, no impersonation.

### Foods (generated into the codex)
Descriptions describe what each dish is. The two origin claims are hedged in the text: kathi roll
("widely said to have started in Kolkata") and the potato in Kolkata biryani ("the signature of
the Kolkata style"). Prices and stamina values are game balance, not facts. Seasonal availability
(ilish in borsha and shorot, daab in grishmo, borsha and shorot, nolen gur only in sheet) is a game
approximation.

## Calendar assumptions
Five seasons, whole-month approximations (the traditional calendar has six two-month ritu):
boshonto Feb-Mar, grishmo Apr-Jun, borsha Jul-Aug, shorot Sep-Oct, sheet Nov-Jan (hemonto is
folded into sheet). 365-day year. Fixed dates: Poila Boishakh 15 Apr, Rabindra Jayanti 9 May,
Vishwakarma Puja 17 Sep, Christmas 20-25 Dec (lights run-up), New Year 31 Dec-1 Jan. Movable
(lunar) dates are plausible defaults, overridable through `FestivalSchedule` / `GameCalendar`
options: Rath Yatra 16 Jul, Eid 21 Mar, iftar nights from 19 Feb for 29 evenings, Durga Puja
Shashthi 16 Oct (5 days), Mahalaya 6 days earlier (pre-dawn only), Kali Puja 8 Nov, Bhai Phonta
+3 days, Saraswati Puja 23 Jan, Boi Mela 28 Jan for 12 days.

## Adding a card
1. Landmark: add the id to `world/landmarkIds.ts`, then add an entry with the same id to the `TEXT`
   table in `codex/landmarkCards.ts` (names are taken from the registry).
2. Food: add an item to `food/foods.ts`; the codex card is generated from it.
3. Anything else: append a `CodexCard` to `codex/otherCards.ts` (`id` must be unique; `kind` is one
   of landmark, food, festival, transport, adda, culture).
4. Write `summary.en` and `summary.bn` as 2-4 sentences. State only facts you are highly confident
   in; otherwise describe in general terms. Respect every community and religion; no political
   parties, leaders or slogans; no real brands or club logos; no tobacco.
5. Record sources and a confidence note in the tables above, then run
   `docker compose exec -T web npx vitest run src/culture`. Tests check uniqueness, Bengali text
   present, and sentence counts.
