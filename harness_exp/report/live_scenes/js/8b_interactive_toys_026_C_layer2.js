export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const rail = mainStructure.children[0];
  const railLength = rail.geometry.parameters.width; // Extract from rail geometry
  const leftPost = mainStructure.children[1];
  const rightPost = mainStructure.children[2];
  const guideRod = mainStructure.children[3];

  const mass1 = new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8);
  const mass2 = new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8);
  const massMat = new THREE.MeshStandardMaterial({ color: 0xff4500, metalness: 0.8, roughness: 0.1 });
  const mass1Mesh = new THREE.Mesh(mass1, massMat);
  const mass2Mesh = new THREE.Mesh(mass2, massMat);

  const massOffset = railLength * 0.5; // Center offset
  mass1Mesh.position.set(-railLength / 2 + massOffset, 0.1, 0);
  mass2Mesh.position.set(railLength / 2 - massOffset, 0.1, 0);

  const springGeom = (length, coils) => new THREE.CylinderGeometry(0.01, 0.01, length, coils);
  const springMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 });

  const spring1 = new THREE.Mesh(springGeom(1.5, 10), springMat);
  spring1.position.set(-railLength / 2 + 0.1, 0.1, 0);
  spring1.rotation.z = Math.PI / 2;

  const spring2 = new THREE.Mesh(springGeom(1.5, 10), springMat);
  spring2.position.set(0, 0.1, 0);
  spring2.rotation.z = Math.PI / 2;

  const spring3 = new THREE.Mesh(springGeom(1.5, 10), springMat);
  spring3.position.set(railLength / 2 - 0.1, 0.1, 0);
  spring3.rotation.z = Math.PI / 2;

  const mountGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8);
  const mountMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.05 });
  const mount1 = new THREE.Mesh(mountGeom, mountMat);
  const mount2 = new THREE.Mesh(mountGeom, mountMat);
  const mount3 = new THREE.Mesh(mountGeom, mountMat);

  mount1.position.set(-railLength / 2 + 0.1, 0.1, 0);
  mount2.position.set(0, 0.1, 0);
  mount3.position.set(railLength / 2 - 0.1, 0.1, 0);

  const flagGeom = new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0x00ff00, metalness: 0.8, roughness: 0.1 });
  const flag1 = new THREE.Mesh(flagGeom, flagMat);
  const flag2 = new THREE.Mesh(flagGeom, flagMat);

  flag1.position.set(-railLength / 2 + massOffset, 0.15, 0);
  flag2.position.set(railLength / 2 - massOffset, 0.15, 0);

  const massGroup = new THREE.Group();
  massGroup.add(mass1Mesh);
  massGroup.add(mass2Mesh);
  registry.massGroup = massGroup;

  const springGroup = new THREE.Group();
  springGroup.add(spring1);
  springGroup.add(spring2);
  springGroup.add(spring3);
  registry.springGroup = springGroup;

  const mountGroup = new THREE.Group();
  mountGroup.add(mount1);
  mountGroup.add(mount2);
  mountGroup.add(mount3);
  registry.mountGroup = mountGroup;

  const flagGroup = new THREE.Group();
  flagGroup.add(flag1);
  flagGroup.add(flag2);
  registry.flagGroup = flagGroup;

  mainStructure.add(massGroup);
  mainStructure.add(springGroup);
  mainStructure.add(mountGroup);
  mainStructure.add(flagGroup);

  ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, (val) => {
    const phase = val * Math.PI / 180;
    const cosPhase = Math.cos(phase);
    const sinPhase = Math.sin(phase);
    mass1Mesh.position.x = 0.5 * cosPhase;
    mass2Mesh.position.x = 0.5 * cosPhase;
    flag1.rotation.z = phase;
    flag2.rotation.z = phase;
  });

  ui.addToggle('Anti-Phase / In-Phase', false, (val) => {
    const phase = val ? Math.PI : 0;
    const cosPhase = Math.cos(phase);
    const sinPhase = Math.sin(phase);
    mass1Mesh.position.x = 0.5 * cosPhase;
    mass2Mesh.position.x = 0.5 * cosPhase;
    flag1.rotation.z = phase;
    flag2.rotation.z = phase;
  });

  ui.addToggle('Auto Oscillate', true, (val) => {
    if (val) {
      const anim = () => {
        const t = Date.now() * 0.005;
        const phase = t * 0.5;
        const cosPhase = Math.cos(phase);
        const sinPhase = Math.sin(phase);
        mass1Mesh.position.x = 0.5 * cosPhase;
        mass2Mesh.position.x = 0.5 * cosPhase;
        flag1.rotation.z = phase;
        flag2.rotation.z = phase;
        requestAnimationFrame(anim);
      };
      anim();
    } else {
      mass1Mesh.position.x = 0;
      mass2Mesh.position.x = 0;
      flag1.rotation.z = 0;
      flag2.rotation.z = 0;
    }
  });

  camera.position.set(0, 2.5, 10);
  controls.target.set(0, 0.1, 0);
}