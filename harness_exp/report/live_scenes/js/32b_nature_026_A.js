export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const ground = new THREE.PlaneGeometry(20, 20, 1, 1);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  add(ground, groundMat, 0, 0, 0, scene);
  scene.background = new THREE.Color(0x87ceeb);
  scene.userData.isGround = true;

  const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x000000, 0.5);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffd700, 1.2);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  const hexGrid = new THREE.Group();
  hexGrid.position.y = 0;
  scene.add(hexGrid);

  const hexGeo = new THREE.ExtrudeGeometry(new THREE.Shape([
    [0, 0], [1, 0], [1.5, 0.866], [1, 1.732], [0, 1.732], [-0.5, 0.866], [-1, 0]
  ]), { depth: 0.1, bevelEnabled: false });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.1 });
  const brineMat = new THREE.MeshStandardMaterial({ color: 0x87ceeb, roughness: 0.05, metalness: 0.8 });

  const hexes = [];
  const spacing = 1.5;
  for (let i = 0; i < 19; i++) {
    const r = Math.floor(i / 3), c = i % 3;
    const x = c * spacing * 1.5, y = 0, z = r * spacing * 0.866;
    const hex = add(hexGeo, ridgeMat, x, y, z, hexGrid);
    hex.userData.brineDepth = 0.55;
    hexes.push(hex);
  }

  const brinePlane = new THREE.PlaneGeometry(1.5, 1.732, 1, 1);
  const brineLayer = new THREE.Mesh(brinePlane, brineMat);
  brineLayer.position.y = -0.05;
  brineLayer.rotation.x = -Math.PI / 2;
  hexGrid.add(brineLayer);

  const saltMounds = new THREE.Group();
  saltMounds.position.y = 0;
  scene.add(saltMounds);

  const coneGeo = new THREE.ConeGeometry(0.8, 1.2, 16);
  const saltMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  for (let i = 0; i < 3; i++) {
    const cone = add(coneGeo, saltMat, 5 + i * 1.5, 0, 0, saltMounds);
    cone.rotation.z = Math.PI / 4;
  }

  const stakeGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8);
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0x5a3e2a, roughness: 0.8 });
  add(stakeGeo, stakeMat, 4.5, 0, 0, scene);
  add(stakeGeo, stakeMat, 6.5, 0, 0, scene);

  const lineGeo = new THREE.PlaneGeometry(2, 0.02, 1, 1);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x8b4513 });
  add(lineGeo, lineMat, 5.5, 0.01, 0, scene);

  const shovelGeo = new THREE.BoxGeometry(0.1, 0.1, 0.5);
  const shovelMat = new THREE.MeshStandardMaterial({ color: 0x5a3e2a });
  const shovel = add(shovelGeo, shovelMat, 5.5, 0, -0.5, scene);
  shovel.rotation.z = Math.PI / 4;
  shovel.position.y = 0.05;

  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (v) => {
    brineLayer.position.y = -v * 0.1;
    hexes.forEach(h => h.userData.brineDepth = v);
  });

  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (v) => {
    const t = v / 100;
    scene.background.setHex(0x87ceeb.lerp(0x8b008b, t).getHex());
    brineMat.color.setHex(0x87ceeb.lerp(0x8b008b, t).getHex());
  });

  ui.addToggle('Ridge Relief Boost', false, (v) => {
    hexes.forEach(h => h.scale.y = v ? 1.5 : 1);
  });

  camera.position.set(5, 2, 5);
  camera.lookAt(0, 0, 0);
}