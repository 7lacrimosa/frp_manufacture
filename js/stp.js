/* ===== STP / STEP görüntüleyici (three.js + occt-import-js) ===== */
const STP = (() => {
  const OCCT_BASE = 'https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/';
  let occtPromise = null, threePromise = null;

  function getOcct() {
    if (!occtPromise) {
      occtPromise = new Promise((res, rej) => {
        if (window.occtimportjs) return res();
        const s = document.createElement('script');
        s.src = OCCT_BASE + 'occt-import-js.js';
        s.onload = res;
        s.onerror = () => rej(new Error('STEP okuyucu yüklenemedi. İnternet bağlantısını kontrol edin.'));
        document.head.appendChild(s);
      }).then(() => window.occtimportjs({ locateFile: f => OCCT_BASE + f }));
      occtPromise.catch(() => { occtPromise = null; });
    }
    return occtPromise;
  }

  function getThree() {
    if (!threePromise) {
      threePromise = Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')])
        .then(([THREE, oc]) => ({ THREE, OrbitControls: oc.OrbitControls }));
      threePromise.catch(() => { threePromise = null; });
    }
    return threePromise;
  }

  async function parse(buffer) {
    const occt = await getOcct();
    const res = occt.ReadStepFile(new Uint8Array(buffer), {
      linearUnit: 'millimeter',
      linearDeflectionType: 'bounding_box_ratio',
      linearDeflection: 0.001,
      angularDeflection: 0.5
    });
    if (!res || !res.success || !res.meshes || !res.meshes.length) throw new Error('STEP dosyası okunamadı veya geometri içermiyor.');
    return res;
  }

  async function createViewer(container) {
    const { THREE, OrbitControls } = await getThree();
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    const BG = 0xeef1f5;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1e7);
    scene.add(camera);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7d8592, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(1, 1.5, 2); camera.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5); fill.position.set(-2, -1, 1); camera.add(fill);

    const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; // CAD Z-yukarı → ekran Y-yukarı
    scene.add(root);
    const edges = new THREE.Group(); root.add(edges);
    const meshes = new THREE.Group(); root.add(meshes);

    let state = { zUp: true, edges: true, single: false, color: '#b9c3cf' };
    let metrics = null, alive = true;

    const resize = () => {
      const w = container.clientWidth || 600, h = container.clientHeight || 400;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize); ro.observe(container); resize();
    (function loop() { if (!alive) return; controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); })();

    function clear() {
      [meshes, edges].forEach(g => { while (g.children.length) { const c = g.children.pop(); c.geometry?.dispose(); c.material?.dispose(); } });
    }

    function build(result) {
      clear();
      let area = 0, tris = 0, vol = 0;
      const box = new THREE.Box3();
      const geoms = [];
      for (const m of result.meshes) {
        const pos = m.attributes.position.array;
        const idx = m.index.array;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        if (m.attributes.normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(m.attributes.normal.array, 3));
        g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1));
        if (!m.attributes.normal) g.computeVertexNormals();
        g.computeBoundingBox(); box.union(g.boundingBox);
        for (let i = 0; i < idx.length; i += 3) {
          const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
          const ax = pos[a], ay = pos[a + 1], az = pos[a + 2];
          const ux = pos[b] - ax, uy = pos[b + 1] - ay, uz = pos[b + 2] - az;
          const vx = pos[c] - ax, vy = pos[c + 1] - ay, vz = pos[c + 2] - az;
          const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
          area += Math.sqrt(cx * cx + cy * cy + cz * cz) / 2;
          vol += (ax * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - ay * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + az * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) / 6;
        }
        tris += idx.length / 3;
        geoms.push({ g, color: m.color });
      }
      for (const { g, color } of geoms) {
        const c = !state.single && color ? new THREE.Color(color[0], color[1], color[2]) : new THREE.Color(state.color);
        const material = new THREE.MeshStandardMaterial({ color: c, metalness: 0.05, roughness: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        const mesh = new THREE.Mesh(g, material); mesh.userData.orig = color; meshes.add(mesh);
      }
      if (tris < 800000) {
        for (const { g } of geoms) edges.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 28), new THREE.LineBasicMaterial({ color: 0x27303b, transparent: true, opacity: 0.6 })));
      }
      edges.visible = state.edges;
      const size = box.getSize(new THREE.Vector3());
      metrics = { alanM2: area / 1e6, x: size.x, y: size.y, z: size.z, ucgen: tris, govde: result.meshes.length, hacimCm3: Math.abs(vol) / 1000 };
      view('iso');
      return metrics;
    }

    function view(name) {
      const box = new THREE.Box3().setFromObject(meshes);
      if (box.isEmpty()) return;
      const center = box.getCenter(new THREE.Vector3());
      const r = box.getSize(new THREE.Vector3()).length() / 2 || 1;
      const dirs = { iso: [1, 0.8, 1.2], on: [0, 0, 1], arka: [0, 0, -1], ust: [0, 1, 0.0001], alt: [0, -1, 0.0001], sag: [1, 0, 0], sol: [-1, 0, 0] };
      const d = new THREE.Vector3(...(dirs[name] || dirs.iso)).normalize();
      const dist = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 0.8 / Math.min(1, camera.aspect);
      camera.position.copy(center).addScaledVector(d, dist);
      camera.near = dist / 200; camera.far = dist * 200; camera.updateProjectionMatrix();
      controls.target.copy(center); controls.update();
    }

    function setZUp(z) { state.zUp = z; root.rotation.x = z ? -Math.PI / 2 : 0; root.updateMatrixWorld(true); view('iso'); }
    function setEdges(v) { state.edges = v; edges.visible = v; }
    function setSingleColor(v, color) {
      state.single = v; if (color) state.color = color;
      meshes.children.forEach(m => { const o = m.userData.orig; m.material.color.set(!v && o ? new THREE.Color(o[0], o[1], o[2]) : new THREE.Color(state.color)); });
    }

    /** Görüntü al: beyaz arka plan, istenen çözünürlük */
    function snapshot(w = 1200, h = 900, type = 'image/png', q = 0.9, bg = 0xffffff) {
      const oldW = container.clientWidth || 600, oldH = container.clientHeight || 400;
      scene.background = new THREE.Color(bg);
      renderer.setPixelRatio(1);
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL(type, q);
      scene.background = new THREE.Color(BG);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(oldW, oldH); camera.aspect = oldW / oldH; camera.updateProjectionMatrix();
      return url;
    }

    function dispose() {
      alive = false; ro.disconnect(); clear(); controls.dispose(); renderer.dispose();
      renderer.forceContextLoss?.(); renderer.domElement.remove();
    }

    return { build, view, setZUp, setEdges, setSingleColor, snapshot, dispose, get metrics() { return metrics; }, get state() { return state; } };
  }

  return { parse, createViewer, getOcct, getThree };
})();
