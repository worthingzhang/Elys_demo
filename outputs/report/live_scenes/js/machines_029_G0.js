export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.SphereGeometry(0.1, 16, 16);
  const mat = new THREE.MeshStandardMaterial({ color: 0x886644, metalness: 0.9, roughness: 0.1 });
  const sun = new THREE.Mesh(geo, mat);
  sun.userData = { floating: true };
  sun.position.y = 0.5;
  scene.add(sun);

  const plinth = new THREE.Group();
  plinth.userData = { isGround: true };
  const plinthRad = 1.2;
  const plinthGeo = new THREE.CylinderGeometry(plinthRad, plinthRad, 0.3, 8);
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x332211, metalness: 0.1, roughness: 0.8 });
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.rotation.x = -Math.PI / 2;
  plinth.add(plinthMesh);

  const bezel = new THREE.Mesh(
    new THREE.RingGeometry(1.2, 1.3, 16),
    new THREE.MeshStandardMaterial({ color: 0x998866, metalness: 0.9, roughness: 0.1 })
  );
  bezel.rotation.x = -Math.PI / 2;
  plinth.add(bezel);

  const driveCol = new THREE.Group();
  driveCol.position.y = 0.5;
  const colGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
  const colMat = new THREE.MeshStandardMaterial({ color: 0x887755, metalness: 0.9, roughness: 0.1 });
  const colMesh = new THREE.Mesh(colGeo, colMat);
  colMesh.rotation.x = -Math.PI / 2;
  driveCol.add(colMesh);

  const gearRing = new THREE.Group();
  gearRing.position.y = 0.5;
  const gearGeo = new THREE.TorusGeometry(0.15, 0.03, 16, 8);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x887755, metalness: 0.9, roughness: 0.1 });
  const gearMesh = new THREE.Mesh(gearGeo, gearMat);
  gearMesh.rotation.x = -Math.PI / 2;
  gearRing.add(gearMesh);
  driveCol.add(gearRing);

  const sunSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffcc00, emissive: 0xffcc00, emissiveIntensity: 2, metalness: 0.8, roughness: 0.2 })
  );
  sunSphere.position.y = 0.5;
  sunSphere.userData = { floating: true };
  driveCol.add(sunSphere);

  const arms = [];
  const armRad = [0.8, 1.2, 1.6, 2.0];
  const armHeights = [0.3, 0.4, 0.5, 0.6];
  const armGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x887755, metalness: 0.9, roughness: 0.1 });
  const armMesh = new THREE.Mesh(armGeo, armMat);
  armMesh.rotation.x = -Math.PI / 2;
  armMesh.position.y = 0.5;
  const armGroup = new THREE.Group();
  armGroup.add(armMesh);
  armGroup.position.y = armHeights[0];
  armGroup.userData = { floating: true };
  arms.push(armGroup);

  for (let i = 1; i < 4; i++) {
    const arm = new THREE.Group();
    arm.userData = { floating: true };
    const armMesh = new THREE.Mesh(armGeo, armMat);
    armMesh.rotation.x = -Math.PI / 2;
    armMesh.position.y = armHeights[i];
    arm.add(armMesh);
    arm.position.y = armHeights[i];
    arms.push(arm);
  }

  const planets = [];
  const planetRads = [0.1, 0.15, 0.18, 0.25];
  const planetColors = [0x886644, 0x224466, 0x996633, 0x4488aa];
  const planetGeo = new THREE.SphereGeometry(0.05, 16, 16);
  const planetMat = new THREE.MeshStandardMaterial({ color: 0x886644, metalness: 0.8, roughness: 0.2 });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  planetMesh.position.y = 0.5;
  const planetGroup = new THREE.Group();
  planetGroup.add(planetMesh);
  planetGroup.userData = { floating: true };
  planets.push(planetGroup);

  for (let i = 1; i < 4; i++) {
    const planet = new THREE.Group();
    planet.userData = { floating: true };
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    planetMesh.position.y = 0.5;
    planet.add(planetMesh);
    planet.position.y = 0.5;
    planets.push(planet);
  }

  const sunLight = new THREE.PointLight(0xffcc00, 2, 5);
  sunLight.position.set(0, 0.5, 0);
  scene.add(sunLight);

  const ambient = new THREE.HemisphereLight(0x444444, 0x222222, 0.5);
  scene.add(ambient);

  const dirLight = new THREE.DirectionalLight(0x886644, 1);
  dirLight.position.set(0, 2, 2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  const orbitSpeeds = [0.01, 0.02, 0.03, 0.04];
  const orbitAngles = [0, 0, 0, 0];
  const orbitRads = [0.8, 1.2, 1.6, 2.0];
  const orbitHeights = [0.3, 0.4, 0.5, 0.6];

  const moon = new THREE.Group();
  moon.userData = { floating: true };
  const moonGeo = new THREE.SphereGeometry(0.02, 16, 16);
  const moonMat = new THREE.MeshStandardMaterial({ color: 0x886644, metalness: 0.8, roughness: 0.2 });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.y = 0.5;
  moon.add(moonMesh);
  moon.position.y = 0.5;
  moon.position.x = 0.8;
  moon.position.z = 0.8;
  moon.rotation.x = -Math.PI / 2;
  moon.rotation.y = Math.PI / 2;

  const saturn = new THREE.Group();
  saturn.userData = { floating: true };
  const saturnGeo = new THREE.SphereGeometry(0.15, 16, 16);
  const saturnMat = new THREE.MeshStandardMaterial({ color: 0x4488aa, metalness: 0.8, roughness: 0.2 });
  const saturnMesh = new THREE.Mesh(saturnGeo, saturnMat);
  saturnMesh.position.y = 0.5;
  saturn.add(saturnMesh);
  saturn.position.y = 0.5;
  saturn.position.x = 2.0;
  saturn.position.z = 0.8;
  saturn.rotation.x = -Math.PI / 2;
  saturn.rotation.y = Math.PI / 2;

  const saturnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.15, 16),
    new THREE.MeshStandardMaterial({ color: 0x4488aa, transparent: true, opacity: 0.5, metalness: 0.8, roughness: 0.2 })
  );
  saturnRing.rotation.x = -Math.PI / 2;
  saturnRing.rotation.y = Math.PI / 2;
  saturn.add(saturnRing);

  const earth = new THREE.Group();
  earth.userData = { floating: true };
  const earthGeo = new THREE.SphereGeometry(0.1, 16, 16);
  const earthMat = new THREE.MeshStandardMaterial({