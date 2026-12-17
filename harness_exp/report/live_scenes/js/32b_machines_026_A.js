export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const ground = new THREE.PlaneGeometry(100, 100);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
  add(ground, groundMat, 0, 0, 0, scene);
  scene.background = new THREE.Color(0x3a5a7a);

  const water = new THREE.PlaneGeometry(10, 10);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x003366, roughness: 0.1, metalness: 0.8 });
  add(water, waterMat, 0, 0, 0, scene);
  water.rotation.x = -Math.PI / 2;

  const pierGeo = new THREE.BoxGeometry(2, 8, 2);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.7 });
  add(pierGeo, pierMat, -5, 0, 0, scene);
  add(pierGeo, pierMat, 5, 0, 0, scene);

  const deckLeafGeo = new THREE.BoxGeometry(10, 1, 2);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
  const leafGroup = new THREE.Group();
  leafGroup.position.set(0, 1, 0);
  scene.add(leafGroup);

  const leftLeaf = add(deckLeafGeo, deckMat, -5, 0, 0, leafGroup);
  const rightLeaf = add(deckLeafGeo, deckMat, 5, 0, 0, leafGroup);

  const counterweightGeo = new THREE.BoxGeometry(3, 3, 3);
  const counterweightMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.4 });
  const leftCounter = add(counterweightGeo, counterweightMat, -5, 3, 0, scene);
  const rightCounter = add(counterweightGeo, counterweightMat, 5, 3, 0, scene);

  const barrierGeo = new THREE.BoxGeometry(1, 0.5, 0.5);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const leftBarrier = add(barrierGeo, barrierMat, -6, 1, 0, scene);
  const rightBarrier = add(barrierGeo, barrierMat, 6, 1, 0, scene);

  const beaconGeo = new THREE.SphereGeometry(0.2, 16, 16);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1 });
  add(beaconGeo, beaconMat, -6, 2, 0, scene);
  add(beaconGeo, beaconMat, 6, 2, 0, scene);

  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(10, 10, 10);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  scene.add(light);

  const hemiLight = new THREE.HemisphereLight(0x808080, 0x404040, 0.5);
  scene.add(hemiLight);

  const angle = 0;
  let nightMode = true;

  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, (val) => {
    const rad = val * Math.PI / 180;
    leafGroup.rotation.x = rad;
    leftCounter.position.y = 3 - 3 * Math.sin(rad);
    rightCounter.position.y = 3 - 3 * Math.sin(rad);
    leftBarrier.rotation.z = rad;
    rightBarrier.rotation.z = -rad;
  });

  ui.addToggle('Channel Night Beacons', true, (on) => {
    nightMode = on;
    const beaconColor = on ? 0xff0000 : 0x000000;
    const beaconEmissive = on ? 1 : 0;
    scene.traverse((obj) => {
      if (obj.material && obj.material.color && obj.material.color.r > 0.9) {
        obj.material.color.set(beaconColor);
        obj.material.emissive.set(beaconColor);
        obj.material.emissiveIntensity = beaconEmissive;
      }
    });
  });

  ui.addButton('Close / Open Span', () => {
    const targetAngle = leafGroup.rotation.x > 0 ? 0 : Math.PI / 2;
    leafGroup.rotation.x = targetAngle;
    leftCounter.position.y = 3 - 3 * Math.sin(targetAngle);
    rightCounter.position.y = 3 - 3 * Math.sin(targetAngle);
    leftBarrier.rotation.z = targetAngle;
    rightBarrier.rotation.z = -targetAngle;
  });

  camera.position.set(0, 10, 15);
  camera.lookAt(0, 1, 0);
}