export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const baseGroup = registry.mainStructure;
  const ground = registry.ground;

  // Refine Base Plate: Octagonal Stepped Concrete-Titanium Plinth
  const basePlate = new THREE.Mesh(
    new THREE.OctahedronGeometry(10, 0),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.3 })
  );
  basePlate.rotation.x = -Math.PI / 2;
  basePlate.position.y = 0.1;
  baseGroup.add(basePlate);

  // Tether Ribbon: Vertical Glowing Carbon-Nanotube Ribbon
  const tetherRibbon = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 10, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.8 })
  );
  tetherRibbon.position.y = 5;
  tetherRibbon.rotation.z = Math.PI / 2;
  baseGroup.add(tetherRibbon);
  registry.tetherRibbon = tetherRibbon;

  // Climber Carriage: Boxy White-Gold Orbital Elevator
  const climberGroup = new THREE.Group();
  const climberBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.7 })
  );
  climberGroup.add(climberBody);

  // Photovoltaic Wings (Circular, Opposing)
  const wingGeo = new THREE.CircleGeometry(1.2, 32);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.4, metalness: 0.6 });
  const wing1 = new THREE.Mesh(wingGeo, wingMat);
  const wing2 = new THREE.Mesh(wingGeo, wingMat);
  wing1.position.set(0, 0.75, 1.5);
  wing2.position.set(0, 0.75, -1.5);
  wing1.rotation.z = Math.PI / 2;
  wing2.rotation.z = Math.PI / 2;
  climberGroup.add(wing1, wing2);

  // Roller Clamps (Gripping Tether)
  const clampGeo = new THREE.BoxGeometry(0.1, 0.5, 0.1);
  const clampMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.5, metalness: 0.8 });
  const clamp1 = new THREE.Mesh(clampGeo, clampMat);
  const clamp2 = new THREE.Mesh(clampGeo, clampMat);
  clamp1.position.set(0, 0.75, 0.8);
  clamp2.position.set(0, 0.75, -0.8);
  climberGroup.add(clamp1, clamp2);

  climberGroup.position.y = 3.0;
  baseGroup.add(climberGroup);
  registry.climber = climberGroup;

  // Laser Power Turrets (4 Corner Emitters)
  const turretGroup = new THREE.Group();
  const turretGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.5, 16);
  const turretMat = new THREE.MeshStandardMaterial({ color: 0x00aa00, roughness: 0.3, metalness: 0.7 });
  const turretBaseGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 16);
  const turretBaseMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.3 });

  for (let i = 0; i < 4; i++) {
    const turret = new THREE.Mesh(turretGeo, turretMat);
    const base = new THREE.Mesh(turretBaseGeo, turretBaseMat);
    const angle = i * Math.PI / 2;
    const x = Math.cos(angle) * 9;
    const z = Math.sin(angle) * 9;
    base.position.set(x, 0.1, z);
    turret.position.set(x, 0.1, z);
    turret.rotation.z = angle;
    turret.rotation.x = -Math.PI / 4; // Tilt upward
    base.rotation.z = angle;
    turretGroup.add(turret, base);
  }
  baseGroup.add(turretGroup);
  registry.laserTurrets = turretGroup;

  // Update Camera for Better View
  camera.position.set(12, 12, 12);
  controls.target.set(0, 5, 0);
}