export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Proofing press: impression cylinder carriage and hand crank
  const pressCarriage = new THREE.Group();
  pressCarriage.position.set(0, 0.5, 0); // Centered on press base
  registry.pressCarriage = pressCarriage;
  registry.mainStructure.add(pressCarriage);

  // Cylinder body (rolling impression)
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  cylinder.position.set(0, 0.1, 0.6); // Centered on bed rails
  pressCarriage.add(cylinder);
  registry.pressCylinder = cylinder;

  // Spoked hand crank wheel (coaxial to cylinder)
  const crankWheel = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.6, 12),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  crankWheel.position.set(0, 0.1, 0.6);
  crankWheel.rotation.z = Math.PI / 2;
  pressCarriage.add(crankWheel);
  registry.pressCrankWheel = crankWheel;

  // Ink bed (metal tray)
  const inkBed = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.05, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  inkBed.position.set(0, 0.25, 0);
  registry.pressBase.add(inkBed);
  registry.pressInkBed = inkBed;

  // Type-case cabinet: grid compartments (metallic lead type blocks)
  const typeCaseGrid = new THREE.Group();
  typeCaseGrid.position.set(-3, 0.75, 0); // Align with typeCase
  registry.typeCaseGrid = typeCaseGrid;
  registry.typeCase.add(typeCaseGrid);

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.1, 0.15),
        new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.3, metalness: 0.9 })
      );
      block.position.set(-0.6 + j * 0.2, 0.7, -0.3 + i * 0.15);
      typeCaseGrid.add(block);
    }
  }

  // Inking table: marble slab, brayer, ink tins
  const inkingSlab = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC, roughness: 0.2, metalness: 0.1 })
  );
  inkingSlab.rotation.x = -Math.PI / 2;
  inkingSlab.position.set(3, 0.35, 0.4);
  registry.inkingTable.add(inkingSlab);
  registry.inkingSlab = inkingSlab;

  const brayer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.4, metalness: 0.1 })
  );
  brayer.position.set(3.1, 0.35, 0.4);
  registry.inkingTable.add(brayer);
  registry.brayer = brayer;

  const inkTin1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: 0xFF0000, roughness: 0.3, metalness: 0.5 })
  );
  inkTin1.position.set(3.2, 0.35, 0.3);
  registry.inkingTable.add(inkTin1);
  registry.inkTin1 = inkTin1;

  const inkTin2 = inkTin1.clone();
  inkTin2.position.set(3.2, 0.35, 0.5);
  inkTin2.material.color.set(0x0000FF);
  registry.inkingTable.add(inkTin2);
  registry.inkTin2 = inkTin2;

  // Overhead drying rack: steel rods and posters
  const dryingRack = new THREE.Group();
  dryingRack.position.set(0, 1.5, 0);
  dryingRack.rotation.x = -Math.PI / 2;
  registry.dryingRack = dryingRack;
  scene.add(dryingRack);

  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 3.0, 16),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  rod.position.set(0, 0, 0);
  dryingRack.add(rod);

  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.7),
    new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.8, metalness: 0.1 })
  );
  poster.position.set(-1.2, 0, 0);
  poster.rotation.y = Math.PI / 2;
  poster.userData.floating = true;
  dryingRack.add(poster);
  registry.poster1 = poster;

  const poster2 = poster.clone();
  poster2.position.set(-0.6, 0, 0);
  poster2.rotation.y = Math.PI / 2;
  dryingRack.add(poster2);
  registry.poster2 = poster2;

  const poster3 = poster.clone();
  poster3.position.set(0, 0, 0);
  poster3.rotation.y = Math.PI / 2;
  dryingRack.add(poster3);
  registry.poster3 = poster3;

  const poster4 = poster.clone();
  poster4.position.set(0.6, 0, 0);
  poster4.rotation.y = Math.PI / 2;
  dryingRack.add(poster4);
  registry.poster4 = poster4;

  // Pendant lamp (focused on press bed)
  const lamp = new THREE.PointLight(0xFFA500, 1.5, 5);
  lamp.position.set(0, 2.5, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  scene.add(lamp);
  registry.lamp = lamp;

  // UI: Cylinder Carriage Slider
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (val) => {
    pressCarriage.position.x = val;
    crankWheel.rotation.z = val * 2; // Simulate crank rotation
  });

  // UI: Swap Ink Color Button
  ui.addButton('Swap Ink Color', () => {
    const colors = [0xFF0000, 0x0000FF, 0xFFA500];
    let idx = 0;
    if (registry.inkTin1 && registry.inkTin2) {
      idx = (idx + 1) % colors.length;
      registry.inkTin1.material.color.set(colors[idx]);
      registry.inkTin2.material.color.set(colors[idx]);
      registry.inkingSlab.material.color.set(colors[idx]);
      registry.brayer.material.color.set(colors[idx]);
      registry.poster1.material.color.set(colors[idx]);
      registry.poster2.material.color.set(colors[idx]);
      registry.poster3.material.color.set(colors[idx]);
      registry.poster4.material.color.set(colors[idx]);
    }
  });

  // UI: Work Pendant Lamp Toggle
  ui.addToggle('Work Pendant Lamp', true, (on) => {
    lamp.intensity = on ? 1.5 : 0;
  });
}