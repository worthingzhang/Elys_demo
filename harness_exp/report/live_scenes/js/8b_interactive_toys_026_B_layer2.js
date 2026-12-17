export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const rail = registry.mainStructure;
  const railLength = 12;
  const guideRod = rail.children[2]; // central rod

  // Mass 1: crimson anodized cylinder
  const mass1 = new THREE.CylinderGeometry(0.3, 0.3, 0.8, 8);
  const mass1Mat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, metalness: 0.8, roughness: 0.1 });
  const mass1Mesh = new THREE.Mesh(mass1, mass1Mat);
  mass1Mesh.position.y = 0.1 + 0.4; // above rail
  mass1Mesh.position.z = -railLength / 4;
  mass1Mesh.userData.isMass = true;
  mass1Mesh.userData.massId = 1;

  // Mass 2: cobalt anodized cylinder
  const mass2 = new THREE.CylinderGeometry(0.3, 0.3, 0.8, 8);
  const mass2Mat = new THREE.MeshStandardMaterial({ color: 0x1976d2, metalness: 0.8, roughness: 0.1 });
  const mass2Mesh = new THREE.Mesh(mass2, mass2Mat);
  mass2Mesh.position.y = 0.1 + 0.4;
  mass2Mesh.position.z = railLength / 4;
  mass2Mesh.userData.isMass = true;
  mass2Mesh.userData.massId = 2;

  // Phase flags (small horizontal rods)
  const flag1 = new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8);
  const flag1Mat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const flag1Mesh = new THREE.Mesh(flag1, flag1Mat);
  flag1Mesh.position.set(-railLength / 4, 0.1 + 0.4 + 0.2, 0);
  flag1Mesh.rotation.x = Math.PI / 2;
  const flag2 = new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8);
  const flag2Mesh = new THREE.Mesh(flag2, flag1Mat);
  flag2Mesh.position.set(railLength / 4, 0.1 + 0.4 + 0.2, 0);
  flag2Mesh.rotation.x = Math.PI / 2;

  // Springs: helical coil springs
  const springGeom = (length, turns, radius) => new THREE.CylinderGeometry(radius * 2, radius * 2, length, 8, turns);
  const springMat = new THREE.MeshStandardMaterial({ color: 0x8b0000, metalness: 0.9, roughness: 0.05 });

  const spring1 = new THREE.Mesh(springGeom(1.5, 10, 0.03), springMat); // left wall to M1
  spring1.position.set(-railLength / 4 - 0.1, 0.1, 0);
  spring1.userData.isSpring = true;
  spring1.userData.springId = 1;

  const spring2 = new THREE.Mesh(springGeom(1.5, 10, 0.03), springMat); // M1 to M2
  spring2.position.set(0, 0.1, 0);
  spring2.userData.isSpring = true;
  spring2.userData.springId = 2;

  const spring3 = new THREE.Mesh(springGeom(1.5, 10, 0.03), springMat); // M2 to wall
  spring3.position.set(railLength / 4 + 0.1, 0.1, 0);
  spring3.userData.isSpring = true;
  spring3.userData.springId = 3;

  // Assemble into groups
  const massGroup = new THREE.Group();
  massGroup.add(mass1Mesh);
  massGroup.add(mass2Mesh);
  massGroup.add(flag1Mesh);
  massGroup.add(flag2Mesh);
  registry.massGroup = massGroup;

  const springGroup = new THREE.Group();
  springGroup.add(spring1);
  springGroup.add(spring2);
  springGroup.add(spring3);
  registry.springGroup = springGroup;

  // Attach to guide rod for coaxial alignment
  const guideRodGroup = new THREE.Group();
  guideRodGroup.add(guideRod);
  guideRodGroup.add(massGroup);
  guideRodGroup.add(springGroup);
  registry.guideRodGroup = guideRodGroup;

  // Position massGroup and springs along guide rod
  massGroup.position.z = 0;
  massGroup.position.y = 0.1 + 0.4;
  springGroup.position.z = 0;
  springGroup.position.y = 0.1;

  // Align springs to anchor points
  spring1.position.z = -railLength / 4 - 0.1;
  spring3.position.z = railLength / 4 + 0.1;
  spring2.position.z = 0;

  // Register all new groups
  registry.massGroup = massGroup;
  registry.springGroup = springGroup;
  registry.guideRodGroup = guideRodGroup;

  // UI Controls
  ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, (val) => {
    const rad = (val * Math.PI) / 180;
    const phase = Math.sin(rad);
    mass1Mesh.position.z = -railLength / 4 + phase * 0.5;
    mass2Mesh.position.z = railLength / 4 - phase * 0.5;
  });

  ui.addToggle('Anti-Phase / In-Phase', false, (val) => {
    const phase = val ? -1 : 1;
    mass1Mesh.position.z = -railLength / 4 + phase * 0.5;
    mass2Mesh.position.z = railLength / 4 - phase * 0.5;
  });

  ui.addToggle('Auto Oscillate', true, (val) => {
    if (val) {
      const auto = setInterval(() => {
        const t = Date.now() / 1000;
        const phase = Math.sin(t * 2) * 0.5;
        mass1Mesh.position.z = -railLength / 4 + phase;
        mass2Mesh.position.z = railLength / 4 - phase;
      }, 16);
      registry.autoInterval = auto;
    } else {
      clearInterval(registry.autoInterval);
    }
  });

  // Finalize scene
  scene.add(massGroup);
  scene.add(springGroup);
  scene.add(guideRodGroup);
}