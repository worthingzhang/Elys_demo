export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const scale = 0.01; // mm-scale for precision
  const railLen = 1.0; // meters
  const railWidth = 0.05;
  const railHeight = 0.02;
  const postHeight = 0.2;
  const massRadius = 0.03;
  const massHeight = 0.08;
  const springDiameter = 0.02;
  const springLength = 0.1;
  const springPitch = 0.01;
  const guideRodRadius = 0.005;
  const padRadius = 0.02;
  const padHeight = 0.01;

  // Ground
  const ground = add(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  ground.userData.isGround = true;

  // Rail
  const rail = add(new THREE.BoxGeometry(railLen, railHeight, railWidth), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.2 }), 0, 0.01, 0);
  rail.userData.isGround = true;

  // Graduated scale (front fascia)
  for (let i = 0; i <= 100; i++) {
    const mark = add(new THREE.BoxGeometry(0.001, 0.01, 0.01), new THREE.MeshStandardMaterial({ color: 0x000000 }), i * 0.01 - railLen / 2, 0.01, railWidth / 2);
    mark.rotation.z = Math.PI / 2;
  }

  // End posts
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, postHeight, 16), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }));
  add(post.clone(), null, -railLen / 2, 0.01, 0);
  add(post.clone(), null, railLen / 2, 0.01, 0);

  // Guide rod
  const rod = add(new THREE.CylinderGeometry(guideRodRadius, guideRodRadius, railLen, 32), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.1 }), 0, 0.01, 0);

  // Masses
  const mass1 = add(new THREE.CylinderGeometry(massRadius, massRadius, massHeight, 32), new THREE.MeshStandardMaterial({ color: 0x990000, roughness: 0.3 }), -0.2, 0.05, 0);
  const mass2 = add(new THREE.CylinderGeometry(massRadius, massRadius, massHeight, 32), new THREE.MeshStandardMaterial({ color: 0x000099, roughness: 0.3 }), 0.2, 0.05, 0);

  // Phase flags
  const flag = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  add(flag.clone(), null, -0.2, 0.09, 0);
  add(flag.clone(), null, 0.2, 0.09, 0);

  // Springs (procedural helix)
  const springGeo = new THREE.BufferGeometry();
  const springMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1 });

  const createSpring = (start, end, pitch, diameter) => {
    const points = [];
    const length = start.distanceTo(end);
    const segments = Math.floor(length / pitch);
    const dir = end.clone().sub(start).normalize();
    const perp = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    const up = dir.clone().cross(perp).normalize();

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pos = start.clone().add(dir.clone().multiplyScalar(t * length));
      const angle = t * 2 * Math.PI;
      const offset = perp.clone().multiplyScalar(Math.sin(angle) * diameter).add(up.clone().multiplyScalar(Math.cos(angle) * diameter));
      points.push(new THREE.Vector3(pos.x + offset.x, pos.y + offset.y, pos.z + offset.z));
    }

    springGeo.setFromPoints(points);
    return new THREE.Line(springGeo, springMat);
  };

  const spring1 = createSpring(new THREE.Vector3(-railLen / 2, 0.05, 0), new THREE.Vector3(-0.2, 0.05, 0), springPitch, springDiameter);
  const spring2 = createSpring(new THREE.Vector3(-0.2, 0.05, 0), new THREE.Vector3(0.2, 0.05, 0), springPitch, springDiameter);
  const spring3 = createSpring(new THREE.Vector3(0.2, 0.05, 0), new THREE.Vector3(railLen / 2, 0.05, 0), springPitch, springDiameter);

  scene.add(spring1, spring2, spring3);

  // UI
  let phase = 45;
  let antiPhase = false;
  let autoOscillate = true;
  let time = 0;

  ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, (v) => {
    phase = v;
    const d = 0.2;
    mass1.position.x = -d * Math.cos(phase * Math.PI / 180);
    mass2.position.x = d * Math.cos(phase * Math.PI / 180);
    spring1.geometry.dispose();
    spring2.geometry.dispose();
    spring3.geometry.dispose();
    spring1 = createSpring(new THREE.Vector3(-railLen / 2, 0.05, 0), new THREE.Vector3(mass1.position.x, 0.05, 0), springPitch, springDiameter);
    spring2 = createSpring(new THREE.Vector3(mass1.position.x, 0.05, 0), new THREE.Vector3(mass2.position.x, 0.05, 0), springPitch, springDiameter);
    spring3 = createSpring(new THREE.Vector3(mass2.position.x, 0.05, 0), new THREE.Vector3(railLen / 2, 0.05, 0), springPitch, springDiameter);
    scene.add(spring1, spring2, spring3);
  });

  ui.addToggle('Anti-Phase / In-Phase', false, (v) => {
    antiPhase = v;
    const d = 0.2;
    mass1.position.x = antiPhase ? -d : d * Math.cos(0);
    mass2.position.x = antiPhase ? d : -d * Math.cos(0);
    spring1.geometry.dispose();
    spring2.geometry.dispose();
    spring3.geometry.dispose();
    spring1 = createSpring(new THREE.Vector3(-railLen / 2, 0.05, 0), new THREE.Vector3(mass1.position.x, 0.05, 0), springPitch, springDiameter);
    spring2 = createSpring(new THREE.Vector3(mass1.position.x, 0.05, 0), new THREE.Vector3(mass2.position.x, 0.05, 0), springPitch, springDiameter);
    spring3 = createSpring(new THREE.Vector3(mass2.position.x, 0.05, 0), new THREE.Vector3(railLen / 2, 0.05, 0), springPitch, springDiameter);
    scene.add(spring1, spring2, spring3);
  });

  ui.addToggle('Auto Oscillate', true, (v) => {
    autoOscillate = v;
  });

  // Lighting
  scene.background = new THREE.Color(0xf0f0f0);
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
  dirLight.position.set(1, 1, 1);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  // Camera
  camera.position.set(1.5, 1.5, 1.5);
  camera.lookAt(0, 0.1, 0);

  // Update
  scene.update = (dt, elapsed) => {
    if (autoOscillate) {
      time += dt * 0.01;
      const d = 0.2;
      mass1.position.x = -d * Math.cos(time * 2);
      mass2.position.x = d * Math.cos(time * 2 + (antiPhase ? Math.PI : 0));
      spring1.geometry.dispose();
      spring2.geometry.dispose();
      spring3.geometry.dispose();
      spring1 = createSpring(new THREE.Vector3(-railLen / 2, 0.05, 0), new THREE.Vector3(mass1.position.x, 0.05, 0), springPitch, springDiameter);
      spring2 = createSpring(new THREE.Vector3(mass1.position.x, 0.05, 0), new THREE.Vector3(mass2.position.x, 0.05, 0), springPitch, springDiameter);
      spring3 = createSpring(new THREE.Vector3(mass2.position.x, 0.05, 0), new THREE.Vector3(railLen / 2, 0.05, 0), springPitch, springDiameter);
      scene.add(spring1, spring2, spring3);
    }
  };
}