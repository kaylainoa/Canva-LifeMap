// ── Sky background stars ───────────────────────────────────────────────────

const starfield = document.getElementById("starfield");
const starPalette = ["#ffffff", "#cfe7ff", "#e7f2ff", "#c7dcff"];
const randomIn = (min, max) => min + Math.random() * (max - min);

function buildSkyStars(count = 460) {
  for (let i = 0; i < count; i++) {
    const star = document.createElement("span");
    star.className = "star";
    const color = starPalette[Math.floor(Math.random() * starPalette.length)];
    star.style.left = `${Math.random() * 100}%`;
    star.style.top = `${Math.random() * 100}%`;
    star.style.opacity = String(randomIn(0.1, 0.62));
    star.style.setProperty("--star-color", color);
    star.style.setProperty("--size", `${randomIn(0.45, 1.05)}px`);
    star.style.setProperty("--twinkle", `${randomIn(4.4, 9.4)}s`);
    star.style.setProperty("--delay", `${randomIn(0, 7)}s`);
    starfield.appendChild(star);
  }
}

// ── Milestone data ─────────────────────────────────────────────────────────

const chapterPalette = ["#66c7ff", "#ffb969", "#85ffa1", "#cfa5ff", "#ff93b5", "#8de9ff"];
const chapterColor = new Map();

const milestones = [
  {
    id: crypto.randomUUID(),
    title: "Started Rehab Plan",
    chapter: "Recovery",
    type: "Goal",
    date: "2026-01-11",
    notes: "Committed to three sessions each week.",
  },
  {
    id: crypto.randomUUID(),
    title: "First Day Without a Brace",
    chapter: "Recovery",
    type: "Win",
    date: "2026-02-12",
    notes: "Walked across campus comfortably.",
  },
  {
    id: crypto.randomUUID(),
    title: "Explored New Hobby",
    chapter: "Creative Pivot",
    type: "Goal",
    date: "2026-02-22",
    notes: "Joined a weekly design challenge group.",
  },
];

function colorForChapter(chapter) {
  if (!chapterColor.has(chapter)) {
    chapterColor.set(chapter, chapterPalette[chapterColor.size % chapterPalette.length]);
  }
  return chapterColor.get(chapter);
}

function hexToThreeColor(hex) {
  return new THREE.Color(hex);
}

// ── Three.js scene ─────────────────────────────────────────────────────────

let scene, camera, renderer, constellationGroup;
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };

const mapPanel = document.getElementById("map-panel");
const canvas = document.getElementById("three-canvas");
const starLabelEl = document.getElementById("star-label");
const detailCard = document.getElementById("detail-card");
const chapterListEl = document.getElementById("chapter-list");
let selectedMilestoneId = null;

const milestonePositions = new Map();

function initThree() {
  const w = mapPanel.clientWidth;
  const h = mapPanel.clientHeight;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 5000);
  camera.position.z = 220;

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(w, h);
  renderer.setClearColor(0x000000, 0);

  constellationGroup = new THREE.Group();
  scene.add(constellationGroup);

  // Ambient background star field
  const bgGeom = new THREE.BufferGeometry();
  const bgVerts = [];
  for (let i = 0; i < 3000; i++) {
    const r = 800;
    const theta = 2 * Math.PI * Math.random();
    const phi = Math.acos(2 * Math.random() - 1);
    bgVerts.push(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi)
    );
  }
  bgGeom.setAttribute("position", new THREE.Float32BufferAttribute(bgVerts, 3));
  const bgMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.2,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  scene.add(new THREE.Points(bgGeom, bgMat));

  buildConstellationMesh();
  animate3D();

  mapPanel.addEventListener("pointerdown", onPointerDown);
  mapPanel.addEventListener("pointermove", onPointerMove);
  mapPanel.addEventListener("pointerup", () => { isDragging = false; });
  mapPanel.addEventListener("pointerleave", () => { isDragging = false; });
  mapPanel.addEventListener("wheel", onWheel, { passive: false });
  mapPanel.addEventListener("mousemove", onHover);

  window.addEventListener("resize", onResize);
}

function buildConstellationMesh() {
  while (constellationGroup.children.length) {
    constellationGroup.remove(constellationGroup.children[0]);
  }
  milestonePositions.clear();

  // Assign persistent 3D positions to each milestone
  milestones.forEach((m) => {
    if (!m._pos) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 60 + Math.random() * 40;
      m._pos = new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
    }
    milestonePositions.set(m.id, m._pos);
  });

  // Constellation lines — connect same-chapter stars by date order
  const chapters = [...new Set(milestones.map((m) => m.chapter))];
  chapters.forEach((chapter) => {
    const members = milestones
      .filter((m) => m.chapter === chapter)
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    const col = hexToThreeColor(colorForChapter(chapter));

    for (let i = 1; i < members.length; i++) {
      const posA = members[i - 1]._pos;
      const posB = members[i]._pos;
      const lineGeom = new THREE.BufferGeometry();
      lineGeom.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [posA.x, posA.y, posA.z, posB.x, posB.y, posB.z],
          3
        )
      );
      const lineMat = new THREE.LineBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
      });
      constellationGroup.add(new THREE.Line(lineGeom, lineMat));
    }
  });

  // Star points — glow + core + spikes
  milestones.forEach((m) => {
    const col = hexToThreeColor(colorForChapter(m.chapter));
    const isWin = m.type === "Win";
    const glowSize = isWin ? "28.0" : "21.0";
    const coreSize = isWin ? "13.0" : "10.5";
    const spikeLen = isWin ? 6 : 4;

    // Outer glow
    const glowGeom = new THREE.BufferGeometry();
    glowGeom.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([m._pos.x, m._pos.y, m._pos.z], 3)
    );
    const glowMat = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: col },
        time: { value: 0 },
      },
      vertexShader: `
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = ${glowSize} * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        uniform float time;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float r = length(uv);
          if (r > 0.5) discard;
          float twinkle = 0.82 + 0.18 * sin(time * 8.0);
          float glow = pow(1.0 - r * 2.0, 1.8) * twinkle;
          gl_FragColor = vec4(color, glow * 0.55);
        }
      `,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      transparent: true,
    });
    const glowPoint = new THREE.Points(glowGeom, glowMat);
    glowPoint.userData = { milestoneId: m.id };
    constellationGroup.add(glowPoint);

    // Core star
    const coreGeom = new THREE.BufferGeometry();
    coreGeom.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([m._pos.x, m._pos.y, m._pos.z], 3)
    );
    const coreMat = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(1, 1, 1) },
        accentColor: { value: col },
        time: { value: 0 },
      },
      vertexShader: `
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = ${coreSize} * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        uniform vec3 accentColor;
        uniform float time;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float r = length(uv);
          if (r > 0.5) discard;
          float twinkle = 0.85 + 0.15 * sin(time * 9.0 + 1.0);
          float core = pow(1.0 - r * 2.0, 2.2) * twinkle;
          vec3 c = mix(accentColor, color, pow(1.0 - r * 2.0, 3.0));
          gl_FragColor = vec4(c, core);
        }
      `,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      transparent: true,
    });
    const corePoint = new THREE.Points(coreGeom, coreMat);
    corePoint.userData = { milestoneId: m.id };
    constellationGroup.add(corePoint);

    // Cross spike arms
    const spikeMat = new THREE.LineBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
    });
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((dir) => {
      const spikeGeom = new THREE.BufferGeometry();
      const p = m._pos;
      spikeGeom.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [
            p.x - dir[0] * spikeLen, p.y - dir[1] * spikeLen, p.z - dir[2] * spikeLen,
            p.x + dir[0] * spikeLen, p.y + dir[1] * spikeLen, p.z + dir[2] * spikeLen,
          ],
          3
        )
      );
      constellationGroup.add(new THREE.Line(spikeGeom, spikeMat));
    });
  });
}

// ── Animation loop ─────────────────────────────────────────────────────────

let frameTime = 0;

function animate3D() {
  requestAnimationFrame(animate3D);
  frameTime += 0.016;

  constellationGroup.children.forEach((child) => {
    if (child.material && child.material.uniforms && child.material.uniforms.time) {
      child.material.uniforms.time.value = frameTime;
    }
  });

  if (!isDragging) {
    constellationGroup.rotation.y += 0.0008;
    constellationGroup.rotation.x += 0.0003;
  }

  renderer.render(scene, camera);
}

// ── Drag to rotate (quaternion-based) ─────────────────────────────────────

function onPointerDown(e) {
  isDragging = true;
  previousMousePosition = { x: e.clientX, y: e.clientY };
}

function onPointerMove(e) {
  if (!isDragging) return;
  const dx = e.clientX - previousMousePosition.x;
  const dy = e.clientY - previousMousePosition.y;

  const deltaQ = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(dy * 0.005, dx * 0.005, 0, "XYZ")
  );
  constellationGroup.quaternion.multiplyQuaternions(deltaQ, constellationGroup.quaternion);

  previousMousePosition = { x: e.clientX, y: e.clientY };
}

// ── Scroll to zoom ─────────────────────────────────────────────────────────

function onWheel(e) {
  e.preventDefault();
  camera.position.z += e.deltaY * 0.15;
  camera.position.z = Math.max(80, Math.min(camera.position.z, 500));
  updateZoomLabel();
}

function updateZoomLabel() {
  const pct = Math.round((220 / camera.position.z) * 100);
  document.getElementById("zoom-level").textContent = `${pct}%`;
}

function onResize() {
  const w = mapPanel.clientWidth;
  const h = mapPanel.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

// ── Hover star tooltip ─────────────────────────────────────────────────────

const mouse2D = new THREE.Vector2();

function onHover(e) {
  const rect = mapPanel.getBoundingClientRect();
  mouse2D.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse2D.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  const closest = getClosestMilestone(mouse2D);

  if (closest) {
    starLabelEl.style.display = "block";
    starLabelEl.style.left = `${e.clientX - rect.left + 14}px`;
    starLabelEl.style.top = `${e.clientY - rect.top - 10}px`;
    starLabelEl.innerHTML = `<strong>${closest.title}</strong><br>${closest.chapter}`;
    mapPanel.style.cursor = "pointer";
  } else {
    starLabelEl.style.display = "none";
    mapPanel.style.cursor = isDragging ? "grabbing" : "grab";
  }
}

function getClosestMilestone(screenPos) {
  let closest = null;
  let closestDist = Infinity;

  milestones.forEach((m) => {
    const worldPos = m._pos.clone().applyQuaternion(constellationGroup.quaternion);
    worldPos.add(constellationGroup.position);
    const screen = worldPos.clone().project(camera);
    const d = Math.hypot(screen.x - screenPos.x, screen.y - screenPos.y);
    if (d < 0.08 && d < closestDist) {
      closestDist = d;
      closest = m;
    }
  });

  return closest;
}

// ── Click to open detail card ──────────────────────────────────────────────

mapPanel.addEventListener("click", (e) => {
  const rect = mapPanel.getBoundingClientRect();
  const clickPos = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  const closest = getClosestMilestone(clickPos);
  if (closest) showDetail(closest);
});

// ── Zoom buttons ───────────────────────────────────────────────────────────

document.getElementById("zoom-in").addEventListener("click", () => {
  camera.position.z = Math.max(80, camera.position.z - 20);
  updateZoomLabel();
});

document.getElementById("zoom-out").addEventListener("click", () => {
  camera.position.z = Math.min(500, camera.position.z + 20);
  updateZoomLabel();
});

document.getElementById("zoom-reset").addEventListener("click", () => {
  camera.position.z = 220;
  updateZoomLabel();
});

// ── Detail card ────────────────────────────────────────────────────────────

function showDetail(m) {
  selectedMilestoneId = m.id;
  detailCard.classList.remove("hidden");
  detailCard.innerHTML = `
    <span class="detail-chip">${m.type}</span>
    <h4>${m.title}</h4>
    <p class="detail-meta">${m.chapter} · ${m.date}</p>
    <p>${m.notes || "No extra notes yet."}</p>
    <button type="button" class="delete-star" data-delete-id="${m.id}">Delete</button>
  `;
  detailCard
    .querySelector("[data-delete-id]")
    .addEventListener("click", () => deleteMilestone(m.id));
}

function deleteMilestone(id) {
  const idx = milestones.findIndex((m) => m.id === id);
  if (idx < 0) return;
  milestones.splice(idx, 1);
  selectedMilestoneId = null;
  buildConstellationMesh();
  renderChapterList();
  if (milestones.length > 0) showDetail(milestones[milestones.length - 1]);
  else detailCard.classList.add("hidden");
}

// ── Chapter legend ─────────────────────────────────────────────────────────

function renderChapterList() {
  chapterListEl.innerHTML = "";
  const counts = milestones.reduce((acc, m) => {
    acc[m.chapter] = (acc[m.chapter] || 0) + 1;
    return acc;
  }, {});
  Object.entries(counts).forEach(([chapter, total]) => {
    const tag = document.createElement("div");
    tag.className = "chapter-tag";
    const dot = document.createElement("span");
    dot.className = "chapter-dot";
    dot.style.background = colorForChapter(chapter);
    const text = document.createElement("span");
    text.textContent = `${chapter} (${total})`;
    tag.append(dot, text);
    chapterListEl.appendChild(tag);
  });
}

// ── Form submission ────────────────────────────────────────────────────────

const form = document.getElementById("milestone-form");

function setTodayDate() {
  document.getElementById("date").valueAsDate = new Date();
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const fd = new FormData(form);
  const title = String(fd.get("title") || "").trim();
  const chapter = String(fd.get("chapter") || "").trim();
  const type = String(fd.get("type") || "Goal");
  const date = String(fd.get("date") || "");
  const notes = String(fd.get("notes") || "").trim();
  if (!title || !chapter || !date) return;

  milestones.push({ id: crypto.randomUUID(), title, chapter, type, date, notes });
  buildConstellationMesh();
  renderChapterList();
  showDetail(milestones[milestones.length - 1]);
  form.reset();
  setTodayDate();
});


buildSkyStars();
setTodayDate();
initThree();
renderChapterList();
showDetail(milestones[0]);