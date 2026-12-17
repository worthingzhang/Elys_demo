export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a1a2e);
  const ground = new THREE.Group();
  ground.position.y = 0;
  ground.userData.isGround = true;
  const groundGeo = new THREE.PlaneGeometry(20, 20);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2c2c3e, metalness: 0.1, roughness: 0.8 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  ground.add(groundMesh);
  scene.add(ground);
  registry.ground = ground;

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  const hemiLight = new THREE.HemisphereLight(0x404040, 0x202020, 0.5);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);
  registry.lights = { hemi: hemiLight, dir: dirLight };

  const baseGeo = new THREE.BoxGeometry(8, 4, 12);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.1, roughness: 0.9 });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = 0;
  mainStructure.add(baseMesh);

  const leftShell = new THREE.Group();
  leftShell.position.set(-4, 0, 0);
  const leftGeo = new THREE.CylinderGeometry(4, 4, 6, 16);
  const leftMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.2, roughness: 0.7 });
  const leftMesh = new THREE.Mesh(leftGeo, leftMat);
  leftShell.add(leftMesh);
  mainStructure.add(leftShell);

  const rightShell = new THREE.Group();
  rightShell.position.set(4, 0, 0);
  const rightGeo = new THREE.CylinderGeometry(4, 4, 6, 16);
  const rightMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.2, roughness: 0.7 });
  const rightMesh = new THREE.Mesh(rightGeo, rightMat);
  rightShell.add(rightMesh);
  mainStructure.add(rightShell);

  scene.add(mainStructure);
  camera.position.set(0, 6, 12);
  controls.target.set(0, 0, 0);
  registry.camera = camera;
  registry.controls = controls;
  registry.ui = ui;

  // UI controls
  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (val) => {
    const angle = (val - 15) * 0.01 * Math.PI;
    leftShell.rotation.y = -angle;
    rightShell.rotation.y = angle;
  });
  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, (val) => {
    dirLight.intensity = val;
  });
  ui.addToggle('Mineral UV Inspection', false, (val) => {
    scene.traverse((o) => {
      if (o.isMesh) o.material.emissiveIntensity = val ? 1 : 0;
    });
  });
}