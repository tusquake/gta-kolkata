import * as THREE from 'three';
import { AmbientLife, isConchTime } from '../npc/ambientLife';
import { CHAPTERS, chapterLetter } from '../story/chapters';
import { PANDAL_SITES } from '../world/pandalSites';
import { GUIDE_STEPS, Guide, PandalTracker, bearingOnScreen, type GuideState } from '../game/guide';
import { GuideHud } from '../ui/guideHud';
import { WelcomeTour } from '../ui/welcomeTour';
import { StoryNpcs, type StoryNpc } from '../story/storyNpcs';
import { GaragePanel } from '../ui/garagePanel';
import { PhotoMode } from '../ui/photoMode';
import { RoadLifeHub } from './roadLifeHub';
import { TransportHub } from '../transport/transportHub';
import { hornEffect, type HornKind } from '../transport/horn';
import { FeelHub } from '../feel/feelHub';
import { ShareHub } from './shareHub';
import { PlatformHub } from './platformHub';
import { buildControlsSection } from '../ui/controlsSection';
import { Extras } from '../game/extras';
import { KolkataGuide } from '../kguide/kolkataGuide';
import { GuidePanel } from '../kguide/guidePanel';
import { TRAM_LINE_Z, TRAM_STOPS } from '../npc/tram';
import { FOOT_OFFSET } from '../characters/player';
import { Garage, paintCost, factoryStyle } from '../vehicles/garage';
import { applyStyle } from '../vehicles/style';
import { parseStyle, type VehicleStyle } from '../vehicles/vehicleStyle';
import { AudioEngine } from '../audio/audioEngine';
import { distanceGain } from '../audio/audioMath';
import { MetroWorld } from '../metro/metroWorld';
import { METRO_STATIONS, stationById, type MetroStation } from '../metro/metroData';
import { Ride, routeBetween } from '../metro/metroRide';
import { MetroPanel } from '../ui/metroPanel';
import { CombatHub } from '../combat/combatHub';
import { ChaosMeter } from '../game/chaos';
import { ChaseTarget } from '../game/chaseTarget';
import { DialogueDirector } from '../game/dialogueDirector';
import { loadDialogues } from '../dialogue/types';
import { PhraseBook } from '../story/phrasebook';
import { PhraseBookPanel } from '../story/phrasebookPanel';
import { Letters } from '../story/letters';
import { LetterPanel } from '../story/lettersPanel';
import { Discovery } from '../game/discovery';
import { CultureHub } from '../game/cultureHub';
import { ActivitiesHub } from '../activities/activitiesHub';
import { ProgressHub } from '../progress/progressHub';
import { CityLifeHub } from '../cityLife/cityLifeHub';
import { PeopleHub } from '../people/peopleHub';
import { StyleHub } from '../people/styleHub';
import { ALL_SITES as PROGRESS_SITES } from '../world/landmarkSites';
import { SettingsStore, type Settings } from '../game/settings';
import type { Lang } from '../culture/types';
import { SettingsPanel } from '../ui/settingsPanel';
import { MissionLogPanel } from '../ui/missionLogPanel';
import { StoryHud } from '../ui/storyHud';
import type { Look } from '../characters/characterModel';
import { ProtagonistState, protagonistById, type ProtagonistId } from '../story/protagonists';
import { NIGHT_ACHIEVEMENT_ID, NIGHT_FINALE_ID, currentNightChapter } from '../story/nightCity';
import { trackedWaypoint } from '../story/missionLog';
import { StoryExtras } from '../story/storyExtras';
import { HiddenWorld } from '../story/hiddenWorld';
import { zoneAt } from '../progress/reputation';
import { setBengaliNumerals, setLanguage } from '../i18n';
import { FestivalSchedule } from '../culture/calendar/festivals';
import { ALL_SITES, landmarkName } from '../world/landmarkSites';
import type { LandmarkSite } from '../world/landmarkTypes';
import { PoliceChase } from '../game/police';
import { safePosition, toSaveData } from '../game/saveGame';
import { ALL_MISSIONS as MISSIONS } from '../missions/catalog';
import { MissionMarkers } from '../missions/markers';
import { MissionRunner } from '../missions/runner';
import { SaveClient } from '../net/saveClient';
import { Pedestrians } from '../npc/pedestrians';
import { Route } from '../npc/route';
import { ROUTE_DEFS } from '../npc/routes';
import { Tram } from '../npc/tram';
import { Traffic } from '../npc/traffic';
import { weekdayOf } from '../world/realism/shopHours';
import { TrafficLights } from '../npc/trafficLights';
import { PhysicsWorld, initPhysics } from '../physics/physicsWorld';
import { Hud } from '../ui/hud';
import { Menu } from '../ui/menu';
import { Minimap, type Blip } from '../ui/minimap';
import type { StatusPanel } from '../ui/status';
import { setupTouchControls } from '../ui/touch';
import { createVehicleBody } from '../vehicles/vehicleModels';
import { Vehicle } from '../vehicles/vehicle';
import { createVehicle } from '../vehicles/vehicleFactory';
import type { VehicleLike } from '../vehicles/vehicleLike';
import { TaxiStand, TAXI_STANDS } from '../vehicles/garage';
import {
  AUTO,
  BIKE,
  BUS,
  RICKSHAW,
  TAXI,
  TOTO,
  TRUCK,
  ALL_SPECS,
  groundOffset,
  type VehicleSpec,
} from '../vehicles/vehicleSpecs';
import { CharacterModel } from '../characters/characterModel';
import { SITES } from '../world/constants';
import { groundHeightAt } from '../world/terrain';
import { formatHour } from '../world/timeOfDay';
import { World } from '../world/world';
import { loadFonts } from '../ui/fonts';
import { AssetLoader } from './assetLoader';
import { DebugCamera } from './debugCamera';
import { Input } from './input';
import { GameLoop } from './loop';
import { Highlighter } from './highlight';
import { PlaySession } from './playSession';
import { PostFx } from './postfx';
import { QUALITY, loadQuality, nextQuality, saveQuality, type Quality } from './quality';
import { createScene, type GameScene } from './scene';

const START = { x: 62, y: 1.0, z: 48 };
/** Mission start beacons are shown only for the nearest few (there are dozens of missions). */
const MARKER_POOL = 14;
const MARKER_RANGE = 260;
const START_MONEY = 500;
const MISSION_START_RANGE = 4.5;
const AUTOSAVE_SECONDS = 45;

/** Composition root: builds every system and runs the frame loop. */
export class Game {
  readonly game: GameScene;
  physics!: PhysicsWorld;
  world!: World;
  input!: Input;
  hud!: Hud;
  audio!: AudioEngine;
  postfx!: PostFx;
  session!: PlaySession;
  dialogue!: DialogueDirector;
  traffic!: Traffic;
  pedestrians!: Pedestrians;
  tram!: Tram;
  lights!: TrafficLights;
  chaos = new ChaosMeter();
  police!: PoliceChase;
  /** Health, melee, wanted stars, busted/wasted (combat/combatHub.ts documents its API). */
  combat!: CombatHub;
  /** XP, reputation, daily streak, postcards, stats and skills (progress/progressHub.ts). */
  progress!: ProgressHub;
  /** Routines, queues, road users, kids, errands, gossip (people/peopleHub.ts). */
  people!: PeopleHub;
  /** Emotes, sitting, tailor, hawkers and performers, crowd dress, NPC reactions (people/styleHub.ts). */
  style!: StyleHub;
  /** River life, dawn markets, animals, washing lines, Maidan yoga, waterlogging (cityLife/). */
  cityLife!: CityLifeHub;
  chaseTarget = new ChaseTarget();
  missions!: MissionRunner;
  markers!: MissionMarkers;
  minimap!: Minimap;
  menu!: Menu;
  saves = new SaveClient();
  money = START_MONEY;
  private tour!: WelcomeTour;
  private guide!: Guide;
  private pandalTracker!: PandalTracker;
  private guideHud!: GuideHud;
  private guideTimer = 0;
  private guideTarget: { x: number; z: number } | null = null;
  private guideLast: { x: number; z: number } | null = null;
  private readonly guideState: GuideState = {
    walked: 0,
    ranOnFoot: false,
    openedMap: false,
    enteredVehicle: false,
    drove: 0,
    talked: false,
    ate: false,
    pandalsVisited: 0,
    missionsStarted: 0,
  };
  vehicles: VehicleLike[] = [];
  routes: Route[] = [];
  quality: Quality = loadQuality();
  private free!: DebugCamera;
  private freeFly = false;
  private time = 0;
  private hudTimer = 0;
  private npcTimer = 0;
  private lastRain = 0;
  private lastChaosBand = 0;
  private policeCooldown = 0;
  private autosave = AUTOSAVE_SECONDS;
  private prevSpeed = 0;
  private crashCooldown = 0;
  private readonly highlighter = new Highlighter();
  readonly discovery = new Discovery(ALL_SITES);
  storyNpcs!: StoryNpcs;
  ambient!: AmbientLife;
  photo!: PhotoMode;
  /** Gamepad, F3 diagnostics, radio picker (4), save slots. */
  platform!: PlatformHub;
  roadLife!: RoadLifeHub;
  transport!: TransportHub;
  /** Footsteps, tyre skids, damage looks, camera shake, hit-stop, captions (feel/feelHub.ts). */
  feel!: FeelHub;
  share!: ShareHub;
  garagePanel!: GaragePanel;
  garage = Garage.fromJSON(readJson('gta-kolkata:garage'));
  /** Look chosen per vehicle type (applied to every vehicle of that type). */
  private vehicleStyles: Record<string, VehicleStyle> = loadStyles();
  private conchDay = -1;
  private pendingShot = false;
  /** Fun extras: cheat codes, postcards, Puja night, daily challenge (game/extras.ts). */
  extras!: Extras;
  /** Phone, gigs, fuel, properties, races (activities/activitiesHub.ts). */
  act!: ActivitiesHub;
  /** Mirrors the LEGENDARY cheat (the combat system holds the real flag: combat.godMode). */
  godMode = false;
  /** Set by the SLOWMO cheat (1 = normal). */
  private timeScale = 1;
  private miniGameActive = false;
  private prevMode: 'onFoot' | 'driving' | 'riding' = 'onFoot';
  private lastDock = '';
  settings!: SettingsStore;
  settingsPanel!: SettingsPanel;
  missionLog!: MissionLogPanel;
  /** Relationship meters, medals and hidden missions (story/storyExtras.ts). */
  storyExtras!: StoryExtras;
  private hiddenWorld!: HiddenWorld;
  protagonists = new ProtagonistState();
  private storyHud = new StoryHud();
  private trackedMission: string | null = null;
  private baseLook: Partial<Look> | null = null;
  culture!: CultureHub;
  /** Calm mode: quieter ambience, no sudden stingers. */
  calm = false;
  metroPanel!: MetroPanel;
  phrasebook!: PhraseBook;
  phrasePanel!: PhraseBookPanel;
  /** Kolkata Guide (Digit5): Puja programme, Bisarjan, fair, food quests, quizzes, history trail. */
  kguide!: KolkataGuide;
  kguidePanel!: GuidePanel;
  letters!: Letters;
  letterPanel!: LetterPanel;
  private metroWorld!: MetroWorld;
  /** Active metro journey (the player is "inside the train"); null otherwise. */
  private metroRide: {
    ride: Ride;
    from: string;
    to: string;
    announced: number;
    next: number;
  } | null = null;
  private metroFocus: THREE.Vector3 | null = null;
  /** The worship place the player is at right now (calm rules apply), if any. */
  sacredHere: LandmarkSite | null = null;
  private readonly redLightSeen = new Map<number, number>();
  /** Smoothed frames per second, and how long we've been below target. */
  private fps = 60;
  private slowFor = 0;
  private autoDowngraded = false;
  private lastW = 0;
  private lastH = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly status: StatusPanel,
  ) {
    this.game = createScene(canvas);
    status.set('gl', 'ok', 'Renderer: WebGL2 + ACES tone mapping');
  }

  /** Loads physics, builds the world and all actors. */
  async init(): Promise<void> {
    const { status } = this;
    await Promise.all([initPhysics(), loadFonts()]); // fonts first: textures are drawn at world build
    status.set('phys', 'ok', 'Physics: Rapier ready');
    this.physics = new PhysicsWorld();
    this.world = new World(this.game.scene, this.game.renderer, this.physics);
    this.input = new Input(this.canvas);
    this.hud = new Hud();
    this.audio = new AudioEngine();
    this.postfx = new PostFx(this.game.renderer, this.game.scene, this.game.camera);
    this.dialogue = new DialogueDirector(this.game.camera);
    this.photo = new PhotoMode(this.canvas);
    this.garagePanel = new GaragePanel({
      money: () => this.money,
      current: () => {
        const car = this.session?.current;
        if (!car) return null;
        const style = this.vehicleStyles[car.spec.id] ?? factoryStyle(car.spec.id);
        return style ? { name: car.spec.name, style } : null;
      },
      owned: () => this.garage.list().map((o) => o.specId),
      apply: (style) => this.applyLook(style),
      buy: (id) => this.buyVehicle(id),
    });
    this.settings = new SettingsStore(
      undefined,
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    );
    this.culture = new CultureHub(
      {
        getMoney: () => this.money,
        spend: (n) => (this.money >= n ? ((this.money -= n), true) : false),
      },
      (title, sub, kind) => this.hud.toast(title, sub, kind, 2600),
      cultureLang(this.settings.get().language),
      (item) => {
        const hex = item.colors?.primary;
        if (hex) this.session.player.model.recolor(parseInt(hex.replace('#', ''), 16));
      },
      (foodId) => {
        this.missions.fire(`ate:${foodId}`);
        this.combat?.onAte();
        this.progress?.onEat();
      },
    );
    const festivalList = new FestivalSchedule().festivals.map((f) => ({
      id: f.id,
      label: `${f.bengali} · ${f.english}`,
    }));
    this.settingsPanel = new SettingsPanel(this.settings, () => festivalList, {
      quality: () => this.quality,
      cycleQuality: () => {
        this.applyQuality(nextQuality(this.quality));
        return this.quality;
      },
      controls: () =>
        buildControlsSection(this.input.bindings, (cb) => (this.input.captureNext = cb)),
    });
    this.settings.onChange((s) => this.applySettings(s));
    // Every Bengali line you hear is kept in the Kothar Khata notebook (K); letters from Thakuma (L).
    this.phrasebook = new PhraseBook(loadDialogues());
    this.phrasePanel = new PhraseBookPanel(this.phrasebook);
    this.letters = new Letters();
    this.letterPanel = new LetterPanel(this.letters);
    this.setupGuide();
    this.dialogue.onSpeak = (line, dist, lang) => this.audio.speak(line, dist, lang);
    this.world.onThunder = (t) => this.audio.thunder(t.gain, t.distance);
    this.world.onPowerReturn = () => this.audio.lightReturn();
    this.dialogue.onLine = (line) => {
      if (this.phrasebook.hear(line.id) && this.phrasePanel.isOpen) this.phrasePanel.refresh();
    };

    await this.spawnVehicles();
    this.spawnNpcs();
    this.setupMissions();
    this.setupMissionLog();
    this.ambient = new AmbientLife(this.world.landmarks.stalls);
    this.game.scene.add(this.ambient.group);
    this.storyNpcs = new StoryNpcs();
    this.game.scene.add(this.storyNpcs.group);
    this.refreshStoryNpcs();

    this.session = new PlaySession(
      this.physics,
      this.input,
      this.game.camera,
      this.vehicles,
      START,
      this.tram,
    );
    this.game.scene.add(this.session.player.model.root, this.highlighter.ring);
    this.session.canRun = () => this.culture.food.stamina.canSprint();
    this.session.notice = (t) => this.hud.toast(t, '', 'info', 2200);
    this.session.hijack = (p) => this.borrowTrafficCar(p);
    this.session.hijackHint = (p) => this.trafficCarHint(p);
    this.world.preload(new THREE.Vector3(START.x, 0, START.z));
    this.free = new DebugCamera(this.game.camera, new THREE.Vector3(8, 14, 85), 0.12, -0.04);

    this.police = new PoliceChase(this.physics, this.routes, {
      onEnd: (result) => this.onPoliceEnd(result),
    });
    this.game.scene.add(this.police.group, this.chaseTarget.group, this.markers.group);
    this.combat = new CombatHub({
      session: this.session,
      input: this.input,
      physics: this.physics,
      pedestrians: this.pedestrians,
      stamina: this.culture.food.stamina,
      police: this.police,
      routes: this.routes,
      getMoney: () => this.money,
      addMoney: (d) => (this.money = Math.max(0, this.money + d)),
      notify: (t, sub, kind) => this.hud.toast(t, sub, kind, 3200),
      missions: this.missions,
      hour: () => this.world.clock.hour,
      sacred: () => !!this.sacredHere,
      addChaos: (a) => {
        if (!this.sacredHere) this.chaos.add(a);
      },
      onRespawn: () => this.chaos.reset(),
      reputation: (x, z) => this.progress.rep.get(zoneAt(PROGRESS_SITES, x, z)),
    });
    this.game.scene.add(this.combat.group);
    this.progress = new ProgressHub({
      toast: (bn, en, kind, ms) => this.hud.toast(bn, en, kind, ms),
      chime: (good) => this.audio.chime(good),
      addMoney: (n) => (this.money += n),
      sites: PROGRESS_SITES,
      lang: cultureLang(this.settings.get().language),
      cheatsUsed: () => this.extras?.cheatsUsed ?? 0,
      dailyDone: () => this.extras?.daily?.done ?? false,
    });
    this.game.scene.add(this.progress.group);
    this.combat.hooks = {
      onPunch: () => this.progress.onPunchLanded(),
      onFightWon: () => this.progress.onFightWon(),
    };
    this.minimap = new Minimap();
    this.metroWorld = new MetroWorld(this.world.landmarks.glow);
    this.game.scene.add(this.metroWorld.group);
    this.physics.setChunkBoxes('metro', this.metroWorld.boxes);
    this.metroPanel = new MetroPanel();
    this.onChaos = (amount, reason) => {
      if (!this.sacredHere) {
        this.chaos.add(amount); // no mayhem near places of worship
        this.progress.onCrime(amount);
      }
      this.combat.onChaos(amount, reason); // crimes -> wanted stars (also ignores sacred sites)
      this.act?.noteChaos(reason);
    };

    this.tour = new WelcomeTour();
    this.menu = new Menu(this.canvas, {
      save: () => this.saveNow(),
      load: () => this.loadNow(),
      cycleQuality: () => {
        this.applyQuality(nextQuality(this.quality));
        return `Quality: ${this.quality}`;
      },
      cycleWeather: () => `Weather: ${this.world.weather.cycle()}`,
      toggleSound: () => `Sound: ${this.audio.toggleMute() ? 'muted' : 'on'}`,
      scores: () => this.scoresText(),
      openPhone: () => this.act.open(),
      openSlots: () => this.platform.slotPicker.show(),
      openTour: () => this.tour.show(),
    });
    // First visit: show the short "what can I do here?" tour over the title screen.
    if (!this.tour.seen) this.tour.show();
    this.platform = new PlatformHub({
      input: this.input,
      canvas: this.canvas,
      renderer: this.game.renderer,
      toast: (t, sub, kind, ms) => this.hud.toast(t, sub, kind, ms),
      menu: this.menu,
      panelOpen: () => this.menu.suppressAutoShow,
      context: () =>
        this.photo.isActive ? 'photo' : this.session.mode === 'driving' ? 'driving' : 'foot',
      radio: this.audio.radio,
      trackLabel: (id) => this.audio.trackLabel(id),
      currentTrack: () => this.audio.currentTrackLabel(),
      counts: () => ({
        chunks: this.world.chunks.loadedCount,
        pedestrians: Math.min(this.pedestrians.list.length, QUALITY[this.quality].pedestrians),
        vehicles: this.vehicles.length + this.traffic.group.children.length,
      }),
      quality: () => this.quality,
      saveTo: (slot, name) => this.saveNow(slot, name),
      applySave: (d) => this.applySave(d),
      fetchFallback: () => this.saves.load(),
      language: () => this.settings.get().language,
    });
    setupTouchControls(this.input);

    this.applyQuality(this.quality);
    this.applySettings(this.settings.get());
    window.addEventListener('resize', () => {
      this.game.resize();
      this.postfx.resize();
    });
    this.setupExtras();
    this.setupActivities();
    this.people = new PeopleHub({
      routes: this.routes,
      pedestrians: this.pedestrians,
      traffic: this.traffic,
      stalls: this.world.landmarks.stalls,
      stations: METRO_STATIONS,
      tramStops: TRAM_STOPS,
      tramZ: TRAM_LINE_Z,
      places: ALL_SITES.map((s) => {
        const n = landmarkName(s.id);
        return { id: s.id, name: { bn: n.bengali, en: n.english }, x: s.x, z: s.z };
      }),
      focus: () => this.session.focus,
      onFoot: () => this.session.mode === 'onFoot',
      bumper: () => this.session.bumper,
      hour: () => this.world.clock.hour,
      rain: () => this.world.weather.rain,
      calm: () => !!this.sacredHere || this.calm,
      wanted: () => this.combat.wantedStars,
      counters: () => ({
        missions: this.progress.stats.get('missions'),
        fights: this.progress.stats.get('fights'),
        raceMedals: this.act.raceBook.totalMedals(),
      }),
      addMoney: (n) => (this.money += n),
      onHelp: () => this.progress.onHelp(),
      notify: (t, sub, kind) => this.hud.toast(t, sub, kind, 3600),
      chime: (good) => this.audio.chime(good),
      bell: (d) => {
        if (d < 22) this.audio.bell();
      },
      say: (ctx, anchor) => this.dialogue.say(ctx, anchor) !== null,
    });
    this.game.scene.add(this.people.group);
    this.style = new StyleHub({
      player: () => this.session.player,
      pedestrians: this.pedestrians,
      stalls: this.world.landmarks.stalls,
      onFoot: () => this.session.mode === 'onFoot',
      hour: () => this.world.clock.hour,
      dayOfYear: () => this.culture.calendar.now().dayOfYear,
      zoneAt: (x, z) => zoneAt(PROGRESS_SITES, x, z),
      reputation: (x, z) => this.progress.rep.get(zoneAt(PROGRESS_SITES, x, z)),
      wanted: () => this.combat.wantedStars,
      missions: () => this.progress.stats.get('missions'),
      money: () => this.money,
      spend: (n) => (this.money >= n ? ((this.money -= n), true) : false),
      onTip: () => this.progress.onHelp('stall'),
      heal: (n) => this.combat.heal(n),
      restoreStamina: (n) => this.culture.food.stamina.restore(n),
      say: (ctx, anchor) => this.dialogue.say(ctx, anchor) !== null,
      notify: (t, sub, kind) => this.hud.toast(t, sub, kind, 2600),
      chime: (good) => this.audio.chime(good),
      busk: (kind, d) => this.audio.busk(kind, d),
      calm: () => !!this.sacredHere || this.calm,
      groundY: (x, z) => groundHeightAt(x, z),
      releasePointer: () => document.exitPointerLock?.(),
    });
    this.game.scene.add(this.style.group);
    this.cityLife = new CityLifeHub({
      routes: this.routes,
      traffic: this.traffic,
      focus: () => this.session.focus,
      onFoot: () => this.session.mode === 'onFoot',
      bumper: () => this.session.bumper,
      walkSpeed: () => this.session.player.horizontalSpeed,
      hour: () => this.world.clock.hour,
      rain: () => this.world.weather.rain,
      wet: () => this.world.wet,
      dragVehicle: (k, dt) => {
        const b = this.session.current?.physics.body;
        if (!b) return;
        const f = Math.exp(-k * dt);
        const v = b.linvel();
        b.setLinvel({ x: v.x * f, y: v.y, z: v.z * f }, true);
      },
    });
    this.game.scene.add(this.cityLife.group);
    if (import.meta.env.DEV) Object.assign(window, { __gtak: this });

    if (this.letters.unlock('arrival')) {
      this.hud.toast(
        'ঠাকুমার চিঠি এসেছে',
        'A letter from Thakuma has arrived: press L to read it',
        'good',
        5000,
      );
    }

    // Resume a previous game if there is one (API first, then localStorage).
    const saved = await this.platform.loadLatest();
    if (saved.data) {
      this.applySave(saved.data);
      this.hud.toast('Welcome back!', `Saved game loaded (${saved.source})`, 'good');
    }
    this.share.applyFromHash(); // a shared link beats the saved position
  }

  private async spawnVehicles(): Promise<void> {
    const assets = new AssetLoader(this.game.renderer);
    const spawn = async (spec: VehicleSpec, x: number, z: number, heading: number) => {
      const model = await assets.loadModel(spec.id, () => createVehicleBody(spec));
      if (model.fromFile) this.status.set(`model-${spec.id}`, 'ok', `${spec.name} model: GLB`);
      const v = createVehicle(
        this.physics.world,
        spec,
        { x, y: -groundOffset(spec) + 0.1, z },
        heading,
        model.object,
      );
      const saved = this.vehicleStyles[spec.id];
      if (saved) applyStyle(v.root, spec, saved);
      this.game.scene.add(v.root);
      this.vehicles.push(v);
    };
    // Parked on Strand Road south of the bridge ramp, facing north.
    await spawn(TAXI, 58, 40, Math.PI);
    await spawn(AUTO, 53, 58, Math.PI);
    await spawn(RICKSHAW, 63, 58, Math.PI);
    await spawn(BUS, 58, 78, Math.PI);
    // A second lot on the river-side strip: toto, motorbike and a painted truck.
    await spawn(TOTO, 45, 34, Math.PI);
    await spawn(BIKE, 45, 44, Math.PI);
    await spawn(TRUCK, 45, 64, Math.PI);
    // Taxi stands: every other vehicle type waits at a stand (boats at the Princep Ghat jetty).
    const stands = new TaxiStand();
    for (const st of TAXI_STANDS) {
      const ids = stands.spawnableAt(st.id);
      for (let slot = 0; slot < ids.length; slot++) {
        const pt = stands.spawnPoint(st.id, slot);
        const spec = ALL_SPECS[ids[slot]!];
        if (pt && spec) await spawn(spec, pt.x, pt.z, pt.heading);
      }
    }
  }

  private spawnNpcs(): void {
    const cfg = QUALITY[this.quality];
    this.routes = ROUTE_DEFS.map((d) => new Route(d));
    this.lights = new TrafficLights(this.routes);
    this.tram = new Tram(this.physics.world, { onBell: () => this.audio.bell() });
    this.traffic = new Traffic(this.physics.world, this.routes, this.lights, 24, {
      onHonk: (pos, spec) => {
        this.audio.horn(spec.id === 'bus' ? 'bus' : 'car');
        this.dialogue.say('traffic-jam', { id: 'car-honk', position: () => pos });
      },
    });
    this.pedestrians = new Pedestrians(this.routes, this.lights, 150, {
      onKnocked: (p) => {
        this.dialogue.say('near-miss', {
          id: p.id,
          position: () => this.pedestrians.headPosition(p),
        });
        this.onChaos(12, 'pedestrian');
      },
      onStartled: (p) =>
        this.dialogue.say('horn-honked', {
          id: p.id,
          position: () => this.pedestrians.headPosition(p),
        }),
    });
    this.pedestrians.setActive(cfg.pedestrians);
    this.game.scene.add(
      this.traffic.group,
      this.pedestrians.group,
      this.tram.group,
      this.tram.line,
      this.lights.group,
    );
  }

  // ---- borrowing traffic cars -----------------------------------------------------------

  private readonly drivers: { model: CharacterModel; t: number; dx: number; dz: number }[] = [];

  /** Prompt when an NPC-driven vehicle is within reach of the player on foot. */
  private trafficCarHint(p: THREE.Vector3): string {
    const car = this.traffic.nearestCar(p.x, p.z, 3.2);
    if (!car) return '';
    return car.speed > 2.5
      ? 'Stand in its way to stop it, then press F'
      : `F  take the ${car.spec.name.toLowerCase()}`;
  }

  /**
   * Stop a car by standing in front of it, then take it: the driver hops out (and grumbles in a
   * friendly way). No harm done; it just adds a little chaos.
   */
  private borrowTrafficCar(p: THREE.Vector3): Vehicle | null {
    const car = this.traffic.nearestCar(p.x, p.z, 3.2);
    if (!car) return null;
    if (car.speed > 2.5) {
      this.hud.toast('Stand in its way so it stops first', '', 'info', 1600);
      return null;
    }
    this.traffic.take(car.id);
    const v = new Vehicle(
      this.physics.world,
      car.spec,
      { x: car.x, y: car.y - groundOffset(car.spec) + 0.1, z: car.z },
      car.heading,
    );
    this.game.scene.add(v.root);
    this.vehicles.push(v);
    this.trimVehicles();

    // The driver steps out on the right-hand (driver's) side and walks off.
    const rx = -Math.cos(car.heading);
    const rz = Math.sin(car.heading);
    const model = CharacterModel.random();
    model.setDetail(true);
    model.root.position.set(
      car.x + rx * (car.spec.half.x + 1.2),
      car.y,
      car.z + rz * (car.spec.half.x + 1.2),
    );
    model.root.rotation.y = Math.atan2(rx, rz);
    this.game.scene.add(model.root);
    this.drivers.push({ model, t: 0, dx: rx, dz: rz });
    this.dialogue.say('traffic-jam', {
      id: 'driver',
      position: () => model.headPosition(new THREE.Vector3()),
    });
    this.onChaos(3, 'borrowed a car');
    return v;
  }

  private updateDrivers(dt: number): void {
    for (let i = this.drivers.length - 1; i >= 0; i--) {
      const d = this.drivers[i]!;
      d.t += dt;
      d.model.root.position.x += d.dx * 2.2 * dt;
      d.model.root.position.z += d.dz * 2.2 * dt;
      d.model.animate(dt, 2.2, false);
      if (d.t > 7) {
        d.model.root.removeFromParent();
        this.drivers.splice(i, 1);
      }
    }
  }

  /** Keeps the number of parked player-reachable vehicles bounded. */
  private trimVehicles(): void {
    const max = 16;
    const f = this.session?.focus;
    while (this.vehicles.length > max && f) {
      const idx = this.vehicles.findIndex((v) => !v.occupied && v.position.distanceTo(f) > 60);
      if (idx < 0) break;
      this.vehicles.splice(idx, 1)[0]!.dispose();
    }
  }

  // ---- missions --------------------------------------------------------------------------

  private setupMissions(): void {
    this.markers = new MissionMarkers(MARKER_POOL);
    this.missions = new MissionRunner(MISSIONS, {
      onStart: (def) => {
        this.guideState.missionsStarted++;
        this.hud.toast(def.title, def.blurb, 'info', 4200);
        this.audio.chime(true);
        this.dialogue.say('mission-start');
        this.onStoryMissionStart(def);
        this.refreshStoryNpcs();
        if (def.id === 'taxi-delivery') this.dialogue.say('taxi-fare-offer');
        if (def.setHour !== undefined) this.world.clock.set(def.setHour);
        if (def.id === 'durga-puja-night') this.world.weather.setMode('clear');
      },
      onStepDone: (def, step, index) => {
        this.audio.chime(true);
        // Raater Shohor tails: the runaway auto runs while a chase step is next.
        if (def.protagonist && def.steps[index + 1]?.kind === 'chase') this.chaseTarget.start();
        if (step.id === 'board') this.dialogue.say('ride-start');
        if (def.id === 'runaway-auto' && step.id === 'go') this.chaseTarget.start();
        if (step.id.startsWith('drop')) this.dialogue.say('ride-end');
        if (def.id === 'howrah-race' && step.id !== 'cp5')
          this.hud.toast('Checkpoint!', '', 'good', 900);
      },
      onComplete: (def, reward) => {
        this.chaseTarget.stop();
        this.money += reward;
        this.progress.onMissionComplete(reward, def.id === 'taxi-delivery');
        this.culture.achievements.increment('missions', 1);
        if (def.chapter && chapterLetter(def.chapter) && this.letters.unlock(def.chapter)) {
          this.hud.toast('ঠাকুমার নতুন চিঠি', 'A new letter from Thakuma (press L)', 'good', 4200);
        }
        this.refreshStoryNpcs();
        this.onStoryMissionDone(def);
        if (def.id === 'taxi-delivery') this.culture.achievements.increment('taxi', 1);
        const spare =
          def.timeLimit !== undefined ? Math.max(0, def.timeLimit - this.missions.elapsed) : 0;
        this.storyExtras.onMissionComplete(
          def,
          this.missions.elapsed,
          Math.round(reward + spare * 5),
        );
        void this.saves.submitScore('Player', def.id, Math.round(reward + spare * 5));
        this.hud.toast('Mission complete!', `${def.title}: +₹${reward}`, 'good', 4500);
        this.audio.chime(true);
        this.dialogue.say('mission-complete');
        if (def.id === 'durga-puja-night') this.dialogue.say('durga-puja');
        void this.saveNow();
      },
      onFail: (def, reason) => {
        this.chaseTarget.stop();
        this.hud.toast('Mission failed', `${def.title}: ${reason}`, 'bad', 4500);
        this.audio.chime(false);
        this.dialogue.say('mission-fail');
      },
    });
  }

  /** Shows the story characters for the chapter you're on (or the next one you can start). */
  private refreshStoryNpcs(): void {
    const m = this.missions;
    const current = CHAPTERS.find((c) => {
      const s = m.status(c.missionId);
      return s === 'active' || s === 'available' || s === 'failed';
    });
    this.storyNpcs.setChapter(current?.id ?? null);
    this.storyNpcs.setNightChapter(currentNightChapter((id) => m.status(id)));
  }

  // ---- mission log, tracking and the two protagonists (Raater Shohor) ---------------------

  private setupMissionLog(): void {
    this.storyExtras = new StoryExtras({
      defs: () => MISSIONS,
      addMoney: (n) => (this.money += n),
      spend: (n) => (this.money >= n ? ((this.money -= n), true) : false),
      notify: (t, sub, kind) => this.hud.toast(t, sub, kind, 3400),
      dayKey: () => {
        const d = this.culture.calendar.now();
        return d.year * 400 + d.dayOfYear;
      },
      hour: () => this.world.clock.hour,
      canStartMission: (id) =>
        !this.missions.active &&
        this.missions.status(id) !== 'locked' &&
        this.session.mode === 'onFoot' &&
        !this.combat.frozen,
      startMission: (id) =>
        this.missions.start(id) ? undefined : 'Finish or leave the current mission first',
    });
    this.hiddenWorld = new HiddenWorld();
    this.game.scene.add(this.hiddenWorld.group);
    this.missionLog = new MissionLogPanel({
      extras: () => this.storyExtras.logExtras(),
      defs: () => MISSIONS.filter((d) => !this.storyExtras.hidden.isHidden(d.id)),
      source: { status: (id) => this.missions.status(id) },
      tracked: () => this.trackedMission,
      onTrack: (id) => this.trackMission(id),
      protagonist: () => this.protagonists.active,
      missionActive: () => !!this.missions.active,
      arcUnlocked: () => this.missions.unlocked(MISSIONS.find((d) => d.arc)?.id ?? ''),
      onSwitch: (id) => this.switchProtagonist(id),
    });
    this.missionLog.attachToMenu();
  }

  /** Sets (or clears) the tracked mission shown on the minimap, guide arrow and top HUD. */
  trackMission(id: string | null): void {
    this.trackedMission = id && MISSIONS.some((d) => d.id === id) ? id : null;
    if (!this.trackedMission) this.storyHud.setTracking(null);
  }

  private dressAs(id: ProtagonistId): void {
    const p = protagonistById(id);
    if (!p) return;
    const model = this.session.player.model;
    this.baseLook ??= { ...model.look };
    model.applyLook(p.look);
    this.style?.onDressed(p.look);
    this.storyHud.setProtagonist(p);
  }

  /** Manual switch from the log: new look and teleport to their home, between missions only. */
  private switchProtagonist(id: ProtagonistId): string {
    const r = this.protagonists.switchTo(id, !!this.missions.active);
    if (!r.ok || !r.protagonist || !r.teleportTo) return r.reason ?? '';
    this.dressAs(id);
    const t = r.teleportTo;
    this.session.forceOnFoot({ x: t.x, y: groundHeightAt(t.x, t.z) + 0.6, z: t.z });
    this.hud.toast(r.protagonist.bengali, `Now playing as ${r.protagonist.english}`, 'info', 2600);
    return `Now playing as ${r.protagonist.romanised}`;
  }

  private onStoryMissionStart(def: (typeof MISSIONS)[number]): void {
    const p = this.protagonists.syncToMission(def);
    if (p) {
      this.dressAs(p.id);
      this.hud.toast(p.bengali, `You are ${p.english}`, 'info', 2600);
    }
    this.missionLog.refresh();
  }

  private onStoryMissionDone(def: (typeof MISSIONS)[number]): void {
    if (this.trackedMission === def.id) this.trackMission(null);
    if (def.id === NIGHT_FINALE_ID && this.culture.achievements.unlock(NIGHT_ACHIEVEMENT_ID)) {
      this.hud.toast('রাতের শহর', 'Title earned: Raater Raja (Night City)', 'good', 5000);
    }
    this.missionLog.refresh();
  }

  /** Where the tracked mission points (current objective while it runs, else its start). */
  private trackedPoint(from: { x: number; z: number }): { x: number; z: number } | null {
    const def = MISSIONS.find((d) => d.id === this.trackedMission);
    if (!def) return null;
    return trackedWaypoint(
      def,
      {
        def: this.missions.active,
        step: this.missions.step,
        remaining: this.missions.remainingPoints(),
      },
      from,
    );
  }

  private updateTracking(focus: THREE.Vector3): void {
    const def = MISSIONS.find((d) => d.id === this.trackedMission);
    const pt = def && !this.menu.isOpen ? this.trackedPoint(focus) : null;
    if (!def || !pt) return this.storyHud.setTracking(null);
    this.storyHud.setTracking({
      title: def.title.replace(/ \(.*\)$/, ''),
      distance: Math.hypot(pt.x - focus.x, pt.z - focus.z),
      angle: bearingOnScreen(focus, pt, this.session.camera.yaw),
    });
  }

  /** Runs a mini-game overlay (loaded on demand); the world is paused while it is open. */
  private async launchMiniGame(id: string): Promise<void> {
    if (this.miniGameActive) return;
    this.miniGameActive = true;
    document.exitPointerLock?.();
    this.menu.suppressAutoShow = true;
    try {
      const { playMiniGame } = await import('../minigames/registry');
      const result = await playMiniGame(id);
      if (result.reward > 0) this.money += result.reward;
      this.hud.toast(
        result.message.bn,
        `${result.message.en}${result.reward ? ` · +₹${result.reward}` : ''}`,
        result.won ? 'good' : 'info',
        3500,
      );
      if (result.won) {
        this.missions.fire(`minigame:${id}:win`);
        this.progress.onMiniGameWin();
      }
    } catch (err) {
      console.error(err);
      this.hud.toast('Mini-game unavailable', String(err), 'bad', 3000);
    } finally {
      this.miniGameActive = false;
    }
  }

  /** The "press E" action for the current mission step, if it needs one. */
  private manualAction(): { text: string; run: () => void } | null {
    const step = this.missions.step;
    if (!this.missions.active || !step || step.kind !== 'event' || !step.event) return null;
    const ev = step.event;
    if (ev.startsWith('minigame:')) {
      const id = ev.split(':')[1]!;
      return { text: `E · খেলো (Play) · ${step.text}`, run: () => void this.launchMiniGame(id) };
    }
    if (/^(delivered|bought|choice|stamp|talk):/.test(ev)) {
      return { text: `E · ${step.text}`, run: () => this.missions.fire(ev) };
    }
    return null;
  }

  /** Mission events that come from what the player is doing (tram, ferry, careful driving). */
  private updateMissionEvents(): void {
    const { session, missions } = this;
    if (session.mode !== this.prevMode) {
      if (session.mode === 'riding') {
        missions.fire('tram:board');
        missions.fire('tram:ticket');
        this.culture.achievements.increment('trams', 1);
      } else if (this.prevMode === 'riding') missions.fire('tram:alight');
      this.prevMode = session.mode;
    }
    const car = session.mode === 'driving' ? session.current : null;
    if (car?.spec.category === 'boat') {
      const docks = [
        { place: 'howrah', x: -40, z: -40 },
        { place: 'princep-ghat', x: 24, z: -70 },
        { place: 'mullick-ghat', x: 40, z: 48 },
      ];
      const here = docks.find((d) => Math.hypot(car.position.x - d.x, car.position.z - d.z) < 16);
      if (here && here.place !== this.lastDock) {
        missions.fire(`ferry:arrive:${here.place}`);
        this.culture.achievements.increment('ferry', 1);
      }
      this.lastDock = here?.place ?? '';
    } else this.lastDock = '';
    if (
      car &&
      missions.active?.failEvents?.includes('fragile:broken') &&
      car.physics.up().y < 0.25
    ) {
      missions.fire('fragile:broken');
    }
  }

  private setupGuide(): void {
    let store: Storage | null = null;
    try {
      store = window.localStorage;
    } catch {
      store = null;
    }
    this.guide = new Guide(store);
    this.pandalTracker = new PandalTracker(store);
    this.guideState.pandalsVisited = this.pandalTracker.count;
    this.guideHud = new GuideHud();
    this.guideHud.onHide = () => this.toggleGuide();
    this.guideHud.onSkip = () => {
      const step = GUIDE_STEPS.find((st) => !this.guide.isDone(st.id));
      if (step) this.guide.skip(step);
    };
    this.guide.onComplete = (step) => {
      this.money += step.reward;
      this.audio.chime(true);
      this.hud.toast(`✓ ${step.english}`, `+₹${step.reward}`, 'good', 2600);
    };
  }

  /** Phone, taxi/delivery gigs, fuel and repairs, properties, street races (key 2 opens the phone). */
  private setupActivities(): void {
    this.act = new ActivitiesHub({
      scene: this.game.scene,
      session: this.session,
      getMoney: () => this.money,
      addMoney: (d) => (this.money = Math.max(0, this.money + d)),
      notify: (t, sub, kind) => this.hud.toast(t, sub, kind, 3200),
      missionActive: () => !!this.missions.active,
      wantedStars: () => this.combat.wantedStars,
      sacred: () => !!this.sacredHere,
      busy: () => !!this.metroRide || this.miniGameActive || this.photo.isActive,
      clock: this.world.clock,
      preload: (x, z) => this.world.preload(new THREE.Vector3(x, 0, z)),
      discovered: () => this.discovery.ids(),
      openMap: () => {
        this.guideState.openedMap = true;
        if (!this.minimap.isFullOpen) this.minimap.toggleFull();
      },
      say: (ctx) => this.dialogue.say(ctx) !== null,
      onRest: () => {
        this.culture.food.stamina.set(this.culture.food.stamina.max);
        this.combat.heal(this.combat.maxHealth);
        void this.saveNow();
      },
      chime: (good) => this.audio.chime(good),
    });
    this.session.engineCut = (v) => this.act.engineDead(v);
    this.setupRoadLife();
    this.feel = new FeelHub({
      scene: this.game.scene,
      camera: this.game.camera,
      audio: this.audio,
      session: this.session,
      settings: () => this.settings.get(),
      vehicles: () => this.vehicles,
      damageOf: (v) => this.act.damageFor(v),
      wet: () => this.world.wet,
      sacred: () => !!this.sacredHere,
      calm: () => this.calm,
      suspended: () => !!this.metroRide || this.freeFly || this.photo.isActive,
      hostiles: () => this.combat.fighters.list.filter((f) => !f.brain.defeated),
    });
    const prevHooks = this.combat.hooks;
    this.combat.hooks = { ...prevHooks, onStrike: (dmg) => this.feel.strike(dmg) };
  }

  /** Speed/red-light cameras and fines, parking bays, vehicle lights, camera modes, share links. */
  private setupRoadLife(): void {
    const blocked = () => this.menu.isOpen || this.menu.suppressAutoShow || this.miniGameActive;
    this.roadLife = new RoadLifeHub({
      scene: this.game.scene,
      session: this.session,
      input: this.input,
      traffic: this.traffic,
      lights: this.lights,
      hour: () => this.world.clock.hour,
      rain: () => this.world.weather.rain,
      photoActive: () => this.photo.isActive,
      getMoney: () => this.money,
      addMoney: (d) => (this.money = Math.max(0, this.money + d)),
      addXp: (n) => this.progress.xp.add(n, 'other'),
      toast: (bn, en, kind, ms) => this.hud.toast(bn, en, kind, ms),
      blocked,
    });
    this.transport = new TransportHub({
      scene: this.game.scene,
      camera: this.game.camera,
      session: this.session,
      input: this.input,
      traffic: this.traffic,
      lights: this.lights,
      tram: this.tram,
      act: this.act,
      fines: this.roadLife.fines,
      hour: () => this.world.clock.hour,
      getMoney: () => this.money,
      addMoney: (d) => (this.money = Math.max(0, this.money + d)),
      toast: (bn, en, kind, ms) => this.hud.toast(bn, en, kind, ms),
      show: (line) => this.dialogue.showLine(line),
      say: (ctx) => void this.dialogue.say(ctx),
      chime: (up) => this.audio.chime(up),
      freeFly: () => this.freeFly,
      blocked,
    });
    this.transport.onHorn = (k) => this.honk(k);
    this.share = new ShareHub({
      session: this.session,
      input: this.input,
      hour: () => this.world.clock.hour,
      setHour: (h) => this.world.clock.set(h),
      weather: () => this.world.weather.mode,
      setWeather: (w) => this.world.weather.setMode(w),
      preload: (p) => this.world.preload(p),
      toast: (bn, en, kind, ms) => this.hud.toast(bn, en, kind, ms),
      blocked,
    });
  }

  /** Builds the cheat/postcard/Puja-night/daily glue and hooks the mission event stream. */
  private setupExtras(): void {
    const w = this.world;
    this.extras = new Extras({
      scene: this.game.scene,
      toast: (bn, en, kind, ms) => this.hud.toast(bn, en, kind, ms),
      chime: (good) => this.audio.chime(good),
      bell: () => this.audio.stinger('bell'),
      hour: () => w.clock.hour,
      position: () => this.session.focus,
      blocked: () => this.menu.isOpen || this.menu.suppressAutoShow || this.miniGameActive,
      photoActive: () => this.photo.isActive,
      guideVisible: () => this.guideHud.visible,
      setCrowd: (on) =>
        this.pedestrians.setActive(QUALITY[this.quality].pedestrians + (on ? 60 : 0)),
      applyBoost: (dt) => this.applyCheatBoost(dt),
      inject: (code) => this.input.inject(code),
      consume: (code) => this.input.consume(code),
      storage: (() => {
        try {
          return window.localStorage;
        } catch {
          return null;
        }
      })(),
      addMoney: (n) => (this.money += n),
      heal: () => {
        this.culture.food.stamina.set(this.culture.food.stamina.max);
        this.combat.heal(this.combat.maxHealth);
      },
      setHour: (h) => w.clock.set(h),
      setWeather: (m) => w.weather.setMode(m),
      isMonsoon: () => w.weather.mode === 'monsoon',
      spawnVehicle: (id) => this.cheatSpawnVehicle(id),
      teleportToTramStop: () => this.cheatTramStop(),
      clearWanted: () => {
        this.chaos.reset();
        this.police.stop();
        this.combat.clearWanted();
      },
      setGodMode: (on) => {
        this.godMode = on;
        this.combat.godMode = on;
      },
      setSuperJump: (on) => (this.session.player.jumpScale = on ? 2.4 : 1),
      setTimeScale: (s) => (this.timeScale = s),
      setKiteFestival: () => {
        this.culture.calendar.setFestival('vishwakarma-puja');
        return true;
      },
    });
    // Daily challenge and cheats listen to the same event strings the missions use.
    const fire = this.missions.fire.bind(this.missions);
    this.missions.fire = (ev: string) => {
      this.extras.onGameEvent(ev);
      fire(ev);
    };
    this.setupKolkataGuide();
  }

  /** Kolkata Guide: culture and festival events plus the Digit5 panel (kguide/). */
  private setupKolkataGuide(): void {
    const lines = loadDialogues();
    this.kguide = new KolkataGuide({
      scene: this.game.scene,
      date: () => this.culture.calendar.now(),
      position: () => this.session.focus,
      blocked: () => this.menu.isOpen || this.menu.suppressAutoShow || this.miniGameActive,
      toast: (bn, en, kind, ms) => this.hud.toast(bn, en, kind, ms),
      addMoney: (n) => (this.money += n),
      award: (xp) => this.progress?.award(xp, 'other'),
      eat: (foodId) => {
        const r = this.culture.food.eat(foodId, this.culture.calendar.now().dayOfYear);
        if (!r.ok) return r.reason === 'no-money' ? 'no-money' : 'unavailable';
        this.culture.codex.unlock(`food-${foodId}`);
        this.culture.achievements.setCounter('foods', r.trailCount);
        return 'ok';
      },
      unlock: (id) => void this.culture.achievements.unlock(id),
      conversationLang: () => this.settings.get().conversationLanguage,
      heardIds: () => this.phrasebook.entries().map((e) => e.id),
      lines: () => lines,
      setCrowdExtra: (n) =>
        this.pedestrians.setActive(
          QUALITY[this.quality].pedestrians + n + (this.extras.puja.running ? 60 : 0),
        ),
      setShopFactor: (f) => (this.culture.shopFactor = f),
      storage: (() => {
        try {
          return window.localStorage;
        } catch {
          return null;
        }
      })(),
    });
    this.kguidePanel = new GuidePanel(this.kguide, {
      lang: cultureLang(this.settings.get().language),
      getPosition: () => this.session.focus,
    });
  }

  /** Parks a vehicle (spec id) a few metres in front of the player. */
  private cheatSpawnVehicle(specId: string): void {
    const spec = ALL_SPECS[specId];
    if (!spec) return;
    const f = this.session.focus;
    const yaw = this.session.camera.yaw;
    const x = f.x - Math.sin(yaw) * 6;
    const z = f.z - Math.cos(yaw) * 6;
    const ground = Math.max(0, f.y - FOOT_OFFSET);
    const v = createVehicle(
      this.physics.world,
      spec,
      { x, y: ground - groundOffset(spec) + 0.1, z },
      yaw + Math.PI,
    );
    const saved = this.vehicleStyles[spec.id];
    if (saved) applyStyle(v.root, spec, saved);
    this.game.scene.add(v.root);
    this.vehicles.push(v);
    this.trimVehicles();
  }

  /** Moves the player to the tram stop nearest to them. */
  private cheatTramStop(): void {
    const f = this.session.focus;
    const x = TRAM_STOPS.reduce(
      (b, s) => (Math.abs(s - f.x) < Math.abs(b - f.x) ? s : b),
      TRAM_STOPS[0]!,
    );
    this.session.forceOnFoot({ x, y: 1.2, z: TRAM_LINE_Z + 6.4 });
    this.world.preload(new THREE.Vector3(x, 0, TRAM_LINE_Z));
  }

  /** FLYCAR: pushes the vehicle you drive forward (capped at about 140 km/h). */
  private applyCheatBoost(dt: number): void {
    const car = this.session.mode === 'driving' ? this.session.current : null;
    if (!car) return;
    const h = car.physics.heading();
    const body = car.physics.body;
    const v = body.linvel();
    if (Math.hypot(v.x, v.z) > 39) return;
    const k = 22 * dt;
    body.setLinvel({ x: v.x + Math.sin(h) * k, y: v.y, z: v.z + Math.cos(h) * k }, true);
  }

  private toggleGuide(): void {
    this.guide.setHidden(!this.guide.hidden);
    if (this.guide.hidden) this.guideHud.hide();
    this.hud.toast(
      this.guide.hidden ? 'Guide hidden (press / to show)' : 'Guide on',
      '',
      'info',
      1800,
    );
  }

  /** Position of the nearest thing of a kind, for the guide arrow. */
  private guideTargetFor(
    kind: string,
    from: { x: number; z: number },
  ): { x: number; z: number } | null {
    const nearest = (pts: { x: number; z: number }[]) => {
      let best: { x: number; z: number } | null = null;
      let bd = Infinity;
      for (const p of pts) {
        const d = Math.hypot(p.x - from.x, p.z - from.z);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      return best;
    };
    switch (kind) {
      case 'vehicle':
        return nearest(
          this.vehicles
            .filter((v) => !v.occupied)
            .map((v) => ({ x: v.position.x, z: v.position.z })),
        );
      case 'npc': {
        const pts = this.storyNpcs
          .shownNpcs()
          .map((n) => this.storyNpcs.positionOf(n.id))
          .filter((p): p is { x: number; z: number } => !!p);
        return nearest(pts);
      }
      case 'stall':
        return nearest(this.world.landmarks.stalls);
      case 'pandal':
        return nearest(this.pandalTracker.unvisited());
      case 'mission':
        return nearest(MISSIONS.map((d) => ({ x: d.start.x, z: d.start.z })));
      case 'tracked':
        return this.trackedPoint(from);
      default:
        return null;
    }
  }

  /** Feeds the guide with what the player did and draws the card (4 times a second). */
  private updateGuide(dt: number, focus: THREE.Vector3): void {
    const session = this.session;
    const st = this.guideState;
    const last = this.guideLast;
    this.guideLast = { x: focus.x, z: focus.z };
    if (last) {
      const d = Math.hypot(focus.x - last.x, focus.z - last.z);
      if (d < 20) {
        if (session.mode === 'onFoot') st.walked += d;
        else if (session.mode === 'driving') st.drove += d;
      }
    }
    if (session.mode === 'driving') st.enteredVehicle = true;
    if (session.mode === 'onFoot' && session.player.horizontalSpeed > 5) st.ranOnFoot = true;
    if (session.mode === 'onFoot') {
      const hit = this.pandalTracker.check(focus.x, focus.z);
      if (hit) {
        st.pandalsVisited = this.pandalTracker.count;
        this.money += 300;
        this.audio.stinger('bell');
        this.hud.toast(
          `🪔 ${hit.club.bengali}`,
          `${hit.club.english} · pandal ${st.pandalsVisited}/${PANDAL_SITES.length} · +₹300`,
          'good',
          3600,
        );
      }
    }
    this.guideTimer += dt;
    if (this.guideTimer < 0.25) return;
    this.guideTimer = 0;
    const step = this.guide.update(st);
    const hidden = this.guide.hidden || !step || this.menu.isOpen || this.miniGameActive;
    if (hidden) {
      this.guideHud.hide();
      this.guideTarget = null;
      return;
    }
    const target = this.guideTargetFor(step.target, focus);
    this.guideTarget = target;
    const angle = target ? bearingOnScreen(focus, target, this.session.camera.yaw) : null;
    const distance = target ? Math.hypot(target.x - focus.x, target.z - focus.z) : null;
    this.guideHud.show(step, { angle, distance, ...this.guide.progress });
  }

  /** A story character walked up to the player: they speak first. */
  private greetFromStoryNpc(npc: StoryNpc): boolean {
    const lines = this.storyNpcs.talkLines(npc.id, this.storyNpcs.currentChapter ?? undefined);
    const ctx = lines[Math.floor(Math.random() * lines.length)];
    if (!ctx) return true; // nothing to say in this chapter: don't keep retrying
    const said = this.dialogue.say(ctx, {
      id: `npc-${npc.id}`,
      position: () => {
        const p = this.storyNpcs.positionOf(npc.id) ?? npc.home;
        return new THREE.Vector3(p.x, 2.3, p.z);
      },
    });
    return said !== null; // retry next frame when the dialogue system was cooling down
  }

  /** X: talk to the nearest story character. */
  private talkToNpc(): void {
    const p = this.session.player.position;
    this.storyExtras.act({ x: p.x, z: p.z }, 'talk'); // hidden people (S08)
    const npc = this.storyNpcs.nearest({ x: p.x, z: p.z }, 3.5);
    if (!npc) {
      if (this.people.talk()) this.guideState.talked = true;
      return;
    }
    this.guideState.talked = true;
    const lines = this.storyNpcs.talkLines(npc.id, this.storyNpcs.currentChapter ?? undefined);
    const ctx =
      this.storyExtras.bondLineContext(npc) ?? lines[Math.floor(Math.random() * lines.length)];
    if (ctx) {
      this.dialogue.say(ctx, {
        id: `npc-${npc.id}`,
        position: () => {
          const p = this.storyNpcs.positionOf(npc.id) ?? npc.home;
          return new THREE.Vector3(p.x, 2.3, p.z);
        },
      });
    }
    this.missions.fire(`talk:${npc.id}`);
    this.storyExtras.onTalk(npc);
  }

  /** 6: buy the nearest story character a treat (raises their bond). */
  private giftNpc(): void {
    const p = this.session.player.position;
    const npc = this.storyNpcs.nearest({ x: p.x, z: p.z }, 3.5);
    if (npc) this.storyExtras.gift(npc, this.progress.stallPriceFactor);
  }

  private talkPrompt(): string {
    if (this.session.mode !== 'onFoot') return '';
    const p = this.session.player.position;
    const npc = this.storyNpcs.nearest({ x: p.x, z: p.z }, 3.5);
    if (!npc) return this.people.prompt();
    const gift = this.storyExtras.giftPrompt(npc);
    return `X · কথা বলো (Talk) · ${npc.bengali}${gift ? ` · ${gift}` : ''}`;
  }

  private togglePhotoMode(): void {
    const on = !this.photo.isActive;
    this.photo.setActive(on);
    this.session.controlsEnabled = !on && !this.freeFly;
    this.session.allowLook = on;
    if (!on) {
      this.game.camera.fov = 60;
      this.game.camera.updateProjectionMatrix();
    }
  }

  /** Saves the picture and fires `photo:<landmark>` for any landmark in front of the lens. */
  private takePhoto(): void {
    const url = this.photo.capture(true);
    if (url) this.progress.onPhoto();
    this.audio.chime(true);
    const cam = this.game.camera;
    const look = new THREE.Vector3();
    cam.getWorldDirection(look);
    const flat = new THREE.Vector3(look.x, 0, look.z).normalize();
    let found = 0;
    let framed: { bengali: string; english: string } | null = null;
    for (const s of ALL_SITES) {
      const to = new THREE.Vector3(s.x - cam.position.x, 0, s.z - cam.position.z);
      const d = to.length();
      if (d > 140 || d < 3) continue;
      if (flat.dot(to.normalize()) > Math.cos(THREE.MathUtils.degToRad(32))) {
        this.missions.fire(`photo:${s.id}`);
        this.culture.codex.unlock(s.id);
        const n = landmarkName(s.id);
        framed ??= n;
        this.hud.toast('📷 ' + n.bengali, `${n.english} · photo saved`, 'good', 2200);
        found++;
      }
    }
    if (url) {
      const f = this.session.focus;
      this.extras.afterPhoto(this.photo.lastFrame, { landmark: framed, x: f.x, z: f.z });
    }
    if (found) this.culture.achievements.increment('photos', found);
    else
      this.hud.toast(
        url ? 'ছবি তোলা হলো' : 'Could not save the photo',
        url ? 'Photo saved' : '',
        url ? 'info' : 'bad',
        1600,
      );
  }

  /** Pays for and applies a new look to the current vehicle (and every vehicle of its type). */
  private applyLook(style: VehicleStyle): string {
    const car = this.session.current;
    if (!car) return 'Get into a vehicle first';
    const from = this.vehicleStyles[car.spec.id] ?? factoryStyle(car.spec.id);
    const cost = from ? Math.round(paintCost(from, style) * (1 - this.progress.garageDiscount)) : 0;
    if (cost > this.money) return 'Not enough money';
    this.money -= cost;
    this.vehicleStyles[car.spec.id] = style;
    for (const v of this.vehicles) if (v.spec.id === car.spec.id) applyStyle(v.root, v.spec, style);
    try {
      localStorage.setItem('gta-kolkata:vehicle-styles', JSON.stringify(this.vehicleStyles));
    } catch {
      /* storage blocked: the look just won't persist */
    }
    this.audio.chime(true);
    return `Looking good! −₹${cost}`;
  }

  /** Buys a vehicle type and parks a new one at the nearest taxi stand. */
  private buyVehicle(specId: string): string {
    const r = this.garage.buy(specId, this.money);
    if (!r.ok) return r.reason === 'insufficient-funds' ? 'Not enough money' : 'Cannot buy that';
    this.money = r.rupees;
    try {
      localStorage.setItem('gta-kolkata:garage', JSON.stringify(this.garage.toJSON()));
    } catch {
      /* ignore */
    }
    const stands = new TaxiStand();
    const stand = stands.nearest(this.session.focus.x, this.session.focus.z, 40) ?? TAXI_STANDS[0]!;
    const pt = stands.spawnPoint(stand.id, 5);
    const spec = ALL_SPECS[specId];
    if (pt && spec) {
      const v = createVehicle(
        this.physics.world,
        spec,
        { x: pt.x, y: -groundOffset(spec) + 0.1, z: pt.z },
        pt.heading,
      );
      const saved = this.vehicleStyles[spec.id];
      if (saved) applyStyle(v.root, spec, saved);
      this.game.scene.add(v.root);
      this.vehicles.push(v);
    }
    this.audio.chime(true);
    return `Bought a ${spec?.name ?? specId}! It is waiting at ${stand.name}.`;
  }

  /** Y: open the garage at a taxi stand (or from inside a vehicle near one). */
  private openGarage(): void {
    const f = this.session.focus;
    if (!new TaxiStand().nearest(f.x, f.z, 16)) {
      this.hud.toast(
        'গ্যারেজ ট্যাক্সি স্ট্যান্ডে',
        'The garage is at the taxi stands',
        'info',
        2200,
      );
      return;
    }
    document.exitPointerLock?.();
    this.garagePanel.show();
  }

  /** Per-frame mission update, objective markers, HUD panel. */
  private updateMissions(dt: number, focus: THREE.Vector3): void {
    const m = this.missions;
    const sess = this.session;
    const vehicle = sess.mode === 'driving' && sess.current ? sess.current.spec.id : null;
    const chaseDistance = this.chaseTarget.active
      ? this.chaseTarget.position.distanceTo(focus)
      : null;
    m.update({ dt, player: { x: focus.x, z: focus.z, vehicle }, chaseDistance });

    // Start beacons for the nearest available missions (only while idle); E starts one.
    if (!m.active) {
      const open = MISSIONS.filter(
        (d) => m.status(d.id) !== 'locked' && !this.storyExtras.hidden.isHidden(d.id),
      ).sort(
        (p, q) =>
          Math.hypot(focus.x - p.start.x, focus.z - p.start.z) -
          Math.hypot(focus.x - q.start.x, focus.z - q.start.z),
      );
      const shown = open
        .filter((d) => Math.hypot(focus.x - d.start.x, focus.z - d.start.z) < MARKER_RANGE)
        .slice(0, MARKER_POOL);
      this.markers.setStarts(
        shown.map((d) => ({ x: d.start.x, z: d.start.z, y: groundHeightAt(d.start.x, d.start.z) })),
      );
      this.markers.setObjective(null);
      this.markers.setItems([]);
      const near = open.find(
        (d) => Math.hypot(focus.x - d.start.x, focus.z - d.start.z) < MISSION_START_RANGE,
      );
      this.nearMission = near ?? null;
      if (near && this.input.pressed('KeyE') && this.session.controlsEnabled) m.start(near.id);
    } else {
      this.nearMission = null;
      this.markers.setStarts([]);
      const step = m.step;
      if (step && (step.kind === 'goto' || step.kind === 'dwell') && step.target) {
        const t = step.target;
        this.markers.setObjective({ x: t.x, z: t.z, y: groundHeightAt(t.x, t.z), radius: t.r });
      } else if (step?.kind === 'chase' && this.chaseTarget.active) {
        const p = this.chaseTarget.position;
        this.markers.setObjective({ x: p.x, z: p.z, radius: 3 });
      } else this.markers.setObjective(null);
      this.markers.setItems(
        m.remainingPoints().map((p) => ({ x: p.x, z: p.z, y: groundHeightAt(p.x, p.z) })),
      );
    }
    this.markers.update(this.time);
    this.chaseTarget.update(dt);
  }
  private nearMission: (typeof MISSIONS)[number] | null = null;

  // ---- chaos & police --------------------------------------------------------------------

  /** First visit to a landmark: a bilingual toast, a line of dialogue and a mission event. */
  private onDiscover(site: LandmarkSite): void {
    const n = landmarkName(site.id);
    this.hud.toast(
      n.bengali,
      `${n.english} · ${this.discovery.count}/${this.discovery.total} found`,
      'good',
      3800,
    );
    this.audio.chime(true);
    this.dialogue.say(`visit-${site.id}`);
    this.missions.fire(`visit:${site.id}`);
    this.culture.onDiscover(site.id, this.discovery.count);
    this.progress.onDiscover();
  }

  /** Pushes settings into i18n, the DOM (accessibility switches), audio and the world. */
  private applySettings(s: Settings): void {
    setLanguage(s.language);
    setBengaliNumerals(s.bengaliNumerals);
    this.culture.setLanguage(cultureLang(s.language));
    this.kguidePanel?.setLanguage(cultureLang(s.language));
    this.progress?.setLanguage(cultureLang(s.language));
    this.dialogue.language = s.conversationLanguage;
    const root = document.documentElement;
    root.style.setProperty('--gk-subtitle-scale', String(s.subtitleScale));
    root.dataset.colorblind = String(s.colorBlind);
    root.dataset.reduceMotion = String(s.reducedMotion);
    this.calm = s.calm;
    this.session.alwaysRun = s.alwaysRun;
    this.audio.setCalm(s.calm);
    this.feel?.applySettings(s);
    for (const bus of ['music', 'ambience', 'voice', 'effects'] as const) {
      this.audio.setBusVolume(bus, s.volumes[bus]);
    }
    // Reduced motion also thins the rain streaks.
    this.world.rain.setCount(s.reducedMotion ? 600 : QUALITY[this.quality].rainStreaks);
    if (s.festivalMode === 'auto') this.culture.calendar.clearFestival();
    else this.culture.calendar.setFestival(s.festivalMode as never);
    const w = this.world as unknown as { setSeason?: (s: string) => void };
    if (w.setSeason) {
      w.setSeason(s.seasonMode === 'auto' ? this.culture.calendar.season() : s.seasonMode);
    }
  }

  // ---- Metro ------------------------------------------------------------------------------

  private nearestStation(p: THREE.Vector3): MetroStation | null {
    let best: MetroStation | null = null;
    let bd = 5;
    for (const s of METRO_STATIONS) {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < bd) {
        best = s;
        bd = d;
      }
    }
    return best;
  }

  private openMetro(station: MetroStation): void {
    document.exitPointerLock?.();
    this.menu.suppressAutoShow = true;
    this.metroPanel.show(station.id, (to) => {
      this.menu.suppressAutoShow = false;
      this.startRide(station.id, to);
    });
  }

  private startRide(from: string, to: string): void {
    const stations = routeBetween(from, to);
    if (!stations) return;
    this.metroRide = { ride: new Ride(stations), from, to, announced: -1, next: -1 };
    this.session.player.setActive(false);
    this.session.controlsEnabled = false;
    this.session.cameraEnabled = false;
    this.highlighter.set(null);
    const t = stationById(to)!;
    this.hud.toast(
      'মেট্রো চলছে',
      `Next stop: ${stationById(stations[1]!)!.english} · to ${t.english}`,
      'info',
      3500,
    );
    this.missions.fire('metro:ride');
    this.culture.achievements.increment('metro', 1);
  }

  /** Cab view through the tunnel with station announcements; ends at the destination kiosk. */
  private updateRide(dt: number): void {
    const r = this.metroRide;
    if (!r) {
      this.metroFocus = null;
      return;
    }
    const s = r.ride.update(dt);
    const eye = new THREE.Vector3(s.pos[0], s.pos[1] + 0.4, s.pos[2]);
    this.game.camera.position.copy(eye);
    this.game.camera.lookAt(eye.x + s.dir[0] * 10, eye.y - 0.1, eye.z + s.dir[1] * 10);
    this.metroFocus = new THREE.Vector3(s.pos[0], 0, s.pos[2]); // keep the city streaming above
    this.hud.setPrompt('');

    if (s.atStation >= 0 && s.atStation !== r.announced) {
      r.announced = s.atStation;
      const st = stationById(r.ride.stationIds[s.atStation]!)!;
      this.audio.chime(true);
      if (!s.done) this.hud.toast(st.bengali, `${st.english} station`, 'info', 2400);
    } else if (s.atStation < 0 && s.nextStation !== r.next && r.announced >= 0) {
      r.next = s.nextStation;
      const nx = stationById(r.ride.stationIds[s.nextStation]!);
      if (nx) this.hud.toast('পরবর্তী স্টেশন', `Next: ${nx.english}`, 'info', 2200);
    }
    if (s.done) this.endRide();
  }

  private endRide(): void {
    const r = this.metroRide;
    if (!r) return;
    const st = stationById(r.to)!;
    this.metroRide = null;
    this.metroFocus = null;
    const x = st.x + (st.x > 0 ? -3.5 : 3.5);
    this.session.forceOnFoot({ x, y: 1.2, z: st.z + 3 });
    this.session.controlsEnabled = !this.freeFly;
    this.session.cameraEnabled = !this.freeFly;
    this.world.preload(new THREE.Vector3(x, 0, st.z));
    this.hud.toast(st.bengali, `Welcome to ${st.english}`, 'good', 3000);
    this.missions.fire('metro:arrive:' + st.id);
  }

  /** Hook for chaos events (pedestrian bumps, crashes, red lights...). */
  onChaos: (amount: number, reason: string) => void = () => undefined;

  private updateChaos(dt: number, focus: THREE.Vector3): void {
    const { session, chaos } = this;
    const car = session.mode === 'driving' ? session.current : null;
    this.crashCooldown -= dt;
    if (car) {
      const speed = Math.abs(car.physics.forwardSpeed());
      // A sudden loss of speed means we hit something.
      if (this.prevSpeed - speed > 7 && this.crashCooldown <= 0) {
        this.crashCooldown = 1.5;
        this.onChaos(6, 'crash');
        if (this.missions.active?.failEvents?.includes('fragile:broken')) {
          this.missions.fire('fragile:broken');
        }
        this.dialogue.say('near-miss');
      }
      this.prevSpeed = speed;
      // Running a red light.
      for (const c of this.lights.crossings) {
        if (Math.hypot(focus.x - c.x, focus.z - c.z) > c.half + 2) continue;
        const last = this.redLightSeen.get(c.index) ?? -99;
        if (speed > 5 && this.lights.state(c.index, this.time) === 'red' && this.time - last > 8) {
          this.redLightSeen.set(c.index, this.time);
          this.onChaos(5, 'red light');
        }
      }
    } else this.prevSpeed = 0;

    chaos.update(dt);
    const band = Math.floor(chaos.value / 40);
    if (band > this.lastChaosBand) this.dialogue.say('chaos-high');
    this.lastChaosBand = band;

    this.policeCooldown -= dt;
    if (this.sacredHere) {
      chaos.reset(); // calm and respectful near places of worship
      if (this.police.active) this.police.calmDown();
    }
    if (chaos.shouldStartChase && !this.police.active && this.policeCooldown <= 0) {
      this.police.start(focus, chaos.value > 85 ? 3 : 2);
      this.hud.toast(
        'Friendly police chase!',
        'Lose them - or stay still and get a (small) fine',
        'bad',
        4000,
      );
      this.dialogue.say('police-chase');
    }
    if (this.police.active) {
      this.session.extra = this.police.vehicles;
      const playerSpeed = car
        ? Math.abs(car.physics.forwardSpeed())
        : this.session.player.horizontalSpeed;
      this.police.update(dt, focus, playerSpeed);
      if (chaos.shouldEndChase && this.combat.wantedStars === 0) this.police.calmDown();
      this.audio.siren(distanceGain(this.police.nearest, 20, 130));
    } else {
      this.session.extra = [];
      this.audio.siren(0);
    }
  }

  private onPoliceEnd(result: 'busted' | 'escaped'): void {
    this.policeCooldown = 30;
    this.session.extra = [];
    this.audio.siren(0);
    if (result === 'busted') this.people.onArrest();
    if (this.combat.onPoliceEnd(result)) return; // busted: banner, fine, respawn at a police station
    if (result === 'busted') {
      const fine = Math.min(this.money, 100);
      this.money -= fine;
      this.chaos.reset();
      this.hud.toast('Busted!', `The officers wag a finger. Fine: ₹${fine}`, 'bad', 4200);
      this.audio.chime(false);
    } else {
      this.money += 50;
      this.chaos.value = Math.min(this.chaos.value, 15);
      this.hud.toast('You lost them!', 'Bonus: ₹50 for clean getaway driving', 'good', 3500);
      this.audio.chime(true);
    }
  }

  // ---- saving ----------------------------------------------------------------------------

  private snapshot() {
    const f = this.session.focus;
    return toSaveData({
      player: { x: f.x, y: f.y, z: f.z },
      mode: this.session.mode === 'driving' ? 'driving' : 'onFoot',
      money: this.money,
      chaos: this.chaos.value,
      hour: this.world.clock.hour,
      missions: this.missions.serialize(),
    });
  }

  /** Writes a slot ('auto' = autosave, 'slot1'..'slot3' = manual) and its name / thumbnail. */
  async saveNow(slot = 'auto', name?: string): Promise<string> {
    const r = await this.saves.save(this.snapshot(), slot);
    if (r.local) this.platform.recordMeta(slot, name);
    this.autosave = AUTOSAVE_SECONDS;
    return r.remote
      ? 'Saved (server + this browser)'
      : r.local
        ? 'Saved in this browser (server offline)'
        : 'Could not save';
  }

  /** One line of top scores per mission that has any (leaderboard needs the API). */
  private async scoresText(): Promise<string> {
    const lines: string[] = [];
    for (const m of MISSIONS) {
      const top = await this.saves.topScores(m.id, 1);
      if (top[0]) lines.push(`${m.title}: ${top[0].score}`);
    }
    return lines.length ? lines.join(' · ') : 'No scores yet (or the server is offline)';
  }

  async loadNow(): Promise<string> {
    const r = await this.saves.load();
    if (!r.data) return 'No saved game found';
    this.applySave(r.data);
    return `Loaded from ${r.source === 'api' ? 'server' : 'this browser'}`;
  }

  private applySave(d: ReturnType<typeof toSaveData>): void {
    this.money = d.money;
    this.progress?.stats.resetMoneyBaseline(this.money);
    this.chaos.value = d.chaos;
    this.combat.reset();
    this.world.clock.set(d.hour);
    this.missions.restore(d.missions);
    this.chaseTarget.stop();
    this.refreshStoryNpcs();
    this.missionLog.refresh();
    const p = safePosition(d.player, START);
    this.session.forceOnFoot({ x: p.x, y: p.y + 0.4, z: p.z });
    this.world.preload(new THREE.Vector3(p.x, 0, p.z));
  }

  // ---- frame loop ------------------------------------------------------------------------

  applyQuality(q: Quality): void {
    this.quality = q;
    const cfg = QUALITY[q];
    this.postfx.setQuality(q);
    this.world.atmosphere.setShadowMapSize(cfg.shadowMap);
    this.world.chunks.setRadius(cfg.loadRadius);
    this.world.rain.setCount(cfg.rainStreaks);
    this.pedestrians.setActive(cfg.pedestrians);
    saveQuality(q);
    this.status.set('quality', 'ok', `Quality: ${q} (G to change)`);
  }

  start(): void {
    document.getElementById('loading')?.remove();
    new GameLoop((dt) => this.frame(dt)).start();
  }

  private frame(rawDt: number): void {
    const { input, session, world } = this;
    this.menu.suppressAutoShow =
      this.metroPanel.isOpen ||
      this.phrasePanel.isOpen ||
      this.kguidePanel.isOpen ||
      this.letterPanel.isOpen ||
      this.settingsPanel.isOpen ||
      this.missionLog.isOpen ||
      this.progress.ui.visible ||
      this.culture.codexPanel.visible ||
      this.culture.achievementsPanel.visible ||
      this.culture.shopPanel.visible ||
      this.miniGameActive ||
      this.garagePanel.isOpen ||
      this.style.panelOpen ||
      this.act.phone.isOpen;

    // Keep the renderer matched to the window even if no resize event fired (e.g. a tab that was
    // opened in the background with zero size).
    if (window.innerWidth !== this.lastW || window.innerHeight !== this.lastH) {
      this.lastW = window.innerWidth;
      this.lastH = window.innerHeight;
      if (this.lastW > 0 && this.lastH > 0) {
        this.game.resize();
        this.postfx.resize();
      }
    }

    this.platform.update(rawDt);
    if (this.menu.isOpen || this.miniGameActive) {
      // Paused: keep drawing so the menu overlays a live picture, but don't advance anything.
      this.postfx.render();
      input.endFrame();
      return;
    }
    const dt = rawDt * this.timeScale * this.feel.tick(rawDt);
    this.time += dt;
    this.watchPerformance(rawDt);

    this.style.handleInput(input);
    if (input.pressed('KeyV')) {
      this.freeFly = !this.freeFly;
      session.controlsEnabled = !this.freeFly;
      session.cameraEnabled = !this.freeFly;
    }
    if (input.pressed('BracketRight')) world.clock.set(world.clock.hour + 1);
    if (input.pressed('BracketLeft')) world.clock.set(world.clock.hour - 1);
    if (input.pressed('KeyG')) this.applyQuality(nextQuality(this.quality));
    if (input.pressed('KeyN')) {
      const st = this.audio.nextStation();
      this.hud.toast('♪ ' + st.bengali, st.english, 'info', 1800);
    }
    if (input.pressed('KeyO')) this.togglePanel(() => this.culture.codexPanel.toggle());
    if (input.pressed('KeyJ')) this.togglePanel(() => this.culture.achievementsPanel.toggle());
    if (input.pressed('KeyB')) this.togglePanel(() => this.culture.shopPanel.toggle());
    if (input.pressed('KeyU')) this.togglePanel(() => this.settingsPanel.toggle());
    if (input.pressed('Digit1')) this.togglePanel(() => this.missionLog.toggle());
    if (input.pressed('Digit2')) this.togglePanel(() => this.act.phone.toggle());
    if (input.pressed('Digit3')) this.togglePanel(() => this.progress.ui.toggle());
    if (input.pressed('KeyY')) this.openGarage();
    if (input.pressed('KeyZ')) {
      const on = !this.settings.get().alwaysRun;
      this.settings.update({ alwaysRun: on });
      this.hud.toast(
        on ? 'সবসময় দৌড় চালু' : 'হাঁটা মোড',
        on ? 'Always run: on (Shift = walk)' : 'Always run: off (hold Shift to run)',
        'info',
        1400,
      );
    }
    if (input.pressed('KeyX') && session.mode === 'onFoot') this.talkToNpc();
    if (input.pressed('Digit6') && session.mode === 'onFoot') this.giftNpc();
    if (input.pressed('KeyE') && session.mode === 'onFoot')
      this.storyExtras.act(
        { x: session.player.position.x, z: session.player.position.z },
        'interact',
      );
    if (input.pressed('KeyE') && this.missions.active) this.manualAction()?.run();
    if (input.pressed('KeyC') && session.mode !== 'riding' && !this.metroRide)
      this.togglePhotoMode();
    if (this.photo.isActive) {
      if (input.pressed('ArrowRight')) this.photo.cycle(1);
      if (input.pressed('ArrowLeft')) this.photo.cycle(-1);
      if (input.pressed('ArrowUp')) this.photo.cycleFrame(1);
      if (input.pressed('ArrowDown')) this.photo.cycleFrame(-1);
      if (input.isDown('Equal'))
        this.game.camera.fov = Math.max(25, this.game.camera.fov - 30 * dt);
      if (input.isDown('Minus'))
        this.game.camera.fov = Math.min(80, this.game.camera.fov + 30 * dt);
      this.game.camera.updateProjectionMatrix();
      if (input.pressed('Enter') || input.pressed('Space')) this.pendingShot = true;
    }
    if (input.pressed('KeyQ') && session.mode === 'onFoot') this.eatNearby();
    if (input.pressed('KeyI') || (input.pressed('Escape') && this.minimap.isFullOpen)) {
      if (input.pressed('KeyI')) this.guideState.openedMap = true;
      this.minimap.toggleFull();
    }
    if (input.pressed('Slash')) this.toggleGuide();
    if (input.pressed('Digit5')) this.togglePanel(() => this.kguidePanel.toggle());
    if (input.pressed('KeyK')) this.togglePanel(() => this.phrasePanel.toggle());
    if (input.pressed('KeyL')) this.togglePanel(() => this.letterPanel.toggle());
    if (input.pressed('KeyR'))
      this.status.set('weather', 'ok', `Weather: ${world.weather.cycle()}`);
    if (input.pressed('KeyM'))
      this.status.set('audio', 'ok', `Sound: ${this.audio.toggleMute() ? 'muted' : 'on'}`);

    // Metro: F at a station entrance (when no vehicle is closer) opens the destination picker.
    if (session.mode === 'onFoot' && !this.metroRide && !this.metroPanel.isOpen) {
      const st = this.nearestStation(session.player.position);
      const veh = session.nearestVehicle();
      if (st && (!veh || veh.distanceTo(session.player.position) > 3) && input.pressed('KeyF')) {
        input.consume('KeyF');
        this.openMetro(st);
      }
    }

    if (this.freeFly) this.free.update(dt, input);
    this.transport.pre();
    session.update(dt);
    this.updateRide(dt);

    const focus = this.metroFocus ?? session.focus;
    this.sacredHere = this.discovery.sacredAt(focus.x, focus.z);
    for (const site of this.discovery.update(focus.x, focus.z)) this.onDiscover(site);
    // Glow + ring on the vehicle you could get into.
    const enterable = session.mode === 'onFoot' && !this.freeFly ? session.nearestVehicle() : null;
    this.highlighter.set(
      enterable?.root ?? null,
      enterable?.spec.half.x ?? 1,
      enterable ? enterable.spec.bodyLength / 2 : 2.2,
    );
    this.highlighter.update(this.time);

    {
      const onFoot = session.mode === 'onFoot';
      const sp = session.player.horizontalSpeed;
      const car = session.mode === 'driving' ? session.current : null;
      const activity = car
        ? car.speedKmh > 70
          ? 'drivingHard'
          : 'driving'
        : onFoot
          ? sp > 5.5
            ? 'sprinting'
            : sp > 3.5
              ? 'running'
              : sp > 0.5
                ? 'walking'
                : 'idle'
          : 'idle';
      this.culture.staminaSaving = this.progress.staminaSaving;
      this.culture.priceFactor = this.progress.stallPriceFactor * this.storyExtras.priceFactor;
      session.drivingAssist = this.progress.skills.drivingBonus;
      this.combat.damageScale = 1 + this.progress.skills.strengthBonus;
      this.progress.update(dt, {
        x: focus.x,
        z: focus.z,
        mode: session.mode === 'driving' ? 'driving' : 'onFoot',
        activity,
        money: this.money,
        timeSeconds: this.time,
      });
      this.culture.update(dt, activity, world.weather.rain);
      this.culture.syncClock(world.clock.hour);
    }
    this.updateNpcs(dt);
    this.combat.update(dt);
    this.people.update(dt);
    this.style.update(dt);
    this.cityLife.update(dt);
    this.updateDrivers(dt);
    this.updateMissions(dt, focus);
    this.act.update(dt, focus);
    this.roadLife.update(dt, this.time);
    this.transport.update(dt, this.time);
    this.share.update();
    this.updateMissionEvents();
    this.storyExtras.update(
      { x: this.session.player.position.x, z: this.session.player.position.z },
      this.session.mode === 'onFoot',
    );
    this.hiddenWorld.update(dt, world.clock.hour, focus.x, focus.z);
    this.storyNpcs.update(
      dt,
      this.session.mode === 'onFoot' && !this.menu.isOpen && !this.miniGameActive
        ? { x: this.session.player.position.x, z: this.session.player.position.z }
        : null,
      (npc) => this.greetFromStoryNpc(npc),
    );
    {
      const cal = this.culture.calendar;
      const kites = cal.activeFestival()?.id === 'vishwakarma-puja' || cal.season() === 'shorot';
      this.ambient.update(dt, focus, { hour: world.clock.hour, rain: world.weather.rain, kites });
      // Evening conch shells and ulu (once a day, softly, never at places of worship).
      const day = cal.now().dayOfYear;
      if (isConchTime(world.clock.hour) && this.conchDay !== day && !this.sacredHere) {
        this.conchDay = day;
      }
    }
    this.updateChaos(dt, focus);
    {
      // Realism inputs (storms, shop hours): calm mode, worship places, weekday and festivals.
      const d = this.culture.calendar.now();
      world.calm = this.calm;
      world.sacred = !!this.sacredHere;
      world.weekday = weekdayOf(d.year, d.dayOfYear);
      world.festival = this.culture.calendar.activeFestival() !== null;
    }
    world.update(
      dt,
      this.freeFly ? this.game.camera.position : focus,
      this.game.camera.position,
      input.isDown('KeyT') ? 60 : 1,
    );
    this.updateAudio(focus);
    this.updateTriggers(dt, focus);
    this.updateGuide(dt, focus);
    this.extras.update(dt, input.pressed('KeyE'));
    this.kguide.update(dt);
    this.kguidePanel.update(dt);
    this.updateTracking(focus);
    this.dialogue.update();
    this.feel.update(dt, this.time);
    this.postfx.render();
    this.platform.afterRender(rawDt);
    if (this.pendingShot) {
      this.pendingShot = false;
      this.takePhoto();
    }
    input.endFrame();

    this.autosave -= dt;
    if (this.autosave <= 0 && !this.missions.active) void this.saveNow();

    this.updateHud(dt, focus);
  }

  /** Drops one quality level (once) if the game stays well below 60 FPS, so it stays playable. */
  private watchPerformance(dt: number): void {
    this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05;
    this.slowFor = this.fps < 32 ? this.slowFor + dt : 0;
    if (this.slowFor > 6 && !this.autoDowngraded && this.quality !== 'low') {
      this.autoDowngraded = true;
      this.slowFor = 0;
      const next: Quality = this.quality === 'high' ? 'medium' : 'low';
      this.applyQuality(next);
      this.hud.toast(
        'Running slowly',
        `Quality lowered to ${next}. Press G to change it.`,
        'info',
        4000,
      );
    }
  }

  private updateHud(dt: number, focus: THREE.Vector3): void {
    const { hud, session, missions } = this;
    const near = this.nearMission;
    const station = session.mode === 'onFoot' ? this.nearestStation(session.player.position) : null;
    const stationPrompt =
      station && !session.nearestVehicle() ? `F · মেট্রো (Metro) · ${station.english}` : '';
    hud.setPrompt(
      this.freeFly || this.metroRide
        ? ''
        : near
          ? `E  start mission: ${near.title}`
          : this.manualAction()?.text ||
            this.combat.props.prompt(session.player.position.x, session.player.position.z) ||
            this.storyExtras.prompt({
              x: session.player.position.x,
              z: session.player.position.z,
            }) ||
            this.act.prompt() ||
            this.style.prompt() ||
            this.talkPrompt() ||
            stationPrompt ||
            session.prompt,
    );
    hud.setSpeed(session.mode === 'driving' && session.current ? session.current.speedKmh : null);
    hud.setMoney(this.money);
    hud.setHeld(this.input.isDown('Tab'));
    hud.setTime(this.world.clock.hour);
    hud.setHealth(this.status.healthy);
    hud.setStamina(this.culture.food.stamina.fraction);
    hud.setChaos(this.chaos.value, this.police.active);
    this.combat.updateHud(hud);

    this.hudTimer += dt;
    if (this.hudTimer < 0.2) return;
    this.hudTimer = 0;
    hud.setInfo([
      `Landmarks found: ${this.discovery.count} / ${this.discovery.total}`,
      `Phrases in Kothar Khata: ${this.phrasebook.size}  (K)`,
      `Letters from Thakuma: ${this.letters.unreadCount} unread  (L)`,
    ]);

    const step = missions.step;
    if (missions.active && step) {
      const left = missions.remainingPoints().length;
      const total = step.points?.length ?? 0;
      const extra =
        step.kind === 'collect'
          ? `${total - left} / ${total} collected`
          : step.vehicle && session.current?.spec.id !== step.vehicle && session.mode !== 'driving'
            ? `Hint: you need the ${step.vehicle}`
            : step.seconds && missions.holdProgress > 0
              ? `${Math.round(missions.holdProgress * 100)}%`
              : '';
      hud.setObjective({
        title: missions.active.title,
        text: step.text,
        timer: missions.remaining,
        extra,
      });
    } else hud.setObjective(null);

    this.status.set(
      'time',
      'ok',
      `${Math.round(this.fps)} fps · ${formatHour(this.world.clock.hour)} · chunks ${this.world.chunks.loadedCount} · cars ${this.traffic.count}`,
    );
    void focus;
  }

  /** Opens/closes a DOM panel; while any panel is open, losing mouse capture doesn't pop the pause menu. */
  private togglePanel(toggle: () => void): void {
    document.exitPointerLock?.();
    toggle();
  }

  /** Q: buy and eat something at the nearest food stall (within 3.5 m). */
  private eatNearby(): void {
    const p = this.session.player.position;
    let best: { type: number; d: number } | null = null;
    for (const s of this.world.landmarks.stalls) {
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < 3.5 && (!best || d < best.d)) best = { type: s.type, d };
    }
    if (!best) return;
    if (this.culture.eatAt(best.type)) this.guideState.ate = true;
    else this.hud.toast('এখানে খাবার নেই', 'Nothing to eat here', 'info', 1500);
  }

  /** Horn language (TR04): a tap, a long blast or a double tap each sound and act differently. */
  private honk(kind: HornKind = 'long'): void {
    if (this.sacredHere) {
      if (kind === 'tap') this.hud.toast('Horn muted near a place of worship', '', 'info', 1500);
      return;
    }
    const p = this.session.focus;
    const fx = hornEffect(kind);
    this.audio.horn(this.session.current?.spec.id === 'bus' ? 'bus' : 'car', kind);
    const h = this.session.current?.physics.heading() ?? 0;
    this.traffic.onPlayerHornKind(kind, p.x, p.z, Math.sin(h), Math.cos(h), this.time);
    this.pedestrians.onPlayerHorn(p.x, p.z, fx.pedestrianRadius, fx.startle);
    if (kind === 'long' && this.transport.longHornReady(this.time)) {
      this.chaos.add(fx.chaos);
      this.dialogue.say('horn-honked');
    }
  }

  private updateNpcs(dt: number): void {
    const { session } = this;
    const f = session.focus;
    this.lights.update(this.time);
    const obstacle = { x: session.player.position.x, z: session.player.position.z };
    if (session.mode === 'driving' && session.current) {
      obstacle.x = session.current.position.x;
      obstacle.z = session.current.position.z;
    }
    this.traffic.setHour(this.world.clock.hour);
    this.traffic.update(dt, this.time, obstacle);
    this.pedestrians.update(
      dt,
      this.time,
      f,
      this.sacredHere ? null : session.bumper,
      this.world.weather.rain,
    );
    this.tram.update(dt, obstacle);
  }

  /** Which music/ambience zone the listener is in (landmark id, or a general area). */
  private audioZone(focus: THREE.Vector3): string {
    if (this.metroRide) return 'metro';
    if (this.session.mode === 'riding') return 'tram';
    if (this.sacredHere) return this.sacredHere.id;
    for (const s of ALL_SITES) {
      if (Math.hypot(focus.x - s.x, focus.z - s.z) < Math.max(s.w, s.d) / 2 + 12) return s.id;
    }
    const p = SITES.pandal;
    if (Math.hypot(focus.x - p.x, focus.z - p.z) < 60) return 'puja';
    if (PANDAL_SITES.some((q) => Math.hypot(focus.x - q.x, focus.z - q.z) < 28)) return 'puja';
    if (focus.x > 58 && Math.abs(focus.z - 190) < 22) return 'park-street';
    if (Math.abs(focus.x) < 60) return 'river';
    if (focus.x > 150 && focus.x < 270 && focus.z > 40 && focus.z < 160) return 'maidan';
    return 'general';
  }

  private updateAudio(focus: THREE.Vector3): void {
    const { session, world } = this;
    const car = session.mode === 'driving' ? session.current : null;
    const mission = this.missions.active?.id === 'durga-puja-night';
    this.audio.update({
      listener: focus,
      rain: world.weather.rain,
      night: world.night,
      driving: !!car,
      speed: car ? Math.abs(car.physics.forwardSpeed()) : 0,
      throttle: car ? car.physics.input.throttle : 0,
      puja: SITES.pandal,
      pujaBoost: mission ? 1.6 : 1,
      zone: this.audioZone(focus),
      hour: world.clock.hour,
      vehicle: car?.spec.id ?? null,
      sacred: !!this.sacredHere,
      calm: this.calm,
      engine: car?.spec.engine,
    });
    // Ambulance siren: loud for you, and the traffic ahead makes way.
    if (car?.sirenActive) {
      this.audio.siren(0.9);
      this.traffic.setEmergency({ x: car.position.x, z: car.position.z });
    } else this.traffic.setEmergency(null);
  }

  /** Context-triggered dialogue (cooldowns live in the DialogueSystem) and minimap blips. */
  private updateTriggers(dt: number, focus: THREE.Vector3): void {
    this.drawMinimap(focus);
    this.npcTimer += dt;
    const rain = this.world.weather.rain;
    if (rain > 0.3 && this.lastRain <= 0.3) this.dialogue.say('rain-start');
    if (rain > 0.85 && this.lastRain <= 0.85) this.dialogue.say('rain-heavy');
    this.lastRain = rain;
    if (this.npcTimer < 0.6) return;
    this.npcTimer = 0;

    const ped = this.pedestrians.nearest(focus.x, focus.z, 6);
    if (ped && ped.state !== 'knocked' && this.session.mode === 'onFoot') {
      const said = this.dialogue.say(
        this.people.chatContext() ?? this.style.reactionFor() ?? 'player-near-npc',
        {
          id: ped.id,
          position: () => this.pedestrians.headPosition(ped),
        },
      );
      if (said) this.pedestrians.chatWith(ped, focus.x, focus.z);
    }
    // Shopkeepers call out when you walk past a stall.
    let stall: { x: number; z: number; type: number } | null = null;
    for (const s of this.world.landmarks.stalls) {
      if (Math.hypot(s.x - focus.x, s.z - focus.z) < 7) {
        stall = s;
        break;
      }
    }
    if (stall && this.session.mode !== 'driving') {
      const ctx =
        ['near-chai-stall', 'near-sweet-shop', 'near-phuchka-stall'][stall.type] ?? 'near-shop';
      const s = stall;
      this.dialogue.say(ctx, { id: 'stall', position: () => new THREE.Vector3(s.x, 3, s.z) });
    }
    const pj = SITES.pandal;
    if (this.world.night > 0.5 && Math.hypot(focus.x - pj.x, focus.z - pj.z) < 40) {
      this.dialogue.say('durga-puja');
    }
  }

  private drawMinimap(focus: THREE.Vector3): void {
    const blips: Blip[] = [];
    for (const q of this.pandalTracker.unvisited())
      blips.push({ x: q.x, z: q.z, color: '#ff9f43', shape: 'square' });
    if (this.guideTarget)
      blips.push({
        x: this.guideTarget.x,
        z: this.guideTarget.z,
        color: '#7dffb2',
        shape: 'diamond',
        edge: true,
      });
    const m = this.missions;
    if (!m.active) {
      for (const d of MISSIONS)
        blips.push({ x: d.start.x, z: d.start.z, color: '#ffd23f', shape: 'diamond', edge: true });
    } else {
      const step = m.step;
      if (step?.target)
        blips.push({
          x: step.target.x,
          z: step.target.z,
          color: '#33e6ff',
          shape: 'diamond',
          edge: true,
        });
      for (const p of m.remainingPoints())
        blips.push({ x: p.x, z: p.z, color: '#ff7ad9', edge: true });
    }
    if (this.chaseTarget.active) {
      const p = this.chaseTarget.position;
      blips.push({ x: p.x, z: p.z, color: '#33e6ff', shape: 'square', edge: true });
    }
    for (const v of this.police.vehicles) {
      const p = v.position;
      blips.push({ x: p.x, z: p.z, color: '#ff3b3b', shape: 'square', edge: true });
    }
    this.combat.blips(blips);
    this.people.blips(blips);
    this.act.blips(blips);
    for (const s of ALL_SITES) {
      // Undiscovered landmarks glow purple on the map; found ones turn a quiet cream.
      blips.push({
        x: s.x,
        z: s.z,
        color: this.discovery.has(s.id) ? '#d9d2bd' : '#b38cff',
        shape: 'diamond',
      });
    }
    const tracked = this.trackedPoint(focus);
    if (tracked)
      blips.push({ x: tracked.x, z: tracked.z, color: '#ffd34d', shape: 'diamond', edge: true });
    const kg = this.kguide.waypoint();
    if (kg) blips.push({ x: kg.x, z: kg.z, color: '#ff7ad9', shape: 'diamond', edge: true });
    blips.push({ x: this.tram.x, z: 190, color: '#2fb5a8', shape: 'square' });
    for (const v of this.vehicles) {
      const p = v.position;
      blips.push({ x: p.x, z: p.z, color: '#ffffff' });
    }
    this.minimap.draw(focus.x, focus.z, this.session.camera.yaw, blips);
    this.minimap.drawFull(focus.x, focus.z, this.session.camera.yaw, blips);
  }
}

/** Culture panels have no Hindi text yet; they show English when the UI language is Hindi. */
function cultureLang(l: Settings['language']): Lang {
  return l === 'hi' ? 'en' : l;
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function loadStyles(): Record<string, VehicleStyle> {
  const raw = readJson('gta-kolkata:vehicle-styles');
  const out: Record<string, VehicleStyle> = {};
  if (raw && typeof raw === 'object') {
    for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
      const s = parseStyle(v);
      if (s) out[id] = s;
    }
  }
  return out;
}
