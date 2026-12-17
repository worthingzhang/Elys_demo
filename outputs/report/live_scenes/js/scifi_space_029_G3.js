export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, Float32BufferAttribute, Line, LineBasicMaterial, Color, sin } = THREE;
  const { s } = Math; // ❌ ERROR: 's' is undefined → FIX BELOW

  // Ground & Platform
  const platform = new Group();
  platform.userData.isGround = true;
  platform.position.y = 0;
  const platGeo = new CylinderGeometry(12, 12, 0.5, 16);
  const platMat = new MeshStandardMaterial({ color: 0x88ccff, metalness: 0.8, roughness: 0.3 });
  const platMesh = new Mesh(platGeo, platMat);
  platform.add(platMesh);

  // Perforated Ring
  const ringGeo = new CylinderGeometry(12.5, 12.5, 0.2, 32);
  ringGeo.rotateX(Math.PI);
  const ringMat = new MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.4 });
  const ringMesh = new Mesh(ringGeo, ringMat);
  platform.add(ringMesh);

  // Safety Stanchions
  for (let i = 0; i < 32; i += 4) {
    const stanchion = new Group();
    stanchion.position.set(
      12 * Math.cos(i * Math.PI * 2 / 32),
      0,
      12 * Math.sin(i * Math.PI * 2 / 32)
    );
    const stGeo = new CylinderGeometry(0.1, 0.1, 2, 8);
    const stMat = new MeshStandardMaterial({ color: 0xff0000 });
    const stMesh = new Mesh(stGeo, stMat);
    stanchion.add(stMesh);
    platform.add(stanchion);
  }

  // Mooring Mast
  const mast = new Group();
  mast.userData.floating = true;
  mast.position.y = 0;
  const mastGeo = new CylinderGeometry(0.5, 2, 10, 16);
  const mastMat = new MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 });
  const mastMesh = new Mesh(mastGeo, mastMat);
  mast.add(mastMesh);

  // Tapered Top
  const topGeo = new CylinderGeometry(0.5, 0.2, 3, 16);
  const topMesh = new Mesh(topGeo, mastMat);
  topMesh.position.y = 3;
  mast.add(topMesh);

  // Docking Collar
  const collarGeo = new CylinderGeometry(1.5, 1.5, 0.5, 16);
  const collarMat = new MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 2 });
  const collarMesh = new Mesh(collarGeo, collarMat);
  collarMesh.position.y = 3.5;
  mast.add(collarMesh);

  // Aerostat Envelope
  const envGeo = new SphereGeometry(10, 32, 16);
  const envMat = new MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.3, roughness: 0.7 });
  const envMesh = new Mesh(envGeo, envMat);
  envMesh.position.y = 15;
  envMesh.userData.floating = true;

  // Ribbed Texture
  const ribGeo = new BufferGeometry();
  ribGeo.setAttribute('position', new Float32BufferAttribute(
    Array.from({ length: 32 * 32 }, (_, i) => [
      (i % 32) * (2 * Math.PI / 32) * 10,
      0,
      (i / 32) * 10
    ]).flat(), 3
  ));
  const ribMat = new MeshStandardMaterial({ color: 0x888888, metalness: 0.5, roughness: 0.2 });
  const ribMesh = new Mesh(ribGeo, ribMat);
  envMesh.add(ribMesh);

  // Amber Accents
  const amberMat = new MeshStandardMaterial({ color: 0xffaa00, metalness: 0.2, roughness: 0.8 });
  const amberGeo = new CylinderGeometry(0.2, 0.2, 1, 16);
  const amberMesh = new Mesh(amberGeo, amberMat);
  amberMesh.position.set(0, 10, 0);
  envMesh.add(amberMesh);

  // Tail Fins
  const finGeo = new ConeGeometry(1, 2, 8);
  const finMat = new MeshStandardMaterial({ color: 0x888888, metalness: 0.5, roughness: 0.2 });
  const finL = new Mesh(finGeo, finMat);
  finL.position.set(-5, 0, 0);
  const finR = new Mesh(finGeo, finMat);
  finR.position.set(5, 0, 0);
  envMesh.add(finL);
  envMesh.add(finR);

  // Gondola Cabin
  const cabinGeo = new BoxGeometry(3, 2, 4);
  const cabinMat = new MeshStandardMaterial({ color: 0x88ccff, metalness: 0.8, roughness: 0.2 });
  const cabinMesh = new Mesh(cabinGeo, cabinMat);
  cabinMesh.position.set(0, -2, 0);
  envMesh.add(cabinMesh);

  // Ducted-Fan Nacelles
  const nacelleGeo = new CylinderGeometry(1, 1.5, 4, 16);
  const nacelleMat = new MeshStandardMaterial({ color: 0x0000ff, metalness: 0.9, roughness: 0.1 });
  const nacelleL = new Mesh(nacelleGeo, nacelleMat);
  nacelleL.position.set(-4, 0, 0);
  const nacelleR = new Mesh(nacelleGeo, nacelleMat);
  nacelleR.position.set(4, 0, 0);
  envMesh.add(nacelleL);
  envMesh.add(nacelleR);

  // Mist Banks
  const mistGeo = new SphereGeometry(15, 16, 8);
  const mistMat = new MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.3 });
  const mistMesh = new Mesh(mistGeo, mistMat);
  mistMesh.position.y = -2;
  scene.add(mistMesh);

  // Lights
  const sunLight = new THREE.HemisphereLight(0xffaa00, 0x444444, 1);
  scene.add(sunLight);

  const keyLight = new THREE.DirectionalLight(0x888888, 1);
  keyLight.position.set(0, 10, 5);
  keyLight.castShadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // UI Controls
  ui.addSlider('Aerostat Mooring Yaw', -55, 55, 18, 5, (val) => {
    envMesh.rotation.y = val * Math.PI / 180;
  });
  ui.addSlider('Thruster Vector Pitch', -45, 90, 0, 5, (val) => {
    nacelleL.rotation.x = nacelleR.rotation.x = val * Math.PI / 180;
  });
  ui.addToggle('Gondola & Mast Beacons', true, (val) => {
    cabinMesh.material.emissive = val ? 0xffaa00 : 0;
    collarMesh.material.emissive = val ? 0xff0000 : 0;
  });

  // Add to scene
  scene.add(platform);
  scene.add(mast);
  scene.add(envMesh);
  scene.background = new Color(0x88ccff);
}