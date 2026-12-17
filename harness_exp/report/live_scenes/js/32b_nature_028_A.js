export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  // Ground: dark river-shingle terrace + slate quarry ledge
  const ground = new THREE.Group();
  ground.userData.isGround = true;
  add(new THREE.PlaneGeometry(10, 10, 10, 10), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 }), 0, 0, 0, ground);
  scene.add(ground);

  // Geode halves: dark basalt shells with banded agate liners
  const leftGeode = new THREE.Group();
  const rightGeode = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.9, metalness: 0.1 });
  const agateMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7, metalness: 0.2 });

  const shellGeo = new THREE.SphereGeometry(2, 32, 32);
  const agateGeo = new THREE.SphereGeometry(1.8, 32, 32);

  add(shellGeo, shellMat, -1.5, 0, 0, leftGeode);
  add(agateGeo, agateMat, -1.5, 0, 0, leftGeode);
  add(shellGeo, shellMat, 1.5, 0, 0, rightGeode);
  add(agateGeo, agateMat, 1.5, 0, 0, rightGeode);

  // Crystal prisms: hexagonal violet amethyst + pale quartz
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x6a0dad, roughness: 0.2, metalness: 0.5, transparent: true, opacity: 0.65 });
  const quartzMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.3, metalness: 0.4, transparent: true, opacity: 0.8 });

  const prismGeo = new THREE.CylinderGeometry(0.05, 0.1, 0.8, 6);
  const prismCount = 35;
  const angleStep = Math.PI * 2 / prismCount;

  for (let i = 0; i < prismCount; i++) {
    const angle = i * angleStep;
    const x = Math.cos(angle) * 1.7;
    const z = Math.sin(angle) * 1.7;
    const prism = add(prismGeo, crystalMat, x, 0.1, z, leftGeode);
    prism.rotation.x = Math.PI / 2;
    prism.rotation.z = angle;
    prism.position.y = 0.1;
    prism.position.x += Math.cos(angle) * 0.1;
    prism.position.z += Math.sin(angle) * 0.1;

    const quartz = add(prismGeo, quartzMat, x, 0.1, z, leftGeode);
    quartz.rotation.x = Math.PI / 2;
    quartz.rotation.z = angle;
    quartz.position.y = 0.1;
    quartz.position.x += Math.cos(angle) * 0.15;
    quartz.position.z += Math.sin(angle) * 0.15;
  }

  for (let i = 0; i < prismCount; i++) {
    const angle = i * angleStep;
    const x = Math.cos(angle) * 1.7;
    const z = Math.sin(angle) * 1.7;
    const prism = add(prismGeo, crystalMat, -x, 0.1, z, rightGeode);
    prism.rotation.x = Math.PI / 2;
    prism.rotation.z = angle + Math.PI;
    prism.position.y = 0.1;
    prism.position.x += Math.cos(angle) * 0.1;
    prism.position.z += Math.sin(angle) * 0.1;

    const quartz = add(prismGeo, quartzMat, -x, 0.1, z, rightGeode);
    quartz.rotation.x = Math.PI / 2;
    quartz.rotation.z = angle + Math.PI;
    quartz.position.y = 0.1;
    quartz.position.x += Math.cos(angle) * 0.15;
    quartz.position.z += Math.sin(angle) * 0.15;
  }

  // Satellite smokey quartz clusters
  const smokeyMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.5, metalness: 0.3 });
  const clusterGeo = new THREE.OctahedronGeometry(0.2, 2);
  for (let i = 0; i < 3; i++) {
    const x = -2.5 + i * 1.5;
    add(clusterGeo, smokeyMat, x, 0, -0.5, ground);
  }

  // Lighting
  scene.background = new THREE.Color(0x111111);
  const hemiLight = new THREE.HemisphereLight(0x333333, 0x111111, 0.5);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(2, 3, 4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // UI controls
  let angle = 48;
  let lum = 0.65;
  let uvMode = false;

  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (v) => {
    angle = v;
    leftGeode.rotation.y = -angle * Math.PI / 180;
    rightGeode.rotation.y = angle * Math.PI / 180;
  });

  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, (v) => {
    lum = v;
    crystalMat.opacity = lum;
    quartzMat.opacity = lum * 0.8;
    agateMat.color.setHex(0x888888 + Math.floor(lum * 100000));
  });

  ui.addToggle('Mineral UV Inspection', false, (v) => {
    uvMode = v;
    if (uvMode) {
      scene.background.setHex(0x0000ff);
      keyLight.color.setHex(0x00ffff);
      crystalMat.color.setHex(0x00ffff);
      quartzMat.color.setHex(0x00ffff);
      smokeyMat.color.setHex(0x00ffff);
    } else {
      scene.background.setHex(0x111111);
      keyLight.color.setHex(0xffffff);
      crystalMat.color.setHex(0x6a0dad);
      quartzMat.color.setHex(0xe0e0e0);
      smokeyMat.color.setHex(0x666666);
    }
  });

  // Add geodes to scene
  scene.add(leftGeode);
  scene.add(rightGeode);

  // Camera setup
  camera.position.set(0, 2, 5);
  camera.lookAt(0, 0.5, 0);
}