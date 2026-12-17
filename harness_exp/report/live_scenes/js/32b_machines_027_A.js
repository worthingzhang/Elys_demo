export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { Group, Mesh, MeshStandardMaterial, BoxGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, PlaneGeometry, MeshPhongMaterial, Color, Vector3, Euler, MathUtils } = THREE;
  const matAlu = new MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.3, metalness: 0.8 });
  const matSteel = new MeshStandardMaterial({ color: 0x333333, roughness: 0.2, metalness: 1.0 });
  const matBronze = new MeshStandardMaterial({ color: 0xb8860b, roughness: 0.4, metalness: 0.7 });
  const matSpring = new MeshStandardMaterial({ color: 0x0066cc, roughness: 0.3, metalness: 0.6 });
  const matGlass = new MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 0.2, metalness: 0.1 });

  const plinth = new Group();
  plinth.userData.isGround = true;
  add(new BoxGeometry(1.2, 0.1, 0.8), matSteel, 0, 0, 0, plinth);
  scene.add(plinth);

  const cradle = new Group();
  add(new BoxGeometry(1.0, 0.2, 0.6), matAlu, 0, 0.1, 0, cradle);
  add(new BoxGeometry(0.05, 0.1, 0.6), matSteel, -0.5, 0.15, 0, cradle);
  add(new BoxGeometry(0.05, 0.1, 0.6), matSteel, 0.5, 0.15, 0, cradle);
  scene.add(cradle);

  const camshaft = new Group();
  add(new CylinderGeometry(0.03, 0.03, 1.0, 16), matSteel, 0, 0.15, 0, camshaft);
  for (let i = 0; i < 5; i++) {
    add(new CylinderGeometry(0.05, 0.05, 0.05, 16), matSteel, i * 0.25 - 0.5, 0.15, 0, camshaft);
  }
  for (let i = 0; i < 4; i++) {
    const angle = i * 90 * Math.PI / 180;
    const lobe = new Mesh(new TorusGeometry(0.08, 0.03, 16, 32), matSteel);
    lobe.rotation.z = angle;
    lobe.position.x = i * 0.25 - 0.375;
    lobe.position.y = 0.15;
    camshaft.add(lobe);
  }
  scene.add(camshaft);

  const pulley = new Mesh(new TorusGeometry(0.15, 0.03, 16, 32), matAlu);
  pulley.position.x = -0.5;
  pulley.position.y = 0.15;
  pulley.rotation.z = Math.PI / 2;
  camshaft.add(pulley);

  const flywheel = new Mesh(new CylinderGeometry(0.1, 0.1, 0.05, 16), matSteel);
  flywheel.position.x = 0.5;
  flywheel.position.y = 0.15;
  camshaft.add(flywheel);

  const valves = [];
  for (let i = 0; i < 4; i++) {
    const group = new Group();
    const valve = new Mesh(new CylinderGeometry(0.02, 0.02, 0.3, 16), matSteel);
    valve.position.x = i * 0.25 - 0.375;
    valve.position.y = 0.15 + 0.3;
    group.add(valve);

    const spring = new Mesh(new CylinderGeometry(0.02, 0.02, 0.1, 16), matSpring);
    spring.position.y = 0.15 + 0.2;
    spring.position.x = valve.position.x;
    group.add(spring);

    const guide = new Mesh(new CylinderGeometry(0.025, 0.025, 0.05, 16), matBronze);
    guide.position.y = 0.15 + 0.3;
    guide.position.x = valve.position.x;
    group.add(guide);

    const rocker = new Mesh(new BoxGeometry(0.05, 0.02, 0.05), matAlu);
    rocker.position.x = valve.position.x;
    rocker.position.y = 0.15 + 0.35;
    rocker.rotation.z = Math.PI / 2;
    group.add(rocker);

    const roller = new Mesh(new SphereGeometry(0.01, 16, 16), matSteel);
    roller.position.x = valve.position.x;
    roller.position.y = 0.15 + 0.35;
    roller.position.z = 0.02;
    group.add(roller);

    cradle.add(group);
    valves.push(group);
  }

  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(1, 1, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  scene.add(light);
  scene.add(new THREE.HemisphereLight(0xaaaaaa, 0x000000, 0.5));
  scene.background = new Color(0xf0f0f0);

  camera.position.set(1.5, 1.5, 1.5);
  camera.lookAt(0, 0.5, 0);

  let angle = 45;
  let autoCycle = true;
  let translucent = false;

  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, (v) => {
    angle = v;
    const rad = v * Math.PI / 180;
    camshaft.rotation.z = rad;
    pulley.rotation.z = rad + Math.PI / 2;
    flywheel.rotation.z = rad;
    for (let i = 0; i < 4; i++) {
      const phase = (i * 90 + v) % 360;
      const lift = Math.sin(phase * Math.PI / 180) * 0.05;
      const springLen = 0.1 + lift * 0.5;
      valves[i].children[1].scale.y = springLen / 0.1;
      valves[i].children[1].position.y = 0.15 + 0.2 + (0.1 - springLen) * 0.5;
      valves[i].children[0].position.y = 0.15 + 0.3 - lift;
      valves[i].children[2].position.y = 0.15 + 0.3 - lift;
      valves[i].children[3].position.y = 0.15 + 0.35 - lift * 0.5;
    }
  });

  ui.addToggle('Auto Firing Cycle', true, (v) => {
    autoCycle = v;
  });

  ui.addToggle('Translucent Head Block', false, (v) => {
    translucent = v;
    cradle.children[0].material = translucent ? matGlass : matAlu;
  });

  function update(dt, elapsed) {
    if (autoCycle) {
      angle = (angle + 1) % 360;
      ui.get('Camshaft Crank Angle').setValue(angle);
    }
  }

  function add(geo, mat, x, y, z, parent) {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    if (parent) parent.add(m);
    else scene.add(m);
    return m;
  }

  return { update };
}