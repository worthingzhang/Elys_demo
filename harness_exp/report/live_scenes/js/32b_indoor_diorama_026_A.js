export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const floor = new THREE.PlaneGeometry(6, 6);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
  add(floor, floorMat, 0, 0, 0, scene);
  floor.rotateX(-Math.PI / 2);
  floor.userData.isGround = true;

  const wall = new THREE.PlaneGeometry(6, 3);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 });
  add(wall, wallMat, 0, 1.5, 3, scene);
  wall.rotateY(Math.PI / 2);

  const marble = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.1 });
  const vanity = new THREE.BoxGeometry(2, 0.5, 1.5);
  add(vanity, marble, 0, 0.25, 3, scene);

  const sink = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16);
  const sinkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  add(sink, sinkMat, 0, 0.35, 3.2, scene);

  const faucet = new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8);
  const faucetMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 });
  add(faucet, faucetMat, 0, 0.5, 3.2, scene);

  const mirror = new THREE.PlaneGeometry(1.2, 1.8);
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 0.9 });
  add(mirror, mirrorMat, 0, 1.2, 3.5, scene);
  mirror.rotateY(Math.PI / 2);

  const bulb = new THREE.SphereGeometry(0.05, 16, 16);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffcc88, emissive: 0xffcc88, emissiveIntensity: 1 });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const x = Math.cos(angle) * 0.6;
    const z = Math.sin(angle) * 0.6;
    add(bulb, bulbMat, x, 1.3, 3.5 + z, scene);
  }

  const pole = new THREE.CylinderGeometry(0.1, 0.1, 2, 16);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.2 });
  add(pole, poleMat, 1.5, 0.5, 3, scene);

  const stripe = new THREE.MeshStandardMaterial({ color: 0x0000ff, emissive: 0x0000ff, emissiveIntensity: 0.5 });
  const stripe2 = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.5 });
  const stripe3 = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5 });
  const stripeGeo = new THREE.CylinderGeometry(0.09, 0.09, 2, 16);
  const stripe1 = add(stripeGeo, stripe, 1.5, 0.5, 3, scene);
  const stripe2Obj = add(stripeGeo, stripe2, 1.5, 0.5, 3, scene);
  const stripe3Obj = add(stripeGeo, stripe3, 1.5, 0.5, 3, scene);

  const chairBase = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 16);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9 });
  const chairBaseObj = add(chairBase, baseMat, 0, 0, 1.5, scene);

  const seat = new THREE.BoxGeometry(0.6, 0.4, 0.6);
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3 });
  const seatObj = add(seat, seatMat, 0, 0.4, 1.5, scene);

  const backrest = new THREE.BoxGeometry(0.4, 0.8, 0.4);
  const backMat = new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3 });
  const backObj = add(backrest, backMat, 0, 0.7, 1.5, scene);

  const armrest = new THREE.BoxGeometry(0.2, 0.2, 0.4);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3 });
  add(armrest, armMat, -0.4, 0.5, 1.5, scene);
  add(armrest, armMat, 0.4, 0.5, 1.5, scene);

  const footrest = new THREE.BoxGeometry(0.4, 0.1, 0.6);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 });
  const footObj = add(footrest, footMat, 0, 0.1, 1.5, scene);

  const cart = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const cartMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 });
  const cartObj = add(cart, cartMat, -1.5, 0.25, 2, scene);

  const clipper = new THREE.BoxGeometry(0.1, 0.05, 0.1);
  const clipperMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8 });
  add(clipper, clipperMat, -1.5, 0.35, 2.1, cartObj);

  const comb = new THREE.BoxGeometry(0.2, 0.02, 0.1);
  const combMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 });
  add(comb, combMat, -1.5, 0.3, 2.1, cartObj);

  const bottle = new THREE.CylinderGeometry(0.05, 0.05, 0.15, 16);
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0x008888, roughness: 0.3 });
  add(bottle, bottleMat, -1.5, 0.3, 1.9, cartObj);

  const light = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(light);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(2, 3, 3);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  scene.background = new THREE.Color(0x222222);

  let chairSwivel = 0, chairRecline = 0, poleSpin = 0, lightsOn = true;

  ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, (v) => {
    chairSwivel = v * 0.06;
    chairRecline = v * 0.03;
    chairBaseObj.rotation.y = chairSwivel;
    backObj.rotation.x = -chairRecline;
    footObj.rotation.x = chairRecline;
  });

  ui.addToggle('Mirror & Pole Lights', true, (v) => {
    lightsOn = v;
    for (let i = 0; i < 8; i++) {
      const bulb = scene.children.find(c => c.material.emissive && c.position.z > 3.4);
      if (bulb) bulb.material.emissiveIntensity = v ? 1 : 0;
    }
    stripe1.material.emissiveIntensity = v ? 0.5 : 0;
    stripe2Obj.material.emissiveIntensity = v ? 0.5 : 0;
    stripe3Obj.material.emissiveIntensity = v ? 0.5 : 0;
  });

  ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, (v) => {
    poleSpin = v * 0.05;
  });

  const update = (dt, elapsed) => {
    stripe1.rotation.y = poleSpin * elapsed;
    stripe2Obj.rotation.y = poleSpin * elapsed;
    stripe3Obj.rotation.y = poleSpin * elapsed;
  };

  return { update };
}