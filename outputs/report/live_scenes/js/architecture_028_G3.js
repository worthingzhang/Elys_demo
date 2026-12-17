export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const w = 20, h = 15, d = 12, r = 8;
  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.1, roughness: 0.8 })
  );
  tarmac.rotation.x = -Math.PI / 2; tarmac.position.y = 0; tarmac.receiveShadow = true;
  scene.add(tarmac);
  const yellowLine = new THREE.Mesh(
    new THREE.PlaneGeometry(w, 0.2, 100, 100),
    new THREE.MeshBasicMaterial({ color: 0xFFD700, transparent: true, opacity: 0.8 })
  );
  yellowLine.rotation.x = -Math.PI / 2; yellowLine.position.y = 0.1; yellowLine.position.z = d/2;
  scene.add(yellowLine);

  const hangar = new THREE.Group(); hangar.userData.isGround = true;
  const vault = new THREE.Mesh(
    new THREE.SphereGeometry(r, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
  );
  vault.rotation.x = -Math.PI / 2; vault.position.y = 0; vault.castShadow = true;
  hangar.add(vault);

  const ribs = [];
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.5, roughness: 0.7 })
    );
    rib.position.z = (i - 3) * 2; rib.position.y = 0; rib.rotation.x = -Math.PI / 2;
    rib.userData.floating = true; rib.castShadow = true;
    hangar.add(rib);
    ribs.push(rib);
  }

  const doors = new THREE.Group();
  const doorSeg = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.8, roughness: 0.6 })
  );
  doorSeg.rotation.x = -Math.PI / 2; doorSeg.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const seg = doorSeg.clone();
    seg.position.x = i * 2.5 - 1.5;
    seg.position.z = -1;
    seg.userData.floating = true;
    doors.add(seg);
  }
  hangar.add(doors);

  const annex = new THREE.Group(); annex.userData.isGround = true;
  const annexWall = new THREE.Mesh(
    new THREE.BoxGeometry(4, 6, 2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
  );
  annexWall.position.y = 0; annexWall.position.z = 10;
  annex.add(annexWall);

  const annexRoof = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
  );
  annexRoof.rotation.x = -Math.PI / 2; annexRoof.position.y = 3; annexRoof.position.z = 10;
  annex.add(annexRoof);

  const beacon = new THREE.Group();
  const beaconBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 3),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
  );
  beaconBase.position.y = 0; beaconBase.position.z = 10;
  beacon.add(beaconBase);

  const beaconLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.2),
    new THREE.MeshStandardMaterial({ color: 0xFF0000 })
  );
  beaconLight.position.y = 3; beaconLight.position.z = 10;
  beacon.add(beaconLight);

  const beacon2 = beacon.clone();
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 + 2;
  beacon2.position.x = 2;
  beacon2.add(beaconLight.clone());
  beacon2.position.z = 10 +