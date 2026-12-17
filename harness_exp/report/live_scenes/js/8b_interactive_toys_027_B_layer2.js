export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const main = registry.mainStructure;
  const boxSize = 1.2;
  const lid = new THREE.BoxGeometry(boxSize - 0.05, boxSize - 0.05, 0.05);
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.3, roughness: 0.1 });
  const lidMesh = new THREE.Mesh(lid, lidMat);
  lidMesh.position.y = 0.025;
  lidMesh.position.z = 0.025;
  main.add(lidMesh);

  const hinge = new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8);
  const hingeMat = new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 });
  const hingeMesh = new THREE.Mesh(hinge, hingeMat);
  hingeMesh.position.set(0, 0.025, 0.025);
  main.add(hingeMesh);

  const lidGroup = new THREE.Group();
  lidGroup.add(lidMesh);
  lidGroup.position.set(0, 0.025, 0.025);
  lidGroup.rotation.x = -Math.PI / 2;
  main.add(lidGroup);

  const spring = new THREE.CylinderGeometry(0.01, 0.01, 0.3, 8);
  const springMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.05 });
  const springMesh = new THREE.Mesh(spring, springMat);
  springMesh.position.y = 0.15;
  main.add(springMesh);

  const jester = new THREE.SphereGeometry(0.1, 16, 16);
  const jesterMat = new THREE.MeshStandardMaterial({ color: 0xff6600, metalness: 0.2, roughness: 0.3 });
  const jesterMesh = new THREE.Mesh(jester, jesterMat);
  jesterMesh.position.y = 0.3;
  main.add(jesterMesh);

  const springAnchor = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.05 })
  );
  springAnchor.position.y = 0.15;
  main.add(springAnchor);

  const jesterAnchor = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xff6600, metalness: 0.2, roughness: 0.3 })
  );
  jesterAnchor.position.y = 0.3;
  main.add(jesterAnchor);

  const crank = new THREE.CylinderGeometry(0.03, 0.03, 0.15, 8);
  const crankMat = new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 });
  const crankMesh = new THREE.Mesh(crank, crankMat);
  crankMesh.position.set(boxSize / 2 + 0.02, 0, 0.02);
  main.add(crankMesh);

  const springGroup = new THREE.Group();
  springGroup.add(springMesh);
  springGroup.position.y = 0.15;
  main.add(springGroup);

  const jesterGroup = new THREE.Group();
  jesterGroup.add(jesterMesh);
  jesterGroup.position.y = 0.3;
  main.add(jesterGroup);

  const crankGroup = new THREE.Group();
  crankGroup.add(crankMesh);
  crankGroup.position.set(boxSize / 2 + 0.02, 0, 0.02);
  main.add(crankGroup);

  const lidHinge = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 })
  );
  lidHinge.position.set(0, 0.025, 0.025);
  main.add(lidHinge);

  const lidHinge2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 })
  );
  lidHinge2.position.set(0, 0.025, -0.025);
  main.add(lidHinge2);

  const lidHinge3 = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 })
  );
  lidHinge3.position.set(-0.025, 0.025, 0);
  main.add(lidHinge3);

  const lidHinge4 = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 })
  );
  lidHinge4.position.set(0.025, 0.025, 0);
  main.add(lidHinge4);

  const lidHingeGroup = new THREE.Group();
  lidHingeGroup.add(lidHinge);
  lidHingeGroup.position.set(0, 0.025, 0.025);
  main.add(lidHingeGroup);

  const lidHingeGroup2 = new THREE.Group();
  lidHingeGroup2.add(lidHinge2);
  lidHingeGroup2.position.set(0, 0.025, -0.025);
  main.add(lidHingeGroup2);

  const lidHingeGroup3 = new THREE.Group();
  lidHingeGroup3.add(lidHinge3);
  lidHingeGroup3.position.set(-0.025, 0.025, 0);
  main.add(lidHingeGroup3);

  const lidHingeGroup4 = new THREE.Group();
  lidHingeGroup4.add(lidHinge4);
  lidHingeGroup4.position.set(0.025, 0.025, 0);
  main.add(lidHingeGroup4);

  ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, (val) => {
    const lift = val * 0.005;
    springMesh.position.y = lift;
    jesterMesh.position.y = lift + 0.15;
    lidMesh.rotation.x = -Math.PI / 2 + (lift * 0.01);
  });

  ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, (val) => {
    const angle = val * Math.PI / 180;
    crankMesh.rotation.z = angle;
    jesterMesh.rotation.x = angle * 0.5;
    jesterMesh.rotation.y = angle * 0.3;
  });

  ui.addButton('Snap Closed / Pop Up!', () => {
    const isOpen = lidMesh.rotation.x > -Math.PI / 2;
    if (isOpen) {
      lidMesh.rotation.x = -Math.PI / 2;
      springMesh.position.y = 0.15;
      jesterMesh.position.y = 0.3;
    } else {
      lidMesh.rotation.x = 0;
      springMesh.position.y = 0.15;
      jesterMesh.position.y = 0.3;
    }
  });
}