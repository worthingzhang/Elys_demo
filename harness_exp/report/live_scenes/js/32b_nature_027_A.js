export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Ground
  const groundGeo = new THREE.PlaneGeometry(100, 100, 10, 10);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xe07a5f, roughness: 0.8, metalness: 0.1 });
  add(groundGeo, groundMat, 0, 0, 0, scene);
  groundGeo.rotateX(-Math.PI / 2);
  scene.userData.isGround = true;

  // Waterhole
  const waterholeGeo = new THREE.EllipseGeometry(3, 2, 32);
  const waterholeMat = new THREE.MeshStandardMaterial({ color: 0x3a5a78, roughness: 0.2, metalness: 0.3 });
  add(waterholeGeo, waterholeMat, -2, 0.1, 0, scene);
  const rimGeo = new THREE.EllipseGeometry(3.2, 2.2, 32);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.7, metalness: 0.1 });
  add(rimGeo, rimMat, -2, 0.05, 0, scene);

  // Kopje rocks
  const rockGeo = new THREE.SphereGeometry(1.5, 16, 16);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b7d6b, roughness: 0.9, metalness: 0.1 });
  const kopje = new THREE.Group();
  kopje.userData.isGround = true;
  add(rockGeo, rockMat, 0, 0, 3, kopje);
  add(rockGeo, rockMat, 0.5, 0.5, 2.5, kopje);
  add(rockGeo, rockMat, -0.5, 0.5, 2.5, kopje);
  add(rockGeo, rockMat, 0, 1, 2, kopje);
  scene.add(kopje);

  // Baobab trunk
  const trunkGeo = new THREE.CylinderGeometry(2, 0.5, 4, 16);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.8, metalness: 0.2 });
  const baobab = new THREE.Group();
  add(trunkGeo, trunkMat, 0, 0, 3, baobab);
  const buttressGeo = new THREE.ConeGeometry(0.8, 0.3, 8);
  add(buttressGeo, trunkMat, -0.5, 0, 3, baobab);
  add(buttressGeo, trunkMat, 0.5, 0, 3, baobab);
  scene.add(baobab);

  // Crown boughs
  const boughGeo = new THREE.CylinderGeometry(0.2, 0.1, 1.5, 8);
  const boughMat = new THREE.MeshStandardMaterial({ color: 0x8b7d6b, roughness: 0.7, metalness: 0.1 });
  const leafGeo = new THREE.PlaneGeometry(1, 1, 4, 4);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x556b2f, roughness: 0.5, metalness: 0.1 });
  const leafScale = 0.85;
  const boughs = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    const x = Math.cos(angle) * 1.5;
    const z = Math.sin(angle) * 1.5;
    const bough = add(boughGeo, boughMat, x, 4, 3 + z, baobab);
    bough.rotation.x = -Math.PI / 4;
    bough.rotation.z = angle;
    const leaf = add(leafGeo, leafMat, x, 5, 3 + z, bough);
    leaf.scale.set(leafScale, leafScale, leafScale);
    boughs.push(leaf);
  }

  // Grass tussocks
  const grassGeo = new THREE.ConeGeometry(0.3, 0.5, 8);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.8, metalness: 0.1 });
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * 8 - 4;
    const z = Math.random() * 8 - 4;
    if (x * x + z * z > 16) continue;
    add(grassGeo, grassMat, x, 0.1, z, scene);
  }

  // Acacia stones
  const stoneGeo = new THREE.SphereGeometry(0.5, 12, 12);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.9, metalness: 0.1 });
  add(stoneGeo, stoneMat, -3, 0.1, 0, scene);
  add(stoneGeo, stoneMat, -2, 0.1, 1, scene);
  add(stoneGeo, stoneMat, -1, 0.1, 0, scene);

  // Lighting
  scene.background = new THREE.Color(0x3d2c2c);
  const hemiLight = new THREE.HemisphereLight(0x808080, 0x404040, 0.5);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffaa55, 1.5);
  sunLight.position.set(0, 20, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  scene.add(sunLight);

  // UI
  let season = false;
  let canopyScale = 0.85;

  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, (v) => {
    sunLight.position.y = v;
    sunLight.position.z = 10 + (v - 20) * 0.5;
  });

  ui.addToggle('Wet / Dry Season', false, (v) => {
    season = v;
    groundMat.color.setHex(season ? 0x6b8e23 : 0xe07a5f);
    rimMat.color.setHex(season ? 0x556b2f : 0x8b4513);
    leafMat.color.setHex(season ? 0x228b22 : 0x556b2f);
    waterholeMat.color.setHex(season ? 0x006400 : 0x3a5a78);
    waterholeMat.roughness = season ? 0.1 : 0.2;
  });

  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (v) => {
    canopyScale = v;
    boughs.forEach(leaf => leaf.scale.set(v, v, v));
  });

  // Camera
  camera.position.set(5, 5, 10);
  camera.lookAt(0, 2, 3);
}