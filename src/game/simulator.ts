import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { loadScorpioGLB } from './glbLoader';
import {
  buildCorporateTower,
  buildPlayerCar,
  buildStreetLamp,
  buildTrafficCar,
  buildTree,
  type PlayerCarRig,
  type TrafficCarRig,
} from './models';
import {
  createAsphaltTextures,
  createBarrierTexture,
  createBuildingTextures,
  createContactShadowTexture,
  createGantrySignTexture,
  createGrassTexture,
  createIndianPlateTexture,
  createIndianTruckArtTexture,
  createLeatherTexture,
  createPalmFrondTexture,
  LiveDashboardCanvas,
  LiveInfotainmentCanvas,
  LiveMirrorCanvas,
} from './textures';
import type {
  CameraMode,
  GamePhase,
  HudSnapshot,
  RadarTrafficBlip,
  SimSettings,
  TimeOfDay,
  TrafficType,
} from './types';
import { loadBestScore, ROAD, saveBestScore } from './types';

interface TrafficEntity {
  rig: TrafficCarRig;
  lane: number; // 0..5 across 6-lane NH-48
  x: number;
  z: number; // relative to player (negative = ahead)
  speedMs: number;
  targetSpeedMs: number;
  braking: boolean;
  nearMissAwarded: boolean;
}

interface RoadSegment {
  group: THREE.Group;
  z: number;
}

interface ThemePalette {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  lampGlowIntensity: number;
  buildingEmissiveIntensity: number;
  headlightPoolOpacity: number;
  exposure: number;
}

const THEMES: Record<TimeOfDay, ThemePalette> = {
  sunset: {
    skyTop: 0x26385e,
    skyMid: 0xb96a5d,
    skyHorizon: 0xf4b276,
    fogColor: 0xd9a17a,
    fogDensity: 0.0049,
    sunColor: 0xffd194,
    sunIntensity: 2.35,
    sunPos: [-45, 22, -160],
    hemiSky: 0x8fb4e0,
    hemiGround: 0x4b3f36,
    hemiIntensity: 0.98,
    rimColor: 0x8eb8f0,
    rimIntensity: 0.8,
    lampGlowIntensity: 2.1,
    buildingEmissiveIntensity: 0.92,
    headlightPoolOpacity: 0.16,
    exposure: 1.08,
  },
  day: {
    skyTop: 0x3b76ba,
    skyMid: 0x8cbde8,
    skyHorizon: 0xe3e6ec,
    fogColor: 0xd4dbe4,
    fogDensity: 0.0041,
    sunColor: 0xfff7e6,
    sunIntensity: 2.6,
    sunPos: [55, 78, -90],
    hemiSky: 0xaad4ff,
    hemiGround: 0x5c5850,
    hemiIntensity: 1.18,
    rimColor: 0xcfe4ff,
    rimIntensity: 0.68,
    lampGlowIntensity: 0.2,
    buildingEmissiveIntensity: 0.1,
    headlightPoolOpacity: 0.03,
    exposure: 1.05,
  },
  night: {
    skyTop: 0x050914,
    skyMid: 0x0e1933,
    skyHorizon: 0x202f4f,
    fogColor: 0x141f38,
    fogDensity: 0.0064,
    sunColor: 0x8fb4ff,
    sunIntensity: 0.78,
    sunPos: [-35, 50, -140],
    hemiSky: 0x2c4270,
    hemiGround: 0x14171d,
    hemiIntensity: 0.62,
    rimColor: 0x5b82c4,
    rimIntensity: 0.58,
    lampGlowIntensity: 3.6,
    buildingEmissiveIntensity: 1.55,
    headlightPoolOpacity: 0.44,
    exposure: 1.12,
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class DrivingSimulator {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onToggleSettings: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sound = new SoundEngine();

  // Lighting & Sky
  private skyMat!: THREE.ShaderMaterial;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;
  private lampGlowMat!: THREE.MeshStandardMaterial;
  private towerAccentMat!: THREE.MeshStandardMaterial;
  private buildingMats: THREE.MeshStandardMaterial[] = [];

  // Live cockpit canvas textures
  private dashCanvas: LiveDashboardCanvas;
  private infoCanvas: LiveInfotainmentCanvas;
  private rearMirrorCanvas: LiveMirrorCanvas;
  private leftMirrorCanvas: LiveMirrorCanvas;
  private rightMirrorCanvas: LiveMirrorCanvas;
  private shadowTex: THREE.CanvasTexture;
  private truckArt: { side: THREE.CanvasTexture[]; rear: THREE.CanvasTexture[] };
  private trafficPlates: { private: THREE.CanvasTexture[]; commercial: THREE.CanvasTexture };

  // Player & world objects
  private playerCar: PlayerCarRig;
  private glbModel: THREE.Group | null = null;
  private glbBrakeMats: THREE.MeshStandardMaterial[] = [];
  private glbWheels: THREE.Group[] = [];
  private glbWheelRadius = 0.41;
  private glbWheelSpin = 0;
  private glbLoaded = false;
  private segments: RoadSegment[] = [];
  private traffic: TrafficEntity[] = [];
  private radarBlips: RadarTrafficBlip[] = [];

  // Spark particles for side-scrape
  private sparks: THREE.Mesh[] = [];
  private sparkVelocities: THREE.Vector3[] = [];
  private sparkLife = 0;

  // Settings & Game State
  private settings: SimSettings;
  private phase: GamePhase = 'title';
  private cameraMode: CameraMode = 'cockpit';
  private camBlend = 0; // 0 = cockpit, 1 = chase
  private driverX = 0.42; // +0.42 RHD (India/UK), -0.42 LHD (US)
  private chaseCamX = 0; // Spring-lagged lateral chase camera position
  private chaseCamVelX = 0;

  // Physics state
  private playerX = 1.725;
  private lateralVel = 0;
  private speedMs = 24; // gentle cruise on title screen
  private steeringInput = 0; // -1..1 final smoothed
  private steerAngleVis = 0; // visual steering wheel angle (-1..1)
  private rpm = 0.25;
  private gear = 1;
  private roadScroll = 0;
  private distanceM = 0;
  private score = 0;
  private bestScore = loadBestScore();
  private topSpeedKmh = 0;
  private nearMisses = 0;
  private lastNearMiss: HudSnapshot['lastNearMiss'] = null;
  private nearMissSeq = 0;
  private crashReason = '';

  // Camera shake & suspension
  private bodyRoll = 0;
  private bodyPitch = 0;
  private shakeIntensity = 0;
  private scrapeFlash = 0;
  private lastScrapeAudio = 0;
  private wheelSpin = 0;
  private speedLinesGroup: THREE.Group;

  // Input flags
  private keys = new Set<string>();
  private touchSteer: number | null = null;
  private touchGas = false;
  private touchBrake = false;
  private hornPressed = false;
  private keyHorn = false;

  // Loop management
  private frameId = 0;
  private lastTime = 0;
  private lastHudPush = 0;
  private lastMirrorPush = 0;
  private lastDashPush = 0;
  private disposed = false;

  // Cached scratch helpers
  private readonly _sparkGravity = new THREE.Vector3(0, -14, 0);

  constructor(options: {
    container: HTMLElement;
    initialSettings: SimSettings;
    onHudUpdate: (snapshot: HudSnapshot) => void;
    onToggleSettings: () => void;
  }) {
    this.container = options.container;
    this.settings = { ...options.initialSettings };
    this.onHudUpdate = options.onHudUpdate;
    this.onToggleSettings = options.onToggleSettings;
    this.driverX = this.settings.seatSide === 'rhd' ? 0.42 : -0.42;
    this.sound.setMuted(this.settings.muted);

    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xd99c72, 0.0046);
    this.scene.fog = this.fog;

    this.playerX = this.settings.seatSide === 'rhd' ? 1.725 : -1.725;
    this.chaseCamX = this.playerX;
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.08, 520);

    // Zero-dependency procedural studio environment map for crisp PBR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Create live procedural canvas textures + Indian license plates & truck art
    this.shadowTex = createContactShadowTexture();
    const leatherTex = createLeatherTexture(maxAniso);
    const scorpioPlateTex = createIndianPlateTexture('HR 26 DK 0011', maxAniso, false);
    this.truckArt = {
      side: [
        createIndianTruckArtTexture(0, false, maxAniso),
        createIndianTruckArtTexture(1, false, maxAniso),
        createIndianTruckArtTexture(2, false, maxAniso),
      ],
      rear: [
        createIndianTruckArtTexture(0, true, maxAniso),
        createIndianTruckArtTexture(1, true, maxAniso),
        createIndianTruckArtTexture(2, true, maxAniso),
      ],
    };
    this.trafficPlates = {
      private: [
        createIndianPlateTexture('DL 01 CA 4821', maxAniso, false),
        createIndianPlateTexture('MH 12 PQ 7782', maxAniso, false),
        createIndianPlateTexture('UP 16 AB 9045', maxAniso, false),
      ],
      commercial: createIndianPlateTexture('HR 55 T 3190', maxAniso, true),
    };

    this.dashCanvas = new LiveDashboardCanvas(maxAniso);
    this.infoCanvas = new LiveInfotainmentCanvas(maxAniso);
    this.rearMirrorCanvas = new LiveMirrorCanvas(maxAniso, 256, 72, 'center');
    this.leftMirrorCanvas = new LiveMirrorCanvas(maxAniso, 160, 88, 'left');
    this.rightMirrorCanvas = new LiveMirrorCanvas(maxAniso, 160, 88, 'right');

    // Build Sky, Lights, Highway World, Player Car, Traffic, Effects
    this.buildSkyAndLights();
    this.buildHighwayWorld(maxAniso);

    this.playerCar = buildPlayerCar({
      leatherTex,
      shadowTex: this.shadowTex,
      indianPlateTex: scorpioPlateTex,
      dashClusterTex: this.dashCanvas.texture,
      infotainmentTex: this.infoCanvas.texture,
      rearMirrorTex: this.rearMirrorCanvas.texture,
      leftMirrorTex: this.leftMirrorCanvas.texture,
      rightMirrorTex: this.rightMirrorCanvas.texture,
    });
    this.scene.add(this.playerCar.root);

    // Asynchronously load realistic Black Mahindra Scorpio GLB (/scorpio.glb).
    // Uses procedural Scorpio S11 fallback ONLY if /scorpio.glb fails to load.
    loadScorpioGLB('/scorpio.glb')
      .then((result) => {
        if (this.disposed) {
          result.group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry?.dispose();
              if (Array.isArray(obj.material)) {
                obj.material.forEach((m) => m.dispose());
              } else {
                obj.material?.dispose();
              }
            }
          });
          return;
        }
        this.glbModel = result.group;
        this.glbBrakeMats = result.brakeMaterials;
        this.glbWheels = result.wheels;
        this.glbWheelRadius = Math.max(0.25, result.wheelRadius);
        this.glbLoaded = true;
        this.glbModel.visible = this.camBlend > 0.32;
        this.playerCar.bodyGroup.add(this.glbModel);
        this.updateCamera(0.016, true);
      })
      .catch((err) => {
        console.warn('Could not load /scorpio.glb; using procedural Scorpio S11 fallback.', err);
      });

    // Speed-line streak group visible only above 150 km/h
    this.speedLinesGroup = this.buildSpeedLines();
    this.scene.add(this.speedLinesGroup);

    // Scrape sparks pool
    const sparkGeo = new THREE.BoxGeometry(0.06, 0.06, 0.24);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      sp.visible = false;
      this.scene.add(sp);
      this.sparks.push(sp);
      this.sparkVelocities.push(new THREE.Vector3());
    }

    // Apply initial lighting theme & seat layout
    this.applyTheme(this.settings.timeOfDay);
    this.playerCar.driverClusterGroup.position.x = this.driverX;
    this.playerCar.passengerTrimGroup.position.x = -this.driverX;

    // Seed initial highway traffic ahead & behind
    this.seedInitialTraffic();
    this.updateCamera(0.016, true);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // Start loop
    this.lastTime = performance.now();
    this.pushHudSnapshot();
    this.tick();
  }

  private buildSkyAndLights(): void {
    // Procedural gradient sky dome with glowing sun disc
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x26385e) },
        uMid: { value: new THREE.Color(0xb96a5d) },
        uHorizon: { value: new THREE.Color(0xf4b276) },
        uSunDir: { value: new THREE.Vector3(-0.26, 0.14, -0.95).normalize() },
        uSunColor: { value: new THREE.Color(0xffe1ad) },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 10.0) * 0.45;
          float disc = smoothstep(0.9965, 0.9988, sunDot) * 1.4;
          col += uSunColor * (halo + disc);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(440, 28, 18), this.skyMat);
    this.scene.add(skyDome);

    // Balanced 3-point outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x8fb4e0, 0x4b3f36, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd194, 2.3);
    this.sunLight.position.set(-45, 22, -160);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xa3c9ff, 1.35);
    this.rimLight.position.set(22, 18, 42);
    this.scene.add(this.rimLight);
  }

  private buildHighwayWorld(maxAniso: number): void {
    const asphalt = createAsphaltTextures(maxAniso);
    const grassTex = createGrassTexture(maxAniso);
    const barrierTex = createBarrierTexture(maxAniso);

    const roadMat = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      roughnessMap: asphalt.roughnessMap,
      roughness: 0.92,
      metalness: 0.06,
    });

    const grassMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0.0,
    });

    const barrierMat = new THREE.MeshStandardMaterial({
      map: barrierTex,
      roughness: 0.85,
      metalness: 0.05,
    });

    const guardrailMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3ae,
      roughness: 0.42,
      metalness: 0.78,
    });

    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.45,
      metalness: 0.72,
    });

    this.lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf0f8ff,
      emissive: 0xdbeafe,
      emissiveIntensity: 2.1,
      roughness: 0.18,
    });

    this.towerAccentMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    const towerFrameMat = new THREE.MeshStandardMaterial({
      color: 0x222933,
      roughness: 0.38,
      metalness: 0.72,
    });

    const palmTrunkMat = new THREE.MeshStandardMaterial({
      color: 0x6b5845,
      roughness: 0.94,
    });

    const palmFrondTex = createPalmFrondTexture(maxAniso);
    const palmFrondMat = new THREE.MeshStandardMaterial({
      map: palmFrondTex,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.85,
    });

    // 3 DLF Cyber City reflective glass curtain-wall materials
    for (let i = 0; i < 3; i++) {
      const bt = createBuildingTextures(i as 0 | 1 | 2, maxAniso);
      this.buildingMats.push(
        new THREE.MeshStandardMaterial({
          map: bt.map,
          emissive: 0xcbe4ff,
          emissiveMap: bt.emissiveMap,
          emissiveIntensity: 0.92,
          roughness: 0.14,
          metalness: 0.78,
          envMapIntensity: 1.4,
        })
      );
    }

    const gantrySignTextures = [
      createGantrySignTexture('GURUGRAM  ·  CYBER CITY', 'DLF PHASE 3  ·  NH-48  ·  100 KM/H', maxAniso),
      createGantrySignTexture('NH-48 EXPRESSWAY', 'GURUGRAM  ·  IGI AIRPORT 8 KM', maxAniso),
      createGantrySignTexture('CYBER HUB  ·  EXIT 1 KM', 'DLF PHASE 3  ·  KEEP LEFT FOR EXIT', maxAniso),
    ];

    const segLen = ROAD.SEGMENT_LENGTH;
    const roadGeo = new THREE.PlaneGeometry(ROAD.TOTAL_WIDTH, segLen);
    const groundGeo = new THREE.PlaneGeometry(320, segLen);
    const barrierGeo = new THREE.BoxGeometry(0.56, 0.98, segLen);
    const railGeo = new THREE.BoxGeometry(0.14, 0.24, segLen);
    const planterCurbGeo = new THREE.BoxGeometry(2.6, 0.18, segLen);

    for (let i = 0; i < ROAD.SEGMENT_COUNT; i++) {
      const segGroup = new THREE.Group();
      const segZ = 30 - i * segLen;
      segGroup.position.z = segZ;

      // Wide ground embankment extending into horizon haze
      const ground = new THREE.Mesh(groundGeo, grassMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.06;
      ground.receiveShadow = true;
      segGroup.add(ground);

      // Main 6-lane dark asphalt NH-48 road deck
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0;
      road.receiveShadow = true;
      segGroup.add(road);

      // Left & Right concrete dividers with black-yellow reflective chevrons, LED streetlights, palms & corporate towers
      for (const side of [-1, 1] as const) {
        const barrier = new THREE.Mesh(barrierGeo, barrierMat);
        barrier.position.set(side * (ROAD.BARRIER_X + 0.15), 0.48, 0);
        barrier.receiveShadow = true;
        barrier.castShadow = true;
        segGroup.add(barrier);

        const rail = new THREE.Mesh(railGeo, guardrailMat);
        rail.position.set(side * (ROAD.BARRIER_X + 0.62), 0.78, 0);
        segGroup.add(rail);

        // Boulevard concrete planter curb along outer highway edge
        const planter = new THREE.Mesh(planterCurbGeo, grassMat);
        planter.position.set(side * (ROAD.BARRIER_X + 3.2), 0.04, 0);
        planter.receiveShadow = true;
        segGroup.add(planter);

        // Two tall LED expressway streetlights per 60m segment per side
        for (const lz of [-15, 15]) {
          const lamp = buildStreetLamp(poleMat, this.lampGlowMat, side);
          lamp.position.set(side * (ROAD.BARRIER_X + 1.05), 0, lz);
          segGroup.add(lamp);
        }

        // Graceful palm trees lining the NH-48 boulevard outside the barriers
        for (const tz of [-22, -6, 12, 26]) {
          const treeScale = 0.88 + Math.random() * 0.38;
          const palm = buildTree(palmTrunkMat, palmFrondMat, treeScale);
          palm.position.set(
            side * (ROAD.BARRIER_X + 2.6 + Math.random() * 5.2),
            0,
            tz + (Math.random() - 0.5) * 3.5
          );
          segGroup.add(palm);
        }

        // DLF Cyber City glass-facade corporate towers behind the palm boulevard
        const buildingCount = 3;
        for (let b = 0; b < buildingCount; b++) {
          const bw = 13 + Math.random() * 9;
          const bd = 14 + Math.random() * 10;
          const bh = 26 + Math.random() * 52;
          const bMat = this.buildingMats[(i + b + (side === 1 ? 1 : 0)) % this.buildingMats.length];
          const tower = buildCorporateTower(bMat, towerFrameMat, this.towerAccentMat, bw, bd, bh);
          tower.position.set(
            side * (32 + b * 14 + Math.random() * 12),
            0,
            -20 + b * 20 + (Math.random() - 0.5) * 4
          );
          segGroup.add(tower);
        }
      }

      // Overhead green NH-48 highway gantry spanning all 6 lanes on every other segment
      if (i % 2 === 1) {
        const gantry = new THREE.Group();
        for (const side of [-1, 1] as const) {
          const gPole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8.8, 8), poleMat);
          gPole.position.set(side * (ROAD.BARRIER_X + 1.25), 4.4, 0);
          gantry.add(gPole);
        }
        const beamSpan = ROAD.BARRIER_X * 2 + 2.8;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(beamSpan, 0.52, 0.52), poleMat);
        beam.position.set(0, 8.2, 0);
        gantry.add(beam);

        const lowerTruss = new THREE.Mesh(new THREE.BoxGeometry(beamSpan, 0.22, 0.28), poleMat);
        lowerTruss.position.set(0, 7.15, 0);
        gantry.add(lowerTruss);

        const signTex = gantrySignTextures[(i >> 1) % gantrySignTextures.length];
        const sign = new THREE.Mesh(
          new THREE.PlaneGeometry(16.4, 3.85),
          new THREE.MeshStandardMaterial({
            map: signTex,
            roughness: 0.38,
            metalness: 0.12,
            emissive: 0x0c4a2e,
            emissiveIntensity: 0.32,
          })
        );
        sign.position.set(0, 7.58, 0.30);
        gantry.add(sign);
        segGroup.add(gantry);
      }

      this.scene.add(segGroup);
      this.segments.push({ group: segGroup, z: segZ });
    }
  }

  private buildSpeedLines(): THREE.Group {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff8e7,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const geo = new THREE.BoxGeometry(0.035, 0.035, 4.5);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(geo, mat);
      const side = i % 2 === 0 ? -1 : 1;
      m.position.set(side * (2.6 + Math.random() * 4.5), 0.8 + Math.random() * 2.8, -8 - Math.random() * 38);
      grp.add(m);
    }
    grp.userData.mat = mat;
    return grp;
  }

  private applyTheme(timeOfDay: TimeOfDay): void {
    const t = THEMES[timeOfDay];
    this.skyMat.uniforms.uTop.value.setHex(t.skyTop);
    this.skyMat.uniforms.uMid.value.setHex(t.skyMid);
    this.skyMat.uniforms.uHorizon.value.setHex(t.skyHorizon);
    this.skyMat.uniforms.uSunColor.value.setHex(t.sunColor);
    this.skyMat.uniforms.uSunDir.value
      .set(t.sunPos[0], t.sunPos[1], t.sunPos[2])
      .normalize();

    this.fog.color.setHex(t.fogColor);
    this.fog.density = t.fogDensity;

    this.sunLight.color.setHex(t.sunColor);
    this.sunLight.intensity = t.sunIntensity;
    this.sunLight.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);

    this.hemiLight.color.setHex(t.hemiSky);
    this.hemiLight.groundColor.setHex(t.hemiGround);
    this.hemiLight.intensity = t.hemiIntensity;

    this.rimLight.color.setHex(t.rimColor);
    this.rimLight.intensity = t.rimIntensity;

    this.lampGlowMat.emissiveIntensity = t.lampGlowIntensity;
    this.towerAccentMat.emissiveIntensity = timeOfDay === 'day' ? 0.12 : timeOfDay === 'night' ? 1.8 : 0.9;
    for (const bm of this.buildingMats) {
      bm.emissiveIntensity = t.buildingEmissiveIntensity;
    }

    const poolMat = this.playerCar.headlightPools.material as THREE.MeshBasicMaterial;
    poolMat.opacity = t.headlightPoolOpacity;

    this.renderer.toneMappingExposure = t.exposure;
  }

  // --- Traffic Management (Modern Indian Highway Mix) ---
  private pickTrafficType(): TrafficType {
    const r = Math.random();
    if (r < 0.34) return 'hatchback'; // White/Silver Swift / Baleno
    if (r < 0.60) return 'suv'; // White Fortuner / Innova
    if (r < 0.80) return 'sedan'; // Dzire compact sedan
    return 'truck'; // Colorful Indian Cargo Truck
  }

  private seedInitialTraffic(): void {
    this.clearTraffic();
    const initialSpawns: Array<[number, number, TrafficType]> = [
      [0, -54, 'truck'],
      [2, -46, 'suv'],
      [4, -68, 'hatchback'],
      [1, -92, 'sedan'],
      [5, -84, 'truck'],
      [3, -112, 'hatchback'],
      [0, -138, 'sedan'],
      [4, -152, 'suv'],
      [2, -172, 'hatchback'],
      [5, -190, 'truck'],
      [1, -206, 'suv'],
      [4, 24, 'hatchback'],
      [1, 36, 'suv'],
    ];
    for (const [lane, z, type] of initialSpawns) {
      this.spawnTrafficAt(lane, z, type);
    }
  }

  private clearTraffic(): void {
    for (const t of this.traffic) {
      this.scene.remove(t.rig.group);
    }
    this.traffic = [];
  }

  private spawnTrafficAt(lane: number, z: number, typeOverride?: TrafficType): void {
    let type: TrafficType;
    if (typeOverride) {
      type = typeOverride;
    } else if (lane === 0 || lane === 5) {
      type = Math.random() < 0.45 ? 'truck' : this.pickTrafficType();
    } else {
      const picked = this.pickTrafficType();
      type = picked === 'truck' && (lane === 2 || lane === 3) ? 'suv' : picked;
    }
    const plateTex =
      type === 'truck'
        ? this.trafficPlates.commercial
        : this.trafficPlates.private[Math.floor(Math.random() * this.trafficPlates.private.length)];
    const rig = buildTrafficCar(type, this.shadowTex, this.truckArt, plateTex);
    const x = ROAD.LANE_CENTERS[lane];
    // Realistic 6-lane NH-48 speed tiers: inner lanes fastest, outer lanes slower cargo traffic
    const laneSpeedMap = [68, 86, 108, 104, 84, 66];
    const baseLaneKmh = laneSpeedMap[lane] ?? 86;
    const typeMod = type === 'truck' ? -14 : type === 'suv' ? 5 : 0;
    const targetSpeedMs = (baseLaneKmh + typeMod + (Math.random() * 12 - 6)) / 3.6;

    rig.group.position.set(x, 0, z);
    this.scene.add(rig.group);
    this.traffic.push({
      rig,
      lane,
      x,
      z,
      speedMs: targetSpeedMs,
      targetSpeedMs,
      braking: false,
      nearMissAwarded: false,
    });
  }

  /** Ensures spawning ahead across 6 NH-48 lanes never forms an impassable wall */
  private trySpawnAhead(): void {
    const maxCars = Math.min(16, 10 + Math.floor(this.distanceM / 500));
    if (this.traffic.length >= maxCars) return;

    const spawnZ = -215 - Math.random() * 55;
    const lanes = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5);

    const blockedLanes = new Set<number>();
    for (const t of this.traffic) {
      if (Math.abs(t.z - spawnZ) < 34) {
        blockedLanes.add(t.lane);
      }
    }
    if (blockedLanes.size >= 4) return; // Always leave at least 2 open lanes!

    for (const lane of lanes) {
      let clear = true;
      for (const t of this.traffic) {
        if (t.lane === lane && Math.abs(t.z - spawnZ) < 28) {
          clear = false;
          break;
        }
      }
      if (clear) {
        this.spawnTrafficAt(lane, spawnZ);
        break;
      }
    }
  }

  private triggerScrapeSparks(side: -1 | 1): void {
    this.sparkLife = 0.25;
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      sp.visible = true;
      sp.position.set(
        this.playerX + side * 0.96,
        0.55 + Math.random() * 0.35,
        -0.5 + Math.random() * 2.2
      );
      this.sparkVelocities[i].set(
        -side * (2.5 + Math.random() * 4.5),
        1.8 + Math.random() * 3.5,
        8 + Math.random() * 14
      );
    }
  }

  // --- Public API for React UI ---
  public updateSettings(next: SimSettings): void {
    const prevTheme = this.settings.timeOfDay;
    this.settings = { ...next };
    this.sound.setMuted(next.muted);
    if (prevTheme !== next.timeOfDay) {
      this.applyTheme(next.timeOfDay);
    }
  }

  public startGame(): void {
    this.sound.unlock();
    this.resetState();
    this.phase = 'playing';
    this.pushHudSnapshot();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.setHorn(false);
      this.pushHudSnapshot();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.sound.unlock();
      this.phase = 'playing';
      this.lastTime = performance.now();
      this.pushHudSnapshot();
    }
  }

  public restartGame(): void {
    this.sound.unlock();
    this.resetState();
    this.phase = 'playing';
    this.pushHudSnapshot();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.pushHudSnapshot();
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'cockpit' ? 'chase' : 'cockpit';
    this.pushHudSnapshot();
  }

  public setTouchSteer(value: number | null): void {
    this.touchSteer = value === null ? null : Math.max(-1, Math.min(1, value));
  }

  public setTouchGas(active: boolean): void {
    if (active) this.sound.unlock();
    this.touchGas = active;
  }

  public setTouchBrake(active: boolean): void {
    if (active) this.sound.unlock();
    this.touchBrake = active;
  }

  public setHorn(active: boolean): void {
    if (active) this.sound.unlock();
    this.hornPressed = active;
    this.sound.setHorn(active || this.keyHorn);
  }

  public clearBestScore(): void {
    this.bestScore = 0;
    saveBestScore(0);
    this.pushHudSnapshot();
  }

  private resetState(): void {
    this.playerX = this.settings.seatSide === 'rhd' ? 1.725 : -1.725;
    this.chaseCamX = this.playerX;
    this.chaseCamVelX = 0;
    this.lateralVel = 0;
    this.speedMs = 18; // Rolling start ~65 km/h so driving feels instantly responsive!
    this.steeringInput = 0;
    this.steerAngleVis = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.shakeIntensity = 0;
    this.scrapeFlash = 0;
    this.distanceM = 0;
    this.score = 0;
    this.topSpeedKmh = 65;
    this.nearMisses = 0;
    this.lastNearMiss = null;
    this.crashReason = '';
    this.gear = 2;
    this.rpm = 0.35;
    this.touchSteer = null;
    this.touchGas = false;
    this.touchBrake = false;
    this.hornPressed = false;
    this.sound.setHorn(false);
    this.seedInitialTraffic();
  }

  // --- Event Handlers ---
  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }
    this.sound.unlock();
    this.keys.add(code);

    if (code === 'KeyC' && !e.repeat) {
      this.toggleCameraMode();
    } else if (code === 'KeyH') {
      this.keyHorn = true;
      this.sound.setHorn(true);
    } else if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.onToggleSettings();
      }
    } else if (code === 'Enter' && this.phase === 'title') {
      this.startGame();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyH') {
      this.keyHorn = false;
      this.sound.setHorn(this.hornPressed);
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextRestored = (): void => {
    this.renderer.setSize(
      Math.max(1, this.container.clientWidth),
      Math.max(1, this.container.clientHeight)
    );
  };

  // --- Main Simulation Loop ---
  private updatePhysics(dt: number): void {
    const isPlaying = this.phase === 'playing';
    const isTitle = this.phase === 'title';

    // Determine controls
    const keyGas =
      this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const keyBrake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.keys.has('Space');
    const keyLeft =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const keyRight =
      this.keys.has('KeyD') || this.keys.has('ArrowRight');

    const gas = isPlaying && (keyGas || this.touchGas);
    const brake = isPlaying && (keyBrake || this.touchBrake);

    let targetSteer = 0;
    if (isPlaying) {
      if (this.touchSteer !== null) {
        targetSteer = this.touchSteer;
      } else if (keyLeft && !keyRight) {
        targetSteer = -1;
      } else if (keyRight && !keyLeft) {
        targetSteer = 1;
      }
    } else if (isTitle) {
      // Gentle scenic autopilot lane centering on Title screen (lane 3 RHD / lane 2 LHD)
      const targetLaneX = this.settings.seatSide === 'rhd' ? 1.725 : -1.725;
      targetSteer = THREE.MathUtils.clamp((targetLaneX - this.playerX) * 0.25, -0.35, 0.35);
    }

    // Smooth steering response with sensitivity scaling
    const steerLambda = this.touchSteer !== null ? 16 : 9.5;
    this.steeringInput = THREE.MathUtils.damp(
      this.steeringInput,
      targetSteer,
      steerLambda,
      dt
    );
    this.steerAngleVis = THREE.MathUtils.damp(
      this.steerAngleVis,
      targetSteer,
      14,
      dt
    );

    // Heavy Scorpio S11 SUV Diesel Torque, Coasting Momentum & Strong Braking
    const maxSuvSpeedMs = 54.5; // ~196 km/h top speed
    if (isPlaying) {
      // Progressive low-end mHawk diesel torque pull that tapers smoothly near top speed
      const speedRatio = this.speedMs / maxSuvSpeedMs;
      const accelForce = gas ? 10.6 - speedRatio * 5.6 + (speedRatio < 0.35 ? 1.8 : 0) : 0;
      const brakeForce = brake ? -22.5 : 0;
      // Authentic heavy ~2,050 kg SUV coasting momentum + aerodynamic drag at high speed
      const drag = -0.00145 * this.speedMs * this.speedMs - 0.95 * (this.speedMs > 0 ? 1 : 0);
      const netAccel = accelForce + brakeForce + drag;

      this.speedMs = THREE.MathUtils.clamp(
        this.speedMs + netAccel * dt,
        0,
        maxSuvSpeedMs
      );
    } else if (isTitle) {
      this.speedMs = THREE.MathUtils.damp(this.speedMs, 24, 2.2, dt);
    } else if (this.phase === 'gameover') {
      this.speedMs = THREE.MathUtils.damp(this.speedMs, 0, 4.8, dt);
    }

    const speedKmh = this.speedMs * 3.6;

    // Diesel 6-speed Automatic Gear Ratios (D1–D6) with authentic RPM rise & drop
    const gearThresholds = [0, 28, 56, 88, 124, 160, 210];
    let g = 1;
    for (let i = 1; i <= 6; i++) {
      if (speedKmh >= gearThresholds[i - 1]) g = i;
    }
    this.gear = g;
    const gMin = gearThresholds[g - 1];
    const gMax = gearThresholds[g];
    const gearProgress = THREE.MathUtils.clamp((speedKmh - gMin) / (gMax - gMin), 0, 1);
    const targetRpm =
      speedKmh < 2
        ? 0.16
        : THREE.MathUtils.clamp(0.30 + gearProgress * 0.62 + (gas ? 0.08 : -0.05), 0.16, 0.98);
    this.rpm = THREE.MathUtils.damp(this.rpm, targetRpm, 7.5, dt);

    // Weighted SUV lateral steering inertia (slightly calmer, beefier turn-in)
    const speedSteerFactor = THREE.MathUtils.clamp(this.speedMs / 18, 0.2, 1.0);
    const maxLatSpeed = 9.8 * this.settings.steeringSensitivity;
    const desiredLatVel = isPlaying
      ? this.steeringInput * maxLatSpeed * speedSteerFactor
      : 0;
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, desiredLatVel, 6.8, dt);
    this.playerX += this.lateralVel * dt;

    // Guardrail / concrete divider scrape collision
    if (this.playerX < -ROAD.HALF_PLAYABLE || this.playerX > ROAD.HALF_PLAYABLE) {
      const side = this.playerX > 0 ? 1 : -1;
      this.playerX = side * ROAD.HALF_PLAYABLE;
      this.lateralVel *= -0.22;
      if (isPlaying && this.speedMs > 6) {
        this.speedMs = Math.max(4, this.speedMs - 14 * dt);
        this.scrapeFlash = 0.85;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
        this.triggerScrapeSparks(side);
        if (performance.now() - this.lastScrapeAudio > 180) {
          this.sound.playScrape();
          this.lastScrapeAudio = performance.now();
        }
      }
    }

    // Authentic Tall Body-on-Frame SUV Pitch & Roll Suspension!
    // Pitches back on hard acceleration (+0.036), nose-dives sharply on braking (-0.058), leans visibly into turns!
    const targetRoll = THREE.MathUtils.clamp(-this.lateralVel * 0.017, -0.105, 0.105);
    const targetPitch = gas
      ? 0.034
      : brake && this.speedMs > 2
      ? -0.058
      : 0;
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 5.8, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 6.5, dt);
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 7.0, dt);
    this.scrapeFlash = THREE.MathUtils.damp(this.scrapeFlash, 0, 6.0, dt);

    // Move highway world segments
    const dz = this.speedMs * dt;
    if (this.phase !== 'paused') {
      this.roadScroll += dz;
      this.wheelSpin -= dz / 0.35;

      const wrapFront = -(ROAD.SEGMENT_COUNT - 1) * ROAD.SEGMENT_LENGTH;
      for (const seg of this.segments) {
        seg.z += dz;
        if (seg.z > 65) {
          seg.z -= ROAD.SEGMENT_COUNT * ROAD.SEGMENT_LENGTH;
          // Ensure exact alignment
          if (seg.z < wrapFront - ROAD.SEGMENT_LENGTH) {
            seg.z = wrapFront;
          }
        }
        seg.group.position.z = seg.z;
      }
    }

    // Update score & distance
    if (isPlaying) {
      this.distanceM += dz;
      this.score += dz * (0.45 + (speedKmh / 140) * 0.75);
      if (speedKmh > this.topSpeedKmh) this.topSpeedKmh = speedKmh;
    }

    // Update traffic vehicles & collisions
    this.radarBlips.length = 0;
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];

      // Simple safe-following AI so traffic cars brake rather than overlap in same lane
      let aheadDist = 999;
      let aheadSpeed = t.targetSpeedMs;
      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const other = this.traffic[j];
        if (other.lane === t.lane && other.z < t.z) {
          const gap = t.z - other.z - (t.rig.halfLength + other.rig.halfLength);
          if (gap < aheadDist) {
            aheadDist = gap;
            aheadSpeed = other.speedMs;
          }
        }
      }

      if (aheadDist < 16) {
        t.speedMs = THREE.MathUtils.damp(t.speedMs, Math.max(8, aheadSpeed - 2), 4.5, dt);
        t.braking = true;
      } else {
        t.speedMs = THREE.MathUtils.damp(t.speedMs, t.targetSpeedMs, 1.8, dt);
        t.braking = false;
      }

      t.rig.brakeMat.emissiveIntensity = t.braking ? 2.6 : 0.95;

      // Move relative to player
      t.z += (this.speedMs - t.speedMs) * dt;
      t.rig.group.position.z = t.z;
      t.rig.group.position.x = t.x;

      // Spin traffic wheels
      const twDelta = (t.speedMs * dt) / 0.35;
      for (const w of t.rig.wheels) {
        w.rotation.x -= twDelta;
      }

      // Radar & mirror blip
      this.radarBlips.push({
        dx: t.x - this.playerX,
        dz: t.z,
        length: t.rig.length,
        type: t.rig.type,
        color: t.rig.colorHex,
        braking: t.braking,
      });

      // Collision & Near-Miss detection during gameplay
      if (isPlaying) {
        const dxAbs = Math.abs(t.x - this.playerX);
        const dzAbs = Math.abs(t.z);
        const hitX = dxAbs < t.rig.halfWidth + 0.84;
        const hitZ = dzAbs < t.rig.halfLength + 2.15;

        if (hitX && hitZ) {
          this.handleCrash(t);
          return;
        }

        // Near-miss bonus! Passing very closely alongside a vehicle at speed
        if (
          !t.nearMissAwarded &&
          t.z > 2.2 &&
          t.z < 10 &&
          dxAbs < t.rig.halfWidth + 2.05 &&
          speedKmh >= 75
        ) {
          t.nearMissAwarded = true;
          this.nearMisses += 1;
          const bonus = Math.round(100 + Math.min(200, (speedKmh - 75) * 1.4));
          this.score += bonus;
          this.nearMissSeq += 1;
          this.lastNearMiss = {
            id: this.nearMissSeq,
            bonus,
            speedKmh: Math.round(speedKmh),
          };
          this.sound.playNearMiss();
        }
      }

      // Recycle far cars behind or ahead
      if (t.z > 78 || t.z < -310) {
        this.scene.remove(t.rig.group);
        this.traffic.splice(i, 1);
      }
    }

    if (this.phase === 'playing' || this.phase === 'title') {
      this.trySpawnAhead();
    }

    // Update scrape spark particles
    if (this.sparkLife > 0) {
      this.sparkLife -= dt;
      for (let i = 0; i < this.sparks.length; i++) {
        const sp = this.sparks[i];
        const vel = this.sparkVelocities[i];
        vel.addScaledVector(this._sparkGravity, dt);
        sp.position.addScaledVector(vel, dt);
        if (this.sparkLife <= 0 || sp.position.y < 0.05) {
          sp.visible = false;
        }
      }
    }

    // Animate Player SUV suspension bounce (authentic tall-SUV subtle road oscillation at speed!)
    const speedFactor = Math.min(1, this.speedMs / 30);
    const roadBounce =
      (Math.sin(this.roadScroll * 0.58) * 0.018 +
        Math.sin(this.roadScroll * 1.45) * 0.008) *
      speedFactor;
    this.playerCar.root.position.set(this.playerX, 0, 0);
    this.playerCar.bodyGroup.position.y = roadBounce;
    this.playerCar.bodyGroup.rotation.z = this.bodyRoll;
    this.playerCar.bodyGroup.rotation.x = this.bodyPitch;

    // Subtle yaw slip toward turn direction
    this.playerCar.root.rotation.y = THREE.MathUtils.damp(
      this.playerCar.root.rotation.y,
      -this.lateralVel * 0.015,
      6.5,
      dt
    );

    // Sync 3D cockpit steering wheel & turning front alloy wheels!
    this.playerCar.steeringWheelGroup.rotation.z = -this.steerAngleVis * 1.9;
    for (const pivot of this.playerCar.frontPivots) {
      pivot.rotation.y = -this.steerAngleVis * 0.42;
    }
    for (const w of this.playerCar.wheels) {
      w.rotation.x = this.wheelSpin;
    }

    // Animate GLB wheel pivot groups around their own centered local X-axis & brake lens glow
    if (this.glbLoaded) {
      if (this.phase !== 'paused') {
        this.glbWheelSpin -= dz / this.glbWheelRadius;
      }
      for (const gw of this.glbWheels) {
        gw.rotation.x = this.glbWheelSpin;
      }
      const glbBrakeIntensity = brake ? 4.0 : 1.45;
      for (const gm of this.glbBrakeMats) {
        gm.emissiveIntensity = glbBrakeIntensity;
      }
    }

    // Iconic Vertical Tower Taillight Brake Glow (procedural fallback)
    this.playerCar.brakeLightMat.emissiveIntensity = brake ? 3.8 : 1.15;
    const brakePoolMat = this.playerCar.brakeGlowPlane.material as THREE.MeshBasicMaterial;
    brakePoolMat.opacity = THREE.MathUtils.damp(
      brakePoolMat.opacity,
      brake && this.cameraMode === 'chase' ? 0.38 : 0.0,
      14,
      dt
    );
    this.playerCar.cockpitBrakeGlow.opacity = THREE.MathUtils.damp(
      this.playerCar.cockpitBrakeGlow.opacity,
      brake ? 0.24 : 0.0,
      14,
      dt
    );

    // High-speed streak lines
    const lineMat = this.speedLinesGroup.userData.mat as THREE.MeshBasicMaterial;
    const targetLineOpacity =
      isPlaying && speedKmh > 145
        ? Math.min(0.32, ((speedKmh - 145) / 75) * 0.32)
        : 0;
    lineMat.opacity = THREE.MathUtils.damp(lineMat.opacity, targetLineOpacity, 6, dt);
    if (lineMat.opacity > 0.01) {
      for (const child of this.speedLinesGroup.children) {
        child.position.z += dz * 1.65;
        if (child.position.z > 6) {
          child.position.z = -46 - Math.random() * 14;
        }
      }
    }

    // Update audio synthesizer
    this.sound.update({
      active: isPlaying,
      speedKmh,
      rpm: this.rpm,
      gear: this.gear,
      throttle: gas,
      braking: brake,
      steerAbs: Math.abs(this.steeringInput),
      dt,
    });

    // Smooth RHD/LHD cockpit seat transition!
    const targetDriverX = this.settings.seatSide === 'rhd' ? 0.42 : -0.42;
    this.driverX = THREE.MathUtils.damp(this.driverX, targetDriverX, 7.5, dt);
    this.playerCar.driverClusterGroup.position.x = this.driverX;
    this.playerCar.passengerTrimGroup.position.x = -this.driverX;

    // Update live dashboard, infotainment, and mirrors at crisp capped cadence
    const now = performance.now();
    if (now - this.lastDashPush > 45) {
      this.lastDashPush = now;
      this.dashCanvas.update(
        speedKmh,
        this.rpm,
        this.gear,
        this.distanceM / 1000,
        brake,
        this.hornPressed || this.keyHorn
      );
      this.infoCanvas.update(
        this.playerX,
        speedKmh,
        this.radarBlips,
        this.distanceM / 1000
      );
    }
    if (now - this.lastMirrorPush > (this.isSoftwareGl ? 140 : 65)) {
      this.lastMirrorPush = now;
      this.rearMirrorCanvas.update(
        this.settings.timeOfDay,
        this.roadScroll,
        this.playerX,
        this.radarBlips
      );
      this.leftMirrorCanvas.update(
        this.settings.timeOfDay,
        this.roadScroll,
        this.playerX,
        this.radarBlips
      );
      this.rightMirrorCanvas.update(
        this.settings.timeOfDay,
        this.roadScroll,
        this.playerX,
        this.radarBlips
      );
    }
  }

  private handleCrash(entity: TrafficEntity): void {
    this.phase = 'gameover';
    this.shakeIntensity = 0.65;
    this.sound.setHorn(false);
    this.sound.playCrash();

    const names: Record<TrafficType, string> = {
      sedan: 'sedan',
      suv: 'SUV',
      hatchback: 'compact car',
      truck: 'delivery truck',
    };
    this.crashReason = `Collided with a ${names[entity.rig.type]} at ${Math.round(this.speedMs * 3.6)} km/h`;

    if (Math.floor(this.score) > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      saveBestScore(this.bestScore);
    }
    this.pushHudSnapshot();
  }

  private updateCamera(dt: number, instant = false): void {
    const targetBlend = this.cameraMode === 'chase' ? 1 : 0;
    this.camBlend = instant
      ? targetBlend
      : THREE.MathUtils.damp(this.camBlend, targetBlend, 6.2, dt);

    // Show GLB exterior (if loaded) or procedural Scorpio S11 shell in Chase View;
    // keep interior cockpit + raised black hood cleanly visible in Cockpit View without GLB clipping.
    const showChaseShell = this.camBlend > 0.32;
    if (this.glbModel && this.glbLoaded) {
      this.glbModel.visible = showChaseShell;
      this.playerCar.exteriorShellForChase.visible = false;
      this.playerCar.hoodGroup.visible = !showChaseShell;
    } else {
      this.playerCar.exteriorShellForChase.visible = showChaseShell;
      this.playerCar.hoodGroup.visible = true;
    }
    this.playerCar.cockpitGroup.visible = !showChaseShell;

    // Dynamic speed-based FOV widening (accelerates notably above 100 KM/H!)
    const speedKmh = this.speedMs * 3.6;
    const highSpeedNorm = THREE.MathUtils.clamp((speedKmh - 50) / 146, 0, 1);
    const fovBoost = highSpeedNorm * highSpeedNorm * 16 + (speedKmh > 100 ? ((speedKmh - 100) / 96) * 5 : 0);
    const baseFov = THREE.MathUtils.lerp(64, 57, this.camBlend);
    const targetFov = baseFov + Math.min(18, fovBoost);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = instant
        ? targetFov
        : THREE.MathUtils.damp(this.camera.fov, targetFov, 5.2, dt);
      this.camera.updateProjectionMatrix();
    }

    // Impact / scrape shake
    const sx = (Math.random() - 0.5) * this.shakeIntensity * 0.45;
    const sy = (Math.random() - 0.5) * this.shakeIntensity * 0.35;

    // Spring-follow lateral Chase camera (feels heavy SUV mass swinging across lanes!)
    if (instant) {
      this.chaseCamX = this.playerX;
      this.chaseCamVelX = 0;
    } else {
      const springK = 28;
      const damper = 7.8;
      const force = (this.playerX - this.chaseCamX) * springK - this.chaseCamVelX * damper;
      this.chaseCamVelX += force * dt;
      this.chaseCamX += this.chaseCamVelX * dt;
    }

    // Commanding High Scorpio S11 Cockpit Eye Position (towering over traffic!)
    const cockX = this.playerX + this.driverX + sx;
    const cockY = 1.54 + this.playerCar.bodyGroup.position.y * 0.65 + sy;
    const cockZ = 0.44;
    const cockLookX = this.playerX + this.driverX * 0.40 - this.lateralVel * 0.06;
    const cockLookY = 1.32 + this.bodyPitch * 2.5;
    const cockLookZ = -22;

    // Outside Chase Camera showcasing the tall boxy Scorpio S11 rear, tower LEDs & HR 26 DK 0011 plate!
    const chaseX = this.chaseCamX + sx;
    const chaseY = 2.74 + this.bodyPitch * -0.55 + sy;
    const chaseZ = 6.95 + highSpeedNorm * 0.65;
    const chaseLookX = this.playerX * 0.92;
    const chaseLookY = 1.24;
    const chaseLookZ = -16;

    this.camera.position.set(
      THREE.MathUtils.lerp(cockX, chaseX, this.camBlend),
      THREE.MathUtils.lerp(cockY, chaseY, this.camBlend),
      THREE.MathUtils.lerp(cockZ, chaseZ, this.camBlend)
    );
    this.camera.lookAt(
      THREE.MathUtils.lerp(cockLookX, chaseLookX, this.camBlend),
      THREE.MathUtils.lerp(cockLookY, chaseLookY, this.camBlend),
      THREE.MathUtils.lerp(cockLookZ, chaseLookZ, this.camBlend)
    );

    // Subtle cockpit/chase lean on quick heavy SUV turns
    this.camera.rotation.z += this.bodyRoll * THREE.MathUtils.lerp(0.62, 0.30, this.camBlend);
  }

  private pushHudSnapshot(): void {
    const keyGas = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const keyBrake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.keys.has('Space');
    this.onHudUpdate({
      speedKmh: Math.round(this.speedMs * 3.6),
      rpm: this.rpm,
      gear: this.gear,
      distanceKm: this.distanceM / 1000,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      topSpeedKmh: Math.round(this.topSpeedKmh),
      nearMisses: this.nearMisses,
      steeringAngle: this.steerAngleVis,
      gasPressed: this.phase === 'playing' && (keyGas || this.touchGas),
      brakePressed: this.phase === 'playing' && (keyBrake || this.touchBrake),
      cameraMode: this.cameraMode,
      phase: this.phase,
      crashReason: this.crashReason,
      lastNearMiss: this.lastNearMiss,
      scrapeFlash: this.scrapeFlash,
    });
  }

  private afterDraw(cb: () => void): void {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } catch {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase !== 'paused') {
      this.updatePhysics(dt);
    } else {
      // Even while paused, smoothly settle seat side change when toggled in Settings!
      const targetDriverX = this.settings.seatSide === 'rhd' ? 0.42 : -0.42;
      this.driverX = THREE.MathUtils.damp(this.driverX, targetDriverX, 8, dt);
      this.playerCar.driverClusterGroup.position.x = this.driverX;
      this.playerCar.passengerTrimGroup.position.x = -this.driverX;
      this.sound.update({
        active: false,
        speedKmh: 0,
        rpm: 0.14,
        gear: 1,
        throttle: false,
        braking: false,
        steerAbs: 0,
        dt,
      });
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);

    if (now - this.lastHudPush > 55) {
      this.lastHudPush = now;
      this.pushHudSnapshot();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.sound.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
