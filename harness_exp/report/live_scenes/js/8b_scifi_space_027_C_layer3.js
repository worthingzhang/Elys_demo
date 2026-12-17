export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { turretBase, rail1, rail2, cap1, cap2, elev1, elev2 } = registry;

  // Add muzzle plasma arc at barrel tips (emissive glow)
  const muzzleGeo = new THREE.CylinderGeometry(0.1, 0.1, 1, 8);
  const muzzleMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.8 });
  const muzzle1 = new THREE.Mesh(muzzleGeo, muzzleMat);
  muzzle1.position.set(0, 0, 0);
  muzzle1.rotation.y = -Math.PI / 2;
  muzzle1.position.x = 4;
  muzzle1.position.z = 0;
  rail1.add(muzzle1);

  const muzzle2 = new THREE.Mesh(muzzleGeo, muzzleMat);
  muzzle2.position.set(0, 0, 0);
  muzzle2.rotation.y = Math.PI / 2;
  muzzle2.position.x = -4;
  muzzle2.position.z = 0;
  rail2.add(muzzle2);

  // Add railgun barrel cooling fins (metallic, emissive)
  const finGeo = new THREE.BoxGeometry(0.2, 0.2, 1);
  const finMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.3 });
  for (let i = 0; i < 8; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(0, 0, 0);
    fin.rotation.y = i * Math.PI / 4;
    fin.position.z += Math.sin(i * Math.PI / 4) * 1.5;
    fin.position.x += Math.cos(i * Math.PI / 4) * 1.5;
    rail1.add(fin);
  }

  for (let i = 0; i < 8; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(0, 0, 0);
    fin.rotation.y = i * Math.PI / 4;
    fin.position.z += Math.sin(i * Math.PI / 4) * 1.5;
    fin.position.x += Math.cos(i * Math.PI / 4) * 1.5;
    rail2.add(fin);
  }

  // Add barrel recoil dampeners (cylindrical, metallic)
  const dampGeo = new THREE.CylinderGeometry(0.3, 0.3, 2, 8);
  const dampMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.3 });
  const damp1 = new THREE.Mesh(dampGeo, dampMat);
  damp1.position.set(0, 0, 0);
  damp1.position.x = 4;
  damp1.position.z = 0;
  rail1.add(damp1);

  const damp2 = new THREE.Mesh(dampGeo, dampMat);
  damp2.position.set(0, 0, 0);
  damp2.position.x = -4;
  damp2.position.z = 0;
  rail2.add(damp2);

  // UI: Add toggle for muzzle plasma glow
  ui.addToggle('Muzzle Plasma', true, (val) => {
    muzzle1.material.opacity = val ? 0.8 : 0;
    muzzle2.material.opacity = val ? 0.8 : 0;
  });

  // UI: Add toggle for barrel cooling fins
  ui.addToggle('Cooling Fins', true, (val) => {
    rail1.children.forEach(c => c.visible = c.name.includes('fin') ? val : false);
    rail2.children.forEach(c => c.visible = c.name.includes('fin') ? val : false);
  });

  // UI: Add button for capacitor discharge effect
  ui.addButton('Discharge Capacitors', () => {
    cap1.material.emissiveIntensity = 2.0;
    cap2.material.emissiveIntensity = 2.0;
    setTimeout(() => {
      cap1.material.emissiveIntensity = 0;
      cap2.material.emissiveIntensity = 0;
    }, 500);
  });

  // Camera framing: Hero view from above rear
  camera.position.set(0, 35, 40);
  controls.target.set(0, 15, 0);

  // Update materials for visual polish
  rail1.material.metalness = 0.9;
  rail2.material.metalness = 0.9;
  cap1.material.metalness = 0.9;
  cap2.material.metalness = 0.9;

  // Return update function for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: Add subtle barrel vibration during charge
      if (registry.uiState?.capacitorCharge > 50) {
        rail1.rotation.z += 0.005;
        rail2.rotation.z -= 0.005;
      }
    }
  };
}