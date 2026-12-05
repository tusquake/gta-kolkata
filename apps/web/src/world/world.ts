import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/physicsWorld';
import { Atmosphere } from './atmosphere';
import { createBridge } from './bridge';
import { ChunkManager } from './chunks';
import { createMaterials } from './materials';
import { River } from './river';
import { ROADS } from './roadData';
import { OPEN_ZONES } from './constants';
import { buildRoadGeometry } from './roadGeometry';
import { Weather, applyWeather } from '../weather/weather';
import { RainSystem } from '../weather/rain';
import { Landmarks } from './landmarks';
import { computeSkyState, DayClock, nightFactor, type RGB, type SkyState } from './timeOfDay';
import type { WorldMaterials } from './materials';
import { CloudLayer } from './clouds';
import { computeTrees } from './landmarks/trees';
import { QUALITY, type Quality } from '../core/quality';
import {
  SEASON_SETTINGS,
  applySeason,
  lerpSeason,
  setActiveGrade,
  type Season,
  type SeasonSettings,
} from './seasons';
import { SeasonalDecor } from './seasonalDecor';
import { LightningScheduler, applyLightning, type Thunder } from './realism/lightning';
import { applyMist, mistIntensity } from './realism/mist';
import { PowerGrid } from './realism/powerGrid';
import { openFraction } from './realism/shopHours';
import { wetness } from './realism/wetness';

/** Seconds a season change takes to blend (sky, fog, grade, foliage, flora). */
const SEASON_BLEND_SECONDS = 3;
const DEFAULT_SEASON: Season = 'shorot';

/** The Kolkata map: streamed chunks, the Hooghly, Howrah Bridge and the sky. */
export class World {
  readonly clock = new DayClock();
  readonly atmosphere: Atmosphere;
  readonly chunks: ChunkManager;
  readonly weather = new Weather('clear', true);
  readonly rain: RainSystem;
  readonly landmarks: Landmarks;
  private readonly mats: WorldMaterials;
  /** 0..1, how dark it is (drives lamps, neon, crickets). */
  night = 0;
  private readonly river = new River();
  private readonly clouds = new CloudLayer();
  private readonly decor: SeasonalDecor;
  private readonly canopies: THREE.InstancedMesh[] = [];
  private readonly groundTint = new THREE.Color();
  private seasonName: Season = DEFAULT_SEASON;
  private fromSeason: SeasonSettings = SEASON_SETTINGS[DEFAULT_SEASON];
  /** Current (blended) settings: what the sky, grade and flora actually use this frame. */
  seasonNow: SeasonSettings = SEASON_SETTINGS[DEFAULT_SEASON];
  private seasonT = 1;
  private windTime = 0;
  private time = 0;
  /** How soaked the streets are (rises fast in rain, dries slowly). */
  wet = 0;
  readonly lightning = new LightningScheduler();
  readonly grid = new PowerGrid();
  /** Set by the game each frame: calm mode, standing at a place of worship, weekday, festival. */
  calm = false;
  sacred = false;
  weekday = 4;
  festival = false;
  /** 0..1 how misty it is at the focus point (read-only, for the HUD/tests). */
  mist = 0;
  /** Thunder arrives here after its distance delay (wire to audio). */
  onThunder: ((t: Thunder) => void) | null = null;
  /** Fired once when the power comes back after a blackout. */
  onPowerReturn: (() => void) | null = null;
  private shopOpen = 1;
  state: SkyState = computeSkyState(this.clock.hour);

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, physics: PhysicsWorld) {
    this.atmosphere = new Atmosphere(scene, renderer);
    this.mats = createMaterials();
    this.chunks = new ChunkManager(
      buildRoadGeometry(
        ROADS,
        12,
        OPEN_ZONES.filter((z) => z.clearRoads),
      ),
      this.mats,
      {
        onBuilt: (key, boxes) => physics.setChunkBoxes(key, boxes),
        onUnloaded: (key) => physics.removeChunk(key),
      },
    );
    this.landmarks = new Landmarks(ROADS);
    physics.setChunkBoxes('landmarks', this.landmarks.boxes);
    this.rain = new RainSystem(4000);
    this.decor = new SeasonalDecor(computeTrees(ROADS, this.landmarks.stalls));
    scene.add(
      this.chunks.root,
      this.river.group,
      createBridge(),
      this.landmarks.group,
      this.rain.object,
      this.clouds.mesh,
      this.decor.group,
    );
    this.landmarks.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && o.name === 'tree-canopy') this.canopies.push(o);
    });
    this.setSeason(DEFAULT_SEASON, true);
  }

  /** Current season. Assigning it switches season (same as `setSeason`). */
  get season(): Season {
    return this.seasonName;
  }

  set season(s: Season) {
    this.setSeason(s);
  }

  /**
   * Switches the season: sky/fog/exposure tweaks, cloud cover, flora, foliage colours, colour
   * grade, fairy lights and the weather tendency (borsha rainy, the others mostly clear).
   * Changes blend over a few seconds unless `instant` is set.
   */
  setSeason(season: Season, instant = false): void {
    const target = SEASON_SETTINGS[season];
    if (season === this.seasonName && !instant && this.seasonT >= 1) return;
    this.fromSeason = instant ? target : this.seasonNow;
    this.seasonName = season;
    this.seasonT = instant ? 1 : 0;
    this.weather.setTendency(target.rain);
    if (target.defaultWeather && this.weather.auto) {
      const m = this.weather.mode;
      if (season === 'borsha' && m === 'clear') this.weather.setMode('drizzle');
      else if (season !== 'borsha' && m !== 'clear' && target.rain.monsoon < 0.2)
        this.weather.setMode('clear');
    }
    if (instant) this.seasonNow = target;
  }

  /** Applies a quality preset to the world (LOD radius, cloud puffs, seasonal flora). */
  setQuality(q: Quality): void {
    const s = QUALITY[q];
    this.chunks.setLodRadius(s.lodRadius);
    this.clouds.setCount(s.cloudPuffs);
    this.decor.group.visible = s.seasonalDecor;
  }

  private updateSeason(dt: number): void {
    if (this.seasonT < 1) {
      this.seasonT = Math.min(1, this.seasonT + dt / SEASON_BLEND_SECONDS);
      const e = this.seasonT * this.seasonT * (3 - 2 * this.seasonT);
      this.seasonNow = lerpSeason(this.fromSeason, SEASON_SETTINGS[this.seasonName], e);
    }
    const s = this.seasonNow;
    setActiveGrade(s.grade);
    this.groundTint.setRGB(...s.groundTint);
    this.mats.setGroundTint(this.groundTint);
    for (const c of this.canopies)
      (c.material as THREE.MeshStandardMaterial).color.setRGB(...s.foliageTint);
    this.decor.update(s.kash, s.shiuli, s.blossom, s.fairyLights, this.night);
  }

  private updateClouds(focus: THREE.Vector3): void {
    const s = this.seasonNow;
    const st = this.state;
    const rain = this.weather.rain;
    const cover = Math.min(1, s.cloudCover + (1 - s.cloudCover) * rain);
    const day = Math.min(1, Math.max(0, st.elevation * 2.2 + 0.25));
    const b = (0.12 + 1.6 * day) * (1 - 0.45 * rain) * s.cloudBright;
    const lit: RGB = [st.sunColor[0] * b, st.sunColor[1] * b, st.sunColor[2] * b];
    const shade: RGB = [
      s.cloudShade[0] * b * 0.8,
      s.cloudShade[1] * b * 0.8,
      s.cloudShade[2] * b * 0.8,
    ];
    // Night clouds pick up the fog colour instead of the (absent) sun.
    const n = this.night;
    for (let i = 0; i < 3; i++) {
      lit[i] = lit[i]! * (1 - n) + st.fogColor[i]! * 0.45 * n;
      shade[i] = shade[i]! * (1 - n) + st.fogColor[i]! * 0.25 * n;
    }
    this.clouds.update(this.windTime, focus, cover, lit, shade, 3 + 5 * rain, 0.92);
  }

  /** W01-W04, W06: wetness, lightning, mist, shop hours and the power grid. */
  private updateRealism(dt: number, focus: THREE.Vector3): void {
    const rain = this.weather.rain;
    this.wet = wetness(this.wet, rain, dt);
    this.mist = mistIntensity(this.clock.hour, focus.x, focus.z, rain);

    this.lightning.update(dt, { rain, calm: this.calm, sacred: this.sacred });
    const thunder = this.lightning.takeThunder();
    if (thunder) this.onThunder?.(thunder);

    this.grid.update(dt, { rain, calm: this.calm });
    if (this.grid.takeReturn()) this.onPowerReturn?.();

    // Shutters ease up and down over a couple of seconds rather than snapping.
    const target = openFraction(this.clock.hour, this.weekday, this.festival);
    this.shopOpen += Math.max(-dt * 0.5, Math.min(dt * 0.5, target - this.shopOpen));
    const power = this.grid.level;
    this.mats.setShopState(this.shopOpen, power);
    this.landmarks.setLampPower(power);
    // Closed shops dim their signs; a blackout kills them. Floor keeps landmark boards readable.
    this.landmarks.setSignPower((0.3 + 0.7 * this.shopOpen) * power);
  }

  /** Builds every chunk around a point at once (use before the first frame). */
  preload(focus: THREE.Vector3): void {
    this.chunks.preload(focus.x, focus.z, 1);
  }

  /** timeScale > 1 fast-forwards the clock (debug). */
  update(dt: number, focus: THREE.Vector3, camera: THREE.Vector3, timeScale = 1): void {
    this.time += dt;
    this.windTime += dt;
    this.clock.advance(dt, timeScale);
    this.weather.update(dt);
    this.updateSeason(dt);
    const dry = computeSkyState(this.clock.hour);
    this.night = nightFactor(dry.elevation);
    const seasoned = applySeason(dry, this.seasonNow);
    const rain = this.weather.rain;
    this.state = applyWeather(seasoned, rain);
    this.updateRealism(dt, focus);
    this.atmosphere.apply(
      this.mist > 0.01 || this.lightning.flash > 0.01
        ? applyLightning(applyMist(this.state, this.mist), this.lightning.flash)
        : this.state,
      focus,
    );
    this.updateClouds(focus);
    this.mats.setWetness(this.wet);
    this.mats.setNight(this.night);
    this.landmarks.update(this.time, this.night);
    this.rain.update(this.time, camera, this.weather.rain, this.atmosphere.fogColor);
    this.river.update(this.time);
    this.chunks.update(focus.x, focus.z);
  }
}
