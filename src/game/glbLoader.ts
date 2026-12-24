import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface LoadedScorpioResult {
  group: THREE.Group;
  brakeMaterials: THREE.MeshStandardMaterial[];
  wheels: THREE.Group[];
  wheelRadius: number;
  size: THREE.Vector3;
}

/**
 * Loads `/scorpio.glb` using GLTFLoader with DRACOLoader + MeshoptDecoder attached.
 * Automatically normalizes scale to fit a single NH-48 highway lane, orients rear facing
 * the Chase Camera (+Z), grounds bottom of tires flush at y = 0, centers each wheel's
 * pivot inside a parent THREE.Group so wheels spin smoothly around their own X-axis center,
 * and overrides all body/pillar panels to uniform deep glossy Jet Black (#090909,
 * metalness: 0.85, roughness: 0.15, clearcoat: 1.0) while keeping windows dark tinted
 * and only taillight lenses glowing red.
 */
export async function loadScorpioGLB(url = '/scorpio.glb'): Promise<LoadedScorpioResult> {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(
    'https://www.gstatic.com/draco/versioned/decoders/1.5.6/'
  );

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  try {
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      gltfLoader.load(
        url,
        (loaded) => resolve(loaded),
        undefined,
        (err) => reject(err)
      );
    });

    const raw = gltf.scene;
    const container = new THREE.Group();
    container.add(raw);

    // Compute raw bounds to detect axis orientation
    raw.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(raw);
    let size = box.getSize(new THREE.Vector3());

    // If vehicle was exported sideways along X, rotate so length runs along Z
    if (size.x > size.z * 1.15) {
      raw.rotation.y = Math.PI / 2;
      raw.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(raw);
      size = box.getSize(new THREE.Vector3());
    }

    // Center X/Z and place bottom flush at y = 0 before checking front/rear markers
    const center = box.getCenter(new THREE.Vector3());
    raw.position.x -= center.x;
    raw.position.z -= center.z;
    raw.position.y -= box.min.y;
    raw.updateMatrixWorld(true);

    // Auto-orient nose toward -Z (rear facing +Z Chase Camera)
    let frontZSum = 0;
    let frontCount = 0;
    let rearZSum = 0;
    let rearCount = 0;
    const tempCenter = new THREE.Vector3();

    raw.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const key = `${child.name} ${Array.isArray(child.material) ? child.material.map((m) => m.name).join(' ') : child.material?.name || ''}`.toLowerCase();
      child.geometry.computeBoundingBox();
      if (!child.geometry.boundingBox) return;
      child.geometry.boundingBox.getCenter(tempCenter);
      child.localToWorld(tempCenter);

      if (/headlight|head_light|grille|grill|drl|windshield|bonnet|hood/.test(key)) {
        frontZSum += tempCenter.z;
        frontCount += 1;
      } else if (/taillight|tail_light|taillamp|tail_lamp|brakelight|brake_light|trunk|tailgate|rear_light|exhaust/.test(key)) {
        rearZSum += tempCenter.z;
        rearCount += 1;
      }
    });

    const frontAvg = frontCount > 0 ? frontZSum / frontCount : null;
    const rearAvg = rearCount > 0 ? rearZSum / rearCount : null;
    const needsFlip =
      (frontAvg !== null && rearAvg !== null && frontAvg > rearAvg) ||
      (frontAvg !== null && rearAvg === null && frontAvg > 0.2) ||
      (rearAvg !== null && frontAvg === null && rearAvg < -0.2);

    if (needsFlip) {
      raw.rotation.y += Math.PI;
      raw.updateMatrixWorld(true);
    }

    // Recompute bounds and scale uniformly to fit one highway lane properly (~1.94m wide, <=4.60m long)
    box = new THREE.Box3().setFromObject(raw);
    size = box.getSize(new THREE.Vector3());
    const targetWidth = 1.94;
    const targetLength = 4.60;
    const scaleByWidth = size.x > 0.001 ? targetWidth / size.x : 1;
    const scaleByLength = size.z > 0.001 ? targetLength / size.z : 1;
    const uniformScale = Math.min(scaleByWidth, scaleByLength);
    container.scale.setScalar(uniformScale);
    container.updateMatrixWorld(true);

    // Center horizontally and provisionally ground overall box at y = 0
    box = new THREE.Box3().setFromObject(container);
    const finalCenter = box.getCenter(new THREE.Vector3());
    container.position.x -= finalCenter.x;
    container.position.z -= finalCenter.z;
    container.position.y -= box.min.y;
    container.updateMatrixWorld(true);

    // Prepare uniform deep glossy Jet Black paint (#080808)
    const jetBlackPaint = new THREE.MeshPhysicalMaterial({
      color: 0x080808,
      metalness: 0.8,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.05,
    });

    const tintedGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x05080d,
      metalness: 0.78,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.82,
      envMapIntensity: 1.15,
    });

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x101114,
      roughness: 0.92,
      metalness: 0.04,
    });

    const alloyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c0e11,
      metalness: 0.82,
      roughness: 0.22,
      clearcoat: 0.9,
      envMapIntensity: 1.05,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      metalness: 0.96,
      roughness: 0.12,
      envMapIntensity: 1.35,
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5d6,
      emissiveIntensity: 2.6,
      roughness: 0.1,
    });

    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0x121419,
      roughness: 0.88,
      metalness: 0.04,
    });

    const brakeMaterials: THREE.MeshStandardMaterial[] = [];

    const createBrakeLensMat = () => {
      const m = new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: 0xff1f1f,
        emissiveIntensity: 1.5,
        roughness: 0.16,
        metalness: 0.2,
      });
      brakeMaterials.push(m);
      return m;
    };

    const classifyAndOverride = (mesh: THREE.Mesh, mat: THREE.Material): THREE.Material => {
      const meshLabel = (mesh.name || '').toLowerCase();
      const matLabel = (mat?.name || '').toLowerCase();
      const label = `${meshLabel} ${matLabel}`;

      // Explicitly lock all exterior body panels, roof, tailgate, and rear pillars to uniform Jet Black
      const isExplicitLens = /taillight_lens|tail_light_lens|taillight_glass|tail_light_glass|brake_lens|tail_lens|rear_lens|stop_lens|red_lens/.test(
        label
      );
      const isBodyOrPillar =
        /pillar|d_pillar|c_pillar|b_pillar|a_pillar|tailgate|tail_gate|tail_door|trunk|boot|hatch|fender|bumper|panel|housing|bezel|frame|casing|cover|body|paint|roof|spoiler|door|hood|bonnet|quarter|cladding|rear_body|rail|step|mirror/.test(
          label
        ) && !isExplicitLens;

      // 1. Taillight / Brake Light LENSES ONLY -> Glowing red LED
      if (
        !isBodyOrPillar &&
        (isExplicitLens ||
          /taillight|tail_light|taillamp|tail_lamp|brakelight|brake_light|stoplight|stop_light|rear_light|rear_lamp/.test(
            label
          ))
      ) {
        return createBrakeLensMat();
      }

      // 2. Glass / Windows -> Dark privacy tinted
      if (/glass|window|windshield|windscreen|pane|tint/.test(label)) {
        return tintedGlassMat;
      }

      // 3. Headlights / DRLs / Fog lamps
      if (!isBodyOrPillar && /headlight|head_light|headlamp|drl|fog|lamp_f|bulb/.test(label)) {
        return headlightMat;
      }

      // 4. Tires / Rubber
      if (/tire|tyre|rubber|tread/.test(label)) {
        return tireMat;
      }

      // 5. Chrome Grille / Badges / Exhaust ONLY (never paint silver/grey body panels chrome)
      if (!isBodyOrPillar && /grille|grill|chrome_grille|front_grille|logo|badge|emblem|exhaust/.test(label)) {
        return chromeMat;
      }

      // 6. Alloy rims / wheels
      if (/rim|alloy|wheel|mag/.test(label) && !/steering/.test(label)) {
        return alloyMat;
      }

      // 7. License plate (preserve original texture only if present)
      if (/plate|number|license|reg/.test(label) && mat instanceof THREE.MeshStandardMaterial && mat.map) {
        return mat;
      }

      // 8. Interior cabin plastics/seats
      if (!isBodyOrPillar && /interior|seat|dash|carpet|steering|cabin|console/.test(label)) {
        return interiorMat;
      }

      // 9. Unnamed materials: preserve ONLY genuine pure-red taillight lenses or transparent tinted glass.
      // Every opaque/untextured orange, red, grey, or silver exterior panel becomes uniform Jet Black (#080808).
      if (!isBodyOrPillar && mat instanceof THREE.MeshStandardMaterial) {
        const c = mat.color;
        const isPureRed = Boolean(c && c.r > 0.65 && c.g < 0.18 && c.b < 0.18);
        const isRedEmissive =
          Boolean(mat.emissive && mat.emissive.r > 0.6 && mat.emissive.g < 0.15 && mat.emissive.b < 0.15) &&
          mat.emissiveIntensity > 0.5;
        const isRedGlass = isPureRed && mat.transparent && mat.opacity < 0.92;
        if (isRedEmissive || isRedGlass) {
          return createBrakeLensMat();
        }
        if (mat.transparent && mat.opacity < 0.85) {
          return tintedGlassMat;
        }
      }

      // 10. All remaining exterior body panels, roof, and pillars -> Uniform Glossy Jet Black (#080808)
      return jetBlackPaint;
    };

    // Pass 1: Override materials and configure shadows on every mesh
    raw.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.castShadow = true;
      child.receiveShadow = true;

      if (Array.isArray(child.material)) {
        child.material = child.material.map((m) => classifyAndOverride(child, m));
      } else if (child.material) {
        child.material = classifyAndOverride(child, child.material);
      } else {
        child.material = jetBlackPaint;
      }
    });

    // Pass 2: Find wheel nodes safely (after traversal completes so hierarchy isn't mutated mid-traverse)
    const isExcludedWheelName =
      /well|arch|flare|fender|mudflap|mudguard|steering|handle|caliper|disc|rotor|brake|spring|strut|shock|control|axle|chassis|body|bumper|pillar|spare/i;
    const isWheelName = /(wheel|tyre|tire|rim|alloy)/i;

    const matchesWheel = (obj: THREE.Object3D): boolean =>
      obj !== raw && isWheelName.test(obj.name) && !isExcludedWheelName.test(obj.name);

    const hasMatchedAncestor = (obj: THREE.Object3D): boolean => {
      let cur = obj.parent;
      while (cur && cur !== raw && cur !== container) {
        if (matchesWheel(cur)) return true;
        cur = cur.parent;
      }
      return false;
    };

    container.updateMatrixWorld(true);
    const candidateNodes: Array<{ node: THREE.Object3D; box: THREE.Box3; center: THREE.Vector3; size: THREE.Vector3 }> = [];

    raw.traverse((child) => {
      if (!matchesWheel(child)) return;
      if (hasMatchedAncestor(child)) return;

      // Ensure node contains at least one mesh
      let hasMesh = child instanceof THREE.Mesh;
      if (!hasMesh) {
        child.traverse((sub) => {
          if (sub instanceof THREE.Mesh) hasMesh = true;
        });
      }
      if (!hasMesh) return;

      const wBox = new THREE.Box3().setFromObject(child);
      if (wBox.isEmpty()) return;
      const wSize = wBox.getSize(new THREE.Vector3());

      // Reject combined multi-wheel meshes, chassis blobs, or tiny bolts/lug nuts
      if (wSize.x > 0.75 || wSize.y > 1.25 || wSize.z > 1.25 || wSize.y < 0.22 || wSize.z < 0.22) {
        return;
      }

      candidateNodes.push({
        node: child,
        box: wBox,
        center: wBox.getCenter(new THREE.Vector3()),
        size: wSize,
      });
    });

    // Cluster flat wheel sub-meshes (e.g. separate tire_FL + rim_FL siblings) into one assembly per wheel corner
    const clusters: Array<Array<{ node: THREE.Object3D; box: THREE.Box3; center: THREE.Vector3; size: THREE.Vector3 }>> = [];
    for (const cand of candidateNodes) {
      let targetCluster = clusters.find((cl) => {
        const ref = cl[0];
        const sameSide = ref.center.x * cand.center.x > 0;
        const yzDist = Math.hypot(ref.center.y - cand.center.y, ref.center.z - cand.center.z);
        return sameSide && yzDist < 0.22;
      });
      if (!targetCluster) {
        targetCluster = [];
        clusters.push(targetCluster);
      }
      targetCluster.push(cand);
    }

    // Wrap each wheel assembly inside a parent THREE.Group positioned at its exact bounding box center,
    // offsetting child meshes by -center via attach() so ONLY the parent group rotates around local X-axis.
    const wheelGroups: THREE.Group[] = [];
    let radiusSum = 0;
    let wheelMinY = Infinity;

    for (const cluster of clusters) {
      const assemblyBox = new THREE.Box3();
      for (const item of cluster) {
        assemblyBox.union(item.box);
      }
      const exactWorldCenter = assemblyBox.getCenter(new THREE.Vector3());
      const assemblySize = assemblyBox.getSize(new THREE.Vector3());

      const pivotLocal = container.worldToLocal(exactWorldCenter.clone());
      const wheelPivot = new THREE.Group();
      wheelPivot.name = `wheel_pivot_${wheelGroups.length}`;
      wheelPivot.position.copy(pivotLocal);
      container.add(wheelPivot);
      container.updateMatrixWorld(true);

      for (const item of cluster) {
        // Preserves world transform while placing the mesh's bounding box center at (0,0,0) inside wheelPivot
        wheelPivot.attach(item.node);
      }

      wheelGroups.push(wheelPivot);
      radiusSum += Math.max(assemblySize.y, assemblySize.z) * 0.5;
      wheelMinY = Math.min(wheelMinY, assemblyBox.min.y);
    }

    // Re-ground so the bottom of the tires rests cleanly on the road (y = 0) without sinking or floating
    container.updateMatrixWorld(true);
    if (wheelGroups.length >= 2 && Number.isFinite(wheelMinY)) {
      container.position.y -= wheelMinY;
    } else {
      const groundedBox = new THREE.Box3().setFromObject(container);
      container.position.y -= groundedBox.min.y;
    }
    container.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(container);
    const finalSize = finalBox.getSize(new THREE.Vector3());
    const wheelRadius = wheelGroups.length > 0 ? radiusSum / wheelGroups.length : 0.41;

    dracoLoader.dispose();
    return {
      group: container,
      brakeMaterials,
      wheels: wheelGroups,
      wheelRadius,
      size: finalSize,
    };
  } catch (err) {
    dracoLoader.dispose();
    throw err;
  }
}
