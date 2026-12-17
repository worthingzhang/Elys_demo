export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const baseRadius = 0.4;
  const coilHeight = 0.8;
  const dishRadius = 0.35;
  const dishDepth = 0.03;
  const spikeCount = 12;
  const spikeHeight = 0.08;
  const spikeBaseRadius = 0.015;
  const rimLightRadius = 0.34;

  // Grounding: base at y=0
  const pedestal = new THREE.Group();
  pedestal.position.y = 0;
  scene.add(pedestal);

  // Stepped brushed gunmetal base
  const baseGeo = new THREE.CylinderGeometry(baseRadius, baseRadius, 0.05, 32);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 });
  add(baseGeo, baseMat, 0, 0, 0, pedestal);

  // Wound copper coil
  const coilGeo = new THREE.CylinderGeometry(baseRadius * 0.9, baseRadius * 0.9, coilHeight, 32);
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.3, metalness: 0.9 });
  add(coilGeo, coilMat, 0, 0.05, 0, pedestal);

  // Analog gauge dial (front)
  const dialGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.02, 32);
  const dialMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });
  add(dialGeo, dialMat, -0.2, 0.1, 0, pedestal);
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  needle.position.set(-0.2, 0.11, 0);
  needle.rotation.z = -Math.PI / 2;
  pedestal.add(needle);

  // Porcelain dish (matte white, seated on coil)
  const dishGeo = new THREE.CylinderGeometry(dishRadius, dishRadius, dishDepth, 32);
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1 });
  add(dishGeo, dishMat, 0, coilHeight + 0.02, 0, pedestal);

  // Ferrofluid pool (glossy black)
  const fluidGeo = new THREE.CylinderGeometry(dishRadius - 0.01, dishRadius - 0.01, 0.01, 32);
  const fluidMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 1.0 });
  const fluid = add(fluidGeo, fluidMat, 0, coilHeight + 0.02 + 0.01, 0, pedestal);

  // Rim LEDs (cool white, recessed)
  const rimLightGeo = new THREE.RingGeometry(rimLightRadius, rimLightRadius + 0.01, 32);
  const rimLightMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8 });
  add(rimLightGeo, rimLightMat, 0, coilHeight + 0.02, 0, pedestal);

  // Dynamic spikes (concentric radial)
  const spikes = [];
  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / spikeCount) * Math.PI * 2;
    const radius = dishRadius * 0.7 + (i / spikeCount) * 0.15;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(spikeBaseRadius, spikeHeight, 8), fluidMat);
    spike.position.set(Math.cos(angle) * radius, coilHeight + 0.02 + 0.01, Math.sin(angle) * radius);
    spike.rotation.x = -Math.PI / 2;
    pedestal.add(spike);
    spikes.push(spike);
  }

  // Lighting
  scene.background = new THREE.Color(0x111111);
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x000000, 0.5);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(1, 2, 1);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // UI
  let current = 6.5;
  let hue = 200;
  let pulseMode = true;
  let pulseTime = 0;

  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, (v) => {
    current = v;
    needle.rotation.z = -Math.PI / 2 + (v / 10) * Math.PI;
    const scale = v / 10;
    spikes.forEach(s => s.scale.set(1, 1 + scale * 0.8, 1));
    fluid.scale.set(1, 1 + scale * 0.2, 1);
  });

  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, (v) => {
    hue = v;
    rimLightMat.color.setHSL(hue / 360, 1, 0.7);
  });

  ui.addToggle('Magnetic Pulse Mode', true, (v) => {
    pulseMode = v;
  });

  // Update
  scene.update = (dt, elapsed) => {
    if (pulseMode) {
      pulseTime += dt * 0.5;
      const wave = Math.sin(pulseTime) * 0.1;
      spikes.forEach((s, i) => {
        const offset = (i / spikeCount) * Math.PI * 2;
        s.position.y = coilHeight + 0.02 + 0.01 + wave * Math.sin(offset + pulseTime * 0.5);
      });
    }
  };
}