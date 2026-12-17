export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const baseGroup = registry.mainStructure;
  const ground = registry.ground;

  // Refine Base Plate: Octagonal Geometry
  const octagonGeo = new THREE.OctahedronGeometry(10, 0);
  const basePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.3 })
  );
  basePlate.rotation.x = -Math.PI / 2;
  basePlate.position.y = 0.1;
  baseGroup.remove(baseGroup.children.find(c => c.type === 'Mesh' && c.material.color.r === 0.2));
  baseGroup.add(basePlate);
  registry.basePlate = basePlate;

  // Tether Ribbon: Flat Vertical Glowing Cyan Ribbon
  const tetherRibbon = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 12, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.9 })
  );
  tetherRibbon.rotation.x = -Math.PI / 2;
  tetherRibbon.position.set(0, 6, 0);
  baseGroup.add(tetherRibbon);
  registry.tetherRibbon = tetherRibbon;

  // Climber Carriage: Boxy White-Gold Articulated Unit
  const climberGroup = new THREE.Group();
  const climberBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.2, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.7 })
  );
  climberBody.position.y = 3.0;
  climberGroup.add(climberBody);

  // Photovoltaic Wings (Circular)
  const wingGeo = new THREE.CircleGeometry(0.8, 32);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.4, metalness: 0.6 });
  const wing1 = new THREE.Mesh(wingGeo, wingMat);
  const wing2 = new THREE.Mesh(wingGeo, wingMat);
  wing1.position.set(0, 0.6, 0.8);
  wing2.position.set(0, 0.6, -0.8);
  wing1.rotation.z = Math.PI / 2;
  wing2.rotation.z = Math.PI / 2;
  climberGroup.add(wing1, wing2);

  // Roller Clamps (Simple Cylinders)
  const clampGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8);
  const clampMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.7 });
  const clamp1 = new THREE.Mesh(clampGeo, clampMat);
  const clamp2 = new THREE.Mesh(clampGeo, clampMat);
  clamp1.position.set(-0.6, 0.6, 0);
  clamp2.position.set(0.6, 0.6, 0);
  clamp1.rotation.z = Math.PI / 2;
  clamp2.rotation.z = Math.PI / 2;
  climberGroup.add(clamp1, clamp2);

  baseGroup.add(climberGroup);
  registry.climber = climberGroup;

  // Laser Power Beaming Turrets (4 Corner Emitters)
  const turretGroup = new THREE.Group();
  const turretGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const turretMat = new THREE.MeshStandardMaterial({ color: 0x008000, roughness: 0.3, metalness: 0.6 });
  const turretPositions = [
    [8, 0, 8],
    [8, 0, -8],
    [-8, 0, -8],
    [-8, 0, 8]
  ];

  turretPositions.forEach((pos, i) => {
    const turret = new THREE.Mesh(turretGeo, turretMat);
    turret.position.set(pos[0], 0.5, pos[1]);
    turret.rotation.x = Math.PI / 4;
    turret.rotation.z = i * Math.PI / 2;
    turretGroup.add(turret);
  });

  baseGroup.add(turretGroup);
  registry.turrets = turretGroup;

  // Update Camera for Better Framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, 0);
}