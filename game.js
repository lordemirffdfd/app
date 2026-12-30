(() => {
  const root = document.getElementById("gameRoot");
  const scoreElement = document.getElementById("score");
  const hitsElement = document.getElementById("hits");
  const missesElement = document.getElementById("misses");
  const accuracyElement = document.getElementById("accuracy");
  const accuracyBar = document.getElementById("accuracyBar");
  const ammoElement = document.getElementById("ammo");
  const reserveElement = document.getElementById("reserve");
  const ammoDivider = document.getElementById("ammoDivider");
  const ammoTypeElement = document.getElementById("ammoType");
  const weaponNameElement = document.getElementById("weaponName");
  const weaponTypeElement = document.getElementById("weaponType");
  const weaponPanel = document.querySelector(".weapon");
  const mapNameElement = document.getElementById("mapName");
  const mapSubtitleElement = document.getElementById("mapSubtitle");
  const startMapNameElement = document.getElementById("startMapName");
  const bossHealthPanel = document.getElementById("bossHealth");
  const bossHealthText = document.getElementById("bossHealthText");
  const bossHealthBar = document.getElementById("bossHealthBar");
  const scopeOverlay = document.getElementById("scopeOverlay");
  const levelDisplay = document.getElementById("levelDisplay");
  const enemiesLeftDisplay = document.getElementById("enemiesLeft");
  const enemiesLeftCard = document.getElementById("enemiesLeftCard");
  const roundState = document.getElementById("roundState");
  const startScreen = document.getElementById("startScreen");
  const endScreen = document.getElementById("endScreen");
  const healthElement = document.getElementById("health");
  const healthBar = document.getElementById("healthBar");
  const damageFlash = document.getElementById("damageFlash");
  const hitMarker = document.getElementById("hitMarker");
  const toast = document.getElementById("toast");
  const reloadBar = document.getElementById("reloadBar");
  const keys = new Set();
  let fireHeld = false;
  const enemies = [];
  const projectiles = [];
  const obstacles = [];
  const solidMeshes = [];
  const clouds = [];
  let bossEnemy = null;
  const raycaster = new THREE.Raycaster();
  const clock = new THREE.Clock();
  const mapConfigs = {
    1: {
      name: "DUSTFRONT", subtitle: "DESERT FORTRESS", spawn: [0, 25], bounds: [34.8, 28.8],
      bossSpawn: [0, -18],
      enemies: [[0, -9], [-12, -12], [12, -12], [-14, 0], [14, 0], [0, -20], [-10, 9], [10, 9], [-15, -20], [15, -20], [-14, 18], [14, 18]]
    },
    2: {
      name: "HARBOR 09", subtitle: "CONTAINER YARD", spawn: [0, 22], bounds: [28.8, 23.8],
      bossSpawn: [0, -16],
      enemies: [[0, -9], [-12, -12], [12, -12], [-14, 0], [14, 0], [0, -18], [-10, 8], [10, 8], [-13, -18], [13, -18], [-13, 16], [13, 16]]
    }
  };
  let selectedMap = 1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x70a8d7);
  scene.fog = new THREE.Fog(0x70a8d7, 75, 155);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0, 1.7, 25);
  camera.rotation.order = "YXZ";

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xdce9dc, 0x303a34, 0.68));
  const sun = new THREE.DirectionalLight(0xffe6c6, 0.9);
  sun.position.set(-7, 12, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 36;
  sun.shadow.camera.bottom = -36;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  function makeSurfaceTexture(base, fleck, seed, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const paint = canvas.getContext("2d");
    paint.fillStyle = base;
    paint.fillRect(0, 0, 256, 256);
    let value = seed;
    const random = () => {
      value = (value * 16807) % 2147483647;
      return (value - 1) / 2147483646;
    };
    for (let i = 0; i < 950; i++) {
      const shade = random() > 0.55 ? fleck : "#18201b";
      paint.globalAlpha = 0.035 + random() * 0.09;
      paint.fillStyle = shade;
      const size = 1 + random() * 5;
      paint.fillRect(random() * 256, random() * 256, size, size * (0.4 + random()));
    }
    paint.globalAlpha = 0.1;
    paint.strokeStyle = "#d5d5c6";
    paint.lineWidth = 1;
    for (let y = 0; y < 256; y += 64) {
      paint.beginPath();
      paint.moveTo(0, y);
      paint.lineTo(256, y);
      paint.stroke();
    }
    paint.globalAlpha = 1;
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  }

  const materials = {
    floor: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#92764d", "#c9a76b", 47, 25, 23), color: 0xffffff, roughness: 0.96 }),
    wall: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#725a3c", "#b28c5a", 89, 3, 2), color: 0xffffff, roughness: 0.86 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a3432, roughness: 0.94 }),
    concrete: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#66543b", "#af9062", 127, 2, 2), color: 0xffffff, roughness: 0.9 }),
    sand: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#94764c", "#c9a66e", 179, 2, 2), color: 0xffffff, roughness: 0.95 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x4c5754, roughness: 0.7, metalness: 0.25 }),
    target: new THREE.MeshStandardMaterial({ color: 0xc36a4c, roughness: 0.68, metalness: 0.06, emissive: 0x35120c }),
    targetLight: new THREE.MeshStandardMaterial({ color: 0xf6be71, roughness: 0.35, emissive: 0x62320b })
  };
  const harborMaterials = {
    floor: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#4d5b59", "#87918a", 263, 22, 19), roughness: 0.94 }),
    wall: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#52605d", "#8d9991", 293, 3, 2), roughness: 0.8, metalness: 0.12 }),
    concrete: new THREE.MeshStandardMaterial({ map: makeSurfaceTexture("#454f4e", "#8a9187", 317, 2, 2), roughness: 0.89 }),
    sand: new THREE.MeshStandardMaterial({ color: 0x536a6a, roughness: 0.68, metalness: 0.32 }),
    containerBlue: new THREE.MeshStandardMaterial({ color: 0x315c68, roughness: 0.68, metalness: 0.35 }),
    containerRed: new THREE.MeshStandardMaterial({ color: 0x75463b, roughness: 0.72, metalness: 0.28 }),
    containerOlive: new THREE.MeshStandardMaterial({ color: 0x626647, roughness: 0.76, metalness: 0.24 })
  };

  function makeCloudTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const paint = canvas.getContext("2d");
    const puffs = [
      [95, 155, 95, 62], [175, 112, 115, 82], [270, 125, 125, 92],
      [365, 150, 100, 68], [225, 175, 165, 52]
    ];
    for (const [x, y, rx, ry] of puffs) {
      const gradient = paint.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
      gradient.addColorStop(0, "rgba(255,255,255,.92)");
      gradient.addColorStop(0.55, "rgba(255,255,255,.7)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      paint.fillStyle = gradient;
      paint.beginPath();
      paint.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      paint.fill();
    }
    return new THREE.CanvasTexture(canvas);
  }

  const cloudTexture = makeCloudTexture();
  function addCloud(x, y, z, width, height, phase) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTexture,
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false
    }));
    sprite.position.set(x, y, z);
    sprite.scale.set(width, height, 1);
    sprite.userData = { originX: x, phase, speed: 0.018 + Math.random() * 0.012 };
    worldGroup.add(sprite);
    clouds.push(sprite);
  }

  function box(name, x, y, z, width, height, depth, material, collidable = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    if (collidable) {
      obstacles.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
      solidMeshes.push(mesh);
    }
    return mesh;
  }

  function makeEnvironment(mapId = 1) {
    while (worldGroup.children.length) {
      const object = worldGroup.children[0];
      worldGroup.remove(object);
      object.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.isSprite && child.material) child.material.dispose();
      });
    }
    obstacles.length = 0;
    solidMeshes.length = 0;
    clouds.length = 0;
    const palette = mapId === 1 ? materials : harborMaterials;
    const map = mapConfigs[mapId];
    scene.background.set(mapId === 1 ? 0x70a8d7 : 0x849bad);
    scene.fog.color.set(mapId === 1 ? 0x70a8d7 : 0x849bad);
    scene.fog.near = mapId === 1 ? 75 : 55;
    scene.fog.far = mapId === 1 ? 155 : 125;
    sun.color.set(mapId === 1 ? 0xffe6c6 : 0xc9d9e8);

    [
      [-35, 18, -56, 23, 10], [-12, 22, -72, 30, 13],
      [16, 17, -58, 25, 11], [39, 23, -68, 32, 14],
      [55, 16, -24, 24, 10], [-54, 21, -19, 30, 13],
      [-38, 17, 40, 24, 10], [30, 23, 55, 31, 14],
      [0, 19, 67, 25, 11]
    ].forEach(([x, y, z, width, height], index) => addCloud(x, y, z, width, height, index * 1.4));

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(mapId === 1 ? 112 : 86, mapId === 1 ? 100 : 76), palette.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.035;
    floor.receiveShadow = true;
    worldGroup.add(floor);

    const grid = new THREE.GridHelper(mapId === 1 ? 100 : 76, mapId === 1 ? 50 : 38, mapId === 1 ? 0x9d8b6a : 0x86928c, mapId === 1 ? 0x8e7e60 : 0x74817c);
    grid.position.y = 0.008;
    grid.material.transparent = true;
    grid.material.opacity = 0.025;
    worldGroup.add(grid);

    if (mapId === 1) {

    const arenaWall = (x, y, z, w, h, d, mat = palette.wall) => box("wall", x, y, z, w, h, d, mat, true);
    arenaWall(0, 2.4, -30.5, 72, 4.8, 1.2, palette.concrete);
    arenaWall(-36, 2.4, 0, 1.2, 4.8, 62, palette.concrete);
    arenaWall(36, 2.4, 0, 1.2, 4.8, 62, palette.concrete);
    arenaWall(-19, 2.4, 30.5, 34, 4.8, 1.2, palette.concrete);
    arenaWall(19, 2.4, 30.5, 34, 4.8, 1.2, palette.concrete);

    for (const [x, z, width, depth, height] of [
      [-24, -19, 12, 14, 7], [24, -19, 12, 14, 7],
      [-24, 17, 12, 16, 7], [24, 17, 12, 16, 7]
    ]) {
      arenaWall(x, height / 2, z, width, height, depth, palette.wall);
      box("roof-edge", x, height + 0.12, z, width + 0.5, 0.24, depth + 0.5, palette.concrete);
    }
    for (const x of [-24, 24]) {
      box("adobe-door", x, 1.35, -11.88, 1.8, 2.7, 0.08, materials.dark);
      box("adobe-window", x - 3.4, 3.1, -11.88, 1.25, 0.9, 0.08, materials.steel);
      box("adobe-window", x + 3.4, 3.1, -11.88, 1.25, 0.9, 0.08, materials.steel);
      box("window-awning", x, 3.75, -11.72, 9.2, 0.18, 0.75, materials.target);
    }

    for (const [x, z, w, h, d] of [
      [-10, -18, 4.6, 1.7, 2.6], [10, -18, 4.6, 1.7, 2.6],
      [-8.5, -5, 4.2, 1.4, 2.4], [8.5, -5, 4.2, 1.4, 2.4],
      [-13, 8, 4.8, 1.6, 2.5], [13, 8, 4.8, 1.6, 2.5],
      [-7, 18, 3.5, 1.3, 2], [7, 18, 3.5, 1.3, 2],
      [-17, 0, 2.4, 1.6, 2.4], [17, 0, 2.4, 1.6, 2.4]
    ]) {
      box("cover", x, h / 2, z, w, h, d, materials.sand, true);
      box("cover-top", x, h + 0.04, z, w + 0.08, 0.08, d + 0.08, materials.concrete);
    }

    for (const x of [-4.6, 4.6]) {
      arenaWall(x, 2.1, -2, 0.8, 4.2, 0.8, materials.concrete);
    }
    box("arch-beam", 0, 4.25, -2, 10, 0.5, 0.9, materials.concrete);
    box("market-awning", 0, 3.5, -2.6, 12.5, 0.18, 4.3, materials.target);
    for (let i = 0; i < 13; i++) {
      const x = -29 + i * 4.8;
      box("wall-trim", x, 4.2, -29.82, 0.12, 0.14, 0.06, i % 2 ? materials.targetLight : materials.steel);
    }

    const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd5a0, emissive: 0x6b3910 });
    for (const [x, z] of [[-32, -27], [32, -27], [-32, 27], [32, 27]]) {
      box("lamp-pole", x, 3.2, z, 0.16, 6.4, 0.16, materials.dark);
      box("lamp", x, 6.45, z, 0.8, 0.13, 0.33, lampMat);
      const poolLight = new THREE.PointLight(0xffca91, 4.5, 18, 2);
      poolLight.position.set(x, 6.1, z);
      worldGroup.add(poolLight);
    }
    } else {
      const harborWall = (x, y, z, w, h, d, material = palette.wall) => box("harbor-wall", x, y, z, w, h, d, material, true);
      harborWall(0, 2.5, -25, 60, 5, 1, palette.concrete);
      harborWall(0, 2.5, 25, 60, 5, 1, palette.concrete);
      harborWall(-30, 2.5, 0, 1, 5, 50, palette.concrete);
      harborWall(30, 2.5, 0, 1, 5, 50, palette.concrete);

      const containers = [
        [-20, -14, palette.containerBlue], [20, -14, palette.containerRed],
        [-20, 2, palette.containerRed], [20, 2, palette.containerOlive],
        [-20, 17, palette.containerOlive], [20, 17, palette.containerBlue]
      ];
      for (const [x, z, material] of containers) {
        box("shipping-container", x, 2.35, z, 11, 4.7, 6.5, material, true);
        box("container-roof", x, 4.78, z, 11.15, 0.16, 6.65, palette.concrete);
        for (let rib = -4; rib <= 4; rib += 2) {
          box("container-rib", x + rib, 2.35, z + 3.28, 0.09, 4.3, 0.08, palette.concrete);
        }
      }

      for (const [x, z, w, h, d] of [
        [-8, -20, 3.5, 1.5, 2.5], [8, -20, 3.5, 1.5, 2.5],
        [-10, -7, 4.5, 1.8, 3], [10, -7, 4.5, 1.8, 3],
        [-7, 8, 3.2, 1.3, 2.2], [7, 8, 3.2, 1.3, 2.2],
        [0, 15, 4.8, 1.6, 2.8]
      ]) {
        box("dock-cover", x, h / 2, z, w, h, d, palette.sand, true);
        box("dock-cover-top", x, h + 0.04, z, w + 0.1, 0.08, d + 0.1, palette.concrete);
      }

      for (const x of [-11, 11]) {
        box("gantry-leg", x, 3.3, -21, 0.35, 6.6, 0.35, materials.dark, true);
        box("gantry-beam", 0, 6.5, -21, 22.4, 0.38, 0.45, palette.containerRed);
      }
      for (const [x, z] of [[-26, -21], [26, -21], [-26, 21], [26, 21]]) {
        const lamp = new THREE.PointLight(0x9ac8de, 3.2, 17, 2);
        lamp.position.set(x, 5.2, z);
        worldGroup.add(lamp);
        box("dock-lamp", x, 5.1, z, 0.36, 0.18, 0.36, materials.targetLight);
      }
      box("dock-sign", 0, 3.8, -24.35, 9, 1.2, 0.15, palette.containerBlue);
      box("dock-sign-light", 0, 3.8, -24.24, 5.2, 0.08, 0.05, materials.targetLight);
    }

    const spawnPad = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.76, 48),
      new THREE.MeshBasicMaterial({ color: 0xb8ff6a, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    spawnPad.rotation.x = -Math.PI / 2;
    spawnPad.position.set(map.spawn[0], 0.015, map.spawn[1]);
    worldGroup.add(spawnPad);
  }

  function createEnemy(x, z, phase, isBoss = false) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.userData = {
      originX: x,
      originZ: z,
      phase,
      health: isBoss ? 4200 : 70,
      maxHealth: isBoss ? 4200 : 70,
      isBoss,
      speed: isBoss ? 0.42 : 0.6 + Math.random() * 0.18,
      attackTimer: isBoss ? 1.5 + Math.random() * 0.8 : 2.4 + Math.random() * 1.8,
      radius: 0.34,
      active: false
    };

    const armor = new THREE.MeshStandardMaterial({ color: isBoss ? 0x71352e : 0x56614b, roughness: 0.77 });
    const vest = new THREE.MeshStandardMaterial({ color: isBoss ? 0x392622 : 0x333d35, roughness: 0.82 });
    const helmet = new THREE.MeshStandardMaterial({ color: isBoss ? 0x382f2a : 0x293533, roughness: 0.48, metalness: 0.22 });
    const skin = new THREE.MeshStandardMaterial({ color: 0x927966, roughness: 0.92 });
    const visor = new THREE.MeshStandardMaterial({ color: isBoss ? 0x6d281f : 0x263e39, roughness: 0.25, metalness: 0.2, emissive: isBoss ? 0x3a0c08 : 0x10201a });
    const weaponMat = new THREE.MeshStandardMaterial({ color: 0x202827, roughness: 0.34, metalness: 0.55 });

    function addPart(geometry, material, px, py, pz, rx = 0, ry = 0, rz = 0, hitZone = "body") {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.userData.hitZone = hitZone;
      mesh.userData.enemyGroup = group;
      group.add(mesh);
      return mesh;
    }

    addPart(new THREE.BoxGeometry(0.48, 0.61, 0.29), armor, 0, 1.15, 0);
    addPart(new THREE.BoxGeometry(0.43, 0.36, 0.31), vest, 0, 1.2, 0.09);
    addPart(new THREE.BoxGeometry(0.12, 0.12, 0.035), materials.targetLight, -0.12, 1.24, 0.255);
    addPart(new THREE.BoxGeometry(0.12, 0.12, 0.035), materials.targetLight, 0.12, 1.24, 0.255);

    addPart(new THREE.SphereGeometry(0.19, 16, 12), skin, 0, 1.63, 0.025, 0, 0, 0, "head");
    const helmetMesh = addPart(new THREE.SphereGeometry(0.215, 16, 10), helmet, 0, 1.74, 0.015, 0, 0, 0, "head");
    helmetMesh.scale.set(1, 0.68, 1);
    addPart(new THREE.BoxGeometry(0.28, 0.075, 0.045), visor, 0, 1.65, 0.183, 0, 0, 0, "head");

    addPart(new THREE.SphereGeometry(0.14, 12, 8), armor, -0.3, 1.36, 0);
    addPart(new THREE.SphereGeometry(0.14, 12, 8), armor, 0.3, 1.36, 0);
    addPart(new THREE.CylinderGeometry(0.075, 0.095, 0.48, 10), armor, -0.31, 1.08, 0.12, -0.38, 0, 0.08);
    addPart(new THREE.CylinderGeometry(0.075, 0.095, 0.48, 10), armor, 0.3, 1.1, 0.2, -0.88, 0, -0.04);
    addPart(new THREE.SphereGeometry(0.09, 10, 8), skin, -0.35, 0.82, 0.22);
    addPart(new THREE.SphereGeometry(0.09, 10, 8), skin, 0.31, 0.87, 0.42);
    addPart(new THREE.BoxGeometry(0.085, 0.1, 0.42), weaponMat, 0.32, 0.9, 0.55);
    addPart(new THREE.BoxGeometry(0.07, 0.16, 0.09), weaponMat, 0.31, 0.78, 0.48, 0.28);

    addPart(new THREE.CylinderGeometry(0.11, 0.12, 0.48, 10), vest, -0.14, 0.55, 0);
    addPart(new THREE.CylinderGeometry(0.11, 0.12, 0.48, 10), vest, 0.14, 0.55, 0);
    addPart(new THREE.BoxGeometry(0.18, 0.12, 0.3), weaponMat, -0.14, 0.26, 0.04);
    addPart(new THREE.BoxGeometry(0.18, 0.12, 0.3), weaponMat, 0.14, 0.26, 0.04);

    group.scale.setScalar(isBoss ? 2.25 : 1.2);
    scene.add(group);
    enemies.push(group);
    if (isBoss) bossEnemy = group;
    return group;
  }

  function populateEnemies(mapId) {
    mapConfigs[mapId].enemies.forEach(([x, z], index) => {
      const enemy = createEnemy(x, z, index * 1.7);
      enemy.visible = false;
    });
    const [bossX, bossZ] = mapConfigs[mapId].bossSpawn;
    bossEnemy = createEnemy(bossX, bossZ, 24, true);
    bossEnemy.visible = false;
  }

  makeEnvironment(selectedMap);
  populateEnemies(selectedMap);

  let running = false;
  let yaw = 0;
  let pitch = 0;
  let score = 0;
  let hits = 0;
  let misses = 0;
  let health = 100;
  let level = 1;
  let enemiesLeft = 0;
  let stageComplete = false;
  let activeSlot = 2;
  let bossStageActive = false;
  let scopeActive = false;
  let reloadTime = 0;
  let fireCooldown = 0;
  let jumpsUsed = 0;
  let verticalVelocity = 0;
  let knifeSwing = 0;
  let toastTimer = 0;
  let muzzleFlash = null;
  const movement = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const playerRadius = 0.36;

  function addWeaponPart(group, geometry, material, x, y, z, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  }

  const pistolModel = new THREE.Group();
  const gripMaterial = new THREE.MeshStandardMaterial({ color: 0x222b2c, roughness: 0.48, metalness: 0.42 });
  const slideMaterial = new THREE.MeshStandardMaterial({ color: 0x56615b, roughness: 0.33, metalness: 0.68 });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 0.13), gripMaterial);
  grip.position.set(0.19, -0.24, -0.55);
  grip.rotation.z = -0.16;
  pistolModel.add(grip);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.45), slideMaterial);
  slide.position.set(0.19, -0.11, -0.77);
  pistolModel.add(slide);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12), materials.dark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.19, -0.105, -1.02);
  pistolModel.add(barrel);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.08), materials.targetLight);
  sight.position.set(0.19, -0.025, -0.77);
  pistolModel.add(sight);
  pistolModel.scale.setScalar(0.58);
  pistolModel.position.set(0.19, -0.2, -0.52);
  camera.add(pistolModel);

  const rifleModel = new THREE.Group();
  const woodMaterial = new THREE.MeshStandardMaterial({ color: 0x755137, roughness: 0.76 });
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.23, 0.17, 0.48), woodMaterial, 0.18, -0.12, -0.18);
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.28, 0.19, 0.43), slideMaterial, 0.18, -0.12, -0.58);
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.2, 0.16, 0.43), woodMaterial, 0.18, -0.11, -0.99);
  addWeaponPart(rifleModel, new THREE.CylinderGeometry(0.035, 0.035, 0.72, 10), materials.dark, 0.18, -0.08, -1.48, [Math.PI / 2, 0, 0]);
  addWeaponPart(rifleModel, new THREE.CylinderGeometry(0.06, 0.06, 0.11, 10), slideMaterial, 0.18, -0.08, -1.85, [Math.PI / 2, 0, 0]);
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.18, 0.37, 0.22), slideMaterial, 0.18, -0.37, -0.63, [0.12, 0, 0]);
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.14, 0.24, 0.14), gripMaterial, 0.18, -0.31, -0.4, [-0.18, 0, 0]);
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.1, 0.08, 0.26), materials.dark, 0.18, 0.015, -0.66);
  addWeaponPart(rifleModel, new THREE.BoxGeometry(0.07, 0.1, 0.07), slideMaterial, 0.18, 0.1, -0.64);
  rifleModel.scale.setScalar(0.48);
  rifleModel.position.set(0.17, -0.19, -0.46);
  camera.add(rifleModel);

  const knifeModel = new THREE.Group();
  const bladeMaterial = new THREE.MeshStandardMaterial({ color: 0xb9c4c0, roughness: 0.24, metalness: 0.82 });
  const knifeGripMaterial = new THREE.MeshStandardMaterial({ color: 0x374437, roughness: 0.62, metalness: 0.28 });
  addWeaponPart(knifeModel, new THREE.ConeGeometry(0.075, 0.58, 4), bladeMaterial, 0.19, -0.08, -0.69, [-Math.PI / 2, 0, Math.PI / 4]);
  addWeaponPart(knifeModel, new THREE.BoxGeometry(0.045, 0.045, 0.19), slideMaterial, 0.19, -0.08, -0.39);
  addWeaponPart(knifeModel, new THREE.BoxGeometry(0.075, 0.07, 0.4), knifeGripMaterial, 0.13, -0.14, -0.16, [0, 0, -0.08]);
  addWeaponPart(knifeModel, new THREE.BoxGeometry(0.075, 0.07, 0.4), knifeGripMaterial, 0.25, -0.14, -0.16, [0, 0, 0.08]);
  addWeaponPart(knifeModel, new THREE.CylinderGeometry(0.035, 0.035, 0.1, 10), materials.targetLight, 0.19, -0.14, -0.36, [Math.PI / 2, 0, 0]);
  knifeModel.scale.setScalar(0.7);
  knifeModel.position.set(0.18, -0.2, -0.48);
  camera.add(knifeModel);

  const sniperModel = new THREE.Group();
  const scopeGlass = new THREE.MeshStandardMaterial({ color: 0x426a74, roughness: 0.18, metalness: 0.45, emissive: 0x17323a });
  addWeaponPart(sniperModel, new THREE.BoxGeometry(0.23, 0.17, 0.48), woodMaterial, 0.18, -0.13, -0.26);
  addWeaponPart(sniperModel, new THREE.BoxGeometry(0.25, 0.18, 0.45), slideMaterial, 0.18, -0.1, -0.76);
  addWeaponPart(sniperModel, new THREE.CylinderGeometry(0.032, 0.032, 1.05, 12), materials.dark, 0.18, -0.08, -1.5, [Math.PI / 2, 0, 0]);
  addWeaponPart(sniperModel, new THREE.BoxGeometry(0.14, 0.22, 0.18), gripMaterial, 0.18, -0.3, -0.64);
  addWeaponPart(sniperModel, new THREE.CylinderGeometry(0.065, 0.065, 0.42, 12), materials.dark, 0.18, 0.045, -0.76, [Math.PI / 2, 0, 0]);
  addWeaponPart(sniperModel, new THREE.CylinderGeometry(0.073, 0.073, 0.07, 12), scopeGlass, 0.18, 0.045, -0.99, [Math.PI / 2, 0, 0]);
  addWeaponPart(sniperModel, new THREE.CylinderGeometry(0.073, 0.073, 0.07, 12), materials.dark, 0.18, 0.045, -0.53, [Math.PI / 2, 0, 0]);
  sniperModel.scale.setScalar(0.5);
  sniperModel.position.set(0.17, -0.19, -0.46);
  camera.add(sniperModel);

  const rpgModel = new THREE.Group();
  const rocketBody = new THREE.MeshStandardMaterial({ color: 0x56614b, roughness: 0.72, metalness: 0.34 });
  addWeaponPart(rpgModel, new THREE.CylinderGeometry(0.095, 0.095, 1.12, 12), rocketBody, 0.18, -0.12, -1.1, [Math.PI / 2, 0, 0]);
  addWeaponPart(rpgModel, new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12), slideMaterial, 0.18, -0.12, -1.68, [Math.PI / 2, 0, 0]);
  addWeaponPart(rpgModel, new THREE.ConeGeometry(0.075, 0.3, 10), materials.targetLight, 0.18, -0.12, -1.78, [-Math.PI / 2, 0, 0]);
  addWeaponPart(rpgModel, new THREE.BoxGeometry(0.17, 0.23, 0.16), gripMaterial, 0.18, -0.32, -0.72);
  addWeaponPart(rpgModel, new THREE.BoxGeometry(0.11, 0.08, 0.32), materials.dark, 0.18, -0.02, -0.7);
  rpgModel.scale.setScalar(0.5);
  rpgModel.position.set(0.17, -0.19, -0.46);
  camera.add(rpgModel);

  const weapons = {
    1: { name: "AK-47", type: "ASSAULT RIFLE · 1", ammo: 30, reserve: 90, magazine: 30, ammoLabel: "7.62 MM", reloadSeconds: 1.8, cooldown: 0.105, bodyDamage: 27, headDamage: 70, range: 70, automatic: true, model: rifleModel },
    2: { name: "GLOCK 17", type: "PISTOL · 2", ammo: 17, reserve: 68, magazine: 17, ammoLabel: "9MM", reloadSeconds: 1.25, cooldown: 0.22, bodyDamage: 38, headDamage: 70, range: 55, automatic: false, model: pistolModel },
    3: { name: "KELEBEK BIÇAK", type: "MELEE · 3", ammo: null, reserve: null, magazine: 0, ammoLabel: "YAKIN DÖVÜŞ", reloadSeconds: 0, cooldown: 0.52, bodyDamage: 70, headDamage: 100, range: 2.4, automatic: false, model: knifeModel },
    4: { name: "SNIPER", type: "BOLT-ACTION · 4", ammo: 5, reserve: 25, magazine: 5, ammoLabel: ".338 LAPUA", reloadSeconds: 1.7, cooldown: 0.8, bodyDamage: 180, headDamage: 240, range: 120, automatic: false, model: sniperModel },
    5: { name: "RPG-7", type: "BOSS WEAPON · 5", ammo: 5, reserve: 0, magazine: 5, ammoLabel: "ROKET", reloadSeconds: 0, cooldown: 1.15, bodyDamage: 850, headDamage: 850, range: 100, automatic: false, explosive: true, blastRadius: 5.5, model: rpgModel }
  };
  knifeModel.visible = false;
  rifleModel.visible = false;
  sniperModel.visible = false;
  rpgModel.visible = false;
  scene.add(camera);

  function setText(element, value) {
    element.textContent = value;
  }

  function selectedWeapon() {
    return weapons[activeSlot];
  }

  function selectMap(mapId) {
    if (running || !mapConfigs[mapId]) return;
    setScope(false);
    selectedMap = mapId;
    const map = mapConfigs[mapId];
    makeEnvironment(mapId);
    let normalIndex = 0;
    enemies.forEach(enemy => {
      const [x, z] = enemy.userData.isBoss ? map.bossSpawn : map.enemies[normalIndex++];
      enemy.userData.originX = x;
      enemy.userData.originZ = z;
      enemy.position.set(x, 0, z);
      enemy.userData.health = enemy.userData.maxHealth;
      enemy.userData.active = false;
      enemy.visible = false;
    });
    bossStageActive = false;
    updateBossHud();
    camera.position.set(map.spawn[0], 1.7, map.spawn[1]);
    camera.fov = 76;
    camera.updateProjectionMatrix();
    mapNameElement.textContent = map.name;
    mapSubtitleElement.textContent = map.subtitle;
    startMapNameElement.textContent = map.name;
    document.querySelectorAll("[data-map-choice]").forEach(button => {
      button.classList.toggle("selected", Number(button.dataset.mapChoice) === mapId);
    });
  }

  function setScope(enabled) {
    scopeActive = enabled && running && activeSlot === 4;
    scopeOverlay.hidden = !scopeActive;
    document.querySelector(".game").classList.toggle("scoped", scopeActive);
    camera.fov = scopeActive ? 27 : 76;
    camera.updateProjectionMatrix();
  }

  function switchWeapon(slot) {
    if (!weapons[slot] || slot === activeSlot) return;
    if (slot === 5 && !bossStageActive) {
      showToast("RPG SADECE BOSS BÖLÜMÜNDE");
      return;
    }
    if (reloadTime > 0) {
      showToast("ŞARJÖR DEĞİŞİMİ BİTSİN");
      return;
    }
    setScope(false);
    activeSlot = slot;
    Object.values(weapons).forEach(weapon => { weapon.model.visible = weapon === selectedWeapon(); });
    knifeSwing = 0;
    updateWeaponHud();
    showToast(`${selectedWeapon().name} SEÇİLDİ`);
  }

  function jump() {
    if (!running || jumpsUsed >= 2) return;
    jumpsUsed++;
    verticalVelocity = jumpsUsed === 1 ? 6.5 : 8.2;
    if (jumpsUsed === 2) showToast("BOOST JUMP");
  }

  function updateWeaponHud() {
    const weapon = selectedWeapon();
    weaponNameElement.textContent = weapon.name;
    weaponTypeElement.textContent = weapon.type;
    ammoTypeElement.textContent = weapon.ammoLabel;
    setText(ammoElement, weapon.ammo === null ? "—" : weapon.ammo);
    setText(reserveElement, weapon.reserve === null ? "" : weapon.reserve);
    ammoDivider.style.display = weapon.reserve === null || weapon.explosive ? "none" : "";
    weaponPanel.classList.toggle("melee", activeSlot === 3);
    weaponPanel.classList.toggle("single-ammo", weapon.reserve === null || weapon.explosive);
    document.querySelectorAll("[data-weapon-slot]").forEach(button => {
      const slot = Number(button.dataset.weaponSlot);
      button.hidden = slot === 5 && !bossStageActive;
      button.classList.toggle("selected", slot === activeSlot);
    });
    updateBossHud();
  }

  function updateBossHud() {
    const activeBoss = bossEnemy?.userData.active;
    bossHealthPanel.hidden = !running || !activeBoss;
    if (activeBoss) {
      const health = Math.max(0, bossEnemy.userData.health);
      const maxHealth = bossEnemy.userData.maxHealth;
      bossHealthText.textContent = `${Math.ceil(health)} / ${maxHealth}`;
      bossHealthBar.style.width = `${Math.max(0, health / maxHealth * 100)}%`;
    }
  }

  function updateHud() {
    setText(scoreElement, String(score).padStart(4, "0"));
    setText(hitsElement, hits);
    setText(missesElement, misses);
    updateWeaponHud();
    setText(healthElement, health);
    healthBar.style.width = `${health}%`;
    healthBar.style.backgroundColor = health <= 30 ? "#ff655a" : health <= 60 ? "#ffc05a" : "";
    const shots = hits + misses;
    const accuracy = shots ? Math.round((hits / shots) * 100) : 0;
    setText(accuracyElement, shots ? `${accuracy}%` : "—");
    accuracyBar.style.width = `${accuracy}%`;
    setText(levelDisplay, String(level).padStart(2, "0"));
    setText(enemiesLeftDisplay, String(enemiesLeft).padStart(2, "0"));
    setText(enemiesLeftCard, enemiesLeft);
    updateBossHud();
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.remove("show");
    void toast.offsetWidth;
    toast.classList.add("show");
    toastTimer = 700;
  }

  function showHit() {
    hitMarker.classList.remove("show");
    void hitMarker.offsetWidth;
    hitMarker.classList.add("show");
  }

  function flashShot() {
    if (muzzleFlash) {
      camera.remove(muzzleFlash);
      muzzleFlash.geometry.dispose();
      muzzleFlash.material.dispose();
    }
    muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.07 + Math.random() * 0.05, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe7a1, transparent: true, opacity: 0.9 })
    );
    muzzleFlash.position.set(0.19, -0.105, -1.12);
    camera.add(muzzleFlash);
    window.setTimeout(() => {
      if (muzzleFlash) {
        camera.remove(muzzleFlash);
        muzzleFlash.geometry.dispose();
        muzzleFlash.material.dispose();
        muzzleFlash = null;
      }
    }, 55);
  }

  function damageEnemy(enemy, damage, isHeadshot = false) {
    enemy.userData.health -= damage;
    hits++;
    score += isHeadshot ? 220 : Math.max(100, 190 - Math.round(camera.position.distanceTo(enemy.position) * 3));
    showHit();
    if (enemy.userData.health <= 0) {
      enemy.userData.active = false;
      enemy.visible = false;
      enemiesLeft--;
      score += enemy.userData.isBoss ? 5000 : 180;
      showToast(enemy.userData.isBoss ? "BOSS YENİLDİ" : "RAKİP ETKİSİZ HALE GETİRİLDİ");
    } else {
      showToast(enemy.userData.isBoss ? "BOSS VURULDU" : activeSlot === 3 ? "BIÇAK DARBESİ" : "RAKİP VURULDU");
    }
    updateBossHud();
  }

  function createExplosion(position) {
    const explosion = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xff9a4f, transparent: true, opacity: 0.82 })
    );
    explosion.position.copy(position);
    scene.add(explosion);
    window.setTimeout(() => {
      scene.remove(explosion);
      explosion.geometry.dispose();
      explosion.material.dispose();
    }, 220);
  }

  function fire() {
    if (!running || reloadTime > 0 || fireCooldown > 0) return;
    const weapon = selectedWeapon();
    if (weapon.ammo !== null && weapon.ammo <= 0) {
      showToast("ŞARJÖR BOŞ");
      startReload();
      return;
    }
    if (weapon.ammo !== null) weapon.ammo--;
    fireCooldown = weapon.cooldown;
    if (activeSlot === 3) knifeSwing = 0.34;
    else flashShot();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    raycaster.far = weapon.range;
    const meshes = [];
    for (const enemy of enemies) if (enemy.userData.active) enemy.traverse(object => { if (object.isMesh) meshes.push(object); });
    const intersection = raycaster.intersectObjects([...solidMeshes, ...meshes], false)[0];
    const shotRay = raycaster.ray.clone();
    raycaster.far = Infinity;
    let hitAnEnemy = false;
    if (weapon.explosive) {
      const impact = intersection ? intersection.point : shotRay.at(weapon.range, new THREE.Vector3());
      createExplosion(impact);
      for (const enemy of enemies) {
        if (!enemy.userData.active) continue;
        const target = enemy.position.clone();
        target.y += enemy.userData.isBoss ? 2.2 : 1.2;
        const offset = target.clone().sub(impact);
        const distance = offset.length();
        if (distance > weapon.blastRadius || distance <= 0.01) continue;
        if (!hasLineOfSight(impact, offset.normalize(), distance)) continue;
        const damage = Math.round(weapon.bodyDamage * (1 - 0.55 * distance / weapon.blastRadius));
        damageEnemy(enemy, damage);
        hitAnEnemy = true;
      }
      if (!hitAnEnemy) misses++;
    } else if (intersection?.object.userData.enemyGroup?.userData.active) {
      const enemy = intersection.object.userData.enemyGroup;
      const isHeadshot = intersection.object.userData.hitZone === "head";
      const damage = isHeadshot ? weapon.headDamage : weapon.bodyDamage;
      damageEnemy(enemy, damage, isHeadshot);
    } else if (activeSlot !== 3) {
      misses++;
    }
    updateHud();
    if (enemiesLeft === 0) completeStage();
  }

  function hasLineOfSight(origin, direction, distance) {
    raycaster.set(origin, direction);
    raycaster.far = distance + 0.4;
    const visible = raycaster.intersectObjects(solidMeshes, false).length === 0;
    raycaster.far = Infinity;
    return visible;
  }

  function fireAtPlayer(enemy) {
    const origin = enemy.position.clone();
    origin.y = 1.15;
    origin.x += Math.sin(enemy.rotation.y) * 0.48;
    origin.z += Math.cos(enemy.rotation.y) * 0.48;
    const destination = camera.position.clone();
    destination.y -= 0.18;
    const geometry = new THREE.BufferGeometry().setFromPoints([origin, destination]);
    const material = new THREE.LineBasicMaterial({ color: 0xff765d, transparent: true, opacity: 0.9 });
    const tracer = new THREE.Line(geometry, material);
    scene.add(tracer);
    projectiles.push({
      tracer,
      origin: origin.clone(),
      life: 0,
      duration: 0.42,
      damage: enemy.userData.isBoss ? 13 + Math.round(Math.random() * 4) : 6 + Math.round(Math.random() * 2)
    });
  }

  function applyDamage(amount) {
    if (!running || health <= 0) return;
    health = Math.max(0, health - amount);
    updateHud();
    damageFlash.classList.remove("active");
    void damageFlash.offsetWidth;
    damageFlash.classList.add("active");
    showToast(`İSABET ALDIN  -${amount} CAN`);
    if (health === 0) {
      setText(roundState, "ELENDİN");
      showEndScreen(false);
    }
  }

  function startReload() {
    const weapon = selectedWeapon();
    if (activeSlot === 3) {
      showToast("BIÇAK ŞARJÖR İSTEMEZ");
      return;
    }
    if (weapon.explosive) {
      showToast("RPG ROKET SAYISI SINIRLI");
      return;
    }
    if (!running || reloadTime > 0 || weapon.ammo >= weapon.magazine || weapon.reserve <= 0) return;
    reloadTime = weapon.reloadSeconds;
    reloadBar.style.transition = "none";
    reloadBar.style.width = "0";
    requestAnimationFrame(() => {
      reloadBar.style.transition = `width ${weapon.reloadSeconds}s linear`;
      reloadBar.style.width = "100%";
    });
    showToast("ŞARJÖR DEĞİŞTİRİLİYOR");
  }

  function finishReload() {
    const weapon = selectedWeapon();
    const needed = weapon.magazine - weapon.ammo;
    const loaded = Math.min(needed, weapon.reserve);
    weapon.ammo += loaded;
    weapon.reserve -= loaded;
    reloadTime = 0;
    reloadBar.style.transition = "none";
    reloadBar.style.width = "0";
    updateHud();
  }

  function collidesAt(x, z) {
    for (const obstacle of obstacles) {
      if (x + playerRadius > obstacle.minX && x - playerRadius < obstacle.maxX &&
          z + playerRadius > obstacle.minZ && z - playerRadius < obstacle.maxZ) return true;
    }
    return false;
  }

  function updatePlayer(delta) {
    if (jumpsUsed > 0) {
      verticalVelocity -= 18 * delta;
      camera.position.y += verticalVelocity * delta;
      if (camera.position.y <= 1.7) {
        camera.position.y = 1.7;
        verticalVelocity = 0;
        jumpsUsed = 0;
      }
    }
    const speed = keys.has("Shift") ? 6.7 : 4.8;
    let forwardAmount = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    let strafeAmount = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    if (!forwardAmount && !strafeAmount) return;
    const factor = Math.hypot(forwardAmount, strafeAmount) > 1 ? 0.7071 : 1;
    forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    movement.set(0, 0, 0)
      .addScaledVector(forward, forwardAmount * factor)
      .addScaledVector(right, strafeAmount * factor)
      .multiplyScalar(speed * delta);
    const bounds = mapConfigs[selectedMap].bounds;
    const nextX = THREE.MathUtils.clamp(camera.position.x + movement.x, -bounds[0], bounds[0]);
    if (!collidesAt(nextX, camera.position.z)) camera.position.x = nextX;
    const nextZ = THREE.MathUtils.clamp(camera.position.z + movement.z, -bounds[1], bounds[1]);
    if (!collidesAt(camera.position.x, nextZ)) camera.position.z = nextZ;
  }

  function updateEnemies(time, delta) {
    for (const enemy of enemies) {
      const data = enemy.userData;
      if (!running) continue;
      if (!data.active) continue;

      const dx = camera.position.x - enemy.position.x;
      const dz = camera.position.z - enemy.position.z;
      const distance = Math.hypot(dx, dz) || 1;
      enemy.rotation.y = Math.atan2(dx, dz);

      if (distance > 6.5) {
        const step = data.speed * 0.7 * delta;
        const nextX = enemy.position.x + (dx / distance) * step;
        const nextZ = enemy.position.z + (dz / distance) * step;
        if (!collidesAt(nextX, enemy.position.z)) enemy.position.x = nextX;
        if (!collidesAt(enemy.position.x, nextZ)) enemy.position.z = nextZ;
        enemy.position.y = Math.sin(time * 5 + data.phase) * 0.025;
      }

      data.attackTimer -= delta;
      if (data.attackTimer <= 0 && distance < 25) {
        const origin = enemy.position.clone();
        origin.y = 1.2;
        const destination = camera.position.clone();
        const direction = destination.sub(origin).normalize();
        if (hasLineOfSight(origin, direction, distance)) {
          fireAtPlayer(enemy);
          data.attackTimer = 3 + Math.random() * 1.8;
        }
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const projectile = projectiles[i];
      projectile.life += delta;
      projectile.tracer.material.opacity = Math.max(0, 0.9 * (1 - projectile.life / projectile.duration));
      if (projectile.life >= projectile.duration) {
        const direction = camera.position.clone().sub(projectile.origin);
        const distance = direction.length();
        if (hasLineOfSight(projectile.origin, direction.normalize(), distance)) applyDamage(projectile.damage);
        scene.remove(projectile.tracer);
        projectile.tracer.geometry.dispose();
        projectile.tracer.material.dispose();
        projectiles.splice(i, 1);
      }
    }
  }

  function showEndScreen(completed) {
    running = false;
    setScope(false);
    document.querySelector(".game").classList.add("is-menu");
    document.exitPointerLock?.();
    document.getElementById("endEyebrow").textContent = completed
      ? `BÖLÜM ${level} TAMAMLANDI`
      : `BÖLÜM ${level} - ELENDİN`;
    document.getElementById("endTitle").innerHTML = completed
      ? "GÖREV<br><em>TAMAMLANDI.</em>"
      : "ELENDİN<br><em>...</em>";
    document.getElementById("againButton").innerHTML = completed
      ? "SONRAKİ BÖLÜM <b>→</b>"
      : "TEKRAR DENE <b>→</b>";
    setText(document.getElementById("finalScore"), String(score).padStart(4, "0"));
    endScreen.classList.remove("hidden");
  }

  function completeStage() {
    if (stageComplete || health <= 0) return;
    stageComplete = true;
    setText(roundState, "GÖREV TAMAMLANDI");
    showEndScreen(true);
  }

  function isBossStage(stage) {
    return stage > 0 && stage % 4 === 0;
  }

  function beginStage(stage, resetRun = false) {
    if (resetRun) {
      score = 0;
      hits = 0;
      misses = 0;
    }
    level = stage;
    stageComplete = false;
    bossStageActive = isBossStage(stage);
    setScope(false);
    weapons[1].ammo = 30;
    weapons[1].reserve = 90;
    weapons[2].ammo = 17;
    weapons[2].reserve = 68;
    weapons[4].ammo = 5;
    weapons[4].reserve = 25;
    weapons[5].ammo = 6;
    weapons[5].reserve = 0;
    if (bossStageActive) activeSlot = 5;
    else if (activeSlot === 5) activeSlot = 2;
    Object.values(weapons).forEach(weapon => { weapon.model.visible = weapon === selectedWeapon(); });
    health = 100;
    reloadTime = 0;
    fireCooldown = 0;
    fireHeld = false;
    jumpsUsed = 0;
    verticalVelocity = 0;
    knifeSwing = 0;
    for (const projectile of projectiles) {
      scene.remove(projectile.tracer);
      projectile.tracer.geometry.dispose();
      projectile.tracer.material.dispose();
    }
    projectiles.length = 0;
    camera.position.set(mapConfigs[selectedMap].spawn[0], 1.7, mapConfigs[selectedMap].spawn[1]);
    yaw = 0;
    pitch = 0;
    camera.rotation.set(0, 0, 0);
    const regularEnemies = enemies.filter(enemy => !enemy.userData.isBoss);
    const regularCount = bossStageActive ? 3 : Math.min(4 + stage, regularEnemies.length);
    enemiesLeft = regularCount + (bossStageActive ? 1 : 0);
    let regularIndex = 0;
    enemies.forEach(enemy => {
      if (enemy.userData.isBoss) {
        enemy.position.set(mapConfigs[selectedMap].bossSpawn[0], 0, mapConfigs[selectedMap].bossSpawn[1]);
        enemy.userData.health = enemy.userData.maxHealth;
        enemy.userData.active = bossStageActive;
      } else {
        enemy.position.set(enemy.userData.originX, 0, enemy.userData.originZ);
        enemy.userData.health = enemy.userData.maxHealth;
        enemy.userData.active = regularIndex < regularCount;
        regularIndex++;
      }
      enemy.userData.attackTimer = enemy.userData.isBoss ? 1.4 + Math.random() * 0.8 : 2.8 + Math.random() * 2.2;
      enemy.visible = enemy.userData.active;
    });
    running = true;
    document.querySelector(".game").classList.remove("is-menu");
    startScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    setText(roundState, bossStageActive ? `BÖLÜM ${String(level).padStart(2, "0")} · BOSS` : `BÖLÜM ${String(level).padStart(2, "0")} AKTİF`);
    clock.getDelta();
    updateHud();
    showToast(bossStageActive ? `BOSS BÖLÜMÜ  ·  ${weapons[5].ammo} RPG ROKETİ` : `BÖLÜM ${level}  ·  ${enemiesLeft} RAKİP`);
    renderer.domElement.requestPointerLock?.();
  }

  function startRound() {
    beginStage(1, true);
  }

  function onMouseMove(event) {
    if (!running || document.pointerLockElement !== renderer.domElement) return;
    yaw -= event.movementX * 0.0021;
    pitch -= event.movementY * 0.0019;
    pitch = THREE.MathUtils.clamp(pitch, -1.15, 1.15);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
  }

  document.getElementById("startButton").addEventListener("click", startRound);
  document.getElementById("againButton").addEventListener("click", () => {
    if (stageComplete) beginStage(level + 1);
    else beginStage(level, true);
  });
  document.querySelectorAll("[data-map-choice]").forEach(button => {
    button.addEventListener("click", () => selectMap(Number(button.dataset.mapChoice)));
  });
  renderer.domElement.addEventListener("pointerdown", event => {
    if (event.button === 0) {
      fireHeld = true;
      fire();
    } else if (event.button === 2) {
      event.preventDefault();
      setScope(true);
    }
  });
  document.addEventListener("pointerup", event => {
    if (event.button === 0) fireHeld = false;
    if (event.button === 2) setScope(false);
  });
  document.addEventListener("pointercancel", () => { fireHeld = false; });
  document.addEventListener("contextmenu", event => event.preventDefault());
  renderer.domElement.addEventListener("click", () => {
    if (running && document.pointerLockElement !== renderer.domElement) renderer.domElement.requestPointerLock?.();
  });
  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("keydown", event => {
    keys.add(event.code);
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
    if (event.code === "KeyR") startReload();
    if (event.code === "Space" && !event.repeat) jump();
    if (!running && !startScreen.classList.contains("hidden") && event.code === "Digit1") selectMap(1);
    else if (!running && !startScreen.classList.contains("hidden") && event.code === "Digit2") selectMap(2);
    else if (event.code === "Digit1") switchWeapon(1);
    else if (event.code === "Digit2") switchWeapon(2);
    if (event.code === "Digit3") switchWeapon(3);
    if (event.code === "Digit4") switchWeapon(4);
    if (event.code === "Digit5") switchWeapon(5);
    if (event.code === "Escape" && running) showToast("DEVAM ETMEK İÇİN EKRANA TIKLA");
  });
  document.querySelectorAll("[data-weapon-slot]").forEach(button => {
    button.addEventListener("click", () => switchWeapon(Number(button.dataset.weaponSlot)));
  });
  document.addEventListener("keyup", event => keys.delete(event.code));
  window.addEventListener("blur", () => {
    keys.clear();
    fireHeld = false;
    setScope(false);
  });
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) {
      setScope(false);
      if (running) showToast("DEVAM ETMEK İÇİN EKRANA TIKLA");
    }
  });
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  });

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    for (const cloud of clouds) {
      cloud.position.x = cloud.userData.originX + Math.sin(time * cloud.userData.speed + cloud.userData.phase) * 1.6;
    }
    if (running) {
      updatePlayer(delta);
      if (selectedWeapon().automatic && fireHeld) fire();
      if (knifeSwing > 0) {
        knifeSwing = Math.max(0, knifeSwing - delta);
        knifeModel.rotation.x = -Math.sin((0.34 - knifeSwing) / 0.34 * Math.PI) * 0.9;
      } else {
        knifeModel.rotation.x = 0;
      }
      updateEnemies(time, delta);
      fireCooldown = Math.max(0, fireCooldown - delta);
      if (reloadTime > 0) {
        reloadTime -= delta;
        if (reloadTime <= 0) finishReload();
      }
      if (toastTimer > 0) toastTimer -= delta * 1000;
    } else {
      updateEnemies(time, delta);
    }
    renderer.render(scene, camera);
  }

  updateHud();
  animate();
})();
