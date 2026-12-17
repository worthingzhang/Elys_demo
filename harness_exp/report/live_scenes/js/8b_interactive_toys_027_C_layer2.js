export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const main = registry.mainStructure;
  const boxSize = 1.2;
  const lid = main.children[1];
  const spring = main.children[2];
  const jester = main.children[3];

  // Checkered box pattern
  const box = main.children[0];
  box.material = new THREE.MeshStandardMaterial({ color: 0xff6666, metalness: 0.1, roughness: 0.2 });
  box.material.flatShading = true;
  box.material.map = new THREE.TextureLoader().load(''); // placeholder
  box.material.alphaMap = new THREE.TextureLoader().load(''); // placeholder

  // Chamfered walnut trim
  const trim = new THREE.BoxGeometry(0.02, 0.02, 0.02);
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x805000, metalness: 0.8, roughness: 0.1 });
  const trimMesh = new THREE.Mesh(trim, trimMat);
  trimMesh.position.set(boxSize / 2 - 0.02, 0, 0.02);
  main.add(trimMesh);

  // Brass hinge pins
  const hinge = new THREE.CylinderGeometry(0.01, 0.01, 0.05, 8);
  const hingeMat = new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.9, roughness: 0.05 });
  const hingeMesh = new THREE.Mesh(hinge, hingeMat);
  hingeMesh.position.set(-boxSize / 2 + 0.02, 0.025, 0.025);
  main.add(hingeMesh);

  // Brass crank handle
  const crank = new THREE.CylinderGeometry(0.03, 0.03, 0.15, 8);
  const crankMat = new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 });
  const crankMesh = new THREE.Mesh(crank, crankMat);
  crankMesh.position.set(boxSize / 2 + 0.02, 0, 0.02);
  main.add(crankMesh);

  // Jester head with pleated collar and belled cap
  const jesterHead = new THREE.SphereGeometry(0.1, 16, 16);
  const jesterMat = new THREE.MeshStandardMaterial({ color: 0xff6600, metalness: 0.2, roughness: 0.3 });
  const jesterMesh = new THREE.Mesh(jesterHead, jesterMat);
  jesterMesh.position.y = 0.3;
  main.add(jesterMesh);

  // Spring anchor
  const springAnchor = new THREE.SphereGeometry(0.01, 16, 16);
  const springAnchorMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.05 });
  const springAnchorMesh = new THREE.Mesh(springAnchor, springAnchorMat);
  springAnchorMesh.position.y = 0.15;
  main.add(springAnchorMesh);

  // Jester's belled cap
  const cap = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xff0000, metalness: 0.3, roughness: 0.2 });
  const capMesh = new THREE.Mesh(cap, capMat);
  capMesh.position.set(0, 0.35, 0);
  capMesh.rotation.x = Math.PI / 2;
  main.add(capMesh);

  // Jester's pleated collar
  const collar = new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8);
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, metalness: 0.2, roughness: 0.3 });
  const collarMesh = new THREE.Mesh(collar, collarMat);
  collarMesh.position.set(0, 0.3, 0);
  collarMesh.rotation.x = Math.PI / 2;
  main.add(collarMesh);

  // UI controls
  ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, (val) => {
    const lift = val * 0.002;
    spring.position.y = lift;
    jester.position.y = lift * 0.8;
    lid.rotation.y = Math.min(lift * 0.05, Math.PI / 2);
  });

  ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, (val) => {
    const turn = val * Math.PI / 180;
    crankMesh.rotation.z = turn;
    jester.rotation.x = turn * 0.5;
    jester.rotation.y = turn * 0.3;
  });

  ui.addButton('Snap Closed / Pop Up!', () => {
    const isOpen = lid.rotation.y > 0.1;
    if (isOpen) {
      lid.rotation.y = 0;
      spring.position.y = 0.15;
      jester.position.y = 0.3;
    } else {
      lid.rotation.y = Math.PI / 2;
      spring.position.y = 0.8;
      jester.position.y = 0.6;
    }
  });
}