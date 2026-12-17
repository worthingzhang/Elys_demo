export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const camshaft = registry.camshaft;
  const valveTrain = registry.valveTrain;
  const cradle = registry.cradle;

  // Add flywheel dial at rear
  const flywheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.08, 16, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 })
  );
  flywheel.position.set(2.4, 0.15, 0.2);
  flywheel.rotation.z = Math.PI / 2;
  camshaft.add(flywheel);

  // Add bolt details to cradle
  for (let i = 0; i < 4; i++) {
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4, metalness: 0.8 })
    );
    bolt.position.set(-2.5 + i * 1.25, 0.5, 0.75);
    cradle.add(bolt);
  }

  // Add rim light for polish
  const rimLight = new THREE.DirectionalLight(0x00ffff, 0.5);
  rimLight.position.set(-5, 3, 5);
  scene.add(rimLight);

  // UI controls
  let autoFiring = false;
  let angle = 0;

  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, (val) => {
    angle = val;
    const rad = (angle * Math.PI) / 180;
    camshaft.rotation.y = rad;
    const pulley = camshaft.children.find(obj => obj.geometry.type === 'TorusGeometry');
    if (pulley) pulley.rotation.y = rad;
    flywheel.rotation.y = rad;

    // Update valve positions
    for (let i = 0; i < 4; i++) {
      const valveGroup = valveTrain.children[i];
      const rocker = valveGroup.children.find(obj => obj.geometry.type === 'BoxGeometry');
      const spring = valveGroup.children.find(obj => obj.material.color.r === 0 && obj.material.color.g === 0.4 && obj.material.color.b === 0.8);

      const phase = (i * 90 + angle) % 360;
      const lift = Math.sin((phase * Math.PI) / 180) * 0.3;
      rocker.position.y = 0.15 + 0.7 + lift;
      spring.position.y = 0.15 + 0.5 + lift;
    }
  });

  ui.addToggle('Auto Firing Cycle', true, (val) => {
    autoFiring = val;
  });

  ui.addToggle('Translucent Head Block', false, (val) => {
    cradle.children[0].material.transparent = val;
    cradle.children[0].material.opacity = val ? 0.5 : 1;
  });

  // Return update function
  return {
    update(dt, elapsed) {
      if (autoFiring) {
        angle = (angle + 1) % 360;
        const rad = (angle * Math.PI) / 180;
        camshaft.rotation.y = rad;
        const pulley = camshaft.children.find(obj => obj.geometry.type === 'TorusGeometry');
        if (pulley) pulley.rotation.y = rad;
        flywheel.rotation.y = rad;

        for (let i = 0; i < 4; i++) {
          const valveGroup = valveTrain.children[i];
          const rocker = valveGroup.children.find(obj => obj.geometry.type === 'BoxGeometry');
          const spring = valveGroup.children.find(obj => obj.material.color.r === 0 && obj.material.color.g === 0.4 && obj.material.color.b === 0.8);

          const phase = (i * 90 + angle) % 360;
          const lift = Math.sin((phase * Math.PI) / 180) * 0.3;
          rocker.position.y = 0.15 + 0.7 + lift;
          spring.position.y = 0.15 + 0.5 + lift;
        }
      }
    }
  };
}