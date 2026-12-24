import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface LoadedScorpioResult {
  group: THREE.Group;
  brakeMaterials: THREE.MeshStandardMaterial[];
  wheels: THREE.Object3D[];
  size: THREE.Vector3;
}

/**
 * Loads `/scorpio.glb` using GLTFLoader with DRACOLoader + MeshoptDecoder attached.
 * Automatically normalizes scale to fit a single NH-48 highway lane, orients rear facing
 * the Chase Camera (+Z), grounds bottom flush at y = 0, and overrides body paint materials
 * to deep glossy Jet Black (#090909, metalness: 0.85, roughness: 0.15, clearcoat: 1.0)
 * while keeping windows dark tinted and taillights glowing red.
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
      } else if (/taillight|tail_light|brake|trunk|tailgate|rear_light|exhaust/.test(key)) {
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

    // Recompute bounds and scale uniformly to fit one highway lane properly (~1.95m wide, <=4.65m long)
    box = new THREE.Box3().setFromObject(raw);
    size = box.getSize(new THREE.Vector3());
    const targetWidth = 1.94;
    const targetLength = 4.60;
    const scaleByWidth = size.x > 0.001 ? targetWidth / size.x : 1;
    const scaleByLength = size.z > 0.001 ? targetLength / size.z : 1;
    const uniformScale = Math.min(scaleByWidth, scaleByLength);
    container.scale.setScalar(uniformScale);
    container.updateMatrixWorld(true);

    // Re-ground exactly at y = 0 and centered on X/Z
    box = new THREE.Box3().setFromObject(container);
    const finalCenter = box.getCenter(new THREE.Vector3());
    container.position.x -= finalCenter.x;
    container.position.z -= finalCenter.z;
    container.position.y -= box.min.y;
    container.updateMatrixWorld(true);
    const finalSize = box.getSize(new THREE.Vector3());

    // Prepare Scorpio S11 override materials
    const jetBlackPaint = new THREE.MeshPhysicalMaterial({
      color: 0x090909,
      metalness: 0.85,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.75,
    });

    const tintedGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x05080d,
      metalness: 0.82,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.78,
      envMapIntensity: 1.4,
    });

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x121417,
      roughness: 0.92,
      metalness: 0.04,
    });

    const alloyMat = new THREE.MeshPhysicalMaterial({
      color: 0x111317,
      metalness: 0.86,
      roughness: 0.2,
      clearcoat: 0.9,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      metalness: 0.96,
      roughness: 0.12,
      envMapIntensity: 1.5,
    });

    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5d6,
      emissiveIntensity: 2.6,
      roughness: 0.1,
    });

    const brakeMaterials: THREE.MeshStandardMaterial[] = [];
    const wheels: THREE.Object3D[] = [];

    const classifyAndOverride = (mesh: THREE.Mesh, mat: THREE.Material): THREE.Material => {
      const label = `${mesh.name} ${mat?.name || ''}`.toLowerCase();

      // 1. Taillights / Brake lights -> Glowing red LED!
      if (/tail|brake|stop|rear_light|taillight|red_light|led_red|stoplight/.test(label)) {
        const m = new THREE.MeshStandardMaterial({
          color: 0x991b1b,
          emissive: 0xff1f1f,
          emissiveIntensity: 1.5,
          roughness: 0.16,
          metalness: 0.2,
        });
        brakeMaterials.push(m);
        return m;
      }

      // 2. Glass / Windows -> Dark privacy tinted!
      if (/glass|window|windshield|windscreen|pane|tint/.test(label)) {
        return tintedGlassMat;
      }

      // 3. Headlights / DRLs / Fog lamps
      if (/headlight|head_light|drl|fog|lamp_f|bulb/.test(label)) {
        return headlightMat;
      }

      // 4. Tires / Rubber
      if (/tire|tyre|rubber|tread/.test(label)) {
        return tireMat;
      }

      // 5. Chrome / Grille / Logos / Exhaust
      if (/chrome|grille|grill|logo|badge|emblem|exhaust|silver|metal_trim/.test(label)) {
        return chromeMat;
      }

      // 6. Alloy rims / wheels
      if (/rim|alloy|wheel|mag/.test(label)) {
        return alloyMat;
      }

      // 7. License plate (preserve original texture if present)
      if (/plate|number|license|reg/.test(label) && mat instanceof THREE.MeshStandardMaterial && mat.map) {
        return mat;
      }

      // 8. Interior cabin plastics/seats
      if (/interior|seat|dash|carpet|steering|cabin|console/.test(label)) {
        return new THREE.MeshStandardMaterial({
          color: 0x16191f,
          roughness: 0.86,
          metalness: 0.05,
        });
      }

      // 9. Preserve red emissive materials even if unnamed
      if (mat instanceof THREE.MeshStandardMaterial) {
        const c = mat.color;
        if (c && c.r > 0.65 && c.g < 0.25 && c.b < 0.25 && (mat.emissiveIntensity > 0.2 || mat.transparent)) {
          const m = new THREE.MeshStandardMaterial({
            color: 0x991b1b,
            emissive: 0xff1f1f,
            emissiveIntensity: 1.5,
            roughness: 0.16,
          });
          brakeMaterials.push(m);
          return m;
        }
        // Preserve existing very transparent window glass even if unnamed
        if (mat.transparent && mat.opacity < 0.85) {
          return tintedGlassMat;
        }
      }

      // 10. Body paint override -> Deep Glossy Jet Black Scorpio (#090909)
      return jetBlackPaint;
    };

    raw.traverse((child) => {
      if (/(^|_)wheel|tyre|tire/i.test(child.name) && child !== raw) {
        // Track distinct wheel nodes for spin animation if cleanly separated
        if (wheels.length < 4 && !child.parent?.name.toLowerCase().includes('wheel')) {
          wheels.push(child);
        }
      }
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

    dracoLoader.dispose();
    return {
      group: container,
      brakeMaterials,
      wheels,
      size: finalSize,
    };
  } catch (err) {
    dracoLoader.dispose();
    throw err;
  }
}
