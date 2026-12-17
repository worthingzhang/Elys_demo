export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Sail Shell 1-3: ribbed parabolic vaults anchored atop podium
  const sails = new THREE.Group();
  sails.position.y = 5; // atop upper podium
  registry.sails = sails;
  scene.add(sails);

  // Sail 1: leftmost, smallest
  const sail1 = new THREE.Group();
  sail1.position.set(-10, 5, 0);
  sail1.scale.set(0.8, 1, 0.8);
  const sailGeo1 = new THREE.CylinderGeometry(15, 15, 30, 16);
  const sailMat1 = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.1, roughness: 0.8 });
  const sailMesh1 = new THREE.Mesh(sailGeo1, sailMat1);
  sailMesh1.rotation.x = -Math.PI / 2;
  sail1.add(sailMesh1);
  sails.add(sail1);

  // Sail 2: center
  const sail2 = new THREE.Group();
  sail2.position.set(0, 5, 0);
  sail2.scale.set(1, 1, 1);
  const sailGeo2 = new THREE.CylinderGeometry(20, 20, 40, 16);
  const sailMat2 = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.1, roughness: 0.8 });
  const sailMesh2 = new THREE.Mesh(sailGeo2, sailMat2);
  sailMesh2.rotation.x = -Math.PI / 2;
  sail2.add(sailMesh2);
  sails.add(sail2);

  // Sail 3: rightmost, tallest
  const sail3 = new THREE.Group();
  sail3.position.set(10, 5, 0);
  sail3.scale.set(1.2, 1.2, 1.2);
  const sailGeo3 = new THREE.CylinderGeometry(25, 25, 50, 16);
  const sailMat3 = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.1, roughness: 0.8 });
  const sailMesh3 = new THREE.Mesh(sailGeo3, sailMat3);
  sailMesh3.rotation.x = -Math.PI / 2;
  sail3.add(sailMesh3);
  sails.add(sail3);

  // Recessed bronze glass curtain walls under each sail mouth
  const curtains = new THREE.Group();
  curtains.position.y = 5;
  registry.curtains = curtains;
  scene.add(curtains);

  // Curtain 1: under sail1
  const curtain1 = new THREE.Group();
  curtain1.position.set(-10, 5, 0);
  const curtainGeo1 = new THREE.BoxGeometry(10, 15, 5);
  const curtainMat1 = new THREE.MeshStandardMaterial({ color: 0x8B4513, transparent: true, opacity: 0.35, metalness: 0.5, roughness: 0.3 });
  const curtainMesh1 = new THREE.Mesh(curtainGeo1, curtainMat1);
  curtainMesh1.rotation.x = -Math.PI / 2;
  curtain1.add(curtainMesh1);
  curtains.add(curtain1);

  // Curtain 2: under sail2
  const curtain2 = new THREE.Group();
  curtain2.position.set(0, 5, 0);
  const curtainGeo2 = new THREE.BoxGeometry(15, 20, 5);
  const curtainMat2 = new THREE.MeshStandardMaterial({ color: 0x8B4513, transparent: true, opacity: 0.35, metalness: 0.5, roughness: 0.3 });
  const curtainMesh2 = new THREE.Mesh(curtainGeo2, curtainMat2);
  curtainMesh2.rotation.x = -Math.PI / 2;
  curtain2.add(curtainMesh2);
  curtains.add(curtain2);

  // Curtain 3: under sail3
  const curtain3 = new THREE.Group();
  curtain3.position.set(10, 5, 0);
  const curtainGeo3 = new THREE.BoxGeometry(20, 25, 5);
  const curtainMat3 = new THREE.MeshStandardMaterial({ color: 0x8B4513, transparent: true, opacity: 0.35, metalness: 0.5, roughness: 0.3 });
  const curtainMesh3 = new THREE.Mesh(curtainGeo3, curtainMat3);
  curtainMesh3.rotation.x = -Math.PI / 2;
  curtain3.add(curtainMesh3);
  curtains.add(curtain3);

  // Harbor bollard lights along podium waterfront edge
  const bollards = new THREE.Group();
  bollards.position.y = 0;
  registry.bollards = bollards;
  scene.add(bollards);

  // 6 lights spaced along podium front edge (z = -30 to 30, x = 0)
  const lightRadius = 0.5;
  const lightHeight = 2;
  const lightColor = 0xFFD700;
  for (let i = 0; i < 6; i++) {
    const light = new THREE.Group();
    light.position.set(0, lightHeight, -30 + i * 10);
    const lightGeo = new THREE.CylinderGeometry(lightRadius, lightRadius, 3);
    const lightMat = new THREE.MeshStandardMaterial({ color: lightColor, metalness: 0.9, roughness: 0.1 });
    const lightMesh = new THREE.Mesh(lightGeo, lightMat);
    light.add(lightMesh);
    bollards.add(light);
  }

  // UI Controls
  ui.addToggle('Foyer Gala Glow', true, () => {
    const glow = 0.8;
    curtains.traverse(child => {
      if (child.isMesh) child.material.emissive.set(0xFFA500);
      child.material.emissiveIntensity = child.material.emissiveIntensity > 0 ? 0 : glow;
    });
  });

  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (val) => {
    const dirLight = scene.children.find(c => c.isDirectionalLight);
    dirLight.position.set(10 * Math.cos(val * Math.PI / 180), 20, 15 * Math.sin(val * Math.PI / 180));
  });

  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (val) => {
    curtains.traverse(child => {
      if (child.isMesh && child.material.transparent) child.material.opacity = val;
    });
  });

  // Camera target adjustment for better framing
  controls.target.set(0, 0, 0);
  camera.position.set(30, 30, 60);

  return { update: () => {} };
}