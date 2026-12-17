export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.1, roughness: 0.8 });
  const shingle = new THREE.Mesh(geo, mat);
  shingle.position.y = 0;
  scene.add(shingle);

  const agateRimMat = new THREE.MeshStandardMaterial({ color: 0xCCCCCC, metalness: 0.3, roughness: 0.2 });
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.1, roughness: 0.9 });
  const amethystMat = new THREE.MeshStandardMaterial({ color: 0x8A2BE2, transparent: true, opacity: 0.7, metalness: 0.1, roughness: 0.3 });
  const quartzMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.6, metalness: 0.2, roughness: 0.4 });
  const smokeyMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 });

  const geodeShell = (side, angle) => {
    const g = new THREE.Group();
    g.userData.floating = false;
    g.userData.isGround = true;
    g.position.y = 0;
    g.rotation.y = Math.PI * (side === 'left' ? -0.5 : 0.5);
    g.rotation.z = -angle * Math.PI / 180;
    const shell = new THREE.Mesh(geo, basaltMat);
    shell.scale.set(2, 2, 2);
    shell.position.set(0, 0, 0);
    g.add(shell);
    const agateRim = new THREE.Mesh(geo, agateRimMat);
    agateRim.position.set(0, 0.5, 0);
    agateRim.scale.set(1.1, 0.1, 1.1);
    g.add(agateRim);
    return g;
  };

  const crystalPrism = (parent, x, y, z, rot) => {
    const c = new THREE.Mesh(geo, amethystMat);
    c.position.set(x, y, z);
    c.rotation.y = rot;
    c.scale.set(0.3, 0.3, 0.3);
    parent.add(c);
  };

  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  };

  const geodeLeft = geodeShell('left', 48);
  const geodeRight = geodeShell('right', 48);
  scene.add(geodeLeft);
  scene.add(geodeRight);

  const gap = new THREE.Mesh(geo, mat);
  gap.position.set(0, 0, 0);
  gap.scale.set(0.05, 0.05, 0.05);
  gap.userData.isGround = true;
  scene.add(gap);

  const crystalGroup = new THREE.Group();
  crystalGroup.userData.floating = false;
  crystalGroup.userData.isGround = true;
  crystalGroup.position.y = 0;
  scene.add(crystalGroup);

  for (let i = 0; i < 35; i++) {
    const angle = (i * 360) / 35;
    const r = 1.2 + Math.random() * 0.5;
    const x = r * Math.cos(angle * Math.PI / 180);
    const z = r * Math.sin(angle * Math.PI / 180);
    const rot = angle * Math.PI / 180 + Math.random() * 0.3;
    crystalPrism(crystalGroup, x, 0.5, z, rot);
  }

  const satelliteGroup = new THREE.Group();
  satelliteGroup.userData.floating = false;
  satelliteGroup.userData.isGround = true;
  satelliteGroup.position.y = 0;
  scene.add(satelliteGroup);

  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 1.5;
    const cluster = new THREE.Group();
    cluster.userData.floating = false;
    cluster.userData.isGround = true;
    cluster.position.set(x, 0, 0);
    for (let j = 0; j < 5; j++) {
      const s = new THREE.Mesh(geo, smokeyMat);
      s.scale.set(0.1 + Math.random() * 0.2, 0.1 + Math.random() * 0.2, 0.1 + Math.random() * 0.2);
      s.position.set(0, 0.1, 0);
      cluster.add(s);
    }
    satelliteGroup.add(cluster);
  }

  const light = new THREE.HemisphereLight(0x444444, 0x888888, 0.5);
  scene.add(light);
  const keyLight = new THREE.DirectionalLight(0xFFFFFF, 1);
  keyLight.position.set(0, 5, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  const ambientLight = new THREE.AmbientLight(0x333333, 0.5);
  scene.add(ambientLight);

  const rimLight = new THREE.DirectionalLight(0x8A2BE2, 0.8);
  rimLight.position.set(0, 2, 2);
  rimLight.castShadow = true;
  rimLight.shadow.mapSize.set(1024, 1024);
  scene.add(rimLight);

  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (val) => {
    geodeLeft.rotation.z = -val * Math.PI / 180;
    geodeRight.rotation.z = -val * Math.PI / 180;
  });

  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, (val) => {
    amethystMat.opacity = val;
    amethystMat.transparent = true;
    agateRimMat.opacity = val * 1.2;
    agateRimMat.transparent = true;
  });

  ui.addToggle('Mineral UV Inspection', false, (val) => {
    if (val) {
      amethystMat.color.set(0x00FFFF);
      agateRimMat.color.set(0x00FFFF);
      smokeyMat.color.set(0x00FFFF);
      quartzMat.color.set(0x00FFFF);
    } else {
      amethystMat.color.set(0x8A2BE2);
      agateRimMat.color.set(0xCCCCCC);
      smokeyMat.color.set(0x808080);
      quartzMat.color.set(0xFFFFFF);
    }
  });

  scene.background = new THREE.Color(0x111111);
}