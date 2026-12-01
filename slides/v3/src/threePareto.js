import * as THREE from "three";

/**
 * Interactive Three.js 3D Pareto Frontier: log10(Cost/run) × Mean Latency (s) × Strict Pass Rate (%).
 * Plots 10 full configurations and Neon extra-high (11 points) with drag-to-orbit, hover raycasting,
 * projected HTML labels, glowing floor pins, and smooth camera preset transitions.
 */
export function mountPareto3D(container, points, { isMotionPaused }) {
  const canvas = container.querySelector(".pareto-canvas");
  const labelLayer = container.querySelector(".pareto-labels");
  const tooltip = container.querySelector(".pareto-tooltip");

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    tooltip.textContent = "WebGL unavailable in this browser.";
    return { setPreset() {}, destroy() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.1, 100);

  const ambient = new THREE.AmbientLight(0xffffff, 0.95);
  const dir = new THREE.DirectionalLight(0xffffff, 0.85);
  dir.position.set(8, 14, 10);
  scene.add(ambient, dir);

  // Coordinate mapping into [-3.2, 3.2] x [0, 4.2] x [-2.8, 2.8]
  // X: log10(cost) from -3.3 ($0.0005) to -0.5 ($0.31) -> [-3.0, 3.0]
  // Y: pass rate 30%..100% -> [0.2, 4.0]
  // Z: latency 0..110s -> [-2.6, 2.6]
  const mapX = (cost) => {
    const lc = Math.log10(Math.max(cost, 0.0004));
    return ((lc - -3.3) / (-0.5 - -3.3)) * 6.0 - 3.0;
  };
  const mapY = (sr) => ((sr - 30) / 70) * 3.8 + 0.2;
  const mapZ = (sec) => (Math.min(sec, 110) / 110) * 5.2 - 2.6;

  // Floor grid & axes frame
  const grid = new THREE.GridHelper(6.6, 11, 0x94a3b8, 0xe2e8f0);
  grid.position.y = 0;
  scene.add(grid);

  const makeAxis = (a, b, color) => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 })));
  };
  makeAxis([-3.3, 0, -2.8], [3.3, 0, -2.8], 0x334155); // Cost X
  makeAxis([-3.3, 0, -2.8], [-3.3, 4.3, -2.8], 0x0f766e); // Pass Rate Y
  makeAxis([-3.3, 0, -2.8], [-3.3, 0, 2.8], 0x1d4ed8); // Latency Z

  // 95% clinical deployment threshold plane (Chen et al., p. 360)
  const y95 = mapY(95);
  const plane95 = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 5.6),
    new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.07, side: THREE.DoubleSide })
  );
  plane95.rotation.x = -Math.PI / 2;
  plane95.position.y = y95;
  scene.add(plane95);

  const tierColors = {
    frontier: 0x1d4ed8,
    mid: 0x475569,
    open: 0x94a3b8,
    xhigh: 0xea580c,
  };

  const meshes = [];
  const tags = [];
  const pointPos = {};

  for (const pt of points) {
    const pos = new THREE.Vector3(mapX(pt.cost), mapY(pt.sr), mapZ(pt.sec));
    pointPos[pt.key] = pos;
    const col = pt.highlight ? 0x0d9488 : (tierColors[pt.tier] || 0x1d4ed8);
    const radius = pt.highlight ? 0.22 : pt.isXhigh ? 0.17 : 0.14;
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 28, 28),
      new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.22,
        metalness: 0.12,
        emissive: pt.highlight ? 0x0f766e : 0x000000,
        emissiveIntensity: pt.highlight ? 0.28 : 0,
      })
    );
    sphere.position.copy(pos);
    sphere.userData = pt;
    scene.add(sphere);
    meshes.push(sphere);

    // Vertical drop-pin to floor + floor dot
    const pinGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(pos.x, 0, pos.z), pos]);
    scene.add(
      new THREE.Line(
        pinGeo,
        new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: pt.highlight ? 0.85 : 0.35 })
      )
    );
    const foot = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.1, 20),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    foot.rotation.x = -Math.PI / 2;
    foot.position.set(pos.x, 0.01, pos.z);
    scene.add(foot);

    // Projected 2D HTML tag (concise short name to prevent crowding)
    const shortTag = pt.label
      .replace("Gemini 4 Neon ", "Neon ")
      .replace("GPT-6.2 ", "")
      .replace(" 70B", "")
      .replace(" 26B", "");
    const el = document.createElement("div");
    el.className = "pareto-tag" + (pt.highlight ? " pareto-tag--neon" : pt.isXhigh ? " pareto-tag--xhigh" : "");
    el.style.zIndex = pt.highlight ? "3" : pt.isXhigh ? "2" : "1";
    el.textContent = `${shortTag} · ${pt.sr.toFixed(1)}%`;
    labelLayer.appendChild(el);
    tags.push({ el, pos, pt });
  }

  // Highlight trajectory line connecting Neon Medium <-> Neon XHigh (showing 3.9x speed & 3.1x cost win!)
  if (pointPos["gemini-4-neon-medium-agy"] && pointPos["gemini-4-neon-xhigh-agy"]) {
    const curve = new THREE.LineCurve3(pointPos["gemini-4-neon-medium-agy"], pointPos["gemini-4-neon-xhigh-agy"]);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24));
    const dash = new THREE.LineDashedMaterial({ color: 0xea580c, dashSize: 0.16, gapSize: 0.1 });
    const link = new THREE.Line(geo, dash);
    link.computeLineDistances();
    scene.add(link);
  }

  // Custom spherical orbit controller (zero extra dependencies)
  const target = new THREE.Vector3(0, 1.85, 0);
  const state = { theta: 0.56, phi: 1.06, radius: 10.6 };
  const goal = { ...state };
  const presets = {
    overview: { theta: 0.56, phi: 1.06, radius: 10.6 },
    cost: { theta: 0.02, phi: 1.46, radius: 10.2 },
    speed: { theta: Math.PI / 2 - 0.02, phi: 1.46, radius: 10.2 },
    effort: { theta: 0.88, phi: 1.02, radius: 7.8 },
  };

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-9, -9);
  let hovered = null;

  const updateTooltip = (pt) => {
    if (!pt) {
      tooltip.innerHTML =
        `<strong>Neon Medium leads accuracy at $0.08/run</strong><br>` +
        `94.4% overall · 2.7× cheaper than Fable ($0.22/run) · 3.1× cheaper & 3.9× faster than Neon XHigh. Hover any sphere for details.`;
      return;
    }
    const costStr = pt.cost < 0.01 ? `$${pt.cost.toFixed(4)}` : `$${pt.cost.toFixed(3)}`;
    tooltip.innerHTML =
      `<strong>${pt.label}</strong><br>` +
      `Pass rate: <b>${pt.sr.toFixed(1)}%</b> · Cost/run: <b>${costStr}</b> · Mean time: <b>${pt.sec.toFixed(1)} s</b>`;
  };
  updateTooltip(null);

  const onDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    if (dragging) {
      goal.theta -= (e.clientX - lastX) * 0.008;
      goal.phi = Math.max(0.35, Math.min(1.52, goal.phi - (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    }
  };
  const onUp = () => { dragging = false; };
  const onWheel = (e) => {
    e.preventDefault();
    goal.radius = Math.max(5.5, Math.min(15, goal.radius + e.deltaY * 0.006));
  };

  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);
  canvas.addEventListener("wheel", onWheel, { passive: false });

  const resize = () => {
    const w = canvas.clientWidth || 720;
    const h = canvas.clientHeight || 420;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const proj = new THREE.Vector3();
  let raf = 0;
  let lastTs = performance.now();

  const tick = (ts) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    if (!dragging && !isMotionPaused()) {
      goal.theta += dt * 0.06;
    }
    state.theta += (goal.theta - state.theta) * 0.1;
    state.phi += (goal.phi - state.phi) * 0.1;
    state.radius += (goal.radius - state.radius) * 0.1;

    camera.position.set(
      target.x + state.radius * Math.sin(state.phi) * Math.sin(state.theta),
      target.y + state.radius * Math.cos(state.phi),
      target.z + state.radius * Math.sin(state.phi) * Math.cos(state.theta)
    );
    camera.lookAt(target);

    // Raycast hover
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(meshes, false);
    const hitPt = hits.length ? hits[0].object.userData : null;
    if (hitPt !== hovered) {
      hovered = hitPt;
      updateTooltip(hovered);
      meshes.forEach((m) => {
        const s = m.userData === hovered ? 1.35 : 1;
        m.scale.setScalar(s);
      });
    }

    renderer.render(scene, camera);

    // Project 3D positions to 2D label layer with greedy 2D collision repulsion
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const placed = [];
    const projected = tags
      .map((item) => {
        proj.copy(item.pos).project(camera);
        return { item, z: proj.z, x: (proj.x * 0.5 + 0.5) * w, y: (-proj.y * 0.5 + 0.5) * h - 18 };
      })
      .sort((a, b) => {
        const pa = a.item.pt.highlight ? -2 : a.item.pt.isXhigh ? -1 : 0;
        const pb = b.item.pt.highlight ? -2 : b.item.pt.isXhigh ? -1 : 0;
        return pa - pb || a.y - b.y;
      });

    for (const p of projected) {
      if (p.z > 1) {
        p.item.el.style.display = "none";
        continue;
      }
      p.item.el.style.display = "";
      const lw = p.item.el.offsetWidth || 112;
      const lh = p.item.el.offsetHeight || 22;
      let cx = Math.max(lw / 2 + 10, Math.min(w - lw / 2 - 10, p.x));
      let cy = Math.max(lh + 8, Math.min(h - 14, p.y));
      for (let iter = 0; iter < 16; iter++) {
        let hit = false;
        for (const q of placed) {
          const dx = Math.abs(cx - q.cx);
          const dy = Math.abs(cy - q.cy);
          const minDx = (lw + q.lw) / 2 + 8;
          const minDy = (lh + q.lh) / 2 + 6;
          if (dx < minDx && dy < minDy) {
            if (cy <= q.cy && cy - lh - 6 >= lh + 8) cy -= (minDy - dy) + 3;
            else cy += (minDy - dy) + 3;
            cy = Math.max(lh + 8, Math.min(h - 14, cy));
            hit = true;
          }
        }
        if (!hit) break;
      }
      placed.push({ cx, cy, lw, lh });
      p.item.el.style.left = `${cx}px`;
      p.item.el.style.top = `${cy}px`;
    }
  };
  raf = requestAnimationFrame(tick);

  return {
    setPreset(name) {
      const p = presets[name];
      if (p) Object.assign(goal, p);
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
      renderer.dispose();
    },
  };
}
