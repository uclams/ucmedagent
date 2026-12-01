import * as THREE from "three";

/**
 * Serene Three.js clinical FHIR constellation for the Title Slide.
 * Renders floating clinical resource nodes connected by curved pathways on a light canvas,
 * respects prefers-reduced-motion and WCAG pause state, and disposes cleanly on slide exit.
 */
export function mountHeroCanvas(canvas, { isMotionPaused }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
  camera.position.set(0.4, 0.2, 11.5);

  const root = new THREE.Group();
  root.position.x = 2.6;
  scene.add(root);

  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  const key = new THREE.DirectionalLight(0x0d9488, 1.15);
  key.position.set(5, 7, 8);
  const rim = new THREE.DirectionalLight(0x2563eb, 0.9);
  rim.position.set(-6, -4, 5);
  scene.add(ambient, key, rim);

  // Subtle wireframe geodesic core representing the virtual FHIR EHR sandbox
  const coreGeo = new THREE.IcosahedronGeometry(2.15, 1);
  const coreWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(coreGeo),
    new THREE.LineBasicMaterial({ color: 0x0f766e, transparent: true, opacity: 0.22 })
  );
  root.add(coreWire);

  // Orbiting clinical domain nodes (Patient, Observation, MedicationRequest, Condition, Procedure, ServiceRequest)
  const palette = [0x0f766e, 0x1d4ed8, 0x0d9488, 0xea580c, 0x047857, 0x2563eb, 0x0f172a];
  const nodes = [];
  const sphereGeo = new THREE.SphereGeometry(0.14, 20, 20);
  const haloGeo = new THREE.RingGeometry(0.2, 0.25, 28);

  const golden = Math.PI * (3 - Math.sqrt(5));
  const count = 26;
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const rad = 2.55 + (i % 3) * 0.62;
    const pos = new THREE.Vector3(Math.cos(theta) * r * rad, y * rad * 0.88, Math.sin(theta) * r * rad);
    const col = palette[i % palette.length];
    const mesh = new THREE.Mesh(
      sphereGeo,
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.15 })
    );
    mesh.position.copy(pos);
    const s = i % 5 === 0 ? 1.35 : 0.72;
    mesh.scale.setScalar(s);
    root.add(mesh);
    nodes.push({ mesh, base: pos.clone(), phase: i * 0.7 });

    if (i % 6 === 0) {
      const halo = new THREE.Mesh(
        haloGeo,
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.35 })
      );
      halo.position.copy(pos);
      halo.lookAt(camera.position);
      root.add(halo);
    }
  }

  // Curved connection splines between nearby nodes + traveling signal dots
  const curves = [];
  const lineMat = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.16 });
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const d = nodes[i].base.distanceTo(nodes[j].base);
      if (d < 2.45 && curves.length < 44) {
        const mid = nodes[i].base.clone().add(nodes[j].base).multiplyScalar(0.54);
        const curve = new THREE.QuadraticBezierCurve3(nodes[i].base, mid, nodes[j].base);
        const pts = curve.getPoints(18);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        root.add(new THREE.Line(geo, lineMat));
        if (curves.length < 10) curves.push(curve);
      }
    }
  }

  const packets = curves.map((curve, idx) => {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 12, 12),
      new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0x0d9488 : 0x2563eb })
    );
    root.add(dot);
    return { dot, curve, speed: 0.14 + (idx % 4) * 0.04, t: idx / curves.length };
  });

  let pointerX = 0;
  let pointerY = 0;
  const onPointerMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.45;
    pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.3;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  const resize = () => {
    const w = canvas.clientWidth || 960;
    const h = canvas.clientHeight || 540;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  let raf = 0;
  let clockT = 0;
  let lastTs = performance.now();

  const renderFrame = (ts) => {
    raf = requestAnimationFrame(renderFrame);
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    const paused = isMotionPaused();
    if (!paused) {
      clockT += dt;
      root.rotation.y += (0.12 * dt);
      root.rotation.x += (pointerY * 0.4 - root.rotation.x) * 0.04;
      root.position.y = Math.sin(clockT * 0.65) * 0.12;
      coreWire.rotation.y = -clockT * 0.09;
      for (const p of packets) {
        p.t = (p.t + dt * p.speed) % 1;
        p.curve.getPoint(p.t, p.dot.position);
      }
    }
    camera.position.x += (0.4 + pointerX - camera.position.x) * 0.04;
    renderer.render(scene, camera);
  };
  renderer.render(scene, camera);
  raf = requestAnimationFrame(renderFrame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    renderer.dispose();
  };
}
