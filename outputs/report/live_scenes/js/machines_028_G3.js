export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, PlaneGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, BufferAttribute, Line, LineBasicMaterial, Color, Math } = THREE;
  const geo = (w,h,d) => new BoxGeometry(w,h,d);
  const mat = (col) => new MeshStandardMaterial({ color: col, metalness: 0.8, roughness: 0.1 });
  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const addLine = (p1, p2, col) => {
    const g = new Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), new LineBasicMaterial({ color: col }));
    scene.add(g);
  };
  const addLight = (x,y,z) => {
    const l = new THREE.HemisphereLight(0x444444, 0x888888, 1);
    l.position.set(x,y,z);
    scene.add(l);
  };
  const addSpot = (x,y,z,dir) => {
    const l = new THREE.SpotLight(0xff0000, 2, 100, Math.PI/4, 2);
    l.position.set(x,y,z);
    l.target.position.set(x+dir.x, y+dir.y, z+dir.z);
    l.castShadow.mapSize.set(1024,1024);
    scene.add(l);
  };
  const addGround = () => {
    const g = new Mesh(new PlaneGeometry(100,100), mat(0x333333));
    g.rotation.x = -Math.PI/2;
    g.position.y = 0;
    g.receiveShadow = true;
    scene.add(g);
  };
  const addCab = (parent) => {
    const cab = new Group();
    cab.userData.isGround = true;
    add(geo(4,3,2), mat(0xff0000), 0, 0, 0, cab);
    add(geo(2,1,1), mat(0x888888), 1, 1, 0, cab);
    add(geo(1,1,1), mat(0x888888), -1, 1, 0, cab);
    add(geo(0.5,0.5,0.5), mat(0x888888), 0, 0, 0, cab);
    cab.position.y = 1.5;
    parent.add(cab);
  };
  const addOutrigger = (parent, idx) => {
    const o = new Group();
    o.userData.isGround = true;
    const beam = new CylinderGeometry(0.5, 0.5, 4, 8);
    const pad = new CylinderGeometry(2, 2, 0.5, 8);
    const matBeam = mat(0x888888);
    const matPad = mat(0xffcc00);
    add(beam, matBeam, 0, 0, 0, o);
    add(pad, matPad, 0, 0, -2, o);
    o.position.set(idx*2, 0, 0);
    parent.add(o);
  };
  const addTurntable = (parent) => {
    const t = new Group();
    t.userData.floating = true;
    const base = new CylinderGeometry(1, 1, 2, 8);
    const shaft = new CylinderGeometry(0.5, 0.5, 4, 8);
    const matBase = mat(0x888888);
    const matShaft = mat(0x888888);
    add(base, matBase, 0, 0, 0, t);
    add(shaft, matShaft, 0, 0, 2, t);
    t.position.y = 2;
    parent.add(t);
  };
  const addLadder = (parent) => {
    const l = new Group();
    const stages = [10, 8, 6];
    const matLadder = mat(0xaaaaaa);
    const stage = (i) => {
      const g = new CylinderGeometry(0.2, 0.2, stages[i], 8);
      const m = new Mesh(g, matLadder);
      m.position.y = stages[i] * 0.5;
      m.rotation.x = Math.PI/2;
      l.add(m);
    };
    for (let i = 0; i < 3; i++) stage(i);
    l.position.y = 1;
    parent.add(l);
  };
  const addBasket = (parent) => {
    const b = new Group();
    const plat = new PlaneGeometry(2, 2);
    const matPlat = mat(0xaaaaaa);
    const platMesh = new Mesh(plat, matPlat);
    platMesh.rotation.x = -Math.PI/2;
    platMesh.position.y = 0.5;
    b.add(platMesh);
    const rail = new CylinderGeometry(0.1, 0.1, 0.5, 8);
    const railMat = mat(0x888888);
    for (let i = 0; i < 4; i++) {
      const r = new Mesh(rail, railMat);
      r.position.set(0, 0, 0.5 * i);
      b.add(r);
    }
    b.position.y = 0.5;
    parent.add(b);
  };
  const build = () => {
    const truck = new Group();
    truck.position.y = 0;
    addGround();
    addLight(0, 5, 10);
    addSpot(0, 0, 5, {x:0,y:1,z:0});
    addCab(truck);
    for (let i = 0; i < 4; i++) addOutrigger(truck, i - 2);
    addTurntable(truck);
    addLadder(truck);
    addBasket(truck);
    scene.add(truck);
  };
  build();
  renderer.setClearColor(0x333333);
  camera.position.set(0, 5, 10);
  controls.update();
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (v) => {
    const boom = truck.children[4];
    boom.rotation.x = -Math.PI/2 + (v * Math.PI/180);
    const basket = truck.children[5];
    basket.rotation.x = -boom.rotation.x;
  });
  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (v) => {
    const ladder = truck.children[4];
    const scale = v / 100;
    ladder.scale.set(scale, scale, scale);
  });
  ui.addSlider('Turret Slew', -120, 120, 20, 5, (v) => {
    const turret = truck.children[2];
    turret.rotation.y = v * Math.PI/180;
  });
}