import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { getHeroById } from '../config/catalog';
import { GAME_CONSTANTS } from '../types/game';
import type { HeroActiveEffect } from '../types/game';
import { createToonGradient, createToonMaterial } from './meshBuilder';

export type RunnerAnimState =
  | 'TITLE'
  | 'RUNNING'
  | 'JUMPING'
  | 'SLIDING'
  | 'CRASHED'
  | 'SEATED_CAR';

interface ChainCfg {
  segs: number;
  len: number;
  w0: number;
  w1: number;
  thick: number;
  rest: [number, number];
  wind: [number, number];
  amp: number;
  freq: number;
  phase: number;
  sway: number;
}

class FlowChain {
  readonly root = new THREE.Group();
  private readonly pivots: THREE.Group[] = [];
  private readonly cfg: ChainCfg;

  constructor(cfg: ChainCfg, mat: THREE.Material, store: Array<{ dispose: () => void }>) {
    this.cfg = cfg;
    let parent: THREE.Object3D = this.root;
    for (let i = 0; i < cfg.segs; i++) {
      const t = cfg.segs > 1 ? i / (cfg.segs - 1) : 0;
      const w = THREE.MathUtils.lerp(cfg.w0, cfg.w1, t);
      const geo = new THREE.BoxGeometry(w, cfg.thick, cfg.len * 1.04);
      geo.translate(0, 0, cfg.len / 2);
      store.push(geo);
      const pivot = new THREE.Group();
      if (i > 0) pivot.position.z = cfg.len;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      pivot.add(mesh);
      parent.add(pivot);
      this.pivots.push(pivot);
      parent = pivot;
    }
  }

  update(time: number, windN: number, lateral: number, vy: number): void {
    const c = this.cfg;
    const lat = THREE.MathUtils.clamp(-lateral * 0.03, -0.5, 0.5);
    const lift = THREE.MathUtils.clamp(vy, -12, 12) * 0.02;
    for (let i = 0; i < this.pivots.length; i++) {
      const restA = i === 0 ? c.rest[0] : c.rest[1];
      const windA = i === 0 ? c.wind[0] : c.wind[1];
      const base = THREE.MathUtils.lerp(restA, windA, windN);
      const wave =
        Math.sin(time * c.freq - i * 0.85 + c.phase) *
        c.amp *
        (0.25 + 0.75 * windN) *
        (0.55 + i * 0.28);
      const p = this.pivots[i];
      p.rotation.x = base + wave + lift * (0.5 + i * 0.2);
      p.rotation.y =
        Math.sin(time * c.freq * 0.8 - i * 0.9 + c.phase * 1.3) *
          c.sway *
          (0.3 + windN) *
          (0.4 + i * 0.25) +
        lat * (0.4 + i * 0.2);
    }
  }
}

interface BaseModelTemplate {
  scene: THREE.Object3D;
  clipsByName: Record<string, THREE.AnimationClip>;
  normalizedScale: number;
  groundOffsetY: number;
}

const FEMALE_RUN_HERO_IDS = new Set(['sakura_kunoichi', 'mei_cyber', 'yuki_frost']);
const TARGET_RUNNER_HEIGHT = 1.74;

let cachedTemplate: BaseModelTemplate | null = null;
let templateLoadPromise: Promise<BaseModelTemplate | null> | null = null;

function sanitizeClipTracks(clip: THREE.AnimationClip): THREE.AnimationClip {
  const cloned = clip.clone();
  if (cloned.name === 'Dodge_left_RM' || cloned.name === 'Dodge_right_RM') {
    cloned.tracks = cloned.tracks.filter(
      (track) => track.name !== 'root.position' && !track.name.startsWith('root.position['),
    );
  }
  return cloned;
}

function loadBaseModelTemplate(): Promise<BaseModelTemplate | null> {
  if (cachedTemplate) return Promise.resolve(cachedTemplate);
  if (templateLoadPromise) return templateLoadPromise;

  templateLoadPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      './assets/models/base_model.glb',
      (gltf: GLTF) => {
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = new THREE.Vector3();
        box.getSize(size);
        const normalizedScale = TARGET_RUNNER_HEIGHT / Math.max(0.2, size.y);
        const groundOffsetY = -box.min.y * normalizedScale;

        const clipsByName: Record<string, THREE.AnimationClip> = {};
        for (const clip of gltf.animations) {
          clipsByName[clip.name] = sanitizeClipTracks(clip);
        }

        cachedTemplate = {
          scene: gltf.scene,
          clipsByName,
          normalizedScale,
          groundOffsetY,
        };
        resolve(cachedTemplate);
      },
      undefined,
      () => {
        templateLoadPromise = null;
        resolve(null);
      },
    );
  });

  return templateLoadPromise;
}

const _modelWorldQ = new THREE.Quaternion();
const _boneWorldQ = new THREE.Quaternion();
const _worldXAxis = new THREE.Vector3();
const _localAxis = new THREE.Vector3();

export class RunnerCharacter {
  public readonly root = new THREE.Group();
  public readonly shadowMesh: THREE.Mesh;

  private readonly glbPivot = new THREE.Group();
  private glbModelRoot: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions: Record<string, THREE.AnimationAction> = {};
  private bonesByName: Record<string, THREE.Object3D> = {};
  private glbLoaded = false;
  private disposed = false;
  private onModelLoaded?: () => void;

  private readonly chains: FlowChain[] = [];
  private readonly primaryMat: THREE.MeshToonMaterial;
  private readonly accentMat: THREE.MeshToonMaterial;
  private readonly trimMat: THREE.MeshToonMaterial;
  private readonly hairMat: THREE.MeshToonMaterial;
  private readonly hairTipMat: THREE.MeshToonMaterial;
  private readonly powerAccessoryMat: THREE.MeshToonMaterial;
  private readonly modelMeshes: THREE.Mesh[] = [];
  private readonly powerAccessories: Partial<Record<HeroActiveEffect, THREE.Group>> = {};
  private readonly hairParts: THREE.Mesh[] = [];
  private readonly metalMat: THREE.MeshStandardMaterial;
  private readonly shieldBubble: THREE.Mesh;
  private readonly shieldGlow: THREE.Mesh;
  private readonly powerAuraRing: THREE.Mesh;
  private readonly shieldMat: THREE.MeshBasicMaterial;
  private readonly powerAuraMat: THREE.MeshBasicMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private currentHeroId = 'ryu';
  private activeClipName: string | null = null;
  private lastAnimState: RunnerAnimState | null = null;
  private dodgeTimer = 0;
  private landSquash = 0;
  private time = 0;
  private prevHeight = 0;

  public static async preloadBaseModel(): Promise<boolean> {
    const tpl = await loadBaseModelTemplate();
    return tpl !== null;
  }

  constructor(shadowTexture: THREE.Texture, initialHeroId = 'ryu') {
    const hero = getHeroById(initialHeroId);
    this.currentHeroId = hero.id;

    const gradient = createToonGradient();
    this.disposables.push(gradient);

    const toon = (o: Parameters<typeof createToonMaterial>[1] = {}): THREE.MeshToonMaterial => {
      const m = createToonMaterial(gradient, { ...o, vertexColors: false });
      this.disposables.push(m);
      return m;
    };

    this.primaryMat = toon({ color: hero.primaryHex });
    this.accentMat = toon({
      color: hero.accentHex,
      emissive: hero.accentHex,
      emissiveIntensity: 0.28,
    });
    this.trimMat = toon({ color: hero.trimHex });
    this.hairMat = toon({ color: hero.hairHex });
    this.hairTipMat = toon({ color: hero.hairTipHex });
    this.powerAccessoryMat = toon({
      color: hero.accentHex,
      emissive: hero.accentHex,
      emissiveIntensity: 0.16,
    });
    this.metalMat = new THREE.MeshStandardMaterial({
      color: 0xe6ecf5,
      roughness: 0.25,
      metalness: 0.85,
    });
    this.disposables.push(this.metalMat);

    this.glbPivot.rotation.y = Math.PI;
    this.root.add(this.glbPivot);

    /* ---------------- shield, power aura & ground shadow ---------------- */
    const shieldGeo = new THREE.SphereGeometry(1.05, 24, 18);
    this.shieldMat = new THREE.MeshBasicMaterial({
      color: 0x5cc8ff,
      transparent: true,
      opacity: 0.3,
      wireframe: true,
    });
    this.shieldBubble = new THREE.Mesh(shieldGeo, this.shieldMat);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x4fb4ff,
      transparent: true,
      opacity: 0.13,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shieldGlow = new THREE.Mesh(shieldGeo, glowMat);
    this.shieldBubble.position.set(0, 1.0, 0);
    this.shieldGlow.position.set(0, 1.0, 0);
    this.shieldBubble.visible = false;
    this.shieldGlow.visible = false;

    const auraGeo = new THREE.TorusGeometry(0.82, 0.06, 8, 28);
    this.powerAuraMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.75,
    });
    this.powerAuraRing = new THREE.Mesh(auraGeo, this.powerAuraMat);
    this.powerAuraRing.rotation.x = Math.PI / 2;
    this.powerAuraRing.position.set(0, 0.15, 0);
    this.powerAuraRing.visible = false;

    this.root.add(this.shieldBubble, this.shieldGlow, this.powerAuraRing);
    this.disposables.push(shieldGeo, this.shieldMat, glowMat, auraGeo, this.powerAuraMat);

    const shadowGeo = new THREE.PlaneGeometry(1.55, 1.55);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.03;
    this.root.add(this.shadowMesh);
    this.disposables.push(shadowGeo, shadowMat);

    this.setSkin(initialHeroId);

    if (cachedTemplate) {
      this.attachBaseModel(cachedTemplate);
    } else {
      void loadBaseModelTemplate().then((tpl) => {
        if (!this.disposed && tpl) {
          this.attachBaseModel(tpl);
          this.onModelLoaded?.();
        }
      });
    }
  }

  private attachBaseModel(template: BaseModelTemplate): void {
    if (this.glbLoaded) return;

    const clone = SkeletonUtils.clone(template.scene);
    clone.scale.setScalar(template.normalizedScale);
    clone.position.set(0, template.groundOffsetY, 0);

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.geometry = mesh.geometry.clone();
        this.disposables.push(mesh.geometry);
        const colors = new THREE.BufferAttribute(
          new Float32Array(mesh.geometry.getAttribute('position').count * 3),
          3,
        );
        mesh.geometry.setAttribute('color', colors);
        this.modelMeshes.push(mesh);
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        mesh.frustumCulled = false;

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((mat) => {
            const m = mat.clone();
            this.configureModelMaterial(m);
            this.disposables.push(m);
            return m;
          });
        } else if (mesh.material) {
          const m = mesh.material.clone();
          this.configureModelMaterial(m);
          this.disposables.push(m);
          mesh.material = m;
        }
      }
      if (child.name) {
        this.bonesByName[child.name] = child;
      }
    });

    this.glbModelRoot = clone;
    this.glbPivot.add(clone);

    this.attachHeroBoneGear();

    const mixer = new THREE.AnimationMixer(clone);
    this.mixer = mixer;
    for (const [name, clip] of Object.entries(template.clipsByName)) {
      this.actions[name] = mixer.clipAction(clip);
    }

    this.glbLoaded = true;
    this.playAction(this.getPreferredRunClip(), true, 1.0, 0);
    mixer.update(0.016);
    this.applyVertexColors(getHeroById(this.currentHeroId));
    for (const [effect, group] of Object.entries(this.powerAccessories)) {
      group.visible = effect === getHeroById(this.currentHeroId).power.activeEffect;
    }
  }

  private configureModelMaterial(material: THREE.Material): void {
    if (!(material instanceof THREE.MeshStandardMaterial)) return;
    material.map = null;
    material.color.setHex(0xffffff);
    material.vertexColors = true;
    material.needsUpdate = true;
  }

  private attachHeroBoneGear(): void {
    const neckBone = this.bonesByName.neck_01 ?? this.bonesByName.spine_03;
    if (neckBone) {
      const collarGeo = new THREE.TorusGeometry(0.115, 0.032, 8, 20);
      collarGeo.rotateX(Math.PI / 2);
      this.disposables.push(collarGeo);
      const collarMesh = new THREE.Mesh(collarGeo, this.accentMat);
      collarMesh.position.set(0, 0.025, 0);
      collarMesh.castShadow = true;
      neckBone.add(collarMesh);

      for (const s of [-1, 1]) {
        const scarf = new FlowChain(
          {
            segs: 7,
            len: 0.14,
            w0: 0.11,
            w1: 0.06,
            thick: 0.024,
            rest: [1.05, 0.14],
            wind: [0.08, 0.02],
            amp: 0.11,
            freq: 8.2,
            phase: s * 0.9,
            sway: 0.28,
          },
          s === -1 ? this.accentMat : this.primaryMat,
          this.disposables,
        );
        // Bone faces +Z; rotating Y by PI sends +Z FlowChain trailing behind (-Z)
        scarf.root.position.set(s * 0.035, 0.02, -0.075);
        scarf.root.rotation.y = Math.PI + s * 0.2;
        neckBone.add(scarf.root);
        this.chains.push(scarf);
      }
    }

    const headBone = this.bonesByName.head;
    if (headBone) {
      const bandGeo = new THREE.CylinderGeometry(0.112, 0.112, 0.042, 20, 1, true);
      const plateGeo = new THREE.BoxGeometry(0.11, 0.038, 0.018);
      const crestGeo = new THREE.BoxGeometry(0.065, 0.014, 0.012);
      this.disposables.push(bandGeo, plateGeo, crestGeo);

      const bandMesh = new THREE.Mesh(bandGeo, this.accentMat);
      bandMesh.position.set(0, 0.095, 0.004);
      const plateMesh = new THREE.Mesh(plateGeo, this.metalMat);
      plateMesh.position.set(0, 0.098, 0.112);
      const crestMesh = new THREE.Mesh(crestGeo, this.trimMat);
      crestMesh.position.set(0, 0.098, 0.12);
      headBone.add(bandMesh, plateMesh, crestMesh);

      const hairCapGeo = new THREE.SphereGeometry(0.135, 16, 10);
      const hairLockGeo = new THREE.ConeGeometry(0.05, 0.19, 7);
      const eyeGeo = new THREE.SphereGeometry(0.018, 8, 6);
      const browGeo = new THREE.BoxGeometry(0.044, 0.009, 0.012);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x10121b });
      this.disposables.push(hairCapGeo, hairLockGeo, eyeGeo, browGeo, eyeMat);

      const hairCap = new THREE.Mesh(hairCapGeo, this.hairMat);
      hairCap.position.set(0, 0.085, -0.005);
      hairCap.scale.set(1.05, 0.82, 1.02);
      hairCap.castShadow = true;
      headBone.add(hairCap);
      this.hairParts.push(hairCap);

      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(hairLockGeo, this.hairTipMat);
        lock.position.set(side * 0.065, 0.045, 0.045);
        lock.rotation.set(0.18, 0, side * -0.24);
        lock.castShadow = true;
        headBone.add(lock);
        this.hairParts.push(lock);

        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.045, 0.005, 0.112);
        headBone.add(eye);
        const brow = new THREE.Mesh(browGeo, this.hairMat);
        brow.position.set(side * 0.045, 0.04, 0.112);
        brow.rotation.z = side * -0.08;
        headBone.add(brow);
      }

      this.attachPowerAccessories(headBone);

      for (const s of [-1, 1]) {
        const ribbon = new FlowChain(
          {
            segs: 5,
            len: 0.085,
            w0: 0.042,
            w1: 0.024,
            thick: 0.014,
            rest: [0.65, 0.16],
            wind: [0.05, 0.03],
            amp: 0.12,
            freq: 9.5,
            phase: s * 1.4,
            sway: 0.22,
          },
          this.accentMat,
          this.disposables,
        );
        ribbon.root.position.set(s * 0.022, 0.095, -0.108);
        ribbon.root.rotation.y = Math.PI + s * 0.18;
        headBone.add(ribbon.root);
        this.chains.push(ribbon);
      }
    }
  }

  private getPreferredRunClip(): string {
    if (FEMALE_RUN_HERO_IDS.has(this.currentHeroId) && this.actions.Run_Female) {
      return 'Run_Female';
    }
    return this.actions.Run_Anime ? 'Run_Anime' : Object.keys(this.actions)[0] ?? 'Run_Anime';
  }

  private playAction(
    name: string,
    loop: boolean,
    timeScale: number,
    fadeSec: number,
    forceRestart = false,
  ): void {
    const nextAction = this.actions[name];
    if (!nextAction) return;

    if (this.activeClipName === name && !forceRestart) {
      nextAction.timeScale = timeScale;
      return;
    }

    const prevAction = this.activeClipName ? this.actions[this.activeClipName] : null;
    nextAction.enabled = true;
    nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    nextAction.clampWhenFinished = !loop;
    nextAction.timeScale = timeScale;

    if (forceRestart || !prevAction || fadeSec <= 0) {
      if (prevAction && prevAction !== nextAction) {
        prevAction.stop();
      }
      nextAction.reset().play();
    } else {
      nextAction.reset().play();
      prevAction.crossFadeTo(nextAction, fadeSec, false);
    }
    this.activeClipName = name;
  }

  private rotateBoneModelX(boneName: string, angleRad: number): void {
    const bone = this.bonesByName[boneName];
    const modelRoot = this.glbModelRoot;
    if (!bone || !modelRoot) return;

    modelRoot.updateWorldMatrix(true, true);
    modelRoot.getWorldQuaternion(_modelWorldQ);
    _worldXAxis.set(1, 0, 0).applyQuaternion(_modelWorldQ).normalize();

    bone.getWorldQuaternion(_boneWorldQ);
    _localAxis.copy(_worldXAxis).applyQuaternion(_boneWorldQ.invert()).normalize();
    bone.rotateOnAxis(_localAxis, angleRad);
  }

  private applySeatedCarPose(): void {
    if (!this.mixer) return;
    const basePoseClip = this.getPreferredRunClip();
    const action = this.actions[basePoseClip];
    if (action) {
      for (const [k, act] of Object.entries(this.actions)) {
        if (k !== basePoseClip) act.stop();
      }
      action.enabled = true;
      action.reset().play();
      action.time = 0;
      action.timeScale = 0;
      this.mixer.update(0);
      this.activeClipName = null;
    }

    // Pose legs forward inside open cockpit and hands reaching the steering wheel
    this.rotateBoneModelX('thigh_l', -1.48);
    this.rotateBoneModelX('thigh_r', -1.48);
    this.rotateBoneModelX('calf_l', 1.42);
    this.rotateBoneModelX('calf_r', 1.42);
    this.rotateBoneModelX('upperarm_l', -0.95);
    this.rotateBoneModelX('upperarm_r', -0.95);
    this.rotateBoneModelX('lowerarm_l', -0.55);
    this.rotateBoneModelX('lowerarm_r', -0.55);
  }

  public setSkin(heroId: string): void {
    const hero = getHeroById(heroId);
    this.currentHeroId = hero.id;
    this.primaryMat.color.setHex(hero.primaryHex);
    this.accentMat.color.setHex(hero.accentHex);
    this.accentMat.emissive.setHex(hero.accentHex);
    this.trimMat.color.setHex(hero.trimHex);
    this.hairMat.color.setHex(hero.hairHex);
    this.hairTipMat.color.setHex(hero.hairTipHex);
    this.powerAccessoryMat.color.setHex(hero.accentHex);
    this.powerAccessoryMat.emissive.setHex(hero.accentHex);
    this.applyVertexColors(hero);
    for (const [effect, group] of Object.entries(this.powerAccessories)) {
      group.visible = effect === hero.power.activeEffect;
    }

    if (
      this.glbLoaded &&
      (this.activeClipName === 'Run_Anime' || this.activeClipName === 'Run_Female')
    ) {
      const targetRun = this.getPreferredRunClip();
      if (targetRun !== this.activeClipName) {
        this.playAction(targetRun, true, 1.0, 0.12);
      }

      private applyVertexColors(hero: ReturnType<typeof getHeroById>): void {
        const outfit = new THREE.Color(hero.primaryHex);
        const accent = new THREE.Color(hero.accentHex);
        const hair = new THREE.Color(hero.hairHex);
        const hairTip = new THREE.Color(hero.hairTipHex);
        const trim = new THREE.Color(hero.trimHex);
        const skin = new THREE.Color(0xf4c6a8);
        const pants = outfit.clone().multiplyScalar(0.58);

        for (const mesh of this.modelMeshes) {
          const position = mesh.geometry.getAttribute('position');
          const color = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
          for (let i = 0; i < position.count; i++) {
            const x = position.getX(i);
            const y = position.getY(i);
            let selected: THREE.Color;
            if (y >= 1.62) {
              selected = y >= 1.73 ? hairTip : hair;
            } else if (y >= 1.32 && Math.abs(x) < 0.18) {
              selected = skin;
            } else if (y >= 1.25 && Math.abs(x) >= 0.18) {
              selected = accent;
            } else if (y < 0.14) {
              selected = trim;
            } else if (y < 0.58) {
              selected = pants;
            } else {
              selected = outfit;
            }
            color.setXYZ(i, selected.r, selected.g, selected.b);
          }
          color.needsUpdate = true;
        }
      }

      private attachPowerAccessories(headBone: THREE.Object3D): void {
        const ringGeo = new THREE.TorusGeometry(0.16, 0.015, 6, 18);
        const gemGeo = new THREE.IcosahedronGeometry(0.075, 1);
        const petalGeo = new THREE.SphereGeometry(0.06, 8, 6);
        const visorGeo = new THREE.BoxGeometry(0.24, 0.06, 0.04);
        const spikeGeo = new THREE.ConeGeometry(0.055, 0.18, 6);
        const goggleGeo = new THREE.TorusGeometry(0.055, 0.012, 6, 12);
        this.disposables.push(ringGeo, gemGeo, petalGeo, visorGeo, spikeGeo, goggleGeo);

        const addAccessory = (
          effect: HeroActiveEffect,
          setup: (group: THREE.Group) => void,
        ): void => {
          const group = new THREE.Group();
          group.visible = false;
          setup(group);
          for (const child of group.children) {
            const mesh = child as THREE.Mesh;
            mesh.material = this.powerAccessoryMat;
            mesh.castShadow = true;
          }
          headBone.add(group);
          this.powerAccessories[effect] = group;
        };

        addAccessory('MAGNET_WAVE', (group) => {
          const halo = new THREE.Mesh(ringGeo, this.powerAccessoryMat);
          halo.position.y = 0.24;
          halo.rotation.x = Math.PI / 2;
          group.add(halo);
        });
        addAccessory('SONIC_BLAST', (group) => {
          for (const side of [-1, 1]) {
            const spike = new THREE.Mesh(spikeGeo, this.powerAccessoryMat);
            spike.position.set(side * 0.14, 0.06, 0);
            spike.rotation.z = side * -0.72;
            group.add(spike);
          }
        });
        addAccessory('SAKURA_BURST', (group) => {
          for (const side of [-1, 1]) {
            const petal = new THREE.Mesh(petalGeo, this.powerAccessoryMat);
            petal.position.set(side * 0.13, 0.13, 0.025);
            petal.scale.set(0.55, 1.4, 0.42);
            petal.rotation.z = side * 0.42;
            group.add(petal);
          }
        });
        addAccessory('SCORE_OVERDRIVE', (group) => {
          const visor = new THREE.Mesh(visorGeo, this.powerAccessoryMat);
          visor.position.set(0, 0.025, 0.112);
          group.add(visor);
        });
        addAccessory('SHIELD_SURGE', (group) => {
          const gem = new THREE.Mesh(gemGeo, this.powerAccessoryMat);
          gem.position.set(0, 0.14, 0.12);
          group.add(gem);
        });
        addAccessory('FUEL_INJECT', (group) => {
          for (const side of [-1, 1]) {
            const goggle = new THREE.Mesh(goggleGeo, this.powerAccessoryMat);
            goggle.position.set(side * 0.047, 0.01, 0.12);
            group.add(goggle);
          }
        });
        addAccessory('SUPERNOVA', (group) => {
          const halo = new THREE.Mesh(ringGeo, this.powerAccessoryMat);
          halo.position.y = 0.25;
          halo.rotation.x = Math.PI / 2;
          const star = new THREE.Mesh(gemGeo, this.powerAccessoryMat);
          star.position.set(0, 0.25, 0);
          star.scale.setScalar(0.65);
          group.add(halo, star);
        });
      }
    }
  }

  public setOnModelLoaded(cb?: () => void): void {
    this.onModelLoaded = cb;
    if (this.glbLoaded) {
      cb?.();
    }
  }

  public setShieldActive(active: boolean): void {
    this.shieldBubble.visible = active;
    this.shieldGlow.visible = active;
  }

  public setPowerAuraActive(active: boolean, colorHex = 0x22d3ee): void {
    this.powerAuraRing.visible = active;
    if (active) {
      this.powerAuraMat.color.setHex(colorHex);
    }
  }

  public triggerLandSquash(): void {
    this.landSquash = 1.0;
  }

  public update(
    dt: number,
    animState: RunnerAnimState,
    worldSpeed: number,
    lateralDelta: number,
    heightAboveGround: number,
  ): void {
    this.time += dt;
    const enteringState = this.lastAnimState !== animState;
    this.lastAnimState = animState;
    const vy = dt > 0 ? (heightAboveGround - this.prevHeight) / dt : 0;
    this.prevHeight = heightAboveGround;

    this.landSquash = Math.max(0, this.landSquash - dt * 6.5);
    const squashY = 1 - this.landSquash * 0.14;
    const squashXZ = 1 + this.landSquash * 0.1;

    if (this.shieldBubble.visible) {
      this.shieldBubble.rotation.y += dt * 1.6;
      this.shieldBubble.rotation.z += dt * 0.7;
      const pulse = 1 + Math.sin(this.time * 6) * 0.03;
      this.shieldGlow.scale.setScalar(pulse);
    }

    if (this.powerAuraRing.visible) {
      this.powerAuraRing.rotation.z += dt * 4.2;
      const auraScale = 1 + Math.sin(this.time * 8) * 0.12;
      this.powerAuraRing.scale.set(auraScale, auraScale, 1);
      this.powerAuraRing.position.y = 0.25 + Math.sin(this.time * 5) * 0.18;
    }

    this.shadowMesh.visible = animState !== 'SEATED_CAR';
    this.shadowMesh.position.y = -heightAboveGround + 0.03;
    const shadowScale = Math.max(0.35, 1 - heightAboveGround * 0.2);
    this.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.18,
      0.78 - heightAboveGround * 0.16,
    );

    if (!this.glbLoaded || !this.mixer) {
      return;
    }

    const bankAngle = THREE.MathUtils.clamp(-lateralDelta * 0.16, -0.35, 0.35);
    let windSpeed = worldSpeed;

    if (animState === 'SEATED_CAR') {
      this.dodgeTimer = 0;
      this.glbPivot.position.set(0, -0.22, 0.16);
      this.glbPivot.rotation.set(0, Math.PI, bankAngle * 0.45);
      this.glbPivot.scale.set(0.92, 0.92, 0.92);
      if (enteringState) this.applySeatedCarPose();
      windSpeed = Math.max(24, worldSpeed);
    } else if (animState === 'CRASHED') {
      this.dodgeTimer = 0;
      this.glbPivot.position.set(0, -0.18, 0);
      this.glbPivot.rotation.set(0.42, Math.PI, 0.2);
      this.glbPivot.scale.set(1, 1, 1);
      this.playAction('NinjaJump_Start', false, 1.35, 0.04);
      this.mixer.update(dt);
      windSpeed = 2;
    } else if (animState === 'SLIDING') {
      this.dodgeTimer = 0;
      this.glbPivot.position.set(0, 0, 0);
      this.glbPivot.rotation.set(0, Math.PI, bankAngle * 0.45);
      this.glbPivot.scale.set(1, 1, 1);
      if (enteringState) {
        const roll = this.actions.Roll;
        const rollRate = roll
          ? roll.getClip().duration / GAME_CONSTANTS.SLIDE_DURATION
          : 2.45;
        this.playAction('Roll', false, rollRate, 0.03, true);
      }
      this.mixer.update(dt);
      windSpeed = worldSpeed * 1.15;
    } else if (animState === 'JUMPING') {
      this.dodgeTimer = 0;
      this.glbPivot.position.set(0, 0, 0);
      this.glbPivot.rotation.set(-0.08, Math.PI, bankAngle);
      this.glbPivot.scale.set(0.96, 1.05, 0.96);
      this.playAction('NinjaJump_Start', false, 1.45, 0.08);
      this.mixer.update(dt);
      windSpeed = worldSpeed * 1.1;
    } else {
      const effectiveSpeed = animState === 'TITLE' ? 11.4 : worldSpeed;
      const runRate = THREE.MathUtils.clamp(effectiveSpeed / 12.2, 0.88, 1.85);

      if (animState === 'RUNNING' && Math.abs(lateralDelta) > 2.4 && this.dodgeTimer <= 0) {
        const dodgeClip = lateralDelta < 0 ? 'Dodge_left_RM' : 'Dodge_right_RM';
        if (this.actions[dodgeClip]) {
          this.dodgeTimer = 0.28;
          this.playAction(dodgeClip, false, 2.1, 0.05, true);
        }
      }

      if (this.dodgeTimer > 0) {
        this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
        if (this.dodgeTimer === 0) {
          this.playAction(this.getPreferredRunClip(), true, runRate, 0.08);
        }
      } else {
        this.playAction(this.getPreferredRunClip(), true, runRate, 0.1);
      }

      this.glbPivot.position.set(0, 0, 0);
      this.glbPivot.rotation.set(0, Math.PI, bankAngle);
      this.glbPivot.scale.set(squashXZ, squashY, squashXZ);
      this.mixer.update(dt);
      windSpeed = effectiveSpeed;
    }

    const windN = THREE.MathUtils.clamp(windSpeed / 22, 0, 1);
    for (const c of this.chains) {
      c.update(this.time, windN, lateralDelta, vy);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.mixer?.stopAllAction();
    for (const d of this.disposables) d.dispose();
  }
}
