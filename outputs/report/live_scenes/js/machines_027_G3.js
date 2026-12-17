export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, Float32BufferAttribute, Line, LineBasicMaterial, Points, PointsMaterial, Color, Math } = THREE;
  const { sRGBEncoding, PCFSoftShadowMap } = renderer.outputEncoding;

  scene.background = new Color(0x1a1a2e);
  const hemi = new THREE.HemisphereLight(0x404040, 0x8080ff, 1);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0x8080ff, 1);
  dir.position.set(0, 5, 5).normalize();
  dir.castShadow.mapSize.set(1024, 1024);
  dir.shadow.bias = -0.0001;
  scene.add(dir);
  camera.position.set(0, 3, 6);

  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
  };

  const cradle = new Group();
  cradle.userData.isGround = true;
  cradle.position.y = 0;
  scene.add(cradle);

  // Plinth
  const plinthGeo = new BoxGeometry(2, 0.5, 3);
  const plinthMat = new MeshStandardMaterial({ color: 0x2c2c3c, metalness: 0.8, roughness: 0.1 });
  add(plinthGeo, plinthMat, 0, 0, 0, cradle);

  // Cutaway Cradle (Aluminum)
  const cradleGeo = new BoxGeometry(1.8, 0.8, 2.2);
  const cradleMat = new MeshStandardMaterial({ color: 0x9999aa, metalness: 0.9, roughness: 0.1 });
  const cradleGroup = new Group();
  cradleGroup.position.y = 0.4;
  cradle.add(cradleGroup);

  // Camshaft
  const camGeo = new CylinderGeometry(0.05, 0.05, 2.5, 16);
  const camMat = new MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 });
  const camshaft = new Mesh(camGeo, camMat);
  camshaft.position.y = 0.25;
  cradleGroup.add(camshaft);

  // Bearing Saddles (5)
  const saddleGeo = new CylinderGeometry(0.02, 0.02, 0.1, 8);
  const saddleMat = new MeshStandardMaterial({ color: 0x555555, metalness: 0.9 });
  for (let i = 0; i < 5; i++) {
    const s = new Mesh(saddleGeo, saddleMat);
    s.position.set(i * 0.2 - 0.5, 0.1, 0);
    cradleGroup.add(s);
  }

  // Cam Lobes (4, 90° phased)
  const lobeGeo = new SphereGeometry(0.08, 16, 8);
  const lobeMat = new MeshStandardMaterial({ color: 0x996633, metalness: 0.8 });
  const lobes = [];
  for (let i = 0; i < 4; i++) {
    const l = new Mesh(lobeGeo, lobeMat);
    l.position.set(i * 0.2 - 0.5, 0.1, 0);
    l.rotation.y = i * Math.PI / 2;
    cradleGroup.add(l);
    lobes.push(l);
  }

  // Valve Stems (4)
  const stemGeo = new CylinderGeometry(0.01, 0.01, 0.5, 8);
  const stemMat = new MeshStandardMaterial({ color: 0x333333, metalness: 0.9 });
  const stems = [];
  for (let i = 0; i < 4; i++) {
    const s = new Mesh(stemGeo, stemMat);
    s.position.set(i * 0.2 - 0.5, 0.3, 0);
    cradleGroup.add(s);
    stems.push(s);
  }

  // Valve Guides (Bronze)
  const guideGeo = new CylinderGeometry(0.03, 0.03, 0.5, 8);
  const guideMat = new MeshStandardMaterial({ color: 0xb87333, metalness: 0.8 });
  const guides = [];
  for (let i = 0; i < 4; i++) {
    const g = new Mesh(guideGeo, guideMat);
    g.position.set(i * 0.2 - 0.5, 0.3, 0);
    cradleGroup.add(g);
    guides.push(g);
  }

  // Springs (Blue Steel)
  const springGeo = new TorusGeometry(0.02, 0.005, 8, 16);
  const springMat = new MeshStandardMaterial({ color: 0x0066cc, metalness: 0.8 });
  const springs = [];
  for (let i = 0; i < 4; i++) {
    const s = new Mesh(springGeo, springMat);
    s.position.set(i * 0.2 - 0.5, 0.3, 0);
    cradleGroup.add(s);
    springs.push(s);
  }

  // Rocker Arms (Aluminum)
  const rockerGeo = new ConeGeometry(0.03, 0.05, 8);
  const rockerMat = new MeshStandardMaterial({ color: 0xccccff, metalness: 0.9 });
  const rockers = [];
  for (let i = 0; i < 4; i++) {
    const r = new Mesh(rockerGeo, rockerMat);
    r.position.set(i * 0.2 - 0.5, 0.3, 0);
    cradleGroup.add(r);
    rockers.push(r);
  }

  // Timing Pulley (Front)
  const pulleyGeo = new CylinderGeometry(0.1, 0.1, 0.2, 16);
  const pulleyMat = new MeshStandardMaterial({ color: 0x999999, metalness: 0.9 });
  const pulley = new Mesh(pulleyGeo, pulleyMat);
  pulley.position.set(-0.5, 0.2, 0);
  cradleGroup.add(pulley);

  // Timing Belt (Toothed)
  const beltGeo = new BufferGeometry();
  const vertices = [];
  const indices = [];
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    vertices.push(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
  }
  beltGeo.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  beltGeo.setIndex(new Uint16Array([0, 1, 2]));
  const beltMat = new LineBasicMaterial({ color: 0x808080 });
  const belt = new Line(beltGeo, beltMat);
  belt.position.set(-0.5, 0.2, 0);
  cradleGroup.add(belt);

  // UI Controls
  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, (val) => {
    const rad = val * Math.PI / 180;
    camshaft.rotation.y = rad;
    for (let i = 0; i < 4; i++) {
      const l = lobes[i];
      const s = stems[i];
      const r = rockers[i];
      const g = guides[i];
      const sp = springs[i];
      l.rotation.y = rad + i * Math.PI / 2;
      s.position.y = 0.3 + Math.sin(rad) * 0.1;
      sp.rotation.y = rad;
      r.rotation.y = rad + i * Math.PI / 2;
    }
  });

  ui.addToggle('Auto Firing Cycle', true, (val) => {
    const auto = val;
    if (auto) {
      setInterval(() => {
        const rad = Math.sin(Date.now() * 0.001) * Math.PI * 0.5;
        camshaft.rotation.y = rad;
        for (let i = 0; i < 4; i++) {
          const l = lobes[i];
          const s = stems[i];
          const r = rockers[i];
          const g = guides[i];
          const sp = springs[i];
          l.rotation.y = rad + i * Math.PI / 2;
          s.position.y = 0.3 + Math.sin(rad) * 0.1;
          sp.rotation.y = rad;
          r.rotation.y = rad + i * Math.PI / 2;
        }
      }, 50);
    }
  });

  ui.addToggle('Translucent Head Block', false, (val) => {
    cradleGroup.traverse((o) => {
      if (o.isMesh) o.material.opacity = val ? 0.5 : 1;
      o.material.transparent = val;
    });
  });

  // Complete the function
}