export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x1a1a2e);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0x444444, 0x111111, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, -5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 100;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure Skeleton
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Octagonal Bunker Casemate (sloped roof, reinforced concrete)
  const bunker = new THREE.Group();
  mainStructure.add(bunker);
  registry.bunker = bunker;

  const octagonRadius = 8;
  const octagonHeight = 3;
  const slopeAngle = Math.PI / 12; // 15° slope
  const octagonGeometry = new THREE.ExtrudeGeometry(
    new THREE.Shape([
      [octagonRadius, 0],
      [octagonRadius * Math.cos(Math.PI/8), octagonRadius * Math.sin(Math.PI/8)],
      [0, octagonRadius],
      [-octagonRadius * Math.cos(Math.PI/8), octagonRadius * Math.sin(Math.PI/8)],
      [-octagonRadius, 0],
      [-octagonRadius * Math.cos(Math.PI/8), -octagonRadius * Math.sin(Math.PI/8)],
      [0, -octagonRadius],
      [octagonRadius * Math.cos(Math.PI/8), -octagonRadius * Math.sin(Math.PI/8)],
      [octagonRadius, 0]
    ]),
    { depth: octagonHeight, bevelEnabled: false }
  );

  const bunkerMesh = new THREE.Mesh(
    octagonGeometry,
    new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.7, metalness: 0.2 })
  );
  bunkerMesh.position.y = octagonHeight / 2;
  bunker.add(bunkerMesh);

  // Geared Azimuth Bearing Ring (steel, low-profile)
  const bearingRing = new THREE.Mesh(
    new THREE.TorusGeometry(7.5, 0.5, 32, 64),
    new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.8 })
  );
  bearingRing.position.y = octagonHeight + 0.1;
  bunker.add(bearingRing);
  registry.bearingRing = bearingRing;

  // Armored Turret Housing (chamfered gunmetal, rotating)
  const turretHousing = new THREE.Group();
  mainStructure.add(turretHousing);
  registry.turretHousing = turretHousing;

  const turretRadius = 6;
  const turretHeight = 4;
  const turretTop = new THREE.Mesh(
    new THREE.CylinderGeometry(turretRadius, turretRadius, 0.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.7 })
  );
  turretTop.position.y = turretHeight / 2 + 0.25;
  turretHousing.add(turretTop);

  const turretBody = new THREE.Mesh(
    new THREE.CylinderGeometry(turretRadius, turretRadius, turretHeight - 0.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.7 })
  );
  turretBody.position.y = (turretHeight - 0.5) / 2;
  turretHousing.add(turretBody);

  // Twin Barrel Railgun Skeleton (parallel, centered)
  const railgunSkeleton = new THREE.Group();
  turretHousing.add(railgunSkeleton);
  registry.railgunSkeleton = railgunSkeleton;

  const barrelLength = 12;
  const barrelRadius = 0.3;
  const barrelOffset = 1.5;

  const leftBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLength, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.8 })
  );
  leftBarrel.position.set(-barrelOffset, 0, 0);
  railgunSkeleton.add(leftBarrel);

  const rightBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLength, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.8 })
  );
  rightBarrel.position.set(barrelOffset, 0, 0);
  railgunSkeleton.add(rightBarrel);

  // Camera & Controls Setup
  camera.position.set(15, 10, 15);
  controls.target.set(0, 2, 0);
}