export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  // Ground
  const ground = add(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.8 }), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  ground.userData.isGround = true;

  // Water apron
  const water = add(new THREE.PlaneGeometry(100, 10), new THREE.MeshStandardMaterial({ color: 0x001a33, roughness: 0.1, metalness: 0.8 }), 0, 0, -50);
  water.rotation.x = -Math.PI / 2;
  water.userData.isGround = true;

  // Podium: two-tier granite steps
  const podium = new THREE.Group();
  podium.position.y = 0;
  scene.add(podium);

  // Lower tier (promenade)
  add(new THREE.BoxGeometry(60, 1, 30), new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.7 }), 0, 0, -25, podium);

  // Upper tier (main terrace)
  add(new THREE.BoxGeometry(40, 2, 20), new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.7 }), 0, 2, -10, podium);

  // Stairway (front entrance)
  for (let i = 0; i < 5; i++) {
    add(new THREE.BoxGeometry(10, 0.5, 2), new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.7 }), 0, i * 0.5, -25, podium);
  }

  // Sail shells: 3 overlapping parabolic white-ceramic vaults
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.2, metalness: 0.1 });
  const shellGeo = new THREE.CylinderGeometry(10, 15, 20, 32, 1, true);
  shellGeo.rotateX(-Math.PI / 2);

  const shells = [];
  for (let i = 0; i < 3; i++) {
    const shell = new THREE.Group();
    shell.position.set(0, 2 + i * 1.5, -10 + i * 2);
    shell.rotation.z = Math.PI / 12 * (i - 1);
    podium.add(shell);
    shells.push(shell);

    // Ribbed shell
    const ribbedShell = add(shellGeo, shellMat, 0, 0, 0, shell);
    ribbedShell.scale.set(1, 1, 1.2);

    // Bronze-framed glass curtain wall (recessed)
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.3 });
    const curtain = add(new THREE.BoxGeometry(12, 8, 1), glassMat, 0, 0, -12, shell);
    curtain.position.z = -12;
    curtain.userData.glassOpacity = 0.35;
  }

  // Bollard lights (6 along waterfront)
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const bollard = add(new THREE.CylinderGeometry(0.3, 0.3, 3, 16), bollardMat, -25 + i * 10, 0, -25, podium);
    bollard.userData.illuminated = true;
  }

  // Interior glow (foyer)
  const foyerGlow = new THREE.PointLight(0xffaa00, 0, 15);
  foyerGlow.position.set(0, 5, -10);
  scene.add(foyerGlow);
  foyerGlow.visible = true;

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0x808080, 0x404040, 0.8);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffd700, 1.2);
  keyLight.position.set(10, 10, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // UI
  ui.addToggle('Foyer Gala Glow', true, (on) => {
    foyerGlow.visible = on;
    shells.forEach(shell => {
      shell.traverse((obj) => {
        if (obj.material && obj.material.color) obj.material.color.setHex(on ? 0xffaa00 : 0x000000);
      });
    });
  });

  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (az) => {
    keyLight.position.set(Math.cos(az * Math.PI / 180) * 10, 10, Math.sin(az * Math.PI / 180) * 10);
  });

  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (op) => {
    shells.forEach(shell => {
      shell.traverse((obj) => {
        if (obj.material && obj.material.transparent) obj.material.opacity = op;
      });
    });
  });

  // Camera framing
  camera.position.set(20, 10, 15);
  camera.lookAt(0, 2, -10);
}