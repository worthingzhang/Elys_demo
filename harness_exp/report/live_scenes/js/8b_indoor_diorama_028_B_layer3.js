export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Fine details & material polish
  const pressMat = new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.95, roughness: 0.1 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.6 });
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.6 });

  // Press bed rails (top) — add texture & emissive glow
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9, roughness: 0.1, emissive: 0x111111, emissiveIntensity: 0.3 });
  const railGeo = new THREE.BoxGeometry(3, 0.1, 0.1);
  const railLeft = new THREE.Mesh(railGeo, railMat);
  railLeft.position.set(0, 0.4, 0);
  const railRight = new THREE.Mesh(railGeo, railMat);
  railRight.position.set(0, 0.4, 0);
  registry.mainStructure.add(railLeft);
  registry.mainStructure.add(railRight);

  // Add press cylinder carriage (rolling gear + crank)
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16), pressMat);
  cylinder.position.set(0, 0.4, 0);
  const crank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16), pressMat);
  crank.position.set(0, 0.4, 0.3);
  const crankSpokes = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 1), pressMat);
    spoke.position.set(Math.cos(i * Math.PI / 4) * 0.1, Math.sin(i * Math.PI / 4) * 0.1, 0);
    crankSpokes.add(spoke);
  }
  crank.add(crankSpokes);
  registry.mainStructure.add(cylinder);
  registry.mainStructure.add(crank);

  // Inking slab table — add marble slab, brayer, ink tins
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xCCCCCC, metalness: 0.1, roughness: 0.8, emissive: 0x222222, emissiveIntensity: 0.2 });
  const marble = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), marbleMat);
  marble.position.set(0.2, 0.3, 0.2);
  const brayer = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x8B0000, metalness: 0.9 }));
  brayer.position.set(0.2, 0.3, 0.2);
  const inkTins = new THREE.Group();
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x8B0000, metalness: 0.9 });
  const tinGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16);
  for (let i = 0; i < 3; i++) {
    const tin = new THREE.Mesh(tinGeo, tinMat);
    tin.position.set(i * 0.2 - 0.1, 0.2, 0.1);
    inkTins.add(tin);
  }
  registry.mainStructure.add(marble);
  registry.mainStructure.add(brayer);
  registry.mainStructure.add(inkTins);

  // Poster drying rack (overhead)
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 16), new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9 }));
  rod.position.set(0, 1.5, 0);
  const poster1 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x8B0000, transparent: true, opacity: 0.8 }));
  poster1.rotation.x = -Math.PI / 2;
  poster1.position.set(-0.8, 1.5, 0);
  poster1.userData.floating = true;
  const poster2 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x00008B, transparent: true, opacity: 0.8 }));
  poster2.rotation.x = -Math.PI / 2;
  poster2.position.set(0.8, 1.5, 0);
  poster2.userData.floating = true;
  const poster3 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0xD2691E, transparent: true, opacity: 0.8 }));
  poster3.rotation.x = -Math.PI / 2;
  poster3.position.set(-0.8, 1.5, 0);
  poster3.userData.floating = true;
  const poster4 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x00008B, transparent: true, opacity: 0.8 }));
  poster4.rotation.x = -Math.PI / 2;
  poster4.position.set(0.8, 1.5, 0);
  poster4.userData.floating = true;
  registry.mainStructure.add(rod);
  registry.mainStructure.add(poster1);
  registry.mainStructure.add(poster2);
  registry.mainStructure.add(poster3);
  registry.mainStructure.add(poster4);

  // UI Controls
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (val) => {
    cylinder.position.x = val;
    crank.position.x = val;
    cylinder.rotation.z = val * 0.5;
    crank.rotation.z = val * 0.5;
  });
  ui.addToggle('Work Pendant Lamp', true, (on) => {
    const lamp = new THREE.PointLight(0xFFD700, 1, 5);
    lamp.position.set(0, 1.5, 0);
    lamp.castShadow = true;
    if (on) {
      scene.add(lamp);
      registry.lights.add(lamp);
    } else {
      scene.remove(lamp);
      registry.lights.remove(lamp);
    }
  });
  ui.addButton('Swap Ink Color', () => {
    const materials = [0x8B0000, 0x00008B, 0xD2691E];
    const idx = (registry.mainStructure.children[2].material.color.r + registry.mainStructure.children[3].material.color.r + registry.mainStructure.children[4].material.color.r) % 3;
    const newColor = materials[idx];
    registry.mainStructure.children[2].material.color.set(newColor);
    registry.mainStructure.children[3].material.color.set(newColor);
    registry.mainStructure.children[4].material.color.set(newColor);
  });

  // Camera framing
  camera.position.set(0, 2.8, 4.5);
  controls.target.set(0, 0.6, 0);

  return { update: (dt, elapsed) => {
    // Cylinder carriage animation
    if (registry.mainStructure.children[2].material.color.r > 0.5) {
      cylinder.rotation.z += 0.01;
      crank.rotation.z += 0.01;
    }
  } };
}