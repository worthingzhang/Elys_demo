export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, boxBase, lid, crankMount, springAnchor, jesterHead } = registry;

  // Checkered Box Faces (Crimson & Cream Harlequin)
  const checkeredMaterial = new THREE.MeshStandardMaterial({ color: 0x8B0000, roughness: 0.6, metalness: 0.1 });
  const creamMaterial = new THREE.MeshStandardMaterial({ color: 0xFFE4C4, roughness: 0.6, metalness: 0.1 });

  // Front face
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), checkeredMaterial);
  frontFace.position.set(0, 0.5, 1);
  frontFace.rotation.y = Math.PI;
  mainStructure.add(frontFace);

  // Back face
  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), creamMaterial);
  backFace.position.set(0, 0.5, -1);
  mainStructure.add(backFace);

  // Left face
  const leftFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), creamMaterial);
  leftFace.position.set(-1, 0.5, 0);
  leftFace.rotation.y = Math.PI / 2;
  mainStructure.add(leftFace);

  // Right face
  const rightFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), checkeredMaterial);
  rightFace.position.set(1, 0.5, 0);
  rightFace.rotation.y = -Math.PI / 2;
  mainStructure.add(rightFace);

  // Top face (covered by lid)
  const topFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), creamMaterial);
  topFace.position.set(0, 1, 0);
  topFace.rotation.x = Math.PI / 2;
  mainStructure.add(topFace);

  // Bottom face (grounded)
  const bottomFace = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), checkeredMaterial);
  bottomFace.position.set(0, -0.5, 0);
  bottomFace.rotation.x = -Math.PI / 2;
  mainStructure.add(bottomFace);

  // Chamfered Walnut Corner Trim (4 corners)
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.7, metalness: 0.1 });
  const trimGeometry = new THREE.BoxGeometry(0.1, 0.2, 0.1);
  const corners = [
    [1, 0.5, 1], [1, 0.5, -1], [-1, 0.5, 1], [-1, 0.5, -1]
  ];
  corners.forEach(([x, y, z]) => {
    const cornerTrim = new THREE.Mesh(trimGeometry, trimMaterial);
    cornerTrim.position.set(x, y, z);
    mainStructure.add(cornerTrim);
  });

  // Brass Crank Handle (with red wooden grip)
  const crankHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8),
    new THREE.MeshStandardMaterial({ color: 0xD4AF37, roughness: 0.3, metalness: 0.8 })
  );
  crankHandle.position.set(1.1, 0.5, 0);
  crankHandle.rotation.z = Math.PI / 4;
  mainStructure.add(crankHandle);
  registry.crankHandle = crankHandle;

  const grip = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8B0000, roughness: 0.6, metalness: 0.1 })
  );
  grip.position.set(1.1, 0.5, 0.4);
  mainStructure.add(grip);
  registry.grip = grip;

  // Brass Straps on Lid (2 straps)
  const strapGeometry = new THREE.BoxGeometry(0.05, 0.1, 0.8);
  const strapMaterial = new THREE.MeshStandardMaterial({ color: 0xD4AF37, roughness: 0.3, metalness: 0.8 });
  const strap1 = new THREE.Mesh(strapGeometry, strapMaterial);
  strap1.position.set(-0.8, 1.1, 0);
  strap1.rotation.z = Math.PI / 2;
  lid.add(strap1);
  const strap2 = new THREE.Mesh(strapGeometry, strapMaterial);
  strap2.position.set(0.8, 1.1, 0);
  strap2.rotation.z = Math.PI / 2;
  lid.add(strap2);

  // Helical Chrome Coil Spring
  const spring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.2, metalness: 0.9 })
  );
  spring.position.set(0, 0.1, 0);
  spring.rotation.x = Math.PI / 2;
  mainStructure.add(spring);
  registry.spring = spring;

  // Jester Puppet (Geometric Head + Collar + Cap)
  const jesterGroup = new THREE.Group();
  jesterGroup.position.set(0, 0.2, 0);
  mainStructure.add(jesterGroup);
  registry.jesterGroup = jesterGroup;

  // Head (sphere)
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xFF6347, roughness: 0.5, metalness: 0.3 })
  );
  jesterGroup.add(head);

  // Collar Ruff (ring)
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.1, 16, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.5, metalness: 0.2 })
  );
  collar.position.set(0, 0.4, 0);
  jesterGroup.add(collar);

  // Fool's Cap (3-point bell)
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.6, 16),
    new THREE.MeshStandardMaterial({ color: 0x0000FF, roughness: 0.5, metalness: 0.3 })
  );
  cap.position.set(0, 0.8, 0);
  cap.rotation.x = Math.PI / 2;
  jesterGroup.add(cap);

  // Adjust camera for better view
  camera.position.set(3, 2, 5);
  controls.target.set(0, 0.5, 0);
}