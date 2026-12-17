export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, BufferAttribute, Points, PointLight, HemisphereLight, AmbientLight, SpotLight, Color, Vector3, Math } = THREE;
  const { add } = THREE;

  const baseSize = 12;
  const spireHeight = 18;
  const bayDepth = 4;
  const lidarRadius = 2;
  const droneSize = 1.5;
  const rotorRadius = 0.8;
  const coneHeight = 3;
  const coneRadius = 0.5;

  // Base Plaza
  const baseGeo = new CylinderGeometry(baseSize, baseSize, 0.5, 6);
  const baseMat = new MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
  const base = new Mesh(baseGeo, baseMat);
  base.position.y = 0;
  base.rotation.x = -Math.PI / 2;
  scene.add(base);

  // Approach Lights
  const lightGeo = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0]), 3));
  const lightMat = new MeshStandardMaterial({ color: 0x00c8ff, transparent: true, opacity: 0.8 });
  const light = new Mesh(lightGeo, lightMat);
  light.position.set(baseSize * 0.9, 0, 0);
  light.rotation.y = Math.PI / 6;
  scene.add(light);

  // Hive Spire
  const spireGeo = new CylinderGeometry(baseSize * 0.8, baseSize * 0.8, spireHeight, 6);
  const spireMat = new MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.6 });
  const spire = new Mesh(spireGeo, spireMat);
  spire.position.y = spireHeight / 2;
  scene.add(spire);

  // Docking Bays
  const bayGeo = new CylinderGeometry(2, 2, bayDepth, 6);
  const bayMat = new MeshStandardMaterial({ color: 0x333333, metalness: 0.9, roughness: 0.1 });
  const bay = new Mesh(bayGeo, bayMat);
  bay.position.y = -bayDepth / 2;
  bay.rotation.x = -Math.PI / 2;
  scene.add(bay);

  // Bay Group
  const bayGroup = new Group();
  bayGroup.userData.isGround = true;
  bayGroup.position.y = 0;
  bayGroup.rotation.x = -Math.PI / 2;

  // Bay Alcoves
  const bayAlcoves = [];
  for (let i = 0; i < 6; i++) {
    const alcove = new Group();
    alcove.position.set(
      baseSize * 0.4 * Math.cos(i * Math.PI / 3),
      0,
      baseSize * 0.4 * Math.sin(i * Math.PI / 3)
    );
    alcove.add(bay.clone());
    bayGroup.add(alcove);
    bayAlcoves.push(alcove);
  }

  // Drones
  const droneGeo = new CylinderGeometry(droneSize, droneSize, 1.5, 4);
  const droneMat = new MeshStandardMaterial({ color: 0x00c8ff, metalness: 0.9, roughness: 0.1 });
  const drone = new Mesh(droneGeo, droneMat);
  drone.position.y = -1.5;
  drone.rotation.x = -Math.PI / 2;

  // Drone Skids
  const skidGeo = new CylinderGeometry(0.2, 0.2, 0.5, 1);
  const skidMat = new MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
  const skid = new Mesh(skidGeo, skidMat);
  skid.position.y = -0.25;

  // Drone Group
  const droneGroup = new Group();
  droneGroup.userData.floating = true;
  droneGroup.position.y = 0;

  // Parked Drones
  for (let i = 0; i < 4; i++) {
    const d = drone.clone();
    const s = skid.clone();
    s.position.set(0, -0.5, 0);
    d.position.set(0, -1.5, 0);
    d.add(s);
    d.position.set(
      droneSize * Math.cos(i * Math.PI / 3),
      0,
      droneSize * Math.sin(i * Math.PI / 3)
    );
    d.position.y = -1.5;
    d.rotation.x = -Math.PI / 2;
    droneGroup.add(d);
  }

  // Active Drones
  const activeDrone = drone.clone();
  activeDrone.position.set(0, 0, 0);
  activeDrone.userData.floating = true;
  const activeDrone2 = drone.clone();
  activeDrone2.position.set(0, 0, 0);
  activeDrone2.userData.floating = true;

  // Rotor Halos
  const rotorGeo = new CylinderGeometry(rotorRadius, rotorRadius, 0.2, 16);
  const rotorMat = new MeshStandardMaterial({ color: 0x00c8ff, transparent: true, opacity: 0.8 });
  const rotor = new Mesh(rotorGeo, rotorMat);
  rotor.rotation.x = -Math.PI / 2;
  activeDrone.add(rotor);
  activeDrone2.add(rotor.clone());

  // Scan Cones
  const coneGeo = new ConeGeometry(coneRadius, coneHeight, 16);
  const coneMat = new MeshStandardMaterial({ color: 0x00c8ff, transparent: true, opacity: 0.5 });
  const cone = new Mesh(coneGeo, coneMat);
  cone.rotation.x = -Math.PI / 2;
  activeDrone.add(cone);
  activeDrone2.add(cone.clone());

  // Lidar Dome
  const lidarGeo = new SphereGeometry(lidarRadius, 16, 8);
  const lidarMat = new MeshStandardMaterial({ color: 0x00c8ff, transparent: true, opacity: 0.5 });
  const lidar = new Mesh(lidarGeo, lidarMat);
  lidar.position.y = spireHeight;
  lidar.rotation.x = -Math.PI / 2;
  scene.add(lidar);

  // Lights
  const hemi = new HemisphereLight(0x00c8ff, 0x333333, 0.5);
  scene.add(hemi);
  const keyLight = new SpotLight(0x00c8ff, 1);
  keyLight.position.set(0, 10, 0);
  keyLight.castShadow.mapSize.set(1024, 1024);
  keyLight.shadow.bias = -0.0001;
  scene.add(keyLight);

  // UI
  ui.addSlider('Swarm Deploy Radius', 0.0, 2.2, 1.1, 0.1, (val) => {
    const angle = Math.PI / 3;
    activeDrone.position.set(
      val * Math.cos(0),
      0,
      val * Math.sin(0)
    );
    activeDrone2.position.set(
      val * Math.cos(Math.PI),
      0,
      val * Math.sin(Math.PI)
    );
  });

  ui.addToggle('Lidar Scan Cones', true, (val) => {
    if (val) {
      lidar.material.opacity = 0.5;
      activeDrone.traverse((o) => {
        if (o.isMesh && o.name === 'cone') o.material.opacity = 0.5;
      });
      activeDrone2.traverse((o) => {
        if (o.isMesh && o.name === 'cone') o.material.opacity = 0.5;
      });
    } else {
      lidar.material.opacity = 0;
      activeDrone.traverse((o) => {
        if (o.isMesh && o.name === 'cone') o.material.opacity = 0;
      });
      activeDrone2.traverse((o) => {
        if (o.isMesh && o.name === 'cone') o.material.opacity = 0;
      });
    }
  });

  ui.addToggle('Bay Launch Alert', false, (val) => {
    bayAlcoves.forEach((alcove) => {
      const led = new Mesh(new SphereGeometry(0.1, 8, 8), new MeshStandardMaterial({ color: val ? 0xffaa00 : 0x00cc00 }));
      led.position.set(0, 0, 0);
      alcove.add(led);
    });
  });

  scene.add(bayGroup);
  scene.add(droneGroup);
  scene.add(activeDrone);
  scene.add(activeDrone2);
}