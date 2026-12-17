export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { ground, mainStructure } = registry;

  // Impression Cylinder Carriage & Handwheel
  const cylinderCarriage = new THREE.Group();
  cylinderCarriage.position.set(0, 0.4, 0);
  cylinderCarriage.userData.isGround = false;
  const cylinderGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.2, 8);
  const cylinderMat = new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9, roughness: 0.2 });
  const cylinder = new THREE.Mesh(cylinderGeo, cylinderMat);
  cylinderCarriage.add(cylinder);
  const handwheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 0.3, 16),
    new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9 })
  );
  handwheel.position.set(0, 0, 0.15);
  handwheel.rotation.x = Math.PI / 2;
  cylinderCarriage.add(handwheel);
  mainStructure.add(cylinderCarriage);

  // Marble Inking Slab & Accessories
  const inkingTable = new THREE.Group();
  inkingTable.position.set(2.5, 0, 0);
  const slabGeo = new THREE.PlaneGeometry(0.8, 0.4);
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xCCCCCC, metalness: 0.1, roughness: 0.8 });
  const slab = new THREE.Mesh(slabGeo, slabMat);
  slab.rotation.x = -Math.PI / 2;
  inkingTable.add(slab);

  const brayer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1 })
  );
  brayer.position.set(0.2, 0.1, 0);
  inkingTable.add(brayer);

  const inkTins = new THREE.Group();
  inkTins.position.set(0.2, 0.1, 0);
  const tinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8);
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1 });
  const tin1 = new THREE.Mesh(tinGeo, tinMat);
  tin1.position.set(0.1, 0, 0);
  inkTins.add(tin1);
  const tin2 = new THREE.Mesh(tinGeo, tinMat);
  tin2.position.set(-0.1, 0, 0);
  inkTins.add(tin2);
  inkingTable.add(inkTins);
  mainStructure.add(inkingTable);

  // Overhead Poster Drying Rack
  const dryingRack = new THREE.Group();
  dryingRack.position.set(0, 1.5, 0);
  dryingRack.userData.floating = true;
  const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.5, 16);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9 });
  const rod = new THREE.Mesh(rodGeo, rodMat);
  rod.rotation.x = Math.PI / 2;
  dryingRack.add(rod);

  const poster1 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x8B0000, metalness: 0.1 })
  );
  poster1.position.set(-0.5, 1.5, 0);
  poster1.rotation.x = Math.PI / 2;
  dryingRack.add(poster1);

  const poster2 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x00008B, metalness: 0.1 })
  );
  poster2.position.set(0.5, 1.5, 0);
  poster2.rotation.x = Math.PI / 2;
  dryingRack.add(poster2);

  const poster3 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xD2691E, metalness: 0.1 })
  );
  poster3.position.set(-0.5, 1.5, 0.2);
  poster3.rotation.x = Math.PI / 2;
  dryingRack.add(poster3);

  const poster4 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x00008B, metalness: 0.1 })
  );
  poster4.position.set(0.5, 1.5, 0.2);
  poster4.rotation.x = Math.PI / 2;
  dryingRack.add(poster4);

  mainStructure.add(dryingRack);

  // Register new components
  registry.cylinderCarriage = cylinderCarriage;
  registry.inkingTable = inkingTable;
  registry.dryingRack = dryingRack;

  // Camera framing adjustment for poster visibility
  camera.position.set(0, 2.8, 5.5);
  controls.target.set(0, 0.8, 0);

  return { update: () => {} };
}