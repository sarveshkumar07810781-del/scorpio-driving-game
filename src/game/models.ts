import * as THREE from 'three';
import type { TrafficType } from './types';

export interface PlayerCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  cockpitGroup: THREE.Group;
  driverClusterGroup: THREE.Group;
  steeringWheelGroup: THREE.Group;
  passengerTrimGroup: THREE.Group;
  exteriorShellForChase: THREE.Group;
  hoodGroup: THREE.Group;
  brakeLightMat: THREE.MeshStandardMaterial;
  brakeGlowPlane: THREE.Mesh;
  cockpitBrakeGlow: THREE.MeshBasicMaterial;
  wheels: THREE.Group[];
  frontPivots: THREE.Group[];
  headlightPools: THREE.Mesh;
}

export interface TrafficCarRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  brakeMat: THREE.MeshStandardMaterial;
  type: TrafficType;
  halfWidth: number;
  halfLength: number;
  length: number;
  colorHex: string;
}

/** Gloss black multi-spoke Scorpio S11 SUV alloy wheel (radius ~0.41m) */
function createSuvAlloyWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  alloyMat: THREE.Material,
  chromeMat: THREE.Material,
  caliperMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();

  // Beefy SUV sidewall tire
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    tireMat
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  // Inner dark barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, width + 0.012, 20),
    alloyMat
  );
  barrel.rotation.z = Math.PI / 2;
  wheel.add(barrel);

  // Subtle rim lip ring (catches sunset/street reflections even on black alloys!)
  for (const s of [-1, 1]) {
    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.63, 0.014, 8, 22),
      chromeMat
    );
    lip.rotation.y = Math.PI / 2;
    lip.position.x = s * (width / 2 + 0.008);
    wheel.add(lip);
  }

  // 10 crisp black multi-spokes (5 crossed pairs for unmistakable S11 alloy look)
  const spokeGeo = new THREE.BoxGeometry(width + 0.022, radius * 1.18, radius * 0.09);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, alloyMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    wheel.add(spoke);
  }

  // Machined silver center hub cap + lug accents
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, width + 0.036, 12),
    chromeMat
  );
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  // Subtle red brake caliper peek inside barrel
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.55, 0.16, 0.12), caliperMat);
  caliper.position.set(0, 0.05, radius * 0.34);
  wheel.add(caliper);

  return wheel;
}

function createTrafficWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material
): THREE.Group {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 18),
    tireMat
  );
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.014, 14),
    rimMat
  );
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const spokeGeo = new THREE.BoxGeometry(width + 0.024, radius * 1.12, radius * 0.13);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheel.add(spoke);
  }
  return wheel;
}

/**
 * Builds the Hero Black Mahindra Scorpio S11 SUV (#090909 Jet Black metallic clearcoat):
 * - Tall, boxy, muscular SUV silhouette
 * - Rear: iconic vertical red LED tower taillights, roof spoiler, rear wiper, bumper step + reflectors, "HR 26 DK 0011" white Indian plate
 * - Side/Top: black roof rails, flared wheel arches, side footboards/steps, black multi-spoke alloys
 * - Front/Cockpit: 7-slot chrome grille, projector headlights + LED DRLs, raised muscular hood with center air scoop, commanding high SUV cockpit
 */
export function buildPlayerCar(params: {
  leatherTex: THREE.CanvasTexture;
  shadowTex: THREE.CanvasTexture;
  indianPlateTex: THREE.CanvasTexture;
  dashClusterTex: THREE.CanvasTexture;
  infotainmentTex: THREE.CanvasTexture;
  rearMirrorTex: THREE.CanvasTexture;
  leftMirrorTex: THREE.CanvasTexture;
  rightMirrorTex: THREE.CanvasTexture;
}): PlayerCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Wide grounded contact shadow under heavy SUV chassis
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.85, 5.55),
    new THREE.MeshBasicMaterial({
      map: params.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  root.add(shadowPlane);

  // === Scorpio S11 PBR Material Library ===
  const jetBlackPaint = new THREE.MeshPhysicalMaterial({
    color: 0x090909, // Signature Jet Black metallic
    metalness: 0.78,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.65, // Crisp sky & road highlights so black SUV sculpture pops!
  });

  const claddingMat = new THREE.MeshStandardMaterial({
    color: 0x17191d, // Satin matte charcoal for flared arches / bumper step / roof rails
    roughness: 0.68,
    metalness: 0.18,
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    map: params.leatherTex,
    roughness: 0.85,
    metalness: 0.05,
  });

  const pillarFabricMat = new THREE.MeshStandardMaterial({
    color: 0x1d2027,
    roughness: 0.94,
    metalness: 0.0,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.1,
    metalness: 0.98,
    envMapIntensity: 1.5,
  });

  const brushedSilverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.86,
  });

  const alloyBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x111317,
    metalness: 0.82,
    roughness: 0.22,
    clearcoat: 0.9,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x121417,
    roughness: 0.92,
    metalness: 0.04,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.4,
    metalness: 0.5,
  });

  const tintedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x05080d, // Deep black privacy tinted SUV glass
    roughness: 0.06,
    metalness: 0.85,
    clearcoat: 1.0,
    envMapIntensity: 1.35,
  });

  const windshieldInsideGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x99ccff,
    transparent: true,
    opacity: 0.09,
    roughness: 0.05,
    depthWrite: false,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5d6,
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.4,
  });

  // Iconic bright red LED tower taillight material
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1f1f,
    emissiveIntensity: 1.25,
    roughness: 0.16,
  });

  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0x991b1b,
    emissiveIntensity: 0.5,
    roughness: 0.25,
  });

  // =========================================================================
  // 1. RAISED MUSCULAR BLACK HOOD WITH CENTER AIR SCOOP (Visible in BOTH views!)
  // =========================================================================
  const hoodGroup = new THREE.Group();
  bodyGroup.add(hoodGroup);

  // Tall flat muscular Scorpio hood slab
  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.13, 1.48), jetBlackPaint);
  hoodMain.position.set(0, 1.15, -1.52);
  hoodMain.rotation.x = 0.06;
  hoodMain.castShadow = true;
  hoodMain.receiveShadow = true;
  hoodGroup.add(hoodMain);

  // Side hood shoulder bulges & tall boxy front fenders
  for (const s of [-1, 1]) {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 1.50), jetBlackPaint);
    fender.position.set(s * 0.88, 1.05, -1.52);
    fender.rotation.x = 0.04;
    fender.castShadow = true;
    hoodGroup.add(fender);

    // Subtle crisp crease catching golden sunset light on hood edges
    const hoodCrease = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 1.38), jetBlackPaint);
    hoodCrease.position.set(s * 0.62, 1.22, -1.50);
    hoodCrease.rotation.x = 0.06;
    hoodGroup.add(hoodCrease);
  }

  // ICONIC SCORPIO S11 RAISED CENTER AIR SCOOP (prominently visible from driver's seat!)
  const scoopBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.085, 0.64), jetBlackPaint);
  scoopBase.position.set(0, 1.24, -1.50);
  scoopBase.rotation.x = 0.08;
  scoopBase.castShadow = true;
  hoodGroup.add(scoopBase);

  const scoopCrown = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.56), jetBlackPaint);
  scoopCrown.position.set(0, 1.28, -1.48);
  scoopCrown.rotation.x = 0.05;
  hoodGroup.add(scoopCrown);

  // Dark honeycomb air-intake mouth facing forward + thin silver bezel accent
  const scoopMouth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.062, 0.04), claddingMat);
  scoopMouth.position.set(0, 1.245, -1.81);
  hoodGroup.add(scoopMouth);

  const scoopLip = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.014, 0.03), brushedSilverMat);
  scoopLip.position.set(0, 1.218, -1.825);
  hoodGroup.add(scoopLip);

  // Windshield cowl + twin wiper blades
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.09, 0.24), claddingMat);
  cowl.position.set(0, 1.21, -0.78);
  hoodGroup.add(cowl);

  for (const wx of [-0.36, 0.26]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.02, 0.025), claddingMat);
    wiper.position.set(wx, 1.26, -0.75);
    wiper.rotation.y = 0.07;
    hoodGroup.add(wiper);
  }

  // =========================================================================
  // 2. COMMANDING HIGH SUV INTERIOR COCKPIT (Black Scorpio S11 Cabin)
  // =========================================================================
  const cockpitGroup = new THREE.Group();
  bodyGroup.add(cockpitGroup);

  // High SUV black dashboard base
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.42, 0.58), leatherMat);
  dashBase.position.set(0, 1.11, -0.60);
  cockpitGroup.add(dashBase);

  // Flat muscular upper dashboard cowl
  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.09, 0.48), leatherMat);
  dashUpper.position.set(0, 1.325, -0.65);
  dashUpper.rotation.x = 0.11;
  cockpitGroup.add(dashUpper);

  // Brushed silver horizontal dashboard accent strip
  const dashStrip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.024, 0.035), brushedSilverMat);
  dashStrip.position.set(0, 1.21, -0.305);
  cockpitGroup.add(dashStrip);

  // Red brake reflection strip near base of windshield
  const cockpitBrakeGlow = new THREE.MeshBasicMaterial({
    color: 0xff2b2b,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const brakeReflectBar = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.08), cockpitBrakeGlow);
  brakeReflectBar.position.set(0, 1.36, -0.78);
  brakeReflectBar.rotation.x = -Math.PI * 0.42;
  cockpitGroup.add(brakeReflectBar);

  // Scorpio vertical silver center-stack framing strips
  for (const s of [-0.19, 0.19]) {
    const stackTrim = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.34, 0.045), brushedSilverMat);
    stackTrim.position.set(s, 1.28, -0.37);
    cockpitGroup.add(stackTrim);
  }

  // Rectangular AC vents with chrome surrounds
  const createVent = (vx: number, vy: number, vz: number, vw = 0.18) => {
    const vent = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.BoxGeometry(vw, 0.082, 0.04), claddingMat);
    vent.add(housing);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(vw + 0.016, 0.094, 0.025), brushedSilverMat);
    frame.position.z = -0.008;
    vent.add(frame);
    for (const ly of [-0.02, 0, 0.02]) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(vw - 0.02, 0.008, 0.046), chromeMat);
      louver.position.y = ly;
      vent.add(louver);
    }
    vent.position.set(vx, vy, vz);
    return vent;
  };
  cockpitGroup.add(createVent(-0.74, 1.22, -0.305, 0.18));
  cockpitGroup.add(createVent(-0.10, 1.24, -0.31, 0.13));
  cockpitGroup.add(createVent(0.10, 1.24, -0.31, 0.13));
  cockpitGroup.add(createVent(0.74, 1.22, -0.305, 0.18));

  // Center Infotainment Touchscreen (live Scorpio radar)
  const infoBezel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.024), claddingMat);
  infoBezel.position.set(0, 1.385, -0.39);
  infoBezel.rotation.x = -0.10;
  cockpitGroup.add(infoBezel);

  const infoScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.295, 0.168),
    new THREE.MeshBasicMaterial({ map: params.infotainmentTex })
  );
  infoScreen.position.set(0, 1.385, -0.376);
  infoScreen.rotation.x = -0.10;
  cockpitGroup.add(infoScreen);

  // Tall SUV Center Console + Gear Lever
  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.34, 0.80), leatherMat);
  consoleBase.position.set(0, 0.90, -0.05);
  cockpitGroup.add(consoleBase);

  const shifterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.24), brushedSilverMat);
  shifterPlate.position.set(0, 1.075, -0.14);
  cockpitGroup.add(shifterPlate);

  const shifterStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.14, 10), chromeMat);
  shifterStalk.position.set(0, 1.14, -0.14);
  shifterStalk.rotation.x = 0.08;
  cockpitGroup.add(shifterStalk);

  const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.05, 0.065), leatherMat);
  shifterKnob.position.set(0, 1.21, -0.13);
  cockpitGroup.add(shifterKnob);

  // High SUV Door Cards
  for (const s of [-1, 1]) {
    const doorCard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 1.28), leatherMat);
    doorCard.position.set(s * 0.90, 1.06, -0.04);
    cockpitGroup.add(doorCard);

    const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.92), brushedSilverMat);
    doorTrim.position.set(s * 0.84, 1.18, -0.08);
    cockpitGroup.add(doorTrim);
  }

  // Upright Scorpio Windshield A-Pillars (left & right black pillars)
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.92, 0.11), pillarFabricMat);
    pillar.position.set(s * 0.84, 1.62, -0.49);
    pillar.rotation.x = 0.56; // upright boxy Scorpio windshield angle!
    pillar.rotation.z = s * 0.11;
    cockpitGroup.add(pillar);
  }

  // High SUV Roof Header & Sun Visors
  const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.10, 0.26), pillarFabricMat);
  roofHeader.position.set(0, 1.94, -0.14);
  cockpitGroup.add(roofHeader);

  for (const s of [-1, 1]) {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.028, 0.14), pillarFabricMat);
    visor.position.set(s * 0.38, 1.88, -0.18);
    visor.rotation.x = 0.20;
    cockpitGroup.add(visor);
  }

  // Subtle windshield sheen
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.70, 0.82), windshieldInsideGlassMat);
  windshield.position.set(0, 1.62, -0.52);
  windshield.rotation.x = -0.98;
  windshield.renderOrder = 2;
  cockpitGroup.add(windshield);

  // Rear-View Mirror on top windshield header
  const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.12, 8), claddingMat);
  mirrorStalk.position.set(0, 1.86, -0.22);
  mirrorStalk.rotation.x = 0.28;
  cockpitGroup.add(mirrorStalk);

  const rearMirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.092, 0.038), claddingMat);
  rearMirrorHousing.position.set(0, 1.80, -0.24);
  cockpitGroup.add(rearMirrorHousing);

  const rearMirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.315, 0.072),
    new THREE.MeshBasicMaterial({ map: params.rearMirrorTex })
  );
  rearMirrorGlass.position.set(0, 1.80, -0.22);
  cockpitGroup.add(rearMirrorGlass);

  // Boxy Jet Black Side Mirrors (clearly peeking outside A-pillars!)
  for (const side of ['left', 'right'] as const) {
    const s = side === 'left' ? -1 : 1;
    const mirrorGrp = new THREE.Group();
    mirrorGrp.position.set(s * 0.99, 1.40, -0.78);

    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.07), claddingMat);
    stalk.position.set(-s * 0.08, -0.02, 0.02);
    mirrorGrp.add(stalk);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.11), jetBlackPaint);
    mirrorGrp.add(cap);

    const signal = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.016, 0.018),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    signal.position.set(s * 0.01, 0.01, -0.052);
    mirrorGrp.add(signal);

    const mGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.21, 0.12),
      new THREE.MeshBasicMaterial({
        map: side === 'left' ? params.leftMirrorTex : params.rightMirrorTex,
      })
    );
    mGlass.position.set(0, 0, 0.056);
    mGlass.rotation.y = -s * 0.14;
    mirrorGrp.add(mGlass);

    cockpitGroup.add(mirrorGrp);
  }

  // Movable Driver Assembly (smoothly slides between RHD +0.42 and LHD -0.42!)
  const driverClusterGroup = new THREE.Group();
  driverClusterGroup.position.set(0.42, 0, 0);
  cockpitGroup.add(driverClusterGroup);

  const binnacleHood = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.044, 0.24), leatherMat);
  binnacleHood.position.set(0, 1.49, -0.46);
  driverClusterGroup.add(binnacleHood);

  for (const s of [-0.21, 0.21]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.17, 0.22), leatherMat);
    wall.position.set(s, 1.40, -0.46);
    driverClusterGroup.add(wall);
  }

  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.39, 0.165),
    new THREE.MeshBasicMaterial({ map: params.dashClusterTex })
  );
  clusterScreen.position.set(0, 1.395, -0.42);
  clusterScreen.rotation.x = -0.06;
  driverClusterGroup.add(clusterScreen);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.28, 12), claddingMat);
  column.rotation.x = Math.PI / 2 - 0.18;
  column.position.set(0, 1.27, -0.29);
  driverClusterGroup.add(column);

  for (const s of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.14, 8), claddingMat);
    stalk.rotation.z = Math.PI / 2;
    stalk.position.set(s * 0.115, 1.28, -0.25);
    driverClusterGroup.add(stalk);
  }

  // Rotating 3D Scorpio Leather Steering Wheel
  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(0, 1.305, -0.14);
  steeringWheelGroup.rotation.x = -0.24;
  driverClusterGroup.add(steeringWheelGroup);

  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.174, 0.023, 16, 40),
    leatherMat
  );
  steeringWheelGroup.add(wheelRim);

  // Subtle red 12 o'clock centering stripe
  const topMarker = new THREE.Mesh(
    new THREE.TorusGeometry(0.174, 0.0245, 12, 8, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 })
  );
  topMarker.rotation.z = Math.PI / 2 - 0.08;
  steeringWheelGroup.add(topMarker);

  // Chunky Scorpio airbag hub boss
  const boss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.076, 0.05, 20),
    leatherMat
  );
  boss.rotation.x = Math.PI / 2;
  boss.position.z = -0.005;
  steeringWheelGroup.add(boss);

  const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 8, 20), chromeMat);
  emblem.position.z = 0.024;
  steeringWheelGroup.add(emblem);

  // Silver accented spokes
  const leftSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.038, 0.026), brushedSilverMat);
  leftSpoke.position.set(-0.105, -0.005, -0.004);
  steeringWheelGroup.add(leftSpoke);

  const rightSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.038, 0.026), brushedSilverMat);
  rightSpoke.position.set(0.105, -0.005, -0.004);
  steeringWheelGroup.add(rightSpoke);

  const bottomSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.118, 0.026), brushedSilverMat);
  bottomSpoke.position.set(0, -0.105, -0.004);
  steeringWheelGroup.add(bottomSpoke);

  // Passenger grab bar / trim plaque
  const passengerTrimGroup = new THREE.Group();
  passengerTrimGroup.position.set(-0.42, 1.27, -0.305);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.042, 0.025), brushedSilverMat);
  passengerTrimGroup.add(plaque);
  cockpitGroup.add(passengerTrimGroup);

  // =========================================================================
  // 3. EXTERIOR BLACK MAHINDRA SCORPIO S11 SUV SHELL (Chase View Hero!)
  // =========================================================================
  const exteriorShellForChase = new THREE.Group();
  exteriorShellForChase.visible = false;
  bodyGroup.add(exteriorShellForChase);

  // High muscular lower SUV body (tall boxy slabs)
  const lowerChassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.78, 4.44), jetBlackPaint);
  lowerChassis.position.set(0, 0.78, 0.0);
  lowerChassis.castShadow = true;
  lowerChassis.receiveShadow = true;
  exteriorShellForChase.add(lowerChassis);

  // Tall boxy upper greenhouse (Scorpio S11 upright pillar stance!)
  const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.74, 2.98), jetBlackPaint);
  upperCabin.position.set(0, 1.54, 0.68);
  upperCabin.castShadow = true;
  upperCabin.receiveShadow = true;
  exteriorShellForChase.add(upperCabin);

  // Dark privacy-tinted side window band around entire tall cabin
  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(1.825, 0.54, 2.52), tintedGlassMat);
  sideGlassL.position.set(0, 1.56, 0.66);
  exteriorShellForChase.add(sideGlassL);

  // Crisp glossy black B, C & D-pillar dividers framing windows
  for (const pz of [-0.12, 0.86]) {
    const pillarBand = new THREE.Mesh(new THREE.BoxGeometry(1.835, 0.56, 0.14), jetBlackPaint);
    pillarBand.position.set(0, 1.56, pz);
    exteriorShellForChase.add(pillarBand);
  }

  // Sloped front windshield glass pane (visible from exterior front/sides)
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.78), tintedGlassMat);
  frontGlass.position.set(0, 1.56, -0.78);
  frontGlass.rotation.x = -0.54;
  exteriorShellForChase.add(frontGlass);

  // Flat tall SUV Roof Slab + Black Roof Rails on stanchions!
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.09, 2.96), jetBlackPaint);
  roofCap.position.set(0, 1.94, 0.68);
  roofCap.castShadow = true;
  exteriorShellForChase.add(roofCap);

  for (const s of [-0.74, 0.74]) {
    // Raised longitudinal roof rail bar
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 2.48), claddingMat);
    rail.position.set(s, 2.04, 0.66);
    rail.castShadow = true;
    exteriorShellForChase.add(rail);

    // 3 mounting stanchions per roof rail
    for (const rz of [-0.46, 0.66, 1.78]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.14), claddingMat);
      foot.position.set(s, 1.995, rz);
      exteriorShellForChase.add(foot);
    }
  }

  // --- Side Muscular Flared Wheel Arches & Footboards / Steps ---
  for (const s of [-1, 1]) {
    // Cladding flares over front and rear wheel wells
    for (const wz of [-1.42, 1.38]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 1.04), claddingMat);
      flare.position.set(s * 0.99, 0.58, wz);
      exteriorShellForChase.add(flare);

      const archLip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 1.08), jetBlackPaint);
      archLip.position.set(s * 1.00, 0.87, wz);
      exteriorShellForChase.add(archLip);
    }

    // Thick lower cladding side body molding strip
    const sideClad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 1.88), claddingMat);
    sideClad.position.set(s * 0.99, 0.50, -0.02);
    exteriorShellForChase.add(sideClad);

    // ICONIC SIDE FOOTBOARDS / RUNNING STEPS (between front & rear arches)
    const stepBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 1.92), claddingMat);
    stepBoard.position.set(s * 1.06, 0.28, -0.02);
    stepBoard.castShadow = true;
    exteriorShellForChase.add(stepBoard);

    const stepPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.72), brushedSilverMat);
    stepPad.position.set(s * 1.07, 0.315, -0.02);
    exteriorShellForChase.add(stepPad);

    // Chrome door handles
    for (const hz of [-0.02, 0.92]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.18), chromeMat);
      handle.position.set(s * 0.99, 1.12, hz);
      exteriorShellForChase.add(handle);
    }

    // Exterior boxy side mirrors (visible in Chase View!)
    const extMirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.11), jetBlackPaint);
    extMirror.position.set(s * 1.08, 1.38, -0.68);
    exteriorShellForChase.add(extMirror);
    const extSig = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.016, 0.018),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    extSig.position.set(s * 1.09, 1.39, -0.735);
    exteriorShellForChase.add(extSig);
  }

  // --- FRONT FACE: 7-Slot Vertical Chrome Grille + Projector Headlights + DRLs ---
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.44, 0.34), claddingMat);
  frontBumper.position.set(0, 0.50, -2.26);
  exteriorShellForChase.add(frontBumper);

  const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.08), brushedSilverMat);
  frontSkid.position.set(0, 0.36, -2.42);
  exteriorShellForChase.add(frontSkid);

  const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.34, 0.08), claddingMat);
  grilleFrame.position.set(0, 0.94, -2.24);
  exteriorShellForChase.add(grilleFrame);

  // 7 iconic vertical chrome slats!
  for (let i = 0; i < 7; i++) {
    const sx = -0.45 + i * 0.15;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.30, 0.05), chromeMat);
    slat.position.set(sx, 0.94, -2.28);
    exteriorShellForChase.add(slat);
  }

  for (const s of [-1, 1]) {
    // Dual projector headlight housings
    const hlBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.10), claddingMat);
    hlBox.position.set(s * 0.76, 0.94, -2.22);
    exteriorShellForChase.add(hlBox);

    const projector = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.04, 14), headlightMat);
    projector.rotation.x = Math.PI / 2;
    projector.position.set(s * 0.72, 0.95, -2.275);
    exteriorShellForChase.add(projector);

    // Crisp LED DRL eyebrow strip
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.028, 0.03), drlMat);
    drl.position.set(s * 0.76, 1.03, -2.275);
    exteriorShellForChase.add(drl);

    // Lower fog lamps
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), headlightMat);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(s * 0.78, 0.50, -2.43);
    exteriorShellForChase.add(fog);
  }

  // Front White Indian Number Plate ("HR 26 DK 0011")
  const frontPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.14),
    new THREE.MeshBasicMaterial({ map: params.indianPlateTex })
  );
  frontPlate.position.set(0, 0.56, -2.435);
  frontPlate.rotation.y = Math.PI;
  exteriorShellForChase.add(frontPlate);

  // --- REAR FACE (Chase Camera HERO!): Tower LED Taillights, Spoiler, Wiper, Bumper Step, HR 26 DK 0011 ---
  // Rear dark tinted glass window recessed inside flat boxy tailgate
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), tintedGlassMat);
  rearGlass.position.set(0, 1.54, 2.18);
  exteriorShellForChase.add(rearGlass);

  // Rear Windshield Wiper mounted on lower glass center
  const rearWiperPivot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), claddingMat);
  rearWiperPivot.position.set(0, 1.29, 2.195);
  exteriorShellForChase.add(rearWiperPivot);
  const rearWiperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.024, 0.022), claddingMat);
  rearWiperBlade.position.set(0.18, 1.37, 2.20);
  rearWiperBlade.rotation.z = 0.34;
  exteriorShellForChase.add(rearWiperBlade);

  // Black Roof Spoiler extending cleanly from top rear roof edge!
  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.075, 0.34), jetBlackPaint);
  spoilerWing.position.set(0, 1.94, 2.24);
  spoilerWing.rotation.x = 0.12;
  spoilerWing.castShadow = true;
  exteriorShellForChase.add(spoilerWing);

  // High-mount LED center brake light tucked under spoiler
  const centerBrake = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.032, 0.04), brakeLightMat);
  centerBrake.position.set(0, 1.90, 2.38);
  exteriorShellForChase.add(centerBrake);

  // ICONIC SCORPIO S11 VERTICAL RED LED TOWER TAILLIGHTS on both rear pillars!
  for (const s of [-1, 1]) {
    // Tall dark housing wrapping D-pillar edge
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.88, 0.14), claddingMat);
    towerBase.position.set(s * 0.84, 1.40, 2.16);
    exteriorShellForChase.add(towerBase);

    // Subtle chrome vertical inner accent outline
    const towerChrome = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.90, 0.06), chromeMat);
    towerChrome.position.set(s * 0.84, 1.40, 2.12);
    exteriorShellForChase.add(towerChrome);

    // Glowing vertical twin red LED tower bars
    const ledOuter = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.78, 0.05), brakeLightMat);
    ledOuter.position.set(s * 0.89, 1.40, 2.22);
    exteriorShellForChase.add(ledOuter);

    const ledInner = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.66, 0.05), brakeLightMat);
    ledInner.position.set(s * 0.79, 1.40, 2.22);
    exteriorShellForChase.add(ledInner);

    // Clear reverse indicator lens inside lower tower
    const reverseLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.11, 0.052),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    reverseLens.position.set(s * 0.79, 1.07, 2.222);
    exteriorShellForChase.add(reverseLens);

    // Bottom horizontal LED wing tie-in
    const ledFoot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.05), brakeLightMat);
    ledFoot.position.set(s * 0.84, 1.00, 2.22);
    exteriorShellForChase.add(ledFoot);
  }

  // Gloss black center tailgate panel with chrome horizontal garnish bar
  const tailgateChrome = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.065, 0.045), chromeMat);
  tailgateChrome.position.set(0, 1.12, 2.23);
  exteriorShellForChase.add(tailgateChrome);

  // Subtle red 'S11' accent badge on right side of tailgate
  const s11Badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.045, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  s11Badge.position.set(0.46, 0.94, 2.235);
  exteriorShellForChase.add(s11Badge);

  // White Indian HSRP License Plate: "HR 26 DK 0011" (prominent & razor sharp!)
  const plateFrame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.19, 0.04), claddingMat);
  plateFrame.position.set(0, 0.90, 2.225);
  exteriorShellForChase.add(plateFrame);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.155),
    new THREE.MeshBasicMaterial({ map: params.indianPlateTex })
  );
  rearPlate.position.set(0, 0.90, 2.248);
  exteriorShellForChase.add(rearPlate);

  // Muscular Rear Bumper Step with Red Reflectors & Silver Skid Accent
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, 0.34), jetBlackPaint);
  rearBumper.position.set(0, 0.50, 2.22);
  rearBumper.castShadow = true;
  exteriorShellForChase.add(rearBumper);

  // Extended rear footboard step pad on top of bumper
  const rearStep = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.06, 0.24), claddingMat);
  rearStep.position.set(0, 0.675, 2.34);
  exteriorShellForChase.add(rearStep);

  const rearStepGrip = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.02, 0.16), brushedSilverMat);
  rearStepGrip.position.set(0, 0.708, 2.36);
  exteriorShellForChase.add(rearStepGrip);

  // Dual red rear bumper reflectors
  for (const s of [-0.78, 0.78]) {
    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.03), reflectorMat);
    refl.position.set(s, 0.48, 2.395);
    exteriorShellForChase.add(refl);
  }

  // Twin subtle chrome exhaust tip on right rear
  const exhaustTip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), chromeMat);
  exhaustTip.rotation.x = Math.PI / 2;
  exhaustTip.position.set(0.62, 0.30, 2.34);
  exteriorShellForChase.add(exhaustTip);

  // --- 4 Large Black Multi-Spoke SUV Alloy Wheels (seated flush at y=0, radius=0.41m) ---
  const wheels: THREE.Group[] = [];
  const frontPivots: THREE.Group[] = [];
  const wheelCoords: Array<[number, number, boolean]> = [
    [-0.95, -1.42, true],
    [0.95, -1.42, true],
    [-0.95, 1.38, false],
    [0.95, 1.38, false],
  ];
  for (const [wx, wz, isFront] of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.41, wz);
    const w = createSuvAlloyWheel(0.41, 0.29, tireMat, alloyBlackMat, chromeMat, caliperMat);
    pivot.add(w);
    exteriorShellForChase.add(pivot);
    wheels.push(w);
    if (isFront) frontPivots.push(pivot);
  }

  // Red brake ground reflection behind rear bumper (visible in Chase View when braking)
  const brakeGlowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 4.0),
    new THREE.MeshBasicMaterial({
      color: 0xff1a1a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  brakeGlowPlane.rotation.x = -Math.PI / 2;
  brakeGlowPlane.position.set(0, 0.04, 3.85);
  root.add(brakeGlowPlane);

  // Wide bright SUV headlight beam pool on road ahead
  const headlightPools = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 26),
    new THREE.MeshBasicMaterial({
      map: params.shadowTex,
      color: 0xfff5d6,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  headlightPools.rotation.x = -Math.PI / 2;
  headlightPools.position.set(0, 0.04, -15.5);
  root.add(headlightPools);

  return {
    root,
    bodyGroup,
    cockpitGroup,
    driverClusterGroup,
    steeringWheelGroup,
    passengerTrimGroup,
    exteriorShellForChase,
    hoodGroup,
    brakeLightMat,
    brakeGlowPlane,
    cockpitBrakeGlow,
    wheels,
    frontPivots,
    headlightPools,
  };
}

/** Authentic Indian highway color palettes per vehicle style */
const INDIAN_COLORS: Record<Exclude<TrafficType, 'truck'>, string[]> = {
  // White / Silver Swift & Baleno hatchbacks (+ Nexa Blue / Magma Grey)
  hatchback: ['#f1f5f9', '#cbd5e1', '#e2e8f0', '#94a3b8', '#1d4ed8', '#dc2626'],
  // White Fortuner / Innova full-size SUVs (+ Silver / Bronze)
  suv: ['#f8fafc', '#e2e8f0', '#f1f5f9', '#b8b0a2', '#94a3b8'],
  // Dzire compact sedans
  sedan: ['#f1f5f9', '#cbd5e1', '#64748b', '#e2e8f0', '#8b5e34'],
};

const TRUCK_CAB_COLORS = ['#ea580c', '#0f766e', '#1d4ed8', '#d97706'];

/**
 * Realistic modern Indian Road Traffic Vehicles:
 * - hatchback (Swift / Baleno style)
 * - suv (Fortuner / Innova style)
 * - sedan (Dzire style)
 * - truck (Colorful Indian Highway Cargo Truck with HORN OK PLEASE, reflective strips & cab!)
 */
export function buildTrafficCar(
  type: TrafficType,
  shadowTex: THREE.CanvasTexture,
  truckArt?: { side: THREE.CanvasTexture[]; rear: THREE.CanvasTexture[] },
  plateTex?: THREE.CanvasTexture
): TrafficCarRig {
  const group = new THREE.Group();
  const wheels: THREE.Group[] = [];

  const colorHex =
    type === 'truck'
      ? TRUCK_CAB_COLORS[Math.floor(Math.random() * TRUCK_CAB_COLORS.length)]
      : INDIAN_COLORS[type][Math.floor(Math.random() * INDIAN_COLORS[type].length)];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    metalness: type === 'truck' ? 0.35 : 0.62,
    roughness: type === 'truck' ? 0.42 : 0.22,
    clearcoat: type === 'truck' ? 0.35 : 0.95,
    clearcoatRoughness: 0.12,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0e1826,
    roughness: 0.08,
    metalness: 0.86,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.82,
    metalness: 0.1,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.92,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141619,
    roughness: 0.9,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.85,
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffebb0,
    emissiveIntensity: 2.0,
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xef4444,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  let width = 1.82;
  let length = 3.95;
  let wheelRadius = 0.32;

  if (type === 'hatchback') {
    // Swift / Baleno style compact sporty hatchback
    width = 1.76;
    length = 3.84;
    wheelRadius = 0.31;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.56, length), bodyMat);
    lower.position.y = 0.52;
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    // Floating-roof black pillar band
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.50, 2.22), glassMat);
    cabin.position.set(0, 1.03, 0.32);
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 2.05), bodyMat);
    roof.position.set(0, 1.31, 0.32);
    roof.castShadow = true;
    group.add(roof);

    // Hatch subtle rear lip spoiler
    const lip = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.05, 0.16), bodyMat);
    lip.position.set(0, 1.32, 1.36);
    group.add(lip);

    // Chrome front grille strip
    const fg = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.10, 0.05), chromeMat);
    fg.position.set(0, 0.58, -length / 2 - 0.02);
    group.add(fg);
  } else if (type === 'suv') {
    // Fortuner / Innova full-size commanding white/silver SUV
    width = 2.02;
    length = 4.78;
    wheelRadius = 0.39;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.72, length), bodyMat);
    lower.position.y = 0.68;
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.64, 3.0), glassMat);
    cabin.position.set(0, 1.33, 0.38);
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 2.86), bodyMat);
    roof.position.set(0, 1.69, 0.38);
    roof.castShadow = true;
    group.add(roof);

    // Silver roof rails
    for (const s of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 2.3), chromeMat);
      rail.position.set(s, 1.78, 0.40);
      group.add(rail);
    }

    // Rear chrome garnish strip above plate
    const garnish = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.05), chromeMat);
    garnish.position.set(0, 0.90, length / 2 + 0.02);
    group.add(garnish);

    // Bold front chrome grille
    const fGrille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 0.06), chromeMat);
    fGrille.position.set(0, 0.76, -length / 2 - 0.02);
    group.add(fGrille);
  } else if (type === 'sedan') {
    // Dzire compact notchback sedan
    width = 1.80;
    length = 4.22;
    wheelRadius = 0.32;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(width, 0.54, length), bodyMat);
    lower.position.y = 0.53;
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.50, 2.08), glassMat);
    cabin.position.set(0, 1.03, 0.02);
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.09, 1.82), bodyMat);
    roof.position.set(0, 1.30, 0.02);
    roof.castShadow = true;
    group.add(roof);

    // Compact rear boot chrome strip
    const bootChrome = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.045, 0.04), chromeMat);
    bootChrome.position.set(0, 0.72, length / 2 + 0.02);
    group.add(bootChrome);

    // Front grille accent
    const fg = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.05), chromeMat);
    fg.position.set(0, 0.56, -length / 2 - 0.02);
    group.add(fg);
  } else {
    // Colorful Indian Highway Cargo Truck (Tata / Ashok Leyland style!)
    width = 2.38;
    length = 6.95;
    wheelRadius = 0.45;

    const artIdx = Math.floor(Math.random() * (truckArt ? truckArt.side.length : 1));
    const sideMat = truckArt
      ? new THREE.MeshStandardMaterial({
          map: truckArt.side[artIdx],
          roughness: 0.7,
          metalness: 0.1,
        })
      : new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });

    const rearMat = truckArt
      ? new THREE.MeshStandardMaterial({
          map: truckArt.rear[artIdx],
          roughness: 0.65,
          metalness: 0.1,
        })
      : sideMat;

    // Colorful forward cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.82, 1.85), bodyMat);
    cab.position.set(0, 1.36, -2.42);
    cab.castShadow = true;
    group.add(cab);

    // Ornate roof crown / carrier brow above windshield
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 0.34, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
    );
    crown.position.set(0, 2.38, -2.75);
    group.add(crown);

    // Cab windshield
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.64, 0.14), glassMat);
    cabGlass.position.set(0, 1.72, -3.30);
    group.add(cabGlass);

    // Heavy front steel bumper
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(2.34, 0.28, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55, metalness: 0.3 })
    );
    bumper.position.set(0, 0.56, -3.36);
    group.add(bumper);

    // Tall colorful painted cargo body with HORN OK PLEASE rear & GOODS CARRIER sides!
    const cargoTopMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
    const cargoGeo = new THREE.BoxGeometry(width, 2.48, 4.95);
    const cargoMaterials = [
      sideMat, // +X right side
      sideMat, // -X left side
      cargoTopMat, // +Y tarpaulin top
      darkTrimMat, // -Y underside
      rearMat, // +Z REAR face (HORN OK PLEASE!)
      bodyMat, // -Z front face
    ];
    const cargo = new THREE.Mesh(cargoGeo, cargoMaterials);
    cargo.position.set(0, 1.88, 0.98);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    // Amber marker lights on top rear corners
    for (const s of [-1.05, 1.05]) {
      const amber = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.08, 0.06),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      amber.position.set(s, 3.04, 3.47);
      group.add(amber);
    }

    // Steel rear underride guard bumper bar
    const rearGuard = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 0.12), darkTrimMat);
    rearGuard.position.set(0, 0.50, 3.44);
    group.add(rearGuard);
  }

  // Grounded contact shadow beneath every traffic vehicle
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.72, length + 0.9),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  // Rear red taillights (+Z face, facing player)
  const tailY = type === 'truck' ? 0.66 : type === 'suv' ? 0.94 : 0.72;
  const tailZ = length / 2 + 0.02;
  const tailW = type === 'truck' ? 0.42 : 0.38;
  for (const s of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(tailW, 0.12, 0.06), brakeMat);
    tail.position.set(s * (width * 0.34), tailY, tailZ);
    group.add(tail);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), headMat);
    head.position.set(s * (width * 0.34), type === 'truck' ? 0.88 : tailY - 0.06, -length / 2 - 0.02);
    group.add(head);

    if (type !== 'truck') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.10), bodyMat);
      m.position.set(s * (width * 0.52), type === 'suv' ? 1.15 : 0.94, -length * 0.16);
      group.add(m);
    }
  }

  // Rear number plate
  const plateMat = plateTex
    ? new THREE.MeshBasicMaterial({ map: plateTex })
    : new THREE.MeshBasicMaterial({ color: type === 'truck' ? 0xf5c518 : 0xf1f5f9 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.12), plateMat);
  plate.position.set(0, type === 'truck' ? 0.56 : 0.56, tailZ + 0.015);
  group.add(plate);

  // Wheels seated flush at y=0
  const wz = type === 'truck' ? [-2.45, 2.05] : [-length * 0.33, length * 0.33];
  for (const wx of [-width / 2 + 0.02, width / 2 - 0.02]) {
    for (const zPos of wz) {
      const w = createTrafficWheel(wheelRadius, type === 'truck' ? 0.32 : 0.24, tireMat, rimMat);
      w.position.set(wx, wheelRadius, zPos);
      group.add(w);
      wheels.push(w);
    }
  }

  return {
    group,
    wheels,
    brakeMat,
    type,
    halfWidth: width * 0.46,
    halfLength: length * 0.47,
    length,
    colorHex,
  };
}

/** Realistic composite Palm Tree (tapered ringed curved trunk + 10 arched feathered palm fronds) */
export function buildTree(
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  scale = 1
): THREE.Group {
  const palm = new THREE.Group();

  // Graceful slightly curved ringed palm trunk built in stacked tapering segments
  const segCount = 6;
  const leanX = (Math.random() - 0.5) * 0.22;
  const leanZ = (Math.random() - 0.5) * 0.22;
  let curX = 0;
  let curY = 0;
  let curZ = 0;
  const segH = 1.45;

  for (let i = 0; i < segCount; i++) {
    const rBottom = 0.25 - i * 0.025;
    const rTop = 0.22 - i * 0.025;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBottom, segH + 0.08, 8),
      trunkMat
    );
    seg.position.set(curX, curY + segH / 2, curZ);
    seg.rotation.z = -leanX * (i / segCount);
    seg.rotation.x = leanZ * (i / segCount);
    seg.castShadow = true;
    palm.add(seg);

    curX += leanX * (i / segCount) * 0.45;
    curZ += leanZ * (i / segCount) * 0.45;
    curY += segH;
  }

  // Crown base node
  const crownGeo = new THREE.PlaneGeometry(1.15, 3.85, 1, 3);
  // Arched natural droop along frond length
  const pos = crownGeo.attributes.position;
  for (let vi = 0; vi < pos.count; vi++) {
    const yLocal = pos.getY(vi) + 1.925; // 0 at stem base -> 3.85 at tip
    const t = yLocal / 3.85;
    pos.setZ(vi, -t * t * 1.45); // graceful downward arc
    pos.setY(vi, yLocal);
  }
  crownGeo.computeVertexNormals();

  const frondCount = 10;
  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    const pivot = new THREE.Group();
    pivot.position.set(curX, curY - 0.15, curZ);
    pivot.rotation.y = angle;

    const frond = new THREE.Mesh(crownGeo, frondMat);
    // Alternate upper crown & lower drooping fronds
    frond.rotation.x = -(0.65 + (f % 2) * 0.35 + Math.random() * 0.18);
    pivot.add(frond);
    palm.add(pivot);
  }

  palm.scale.setScalar(scale);
  return palm;
}

/** Tall modern galvanized LED expressway streetlight (NH-48 Cyber City style) */
export function buildStreetLamp(
  poleMat: THREE.Material,
  lampGlowMat: THREE.Material,
  side: -1 | 1
): THREE.Group {
  const lamp = new THREE.Group();

  // Concrete anchor plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.72, 8), poleMat);
  plinth.position.y = 0.36;
  lamp.add(plinth);

  // Tall sleek tapered steel mast (10.5m)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 10.6, 8), poleMat);
  mast.position.y = 5.65;
  mast.castShadow = true;
  lamp.add(mast);

  // Cantilevered sleek LED arm reaching inward over highway shoulder
  const arm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.14), poleMat);
  arm.position.set(-side * 1.55, 10.85, 0);
  arm.rotation.z = side * 0.10;
  lamp.add(arm);

  // Flat modern rectangular LED luminaire housing
  const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.10, 0.42), poleMat);
  fixture.position.set(-side * 2.95, 10.95, 0);
  lamp.add(fixture);

  // Bright crisp white-daylight LED emitter panel
  const led = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.32), lampGlowMat);
  led.rotation.x = Math.PI / 2;
  led.position.set(-side * 2.95, 10.89, 0);
  lamp.add(led);

  return lamp;
}

/** Multi-tier DLF Cyber City Gurugram glass-facade corporate tower */
export function buildCorporateTower(
  glassMat: THREE.Material,
  frameMat: THREE.Material,
  accentMat: THREE.Material,
  width: number,
  depth: number,
  height: number
): THREE.Group {
  const tower = new THREE.Group();

  // Wide glass podium base
  const podiumH = Math.min(8, height * 0.22);
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(width * 1.18, podiumH, depth * 1.12),
    glassMat
  );
  podium.position.y = podiumH / 2 - 0.1;
  podium.receiveShadow = true;
  tower.add(podium);

  // Main sleek curtain-wall shaft
  const shaftH = height * 0.82;
  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(width, shaftH, depth),
    glassMat
  );
  shaft.position.y = shaftH / 2 - 0.1;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  tower.add(shaft);

  // Structural corner steel fin piers
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, shaftH + 0.6, 0.45),
        frameMat
      );
      fin.position.set(sx * (width / 2), shaftH / 2, sz * (depth / 2));
      tower.add(fin);
    }
  }

  // Architectural stepped upper crown tier
  const crownH = height * 0.22;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.78, crownH, depth * 0.78),
    glassMat
  );
  crown.position.y = shaftH + crownH / 2 - 0.2;
  tower.add(crown);

  // Clean horizontal rooftop corporate LED band (subtle Cyber City glow)
  const topBand = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.80, 0.45, depth * 0.80),
    accentMat
  );
  topBand.position.y = shaftH + crownH - 0.4;
  tower.add(topBand);

  return tower;
}
