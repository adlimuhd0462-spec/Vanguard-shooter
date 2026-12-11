import * as THREE from 'three';
import type {
  CatwalkDef,
  CoverBlockDef,
  EnemyRole,
  StageConfig,
  WeaponUpgradeType,
} from '../types/game';

export interface CharacterRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  upperBody: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weapon: THREE.Group;
  muzzleAnchor: THREE.Object3D;
  muzzleAnchorAlt?: THREE.Object3D;
  muzzleFlash: THREE.Mesh;
  visorMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  plateTrimMat: THREE.MeshStandardMaterial;
  coverShieldRing?: THREE.Mesh;
  hpBarGroup?: THREE.Group;
  hpBarFill?: THREE.Mesh;
  bossSlamRing?: THREE.Mesh;
}

export function buildOperativeModel(
  shadowTex: THREE.Texture,
  isEnemy: boolean,
  accentHex: number,
  role: EnemyRole = 'standard'
): CharacterRig {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    color: isEnemy
      ? role === 'rusher'
        ? 0x3b2722
        : role === 'sniper'
          ? 0x1e2536
          : 0x2a2f3b
      : 0x334155,
    metalness: 0.65,
    roughness: 0.34,
  });

  const underSuitMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? 0x151821 : 0x111827,
    metalness: 0.15,
    roughness: 0.78,
  });

  const plateTrimMat = new THREE.MeshStandardMaterial({
    color: isEnemy ? 0x475569 : 0x64748b,
    metalness: 0.85,
    roughness: 0.22,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.1,
    metalness: 0.2,
    roughness: 0.18,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.8,
    metalness: 0.1,
    roughness: 0.25,
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.018;
  root.add(shadowPlane);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.78;
  root.add(pelvis);

  const waistMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 0.26),
    underSuitMat
  );
  waistMesh.castShadow = true;
  waistMesh.receiveShadow = true;
  pelvis.add(waistMesh);

  const makeLeg = (side: -1 | 1): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.14, -0.05, 0);

    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.36, 0.18),
      underSuitMat
    );
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    legGroup.add(thigh);

    const kneePad = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.21),
      armorMat
    );
    kneePad.position.set(0, -0.35, 0.02);
    kneePad.castShadow = true;
    legGroup.add(kneePad);

    const shin = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.34, 0.18),
      armorMat
    );
    shin.position.y = -0.53;
    shin.castShadow = true;
    legGroup.add(shin);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.11, 0.27),
      plateTrimMat
    );
    boot.position.set(0, -0.68, 0.04);
    boot.castShadow = true;
    legGroup.add(boot);

    return legGroup;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  pelvis.add(leftLeg, rightLeg);

  const upperBody = new THREE.Group();
  upperBody.position.y = 0.08;
  pelvis.add(upperBody);

  const torsoMain = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.48, 0.32),
    armorMat
  );
  torsoMain.position.y = 0.26;
  torsoMain.castShadow = true;
  torsoMain.receiveShadow = true;
  upperBody.add(torsoMain);

  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.32, 0.08),
    plateTrimMat
  );
  chestPlate.position.set(0, 0.3, 0.17);
  chestPlate.castShadow = true;
  upperBody.add(chestPlate);

  const chestCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.085, 0),
    coreMat
  );
  chestCore.scale.set(1.1, 1.1, 0.55);
  chestCore.position.set(0, 0.31, 0.22);
  upperBody.add(chestCore);

  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.16),
    plateTrimMat
  );
  backpack.position.set(0, 0.28, -0.22);
  backpack.castShadow = true;
  upperBody.add(backpack);

  const pauldronGeo = new THREE.BoxGeometry(0.2, 0.2, 0.28);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  leftPauldron.position.set(-0.34, 0.43, 0);
  leftPauldron.rotation.z = 0.18;
  leftPauldron.castShadow = true;
  upperBody.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  rightPauldron.position.set(0.34, 0.43, 0);
  rightPauldron.rotation.z = -0.18;
  rightPauldron.castShadow = true;
  upperBody.add(rightPauldron);

  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  upperBody.add(head);

  const helmetShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.31, 0.35),
    armorMat
  );
  helmetShell.position.y = 0.15;
  helmetShell.castShadow = true;
  head.add(helmetShell);

  const helmetCrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.08, 0.34),
    plateTrimMat
  );
  helmetCrest.position.set(0, 0.32, -0.01);
  helmetCrest.castShadow = true;
  head.add(helmetCrest);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.09, 0.07),
    visorMat
  );
  visor.position.set(0, 0.16, 0.165);
  head.add(visor);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 0.38, 0.02);
  upperBody.add(leftArm);

  const leftForearm = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.38, 0.16),
    underSuitMat
  );
  leftForearm.position.set(0, -0.16, 0.12);
  leftForearm.rotation.x = -Math.PI / 3.2;
  leftForearm.castShadow = true;
  leftArm.add(leftForearm);

  // Rusher Bot Armored Riot Shield on left arm
  if (isEnemy && role === 'rusher') {
    const shieldBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.88, 0.08),
      plateTrimMat
    );
    shieldBody.position.set(-0.08, -0.12, 0.36);
    shieldBody.castShadow = true;
    leftArm.add(shieldBody);

    const shieldSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.09, 0.1),
      visorMat
    );
    shieldSlit.position.set(-0.08, 0.12, 0.36);
    leftArm.add(shieldSlit);
  }

  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 0.38, 0.02);
  upperBody.add(rightArm);

  const rightForearm = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.38, 0.16),
    underSuitMat
  );
  rightForearm.position.set(0, -0.16, 0.14);
  rightForearm.rotation.x = -Math.PI / 2.6;
  rightForearm.castShadow = true;
  rightArm.add(rightForearm);

  const weapon = new THREE.Group();
  weapon.position.set(-0.04, -0.2, 0.36);
  rightArm.add(weapon);

  const isSniper = isEnemy && role === 'sniper';
  const receiver = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.15, isSniper ? 0.72 : 0.56),
    plateTrimMat
  );
  receiver.position.set(0, 0, isSniper ? 0.18 : 0.12);
  receiver.castShadow = true;
  weapon.add(receiver);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.038, isSniper ? 0.78 : 0.42, 8),
    underSuitMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.02, isSniper ? 0.74 : 0.48);
  barrel.castShadow = true;
  weapon.add(barrel);

  if (isSniper) {
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.32, 8),
      visorMat
    );
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.11, 0.24);
    weapon.add(scope);
  }

  const weaponCoreStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.04, 0.32),
    visorMat
  );
  weaponCoreStrip.position.set(0, 0.03, 0.16);
  weapon.add(weaponCoreStrip);

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.02, isSniper ? 1.12 : 0.72);
  weapon.add(muzzleAnchor);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({
      color: isEnemy ? 0xff6b35 : 0x38bdf8,
      transparent: true,
      opacity: 0.9,
    })
  );
  muzzleFlash.position.copy(muzzleAnchor.position);
  muzzleFlash.visible = false;
  weapon.add(muzzleFlash);

  let coverShieldRing: THREE.Mesh | undefined;
  if (!isEnemy) {
    coverShieldRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.74, 24),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    coverShieldRing.rotation.x = -Math.PI / 2;
    coverShieldRing.position.y = 0.04;
    root.add(coverShieldRing);
  }

  let hpBarGroup: THREE.Group | undefined;
  let hpBarFill: THREE.Mesh | undefined;
  if (isEnemy) {
    hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.08, 0);

    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.96, 0.14),
      new THREE.MeshBasicMaterial({
        color: 0x090d16,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    hpBarGroup.add(bg);

    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(1.02, 0.19),
      new THREE.MeshBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      })
    );
    border.position.z = -0.004;
    hpBarGroup.add(border);

    const fillGeo = new THREE.PlaneGeometry(0.88, 0.085);
    fillGeo.translate(0.44, 0, 0);
    hpBarFill = new THREE.Mesh(
      fillGeo,
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
      })
    );
    hpBarFill.position.set(-0.44, 0, 0.006);
    hpBarGroup.add(hpBarFill);

    root.add(hpBarGroup);
  }

  return {
    root,
    pelvis,
    upperBody,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weapon,
    muzzleAnchor,
    muzzleFlash,
    visorMat,
    coreMat,
    armorMat,
    plateTrimMat,
    coverShieldRing,
    hpBarGroup,
    hpBarFill,
  };
}

export function buildBossMechModel(shadowTex: THREE.Texture): CharacterRig {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x2d1b24,
    metalness: 0.72,
    roughness: 0.3,
  });

  const underSuitMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    metalness: 0.2,
    roughness: 0.75,
  });

  const plateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.88,
    roughness: 0.22,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xff2d55,
    emissive: 0xff1e42,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff453a,
    emissive: 0xff3b30,
    emissiveIntensity: 2.2,
    roughness: 0.22,
  });

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.8,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // Boss ground-slam telegraph ring
  const bossSlamRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.08, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  bossSlamRing.rotation.x = -Math.PI / 2;
  bossSlamRing.position.y = 0.035;
  bossSlamRing.visible = false;
  root.add(bossSlamRing);

  const pelvis = new THREE.Group();
  pelvis.position.y = 1.2;
  root.add(pelvis);

  const waist = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.28, 0.56),
    underSuitMat
  );
  waist.castShadow = true;
  pelvis.add(waist);

  const makeMechLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.34, -0.08, 0);

    const thigh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.54, 0.34),
      armorMat
    );
    thigh.position.y = -0.27;
    thigh.castShadow = true;
    leg.add(thigh);

    const shin = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.52, 0.38),
      plateTrimMat
    );
    shin.position.set(0, -0.78, 0.04);
    shin.castShadow = true;
    leg.add(shin);

    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.18, 0.52),
      underSuitMat
    );
    foot.position.set(0, -1.04, 0.08);
    foot.castShadow = true;
    leg.add(foot);

    return leg;
  };

  const leftLeg = makeMechLeg(-1);
  const rightLeg = makeMechLeg(1);
  pelvis.add(leftLeg, rightLeg);

  const upperBody = new THREE.Group();
  upperBody.position.y = 0.14;
  pelvis.add(upperBody);

  // Heavy Chassis
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.92, 0.72),
    armorMat
  );
  torso.position.y = 0.48;
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  const frontCowl = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.62, 0.16),
    plateTrimMat
  );
  frontCowl.position.set(0, 0.52, 0.38);
  frontCowl.castShadow = true;
  upperBody.add(frontCowl);

  const reactorCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.14, 12),
    coreMat
  );
  reactorCore.rotation.x = Math.PI / 2;
  reactorCore.position.set(0, 0.52, 0.44);
  upperBody.add(reactorCore);

  // Shoulder missile pods
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.54),
      plateTrimMat
    );
    pod.position.set(side * 0.78, 0.88, -0.05);
    pod.castShadow = true;
    upperBody.add(pod);

    const podGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.14, 0.06),
      visorMat
    );
    podGlow.position.set(side * 0.78, 0.92, 0.23);
    upperBody.add(podGlow);
  }

  // Mech armored head dome & visor slit
  const head = new THREE.Group();
  head.position.set(0, 0.96, 0.06);
  upperBody.add(head);

  const headShell = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.34, 0.48),
    armorMat
  );
  headShell.position.y = 0.17;
  headShell.castShadow = true;
  head.add(headShell);

  const visorSlit = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.1, 0.08),
    visorMat
  );
  visorSlit.position.set(0, 0.18, 0.24);
  head.add(visorSlit);

  // Dual Arm Plasma Cannons
  const buildCannonArm = (side: -1 | 1): { arm: THREE.Group; muzzle: THREE.Object3D } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.76, 0.56, 0.08);
    upperBody.add(arm);

    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.32, 0.78),
      plateTrimMat
    );
    housing.position.set(0, -0.08, 0.24);
    housing.castShadow = true;
    arm.add(housing);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.56, 10),
      underSuitMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.08, 0.76);
    barrel.castShadow = true;
    arm.add(barrel);

    const coil = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.09, 0.42),
      visorMat
    );
    coil.position.set(0, -0.04, 0.32);
    arm.add(coil);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, -0.08, 1.08);
    arm.add(muzzle);

    return { arm, muzzle };
  };

  const leftBuilt = buildCannonArm(-1);
  const rightBuilt = buildCannonArm(1);

  const weapon = new THREE.Group();
  rightBuilt.arm.add(weapon);

  const muzzleFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff453a, transparent: true, opacity: 0.9 })
  );
  muzzleFlash.visible = false;
  rightBuilt.arm.add(muzzleFlash);

  // Segmented 3D health bar above mech
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 3.05, 0);

  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.22),
    new THREE.MeshBasicMaterial({
      color: 0x090d16,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    })
  );
  hpBarGroup.add(bg);

  const fillGeo = new THREE.PlaneGeometry(1.78, 0.14);
  fillGeo.translate(0.89, 0, 0);
  const hpBarFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
  );
  hpBarFill.position.set(-0.89, 0, 0.008);
  hpBarGroup.add(hpBarFill);
  root.add(hpBarGroup);

  return {
    root,
    pelvis,
    upperBody,
    head,
    leftLeg,
    rightLeg,
    leftArm: leftBuilt.arm,
    rightArm: rightBuilt.arm,
    weapon,
    muzzleAnchor: rightBuilt.muzzle,
    muzzleAnchorAlt: leftBuilt.muzzle,
    muzzleFlash,
    visorMat,
    coreMat,
    armorMat,
    plateTrimMat,
    hpBarGroup,
    hpBarFill,
    bossSlamRing,
  };
}

export interface CoverVisualRef {
  group: THREE.Group;
  woodMat?: THREE.MeshStandardMaterial;
}

export function buildCoverBlockModel(
  def: CoverBlockDef,
  hazardTex: THREE.Texture
): CoverVisualRef {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);

  if (def.style === 'wood') {
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xa16207,
      metalness: 0.05,
      roughness: 0.85,
    });
    const braceMat = new THREE.MeshStandardMaterial({
      color: 0x292524,
      metalness: 0.65,
      roughness: 0.42,
    });

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.08, def.height - 0.06, def.depth - 0.08),
      woodMat
    );
    core.position.y = def.height / 2;
    core.castShadow = true;
    core.receiveShadow = true;
    group.add(core);

    // Timber slats & corner braces
    for (const sy of [0.2, def.height * 0.52, def.height - 0.14]) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(def.width, 0.12, def.depth),
        woodMat
      );
      slat.position.y = sy;
      slat.castShadow = true;
      group.add(slat);
    }

    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, def.height, def.depth + 0.02),
        braceMat
      );
      post.position.set(sx * (def.width / 2 - 0.07), def.height / 2, 0);
      post.castShadow = true;
      group.add(post);
    }

    return { group, woodMat };
  }

  const concreteMat = new THREE.MeshStandardMaterial({
    color: def.style === 'barrier' ? 0x475569 : 0x334155,
    metalness: 0.2,
    roughness: 0.84,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: def.isEnemyCover ? 0x3f2e38 : 0x1e293b,
    metalness: 0.78,
    roughness: 0.28,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    metalness: 0.35,
    roughness: 0.48,
  });

  if (def.style === 'barrier') {
    const baseFoot = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, 0.22, def.depth),
      concreteMat
    );
    baseFoot.position.y = 0.11;
    baseFoot.castShadow = true;
    baseFoot.receiveShadow = true;
    group.add(baseFoot);

    const mainWall = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.12, def.height - 0.28, def.depth * 0.72),
      concreteMat
    );
    mainWall.position.y = 0.22 + (def.height - 0.28) / 2;
    mainWall.castShadow = true;
    mainWall.receiveShadow = true;
    group.add(mainWall);

    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.04, 0.12, def.depth * 0.84),
      steelMat
    );
    topCap.position.y = def.height - 0.06;
    topCap.castShadow = true;
    topCap.receiveShadow = true;
    group.add(topCap);

    const frontPlate = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.76, def.height * 0.56, 0.06),
      steelMat
    );
    frontPlate.position.set(0, def.height * 0.52, def.depth * 0.38);
    frontPlate.castShadow = true;
    group.add(frontPlate);

    const hazardStrip = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.88, 0.11, def.depth * 0.76),
      trimMat
    );
    hazardStrip.position.y = 0.28;
    group.add(hazardStrip);
  } else {
    const crateCore = new THREE.Mesh(
      new THREE.BoxGeometry(def.width - 0.08, def.height - 0.06, def.depth - 0.08),
      steelMat
    );
    crateCore.position.y = def.height / 2;
    crateCore.castShadow = true;
    crateCore.receiveShadow = true;
    group.add(crateCore);

    const topLid = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, 0.12, def.depth),
      concreteMat
    );
    topLid.position.y = def.height - 0.06;
    topLid.castShadow = true;
    topLid.receiveShadow = true;
    group.add(topLid);

    const baseSkid = new THREE.Mesh(
      new THREE.BoxGeometry(def.width, 0.12, def.depth),
      concreteMat
    );
    baseSkid.position.y = 0.06;
    baseSkid.castShadow = true;
    baseSkid.receiveShadow = true;
    group.add(baseSkid);

    const band = new THREE.Mesh(
      new THREE.BoxGeometry(def.width + 0.01, 0.13, def.depth + 0.01),
      trimMat
    );
    band.position.y = def.height * 0.52;
    group.add(band);

    const ribGeo = new THREE.BoxGeometry(0.14, def.height - 0.04, 0.14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rib = new THREE.Mesh(ribGeo, concreteMat);
        rib.position.set(
          sx * (def.width / 2 - 0.05),
          def.height / 2,
          sz * (def.depth / 2 - 0.05)
        );
        rib.castShadow = true;
        group.add(rib);
      }
    }
  }

  return { group };
}

export function buildCatwalkModel(def: CatwalkDef, hazardTex: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.32,
  });

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.6,
    roughness: 0.5,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.5,
    metalness: 0.2,
  });

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(def.width, 0.22, def.length),
    deckMat
  );
  deck.position.y = def.y - 0.11;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const edgeTrim = new THREE.Mesh(
    new THREE.BoxGeometry(def.width + 0.04, 0.12, def.length + 0.04),
    trimMat
  );
  edgeTrim.position.y = def.y - 0.16;
  group.add(edgeTrim);

  // Support pillars
  for (const sz of [-def.length / 2 + 0.6, def.length / 2 - 0.6]) {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, def.y - 0.2, 0.32),
      steelMat
    );
    col.position.set(0, (def.y - 0.2) / 2, sz);
    col.castShadow = true;
    group.add(col);
  }

  // Waist-high railing on outer edge
  const outerSign = def.x < 0 ? -1 : 1;
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.85, def.length),
    steelMat
  );
  rail.position.set(outerSign * (def.width / 2 - 0.08), def.y + 0.42, 0);
  rail.castShadow = true;
  group.add(rail);

  return group;
}

export interface ArenaVisualRefs {
  group: THREE.Group;
  extractionRingMat: THREE.MeshStandardMaterial;
  extractionBeaconMat: THREE.MeshBasicMaterial;
  extractionBeam: THREE.Mesh;
  extractionPylons: THREE.MeshStandardMaterial[];
  spotlights: THREE.Group[];
}

export function buildStageArena(
  config: StageConfig,
  floorMap: THREE.Texture,
  floorRoughness: THREE.Texture,
  hazardTex: THREE.Texture
): ArenaVisualRefs {
  const group = new THREE.Group();

  const corridorWidth = config.halfWidth * 2 + 1.4;
  const corridorLength = config.southZ - config.northZ + 4;
  const corridorCenterZ = (config.southZ + config.northZ) / 2;

  const floorTex = floorMap.clone();
  floorTex.needsUpdate = true;
  floorTex.repeat.set(
    config.arenaTheme === 'helipad' ? 9 : 6,
    Math.round(corridorLength / 2.2)
  );
  const roughTex = floorRoughness.clone();
  roughTex.needsUpdate = true;
  roughTex.repeat.copy(floorTex.repeat);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughnessMap: roughTex,
    color:
      config.arenaTheme === 'reactor'
        ? 0xcbd5e1
        : config.arenaTheme === 'helipad'
          ? 0x94a3b8
          : 0xffffff,
    roughness: 0.52,
    metalness: 0.62,
  });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(corridorWidth, corridorLength),
    floorMat
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, corridorCenterZ);
  floor.receiveShadow = true;
  group.add(floor);

  const accentColor =
    config.arenaTheme === 'reactor'
      ? 0xf59e0b
      : config.arenaTheme === 'helipad'
        ? 0xf43f5e
        : 0x0ea5e9;

  if (config.arenaTheme !== 'helipad') {
    const laneStripMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.5,
      roughness: 0.4,
      metalness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const laneStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, corridorLength - 8),
      laneStripMat
    );
    laneStrip.rotation.x = -Math.PI / 2;
    laneStrip.position.set(0, 0.008, corridorCenterZ);
    group.add(laneStrip);
  } else {
    // Stage 3 Helipad "H" & Octagonal Deck Markings
    const helipadRing = new THREE.Mesh(
      new THREE.RingGeometry(6.2, 6.65, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    helipadRing.rotation.x = -Math.PI / 2;
    helipadRing.position.set(0, 0.015, -7);
    group.add(helipadRing);

    const hBarMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
    });
    for (const sx of [-1.4, 1.4]) {
      const leg = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 5.2), hBarMat);
      leg.rotation.x = -Math.PI / 2;
      leg.position.set(sx, 0.016, -7);
      group.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.55), hBarMat);
    cross.rotation.x = -Math.PI / 2;
    cross.position.set(0, 0.016, -7);
    group.add(cross);
  }

  // Side parapet walls
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.45,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.8,
    roughness: 0.25,
  });
  const wallStripLightMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.4,
  });

  for (const side of [-1, 1]) {
    const xPos = side * (config.halfWidth + 0.55);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, config.arenaTheme === 'helipad' ? 1.15 : 1.55, corridorLength),
      wallMat
    );
    wall.position.set(xPos, config.arenaTheme === 'helipad' ? 0.575 : 0.775, corridorCenterZ);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.14, corridorLength),
      capMat
    );
    cap.position.set(xPos, config.arenaTheme === 'helipad' ? 1.18 : 1.58, corridorCenterZ);
    cap.castShadow = true;
    group.add(cap);

    const lightStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, corridorLength - 2),
      wallStripLightMat
    );
    lightStrip.position.set(side * (config.halfWidth + 0.18), 0.75, corridorCenterZ);
    group.add(lightStrip);
  }

  for (const zEnd of [config.southZ + 1.2, config.northZ - 1.2]) {
    const endWall = new THREE.Mesh(
      new THREE.BoxGeometry(corridorWidth + 1.0, 1.45, 0.8),
      wallMat
    );
    endWall.position.set(0, 0.725, zEnd);
    endWall.castShadow = true;
    endWall.receiveShadow = true;
    group.add(endWall);
  }

  const gantryMat = new THREE.MeshStandardMaterial({
    color: 0x263144,
    metalness: 0.72,
    roughness: 0.35,
  });
  const overheadLampMat = new THREE.MeshStandardMaterial({
    color: config.arenaTheme === 'reactor' ? 0xfef3c7 : 0xe0f2fe,
    emissive: config.arenaTheme === 'reactor' ? 0xf59e0b : 0xbae6fd,
    emissiveIntensity: 1.5,
  });

  const spotlights: THREE.Group[] = [];

  if (config.arenaTheme !== 'helipad') {
    for (let z = 14; z >= config.northZ + 4; z -= 10) {
      const arch = new THREE.Group();
      arch.position.set(0, 0, z);

      for (const side of [-1, 1]) {
        const col = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 6.2, 0.65),
          gantryMat
        );
        col.position.set(side * (config.halfWidth + 0.55), 3.1, 0);
        col.castShadow = true;
        arch.add(col);
      }

      const crossBeam = new THREE.Mesh(
        new THREE.BoxGeometry(corridorWidth + 0.8, 0.45, 0.55),
        gantryMat
      );
      crossBeam.position.set(0, 6.1, 0);
      crossBeam.castShadow = true;
      arch.add(crossBeam);

      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 0.1, 0.24),
        overheadLampMat
      );
      lamp.position.set(0, 5.85, 0);
      arch.add(lamp);

      group.add(arch);
    }
  } else {
    // Stage 3 Helipad Corner Spotlight Towers with Volumetric Beams
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const spotPositions = [
      { x: -config.halfWidth - 0.5, z: -22 },
      { x: config.halfWidth + 0.5, z: -22 },
      { x: -config.halfWidth - 0.5, z: 4 },
      { x: config.halfWidth + 0.5, z: 4 },
    ];
    for (const sp of spotPositions) {
      const tower = new THREE.Group();
      tower.position.set(sp.x, 0, sp.z);

      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.5, 7.5, 0.5), gantryMat);
      mast.position.y = 3.75;
      tower.add(mast);

      const head = new THREE.Group();
      head.position.set(0, 7.3, 0);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.7), gantryMat);
      head.add(housing);

      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(3.2, 16, 16, 1, true),
        beamMat
      );
      cone.position.set(0, -8, 0);
      cone.rotation.z = sp.x < 0 ? 0.35 : -0.35;
      head.add(cone);

      tower.add(head);
      spotlights.push(head);
      group.add(tower);
    }
  }

  // Stage 2 Catwalks
  for (const cw of config.catwalks) {
    group.add(buildCatwalkModel(cw, hazardTex));
  }

  // Distant architectural skyline silhouettes
  const skylineMat = new THREE.MeshStandardMaterial({
    color: config.arenaTheme === 'helipad' ? 0x090f1d : 0x0f172a,
    metalness: 0.3,
    roughness: 0.85,
  });
  const windowLitMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.9,
  });

  const skylineConfigs = [
    { x: -18, z: 6, w: 6, h: 15, d: 10 },
    { x: -21, z: -14, w: 8, h: 22, d: 12 },
    { x: -18, z: -34, w: 7, h: 17, d: 10 },
    { x: 18, z: 8, w: 7, h: 16, d: 11 },
    { x: 21, z: -12, w: 8, h: 24, d: 12 },
    { x: 18, z: -34, w: 6, h: 15, d: 9 },
    { x: -7, z: config.northZ - 16, w: 10, h: 24, d: 8 },
    { x: 8, z: config.northZ - 18, w: 9, h: 19, d: 8 },
  ];
  for (const b of skylineConfigs) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), skylineMat);
    tower.position.set(b.x, b.h / 2 - 6, b.z);
    group.add(tower);

    const beacon = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.4, 0.25, 0.25), windowLitMat);
    beacon.position.set(b.x, b.h - 6.3, b.z + b.d / 2 - 0.1);
    group.add(beacon);
  }

  // Start Pad (Green)
  const startGroup = new THREE.Group();
  startGroup.position.set(config.startPad.x, 0.02, config.startPad.z);

  const startBase = new THREE.Mesh(
    new THREE.CylinderGeometry(config.startPad.radius, config.startPad.radius + 0.25, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 })
  );
  startBase.position.y = 0.04;
  startBase.receiveShadow = true;
  startGroup.add(startBase);

  const startGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(config.startPad.radius - 0.45, config.startPad.radius - 0.12, 32),
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 2.2,
      side: THREE.DoubleSide,
    })
  );
  startGlowRing.rotation.x = -Math.PI / 2;
  startGlowRing.position.y = 0.085;
  startGroup.add(startGlowRing);

  const startInnerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(config.startPad.radius - 0.55, 24),
    new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x059669,
      emissiveIntensity: 0.7,
      roughness: 0.4,
    })
  );
  startInnerDisc.rotation.x = -Math.PI / 2;
  startInnerDisc.position.y = 0.082;
  startGroup.add(startInnerDisc);

  group.add(startGroup);

  // Extraction Pad (Gold)
  const extGroup = new THREE.Group();
  extGroup.position.set(config.extractionPad.x, 0.02, config.extractionPad.z);

  const extBase = new THREE.Mesh(
    new THREE.CylinderGeometry(
      config.extractionPad.radius,
      config.extractionPad.radius + 0.3,
      0.1,
      8
    ),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.28 })
  );
  extBase.position.y = 0.05;
  extBase.receiveShadow = true;
  extGroup.add(extBase);

  const extractionRingMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    side: THREE.DoubleSide,
  });
  const extRing = new THREE.Mesh(
    new THREE.RingGeometry(
      config.extractionPad.radius - 0.5,
      config.extractionPad.radius - 0.12,
      32
    ),
    extractionRingMat
  );
  extRing.rotation.x = -Math.PI / 2;
  extRing.position.y = 0.105;
  extGroup.add(extRing);

  const extHazardTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(
      config.extractionPad.radius + 0.31,
      config.extractionPad.radius + 0.34,
      0.06,
      8
    ),
    new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.5, metalness: 0.3 })
  );
  extHazardTrim.position.y = 0.03;
  extGroup.add(extHazardTrim);

  const extractionBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const extractionBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(
      config.extractionPad.radius - 0.45,
      config.extractionPad.radius - 0.35,
      5.5,
      24,
      1,
      true
    ),
    extractionBeaconMat
  );
  extractionBeam.position.y = 2.75;
  extGroup.add(extractionBeam);

  const extractionPylons: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const px = Math.cos(angle) * (config.extractionPad.radius + 0.15);
    const pz = Math.sin(angle) * (config.extractionPad.radius + 0.15);

    const pylonBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.9, 0.22),
      gantryMat
    );
    pylonBody.position.set(px, 0.45, pz);
    pylonBody.castShadow = true;
    extGroup.add(pylonBody);

    const pylonTipMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.5,
    });
    extractionPylons.push(pylonTipMat);
    const pylonTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.16, 0.24),
      pylonTipMat
    );
    pylonTip.position.set(px, 0.94, pz);
    extGroup.add(pylonTip);
  }

  group.add(extGroup);

  return {
    group,
    extractionRingMat,
    extractionBeaconMat,
    extractionBeam,
    extractionPylons,
    spotlights,
  };
}

export interface BarrelVisualRefs {
  root: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  bodyMat: THREE.MeshStandardMaterial;
}

export function buildExplosiveBarrelModel(
  shadowTex: THREE.Texture,
  hazardTex: THREE.Texture
): BarrelVisualRefs {
  const root = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.016;
  root.add(shadowPlane);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    metalness: 0.48,
    roughness: 0.32,
  });

  const steelRimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.25,
  });

  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    metalness: 0.3,
    roughness: 0.5,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff2d20,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 1.04, 16),
    bodyMat
  );
  drum.position.y = 0.52;
  drum.castShadow = true;
  drum.receiveShadow = true;
  root.add(drum);

  for (const ry of [0.07, 0.98]) {
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.385, 0.385, 0.09, 16),
      steelRimMat
    );
    rim.position.y = ry;
    rim.castShadow = true;
    root.add(rim);
  }

  for (const ry of [0.35, 0.72]) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.365, 0.024, 8, 18),
      steelRimMat
    );
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    root.add(rib);
  }

  const hazardBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.368, 0.368, 0.16, 16, 1, true),
    hazardMat
  );
  hazardBand.position.y = 0.53;
  root.add(hazardBand);

  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.1, 12),
    beaconMat
  );
  topCap.position.y = 1.07;
  root.add(topCap);

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.56, 24),
    new THREE.MeshBasicMaterial({
      color: 0xff453a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.025;
  root.add(groundRing);

  return { root, beaconMat, bodyMat };
}

export interface MedkitVisualRefs {
  root: THREE.Group;
  caseGroup: THREE.Group;
  crossMat: THREE.MeshStandardMaterial;
}

export function buildMedkitModel(shadowTex: THREE.Texture): MedkitVisualRefs {
  const root = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.016;
  root.add(shadowPlane);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.52, 24),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.025;
  root.add(floorRing);

  const caseGroup = new THREE.Group();
  caseGroup.position.y = 0.72;
  root.add(caseGroup);

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.25,
    roughness: 0.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    metalness: 0.6,
    roughness: 0.3,
  });

  const crossMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.28), shellMat);
  body.castShadow = true;
  caseGroup.add(body);

  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.1), trimMat);
  handle.position.y = 0.26;
  caseGroup.add(handle);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 0.3), trimMat);
  band.position.y = -0.1;
  caseGroup.add(band);

  for (const sz of [-1, 1]) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.04), crossMat);
    vBar.position.set(0, 0.03, sz * 0.15);
    caseGroup.add(vBar);

    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), crossMat);
    hBar.position.set(0, 0.03, sz * 0.15);
    caseGroup.add(hBar);
  }

  return { root, caseGroup, crossMat };
}

export interface UpgradeVisualRefs {
  root: THREE.Group;
  coreGroup: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

export function buildWeaponUpgradeModel(
  shadowTex: THREE.Texture,
  type: Exclude<WeaponUpgradeType, 'none'>
): UpgradeVisualRefs {
  const root = new THREE.Group();
  const hex = type === 'rapid' ? 0xa855f7 : 0xf59e0b;

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.016;
  root.add(shadowPlane);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.58, 24),
    new THREE.MeshBasicMaterial({
      color: hex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.025;
  root.add(floorRing);

  const coreGroup = new THREE.Group();
  coreGroup.position.y = 0.78;
  root.add(coreGroup);

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.85,
    roughness: 0.22,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 2.4,
    roughness: 0.18,
  });

  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
  orb.castShadow = true;
  coreGroup.add(orb);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 8, 24), frameMat);
  ring1.rotation.x = Math.PI / 4;
  coreGroup.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.028, 8, 24), glowMat);
  ring2.rotation.y = Math.PI / 4;
  coreGroup.add(ring2);

  return { root, coreGroup, glowMat };
}

export interface AmmoCellVisualRefs {
  root: THREE.Group;
  cellGroup: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
}

export function buildAmmoCellModel(shadowTex: THREE.Texture): AmmoCellVisualRefs {
  const root = new THREE.Group();

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.016;
  root.add(shadowPlane);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(0.34, 0.44, 20),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.024;
  root.add(floorRing);

  const cellGroup = new THREE.Group();
  cellGroup.position.y = 0.58;
  root.add(cellGroup);

  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.8,
    roughness: 0.25,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.4,
    roughness: 0.18,
  });

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 12), coreMat);
  core.castShadow = true;
  cellGroup.add(core);

  for (const cy of [-0.21, 0.21]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12), capMat);
    cap.position.y = cy;
    cap.castShadow = true;
    cellGroup.add(cap);
  }

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 8, 18), coreMat);
  halo.rotation.x = Math.PI / 3;
  cellGroup.add(halo);

  return { root, cellGroup, coreMat };
}

