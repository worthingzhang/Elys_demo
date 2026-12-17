export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Initialize THREE objects
  if (!THREE || !scene || !camera || !renderer || !controls || !ui) return;

  const geoHex = new THREE.BufferGeometry();
  const vertices = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    vertices.push(Math.cos(a), 0, Math.sin(a));
  }
  geoHex.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geoHex.computeVertexNormals();

  const matBrine = new THREE.MeshStandardMaterial({ color: 0x87CEEB, metalness: 0.9, roughness: 0.1 });
  const matSalt = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.1, roughness: 0.8 });
  const matHeap = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.3, roughness: 0.7 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x6B4E3A, metalness: 0.2, roughness: 0.9 });
  const matSky = new THREE.MeshStandardMaterial({ color: 0x87CEEB, transparent: true, opacity: 0.9 });

  const light = new THREE.HemisphereLight(0x87CEEB, 0x202020, 1);
  const dirLight = new THREE.DirectionalLight(0xFFA07A, 1);
  dirLight.position.set(1, 1, 1).normalize();
  dirLight.castShadow.mapSize.set(1024, 1024);
  scene.add(light, dirLight);

  scene.background = new THREE.Color(0x87CEEB);

  const pan = new THREE.Group();
  pan.userData.isGround = true;
  pan.position.y = 0;
  scene.add(pan);

  const hexSize = 2;
  const hexCount = 19;
  const hexes = [];
  const brineDepth = 0.55;
  const horizonTint = 65;
  const ridgeBoost = false;

  for (let i = 0; i < hexCount; i++) {
    const x = Math.floor(i % 5) * hexSize * 1.5;
    const y = Math.floor(i / 5) * hexSize * 1.5;
    const hex = new THREE.Group();
    hex.userData.isGround = true;
    hex.position.set(x, 0, y);
    pan.add(hex);

    const ridge = new THREE.Mesh(geoHex, matSalt);
    ridge.scale.set(hexSize, 0.2, hexSize);
    ridge.rotation.x = -Math.PI / 2;
    hex.add(ridge);

    const brine = new THREE.Mesh(geoHex, matBrine);
    brine.scale.set(hexSize * 0.9, brineDepth, hexSize * 0.9);
    brine.rotation.x = -Math.PI / 2;
    brine.position.y = -brineDepth / 2;
    hex.add(brine);

    hexes.push(hex);
  }

  const heapGeo = new THREE.ConeGeometry(0.8, 1.2, 8);
  const heapMat = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.3, roughness: 0.7 });
  const heaps = [];
  for (let i = 0; i < 3; i++) {
    const heap = new THREE.Mesh(heapGeo, heapMat);
    heap.position.set(5 + i * 2, 0, 0);
    heap.rotation.x = -Math.PI / 2;
    pan.add(heap);
    heaps.push(heap);
  }

  const stakeGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0x6B4E3A, metalness: 0.2, roughness: 0.9 });
  const stakes = [];
  for (let i = 0; i < 2; i++) {
    const stake = new THREE.Mesh(stakeGeo, stakeMat);
    stake.position.set(-2 + i * 2, 0, 0);
    stake.rotation.x = -Math.PI / 2;
    pan.add(stake);
    stakes.push(stake);
  }

  const sisal = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, transparent: true, opacity: 0.8 })
  );
  sisal.rotation.x = -Math.PI / 2;
  sisal.position.set(-1, 0, 0);
  pan.add(sisal);

  const shovelGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8);
  const shovelMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.2, roughness: 0.9 });
  const shovel = new THREE.Mesh(shovelGeo, shovelMat);
  shovel.position.set(1.5, 0, 0);
  shovel.rotation.x = -Math.PI / 2;
  shovel.rotation.z = Math.PI / 4;
  pan.add(shovel);

  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (v) => {
    brineDepth = v;
    hexes.forEach(h => {
      h.children[1].scale.y = brineDepth;
      h.children[1].position.y = -brineDepth / 2;
    });
  });

  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (v) => {
    const tint = v / 100;
    scene.background = new THREE.Color(0x87CEEB);
    scene.background.multiplyScalar(1 - tint);
    scene.background.add(new THREE.Color(0xFFA07A).multiplyScalar(tint));
    dirLight.color.setHSL(tint * 0.8, 0.8, 0.5);
    light.intensity = 1 + tint * 0.5;
  });

  ui.addToggle('Ridge Relief Boost', false, (v) => {
    ridgeBoost = v;
    hexes.forEach(h => {
      h.children[0].scale.set(hexSize * (v ? 1.2 : 1), 0.2, hexSize * (v ? 1.2 : 1));
    });
  });

  renderer.render(scene, camera);
}