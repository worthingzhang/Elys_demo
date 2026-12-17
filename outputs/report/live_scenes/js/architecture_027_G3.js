export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.BoxGeometry(1,1,1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Ground: stepped granite podium + water apron
  const podium = new THREE.Group();
  podium.userData.isGround = true;
  const step1 = add(new THREE.BoxGeometry(20, 2, 10), mat.clone({ color: 0x808080 }), 0, 0, 0, podium);
  const step2 = add(new THREE.BoxGeometry(20, 2, 10), mat.clone({ color: 0x666666 }), 0, -2, 0, podium);
  const water = add(new THREE.BoxGeometry(22, 0.5, 22), mat.clone({ color: 0x111122 }), 0, -2.5, 0, scene);
  water.material.transparent = true;
  water.material.opacity = 0.8;
  water.userData.isGround = true;

  // Staircase to y=0
  const stairs = new THREE.Group();
  const stairGeo = new THREE.BoxGeometry(0.5, 0.5, 1);
  for (let i = 0; i < 8; i++) {
    const s = add(stairGeo, mat.clone({ color: 0x444444 }), 0, -0.5 - i * 0.5, 0, stairs);
    s.position.y = -0.5 - i * 0.5;
  }
  stairs.position.y = -2;
  podium.add(stairs);

  // Sail shells: 3 ribbed parabolic vaults
  const shells = [];
  const shellGeo = (n) => {
    const g = new THREE.CylinderGeometry(10, 10, 20, 16);
    const p = new THREE.BufferGeometry();
    const vertices = [];
    const indices = [];
    for (let i = 0; i <= 16; i++) {
      const u = (i / 16) * Math.PI * 2;
      const v = (i / 8) * Math.PI;
      const x = 10 * Math.cos(u);
      const z = 10 * Math.sin(u);
      const y = 10 + 5 * Math.sin(v * 0.5);
      vertices.push(x, y, z);
    }
    p.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    p.computeVertexNormals();
    return p;
  };
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.1, roughness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Group();
    s.userData.floating = true;
    const shell = new THREE.Mesh(shellGeo(i), shellMat);
    shell.position.set(0, 10, 0);
    shell.rotation.y = i * Math.PI / 3;
    s.add(shell);
    shells.push(s);
    podium.add(s);
  }

  // Curtain walls: bronze-framed glass recessed under each shell
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x808080, transparent: true, opacity: 0.35 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
  const wallGeo = new THREE.BoxGeometry(8, 4, 2);
  for (let i = 0; i < 3; i++) {
    const wall = new THREE.Group();
    const glass = new THREE.Mesh(wallGeo, glassMat);
    glass.position.set(0, 0, 0);
    wall.add(glass);
    const bronze = new THREE.Mesh(wallGeo, bronzeMat);
    bronze.position.set(0, 0, 0);
    bronze.rotation.x = -Math.PI / 2;
    wall.add(bronze);
    shells[i].add(wall);
  }

  // Bollard lights: 6 along waterfront edge
  const lightGeo = new THREE.CylinderGeometry(0.1, 0.1, 1);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xC0A060 });
  for (let i = 0; i < 6; i++) {
    const light = new THREE.Mesh(lightGeo, lightMat);
    light.position.set(i * 3 - 9, 0.5, 0);
    water.add(light);
  }

  // Lights
  const sun = new THREE.HemisphereLight(0xFFD700, 0x222222, 0.8);
  scene.add(sun);
  const dirLight = new THREE.DirectionalLight(0xFFD700, 0.6);
  dirLight.position.set(10, 15, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  // UI
  ui.addToggle('Foyer Gala Glow', true, () => {
    glassMat.opacity = 0.35;
    glassMat.transparent = true;
    glassMat.color.set(0xFFA040);
  });
  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (val) => {
    dirLight.position.set(
      10 * Math.cos(val * Math.PI / 180),
      15,
      10 * Math.sin(val * Math.PI / 180)
    );
  });
  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (val) => {
    glassMat.opacity = val;
  });

  // Scene setup
  scene.background = new THREE.Color(0x222233);
  scene.add(podium);
  scene.add(water);
  scene.add(shells[0]);
  scene.add(shells[1]);
  scene.add(shells[2]);
  scene.add(lightGeo);
  scene.add(dirLight);
  scene.add(sun);
}