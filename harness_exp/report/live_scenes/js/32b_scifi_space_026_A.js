export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  // Ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x0a1a2a, roughness: 0.2, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  // Ocean reflection
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x003366, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.8 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  water.position.z = 0.01;
  scene.add(water);

  // Anchor baseplate (octagonal, stepped)
  const base = new THREE.Group();
  base.position.y = 0;
  base.userData.isGround = true;
  scene.add(base);

  const octagon = new THREE.OctahedronGeometry(10, 0);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.3 });
  add(octagon, baseMat, 0, 0, 0, base);

  // Buttress pylons (4, inward-leaning, steel)
  const pylonGeo = new THREE.CylinderGeometry(0.8, 1.2, 15, 16);
  const pylonMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.8 });
  const angles = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2];
  angles.forEach((a, i) => {
    const pylon = add(pylonGeo, pylonMat, 0, 0, 0, base);
    pylon.position.x = 8 * Math.cos(a);
    pylon.position.z = 8 * Math.sin(a);
    pylon.rotation.y = a;
    pylon.rotation.z = -Math.PI / 12; // lean inward
    pylon.position.y = 0.5;
  });

  // Tether ribbon (vertical, glowing cyan)
  const tether = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.9, transparent: true, opacity: 0.8 })
  );
  tether.position.y = 5;
  tether.rotation.x = Math.PI / 2;
  scene.add(tether);

  // Climber carriage (boxy, white-gold, with photovoltaic wings)
  const climber = new THREE.Group();
  climber.position.y = 3;
  scene.add(climber);

  const body = new THREE.BoxGeometry(1, 1, 1.5);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.7 });
  add(body, bodyMat, 0, 0, 0, climber);

  const wing = new THREE.CircleGeometry(1.2, 32);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.2, metalness: 0.8 });
  add(wing, wingMat, -1.5, 0.5, 0, climber);
  add(wing, wingMat, 1.5, 0.5, 0, climber);

  // Laser turrets (4, emerald, corner-mounted)
  const turretGeo = new THREE.CylinderGeometry(0.3, 0.3, 1, 8);
  const turretMat = new THREE.MeshStandardMaterial({ color: 0x00aa00, roughness: 0.5, metalness: 0.7 });
  const turrets = [];
  angles.forEach((a, i) => {
    const turret = add(turretGeo, turretMat, 0, 0, 0, base);
    turret.position.x = 8 * Math.cos(a);
    turret.position.z = 8 * Math.sin(a);
    turret.position.y = 0.5;
    turret.userData.angle = a;
    turrets.push(turret);
  });

  // Laser beams (translucent emerald, toggled)
  const laserMat = new THREE.MeshBasicMaterial({ color: 0x00aa00, transparent: true, opacity: 0.5 });
  const lasers = [];
  turrets.forEach(t => {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 10, 8),
      laserMat
    );
    beam.position.set(t.position.x, 0.5, t.position.z);
    beam.rotation.x = -Math.PI / 2;
    beam.visible = false;
    scene.add(beam);
    lasers.push(beam);
  });

  // UI controls
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (v) => {
    climber.position.y = v;
    // Update laser angles
    turrets.forEach(t => {
      const dx = climber.position.x - t.position.x;
      const dz = climber.position.z - t.position.z;
      const dy = climber.position.y - t.position.y;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const angle = Math.atan2(dy, dist);
      t.rotation.y = t.userData.angle + Math.PI / 2;
      t.rotation.z = angle;
      // Update laser beam positions
      const beam = lasers[turrets.indexOf(t)];
      beam.position.set(t.position.x, 0.5, t.position.z);
      beam.rotation.x = -Math.PI / 2;
      beam.rotation.y = t.rotation.y;
      beam.rotation.z = t.rotation.z;
      beam.visible = true;
    });
  });

  ui.addToggle('Power Beaming Lasers', true, (on) => {
    lasers.forEach(l => l.visible = on);
  });

  ui.addToggle('Night Maritime Lights', false, (on) => {
    if (on) {
      scene.background = new THREE.Color(0x000022);
      const starfield = new THREE.Mesh(
        new THREE.SphereGeometry(100, 32, 32),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.8 })
      );
      starfield.position.y = 50;
      scene.add(starfield);
      // Add runway lights
      const light = new THREE.PointLight(0xffff00, 0.5, 10);
      light.position.set(0, 0.5, 0);
      scene.add(light);
      // Tether strobes
      const strobe = new THREE.PointLight(0x00ffff, 0.3, 5);
      strobe.position.set(0, 5, 0);
      scene.add(strobe);
    } else {
      scene.background = new THREE.Color(0x112233);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material.color.getHex() === 0x000000) obj.visible = false;
      });
    }
  });

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0x333333, 0x000000, 0.5);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(5, 10, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // Camera setup
  camera.position.set(10, 10, 10);
  camera.lookAt(0, 3, 0);
}