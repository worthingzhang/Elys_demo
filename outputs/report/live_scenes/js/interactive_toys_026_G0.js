export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const scale = 0.02;
  const railLen = 1.2;
  const massRad = 0.04;
  const springRad = 0.005;
  const springLen = 0.15;
  const springPitch = 0.01;
  const phase = 45;
  const autoOsc = true;

  // Base rail + anchors
  const rail = new THREE.Group();
  rail.userData.isGround = true;
  const railGeo = new THREE.BoxGeometry(railLen, 0.02, 0.08);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.3, roughness: 0.4 });
  const railMesh = new THREE.Mesh(railGeo, railMat);
  railMesh.position.y = 0;
  rail.add(railMesh);

  const anchorGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8);
  const anchorMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.1 });
  const anchorL = new THREE.Mesh(anchorGeo, anchorMat);
  anchorL.position.set(-railLen/2, 0, 0);
  const anchorR = new THREE.Mesh(anchorGeo, anchorMat);
  anchorR.position.set(railLen/2, 0, 0);
  rail.add(anchorL);
  rail.add(anchorR);

  // Guide rod
  const rodGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.2, 8);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.05 });
  const rod = new THREE.Mesh(rodGeo, rodMat);
  rod.position.y = 0;
  rod.position.z = 0;
  rail.add(rod);

  // Mass 1 (crimson)
  const mass1Geo = new THREE.CylinderGeometry(massRad, massRad, 0.08, 8);
  const mass1Mat = new THREE.MeshStandardMaterial({ color: 0xd32f2f, metalness: 0.7, roughness: 0.2 });
  const mass1 = new THREE.Mesh(mass1Geo, mass1Mat);
  mass1.position.set(-railLen/4, 0, 0);
  rail.add(mass1);

  // Mass 2 (cobalt)
  const mass2Geo = new THREE.CylinderGeometry(massRad, massRad, 0.08, 8);
  const mass2Mat = new THREE.MeshStandardMaterial({ color: 0x1976d2, metalness: 0.7, roughness: 0.2 });
  const mass2 = new THREE.Mesh(mass2Geo, mass2Mat);
  mass2.position.set(railLen/4, 0, 0);
  rail.add(mass2);

  // Springs
  const spring = (start, end, pitch) => {
    const springGeo = new THREE.CylinderGeometry(springRad, springRad, springLen, 8);
    const springMat = new THREE.MeshStandardMaterial({ color: 0x8b0000, metalness: 0.9, roughness: 0.1 });
    const springMesh = new THREE.Mesh(springGeo, springMat);
    springMesh.position.copy(start);
    springMesh.lookAt(end);
    springMesh.rotation.x = Math.PI / 2;
    springMesh.userData.spring = { pitch, start, end };
    return springMesh;
  };

  const spring1 = spring(new THREE.Vector3(-railLen/2, 0, 0), new THREE.Vector3(-railLen/4, 0, 0), springPitch);
  const spring2 = spring(new THREE.Vector3(-railLen/4, 0, 0), new THREE.Vector3(railLen/4, 0, 0), springPitch);
  const spring3 = spring(new THREE.Vector3(railLen/4, 0, 0), new THREE.Vector3(railLen/2, 0, 0), springPitch);

  // Phase indicator flags
  const flagGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.04, 8);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff0000, metalness: 0.8, roughness: 0.1 });
  const flag1 = new THREE.Mesh(flagGeo, flagMat);
  flag1.position.set(-railLen/4, 0.04, 0);
  const flag2 = new THREE.Mesh(flagGeo, flagMat);
  flag2.position.set(railLen/4, 0.04, 0);

  // Add to scene
  scene.add(rail);
  scene.add(spring1);
  scene.add(spring2);
  scene.add(spring3);
  scene.add(flag1);
  scene.add(flag2);

  // Lights
  scene.background = new THREE.Color(0xf0f0f0);
  const hemi = new THREE.HemisphereLight(0x888888, 0x444444, 0.5);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1);
  dir.position.set(0, 1, 0.5);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  scene.add(dir);

  // UI
  ui.addSlider('Normal Mode Phase', 0, 360, phase, 5, (v) => {
    phase = v;
    updateSprings();
  });
  ui.addToggle('Anti-Phase / In-Phase', false, (v) => {
    const dir = v ? -1 : 1;
    mass1.rotation.z = dir * Math.PI / 2;
    mass2.rotation.z = dir * Math.PI / 2;
  });
  ui.addToggle('Auto Oscillate', autoOsc, (v) => {
    autoOsc = v;
    if (v) {
      setInterval(() => {
        const t = Date.now() / 1000;
        const p = phase * Math.PI / 180;
        mass1.position.x = Math.sin(t * 2 + p) * 0.05;
        mass2.position.x = Math.sin(t * 2 - p) * 0.05;
        updateSprings();
      }, 16);
    }
  });

  function updateSprings() {
    const t = Date.now() / 1000;
    const p = phase * Math.PI / 180;
    const phaseMode = ui.getValue('Anti-Phase / In-Phase');
    const dir = phaseMode ? -1 : 1;

    spring1.position.set(-railLen/2, 0, 0);
    spring1.lookAt(spring1.position.clone().add(new THREE.Vector3(dir * 0.05, 0, 0)));
    spring2.position.set(-railLen/4, 0, 0);
    spring2.lookAt(spring2.position.clone().add(new THREE.Vector3(dir * 0.05, 0, 0)));
    spring3.position.set(railLen/4, 0, 0);
    spring3.lookAt(spring3.position.clone().add(new THREE.Vector3(dir * 0.05, 0, 0)));

    mass1.position.x = Math.sin(t * 2 + p) * 0.05;
    mass2.position.x = Math.sin(t * 2 - p) * 0.05;
  }

  updateSprings();
}