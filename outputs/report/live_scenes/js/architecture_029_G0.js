export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.PlaneGeometry(100, 100);
  const mat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.3, roughness: 0.8 });
  const ground = new THREE.Mesh(geo, mat); ground.rotation.x = -Math.PI / 2; ground.position.y = 0;
  scene.add(ground);
  ground.userData.isGround = true;

  const stageRad = 8; const tierRad = [12, 14, 16, 18, 20]; const stairAngles = [-Math.PI/4, 0, Math.PI/4];
  const stage = new THREE.Group(); stage.userData.isGround = true;
  const stageGeo = new THREE.CylinderGeometry(stageRad, stageRad, 2, 8);
  const stageMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.5, roughness: 0.7 });
  const stageMesh = new THREE.Mesh(stageGeo, stageMat); stageMesh.position.y = 1; stage.add(stageMesh);
  scene.add(stage);

  const seats = new THREE.Group(); seats.userData.isGround = true;
  for (let i = 0; i < 5; i++) {
    const r = tierRad[i];
    const seatGeo = new THREE.CircleGeometry(r, 16);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.4, roughness: 0.9 });
    const seatMesh = new THREE.Mesh(seatGeo, seatMat);
    seatMesh.rotation.x = -Math.PI / 2;
    seatMesh.position.y = 0.5;
    seatMesh.position.x = r * Math.cos(0);
    seatMesh.position.z = r * Math.sin(0);
    seats.add(seatMesh);
  }
  scene.add(seats);

  const stairs = new THREE.Group();
  for (const ang of stairAngles) {
    const stairGeo = new THREE.CylinderGeometry(0.5, 0.5, 4, 8);
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.6, roughness: 0.8 });
    const stairMesh = new THREE.Mesh(stairGeo, stairMat);
    stairMesh.rotation.x = -Math.PI / 2;
    stairMesh.position.y = 0.5;
    stairMesh.position.x = 0;
    stairMesh.position.z = 0;
    stairMesh.rotation.z = ang;
    stairs.add(stairMesh);
  }
  scene.add(stairs);

  const shell = new THREE.Group(); shell.userData.floating = true;
  const shellGeo = new THREE.CylinderGeometry(10, 10, 2, 16);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.3, roughness: 0.7 });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.rotation.x = -Math.PI / 2;
  shellMesh.position.y = 3;
  shellMesh.position.x = 0;
  shellMesh.position.z = 0;
  shell.add(shellMesh);
  scene.add(shell);

  const lights = new THREE.Group(); lights.userData.floating = true;
  const lightGeo = new THREE.CylinderGeometry(0.5, 0.5, 4, 8);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const lightMesh = new THREE.Mesh(lightGeo, lightMat);
  lightMesh.rotation.x = -Math.PI / 2;
  lightMesh.position.y = 0;
  lightMesh.position.x = 15;
  lightMesh.position.z = 0;
  lights.add(lightMesh);

  const light2 = new THREE.Mesh(lightGeo, lightMat);
  light2.rotation.x = -Math.PI / 2;
  light2.position.y = 0;
  light2.position.x = -15;
  light2.position.z = 0;
  lights.add(light2);
  scene.add(lights);

  const spotLight = new THREE.SpotLight(0xffa000, 1.5);
  spotLight.position.set(15, 5, 0);
  spotLight.angle = Math.PI / 6;
  spotLight.penumbra = 0.5;
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(1024, 1024);
  scene.add(spotLight);

  const spotLight2 = new THREE.SpotLight(0xffa000, 1.5);
  spotLight2.position.set(-15, 5, 0);
  spotLight2.angle = Math.PI / 6;
  spotLight2.penumbra = 0.5;
  spotLight2.castShadow = true;
  spotLight2.shadow.mapSize.set(1024, 1024);
  scene.add(spotLight2);

  const ambient = new THREE.HemisphereLight(0x444444, 0x888888, 0.5);
  scene.add(ambient);

  const dirLight = new THREE.DirectionalLight(0x888888, 0.8);
  dirLight.position.set(0, 10, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  scene.background = new THREE.Color(0x444444);

  ui.addToggle('Stage Spotlights', true, () => {
    spotLight.intensity = ui.getValue('Stage Spotlights') ? 1.5 : 0;
    spotLight2.intensity = ui.getValue('Stage Spotlights') ? 1.5 : 0;
  });

  ui.addSlider('Canopy Rib Pitch', -12, 12, 0, 2, (val) => {
    shell.rotation.z = val * Math.PI / 180;
  });

  ui.addButton('Stage View / Audience View', () => {
    camera.position.set(ui.getValue('Stage View / Audience View') ? 0 : 0, 10, 0);
    camera.lookAt(0, 0, 0);
  });

  scene.add(new THREE.AmbientLight(0x444444));
  scene.add(new THREE.DirectionalLight(0x888888, 0.8));
}