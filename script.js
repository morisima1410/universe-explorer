import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

import {
  createNebulaCloudTexture,
  createSoftGlowTexture,
} from './assets/textures/procedural-textures.js';
import {
  GALAXY_CATALOG,
  NEBULA_CATALOG,
  PLANET_CATALOG,
  buildBlackHoleGroup,
  buildDeepSpaceGroup,
  buildGalaxyGroup,
  buildNebulaGroup,
  buildPlanetGroup,
  createStarfieldPoints,
} from './assets/models/celestial-models.js';

// Reusable math temporaries (zero per-frame GC allocation)
const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _mouseNdc = new THREE.Vector2();

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftware: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftware };
  } catch {
    return { supported: false, isSoftware: true };
  }
}

function disposeObject3D(root) {
  if (!root) return;
  root.traverse((child) => {
    if (child.geometry) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => m.dispose());
    }
  });
}

// =========================================================================
// PRELOADER & UI HELPERS
// =========================================================================
const preloader = document.getElementById('preloader');
const preloaderBar = document.getElementById('preloader-bar');
const webglFallbackEl = document.getElementById('webgl-fallback');
const cosmosCanvas = document.getElementById('cosmos-canvas');

function setPreloaderProgress(pct) {
  if (preloaderBar) {
    preloaderBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  }
}

function hidePreloader() {
  if (!preloader) return;
  setPreloaderProgress(100);
  if (window.gsap) {
    window.gsap.to(preloader, {
      opacity: 0,
      duration: 0.65,
      ease: 'power2.out',
      onComplete: () => {
        preloader.style.display = 'none';
        runHeroEntrance();
      },
    });
  } else {
    preloader.style.display = 'none';
  }
}

// =========================================================================
// GSAP ANIMATIONS & NAVIGATION
// =========================================================================
let heroAnimated = false;
function runHeroEntrance() {
  if (heroAnimated || !window.gsap) return;
  heroAnimated = true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  window.gsap.from('.hero-stagger', {
    y: 26,
    opacity: 0,
    duration: 0.85,
    stagger: 0.12,
    ease: 'power3.out',
    clearProps: 'transform,opacity',
  });
}

function initScrollAnimations() {
  if (!window.gsap || !window.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  window.gsap.registerPlugin(window.ScrollTrigger);

  document.querySelectorAll('.reveal-up').forEach((el) => {
    window.ScrollTrigger.create({
      trigger: el,
      start: 'top 92%',
      once: true,
      onEnter: () => {
        window.gsap.fromTo(
          el,
          { y: 20, opacity: 0.35 },
          { y: 0, opacity: 1, duration: 0.65, ease: 'power2.out', clearProps: 'transform,opacity' }
        );
      },
    });
  });

  window.ScrollTrigger.create({
    trigger: '.facts-grid',
    start: 'top 92%',
    once: true,
    onEnter: () => {
      window.gsap.fromTo(
        '.fact-card',
        { y: 20, opacity: 0.35 },
        { y: 0, opacity: 1, duration: 0.6, stagger: 0.06, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    },
  });
}

function initNavigation() {
  const header = document.getElementById('site-header');
  const mobileToggle = document.getElementById('mobile-menu-toggle');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');
  const navLinks = document.querySelectorAll('.nav-link');
  const mobileLinks = document.querySelectorAll('.mobile-nav-link');
  const globalFullscreenBtn = document.getElementById('global-fullscreen-btn');

  window.addEventListener(
    'scroll',
    () => {
      if (!header) return;
      header.classList.toggle('is-scrolled', window.scrollY > 40);
    },
    { passive: true }
  );

  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      const open = mobileToggle.getAttribute('aria-expanded') === 'true';
      mobileToggle.setAttribute('aria-expanded', String(!open));
      mobileDrawer.classList.toggle('is-open', !open);
      mobileDrawer.setAttribute('aria-hidden', String(open));
    });

    mobileLinks.forEach((link) => {
      link.addEventListener('click', () => {
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileDrawer.classList.remove('is-open');
        mobileDrawer.setAttribute('aria-hidden', 'true');
      });
    });
  }

  // Highlight active navigation link by visible section
  const sectionIds = ['hero', 'galaxies', 'blackhole', 'nebula', 'planets', 'facts'];
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('data-nav') === id);
          });
        }
      });
    },
    { threshold: 0.35 }
  );

  sectionIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  });

  // Global document fullscreen toggle with graceful fallback
  if (globalFullscreenBtn) {
    globalFullscreenBtn.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          globalFullscreenBtn.textContent = 'Exit Fullscreen';
        } else {
          await document.exitFullscreen();
          globalFullscreenBtn.textContent = 'Fullscreen';
        }
      } catch {
        // Fallback inside restricted iframes: trigger the nearest visible explorer stage fullscreen toggle
        const stageIds = ['galaxies', 'blackhole', 'nebula', 'planets', 'deepspace'];
        let bestId = 'galaxies';
        let bestDist = Infinity;
        const midY = window.innerHeight / 2;
        stageIds.forEach((id) => {
          const el = document.getElementById(`shell-${id}`);
          if (!el) return;
          const r = el.getBoundingClientRect();
          const d = Math.abs((r.top + r.bottom) / 2 - midY);
          if (d < bestDist) {
            bestDist = d;
            bestId = id;
          }
        });
        const targetBtn = document.querySelector(`[data-action="fullscreen"][data-target="${bestId}"]`);
        targetBtn?.click();
      }
    });

    document.addEventListener('fullscreenchange', () => {
      globalFullscreenBtn.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen';
    });
  }
}

// =========================================================================
// MAIN 3D ENGINE (SINGLE SCISSORED WEBGLRENDERER FOR ALL 6 SCENES)
// =========================================================================
function initUniverseEngine() {
  setPreloaderProgress(25);
  const { supported, isSoftware } = detectSoftwareWebGL();

  if (!supported || !cosmosCanvas) {
    webglFallbackEl?.classList.remove('hidden');
    hidePreloader();
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: cosmosCanvas,
      antialias: !isSoftware,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    webglFallbackEl?.classList.remove('hidden');
    hidePreloader();
    return;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(cosmosCanvas.clientWidth || window.innerWidth, cosmosCanvas.clientHeight || window.innerHeight, false);
  renderer.setScissorTest(true);

  cosmosCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    webglFallbackEl?.classList.remove('hidden');
  });
  cosmosCanvas.addEventListener('webglcontextrestored', () => {
    webglFallbackEl?.classList.add('hidden');
  });

  // Procedural studio environment map for Planet PBR reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  pmremGenerator.dispose();

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cloudTexture = createNebulaCloudTexture();
  const glowTexture = createSoftGlowTexture();

  setPreloaderProgress(55);

  const views = new Map();

  function createView(id, elementId, camPos, target = [0, 0, 0], options = {}) {
    const element = document.getElementById(elementId);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060d);

    const rect = element.getBoundingClientRect();
    const aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : 16 / 9;
    const camera = new THREE.PerspectiveCamera(options.fov || 46, aspect, 0.1, 260);
    camera.position.set(...camPos);

    const controls = new OrbitControls(camera, element);
    controls.target.set(...target);
    controls.enableDamping = !isSoftware;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.enableZoom = options.enableZoom !== false;
    controls.minDistance = options.minDistance || 3.5;
    controls.maxDistance = options.maxDistance || 42;
    controls.autoRotate = Boolean(options.autoRotate);
    controls.autoRotateSpeed = options.autoRotateSpeed || 0.45;
    controls.update();

    const viewState = {
      id,
      element,
      scene,
      camera,
      controls,
      defaultCamPos: new THREE.Vector3(...camPos),
      defaultTarget: new THREE.Vector3(...target),
      desiredCamPos: null,
      paused: false,
      clickables: [],
      onHotspotSelect: null,
      update: () => {},
    };

    // Cancel scripted camera glide immediately if user grabs controls
    controls.addEventListener('start', () => {
      viewState.desiredCamPos = null;
    });

    views.set(id, viewState);
    return viewState;
  }

  // -----------------------------------------------------------------------
  // SCENE 1: HERO — EXPLORE THE UNIVERSE
  // -----------------------------------------------------------------------
  const heroView = createView('hero', 'stage-hero', [0, 3.2, 19], [2.4, 0, 0], {
    fov: 50,
    enableZoom: false,
    minDistance: 10,
    maxDistance: 32,
  });
  // Allow vertical touch scrolling through the full-screen Hero on mobile devices
  heroView.controls.touches = { ONE: null, TWO: null };
  heroView.element.style.touchAction = 'pan-y';

  const heroStars = createStarfieldPoints({
    count: 6000,
    radius: 85,
    minRadius: 10,
    sizeRange: [1.4, 4.8],
  });
  heroView.scene.add(heroStars);

  // Cosmic dust layer
  const heroDust = createStarfieldPoints({
    count: 900,
    radius: 34,
    minRadius: 4,
    sizeRange: [2.4, 5.2],
    palette: [0x22d3ee, 0xa855f7, 0xec4899],
    depthSpread: 0.45,
  });
  heroView.scene.add(heroDust);

  // Colorful Hero Nebula Clouds
  const heroNebulaGroup = new THREE.Group();
  heroNebulaGroup.position.set(5.5, 0.4, -6);
  const heroNebColors = [0xa855f7, 0x22d3ee, 0xec4899, 0x3b82f6];
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTexture,
        color: heroNebColors[i % heroNebColors.length],
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.position.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 8
    );
    const sz = 6 + Math.random() * 8;
    sp.scale.set(sz, sz, 1);
    heroNebulaGroup.add(sp);
  }
  heroView.scene.add(heroNebulaGroup);

  // Slowly rotating distant Spiral Galaxy on the right flank
  const heroGalaxy = buildGalaxyGroup('spiral', cloudTexture);
  heroGalaxy.position.set(6.2, 0.2, -1.5);
  heroGalaxy.scale.setScalar(0.58);
  heroGalaxy.userData.hotspots.forEach((h) => (h.visible = false));
  heroView.scene.add(heroGalaxy);

  // Floating glowing ringed exoplanet silhouette
  const heroExo = new THREE.Group();
  heroExo.position.set(-7.5, 4.4, -12);
  const exoSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0x1e293b })
  );
  const exoGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  exoGlow.scale.set(4.5, 4.5, 1);
  heroExo.add(exoSphere, exoGlow);
  heroView.scene.add(heroExo);

  let heroPointerX = 0;
  let heroPointerY = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      heroPointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      heroPointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    },
    { passive: true }
  );

  heroView.update = (dt, elapsed) => {
    heroStars.material.uniforms.uTime.value = elapsed;
    heroDust.material.uniforms.uTime.value = elapsed;
    heroGalaxy.rotation.y += dt * 0.08;
    heroNebulaGroup.rotation.z += dt * 0.015;
    heroExo.position.y = 4.4 + Math.sin(elapsed * 0.7) * 0.35;

    // Gentle interactive mouse parallax on camera target
    const targetX = 2.4 + heroPointerX * 0.9;
    const targetY = -heroPointerY * 0.55;
    heroView.controls.target.x = THREE.MathUtils.damp(heroView.controls.target.x, targetX, 2.5, dt);
    heroView.controls.target.y = THREE.MathUtils.damp(heroView.controls.target.y, targetY, 2.5, dt);
  };

  // -----------------------------------------------------------------------
  // SCENE 2: GALAXY EXPLORER
  // -----------------------------------------------------------------------
  const galaxyView = createView('galaxies', 'stage-galaxies', [0, 11.5, 20.5], [0, 0, 0], {
    minDistance: 6,
    maxDistance: 44,
    autoRotate: true,
    autoRotateSpeed: 0.35,
  });

  const galaxyBgStars = createStarfieldPoints({
    count: 2800,
    radius: 78,
    minRadius: 24,
    sizeRange: [1.1, 3.4],
  });
  galaxyView.scene.add(galaxyBgStars);

  let activeGalaxyGroup = null;
  function loadGalaxy(key) {
    const cfg = GALAXY_CATALOG[key] || GALAXY_CATALOG.spiral;
    if (activeGalaxyGroup) {
      galaxyView.scene.remove(activeGalaxyGroup);
      disposeObject3D(activeGalaxyGroup);
    }
    activeGalaxyGroup = buildGalaxyGroup(key, cloudTexture);
    activeGalaxyGroup.scale.setScalar(0.01);
    galaxyView.scene.add(activeGalaxyGroup);
    galaxyView.clickables = activeGalaxyGroup.userData.clickables;

    if (window.gsap) {
      window.gsap.to(activeGalaxyGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.85,
        ease: 'power3.out',
      });
    } else {
      activeGalaxyGroup.scale.setScalar(1);
    }

    // Update Galaxy Info Panel
    document.getElementById('galaxy-type').textContent = cfg.type;
    document.getElementById('galaxy-name').textContent = cfg.name;
    document.getElementById('galaxy-desc').textContent = cfg.description;
    document.getElementById('galaxy-diameter').textContent = cfg.diameter;
    document.getElementById('galaxy-stars').textContent = cfg.stars;
    document.getElementById('galaxy-distance').textContent = cfg.distance;
    document.getElementById('galaxy-hotspot-kicker').textContent = 'Selected Region · Interactive Beacon';
    document.getElementById('galaxy-hotspot-title').textContent = 'Click a glowing beacon inside the galaxy';
    document.getElementById('galaxy-hotspot-detail').textContent =
      'Three-dimensional markers highlight key cores, spiral nurseries, and satellite clusters.';
  }

  loadGalaxy('spiral');
  galaxyView.onHotspotSelect = (hs) => {
    document.getElementById('galaxy-hotspot-kicker').textContent = `Region Locked · ${hs.subtitle}`;
    document.getElementById('galaxy-hotspot-title').textContent = hs.title;
    document.getElementById('galaxy-hotspot-detail').textContent = hs.detail;
  };

  galaxyView.update = (dt, elapsed) => {
    galaxyBgStars.material.uniforms.uTime.value = elapsed;
    if (activeGalaxyGroup) {
      activeGalaxyGroup.rotation.y += dt * 0.09;
      activeGalaxyGroup.userData.hotspots.forEach((marker, i) => {
        marker.lookAt(galaxyView.camera.position);
        const s = 1 + 0.14 * Math.sin(elapsed * 2.6 + i);
        marker.userData.ring.scale.setScalar(s);
      });
    }
  };

  // -----------------------------------------------------------------------
  // SCENE 3: BLACK HOLE SIMULATOR
  // -----------------------------------------------------------------------
  const bhView = createView('blackhole', 'stage-blackhole', [0, 4.2, 16.5], [0, 0, 0], {
    minDistance: 5.5,
    maxDistance: 34,
    autoRotate: false,
  });

  const bhBgStars = createStarfieldPoints({
    count: 3500,
    radius: 80,
    minRadius: 20,
    sizeRange: [1.2, 3.8],
    palette: [0xf8fafc, 0xfde68a, 0xc4b5fd, 0x93c5fd],
  });
  bhView.scene.add(bhBgStars);

  const blackHoleGroup = buildBlackHoleGroup(glowTexture);
  bhView.scene.add(blackHoleGroup);

  let bhSpinMult = 1.0;
  let bhMassMult = 1.0;
  const bhSpinSlider = document.getElementById('bh-spin-slider');
  const bhMassSlider = document.getElementById('bh-mass-slider');
  bhSpinSlider?.addEventListener('input', (e) => {
    bhSpinMult = parseFloat(e.target.value);
    blackHoleGroup.userData.diskMat.uniforms.uSpin.value = bhSpinMult;
    blackHoleGroup.userData.lensMat.uniforms.uSpin.value = bhSpinMult;
  });
  bhMassSlider?.addEventListener('input', (e) => {
    bhMassMult = parseFloat(e.target.value);
    blackHoleGroup.userData.diskMat.uniforms.uMass.value = bhMassMult;
    blackHoleGroup.userData.lensMat.uniforms.uMass.value = bhMassMult;
    blackHoleGroup.userData.photonMat.uniforms.uMass.value = bhMassMult;
  });

  bhView.update = (dt, elapsed) => {
    bhBgStars.material.uniforms.uTime.value = elapsed;
    const ud = blackHoleGroup.userData;
    ud.photonMat.uniforms.uTime.value = elapsed;
    ud.lensMat.uniforms.uTime.value = elapsed;
    ud.diskMat.uniforms.uTime.value = elapsed;

    // Billboard Einstein Lensing Halo toward camera
    ud.lensBillboard.lookAt(bhView.camera.position);

    // Update spiraling accretion particles
    const posAttr = ud.orbitParticles.geometry.attributes.position;
    const arr = posAttr.array;
    const meta = ud.pMeta;
    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      m.angle += m.speed * dt * bhSpinMult;
      arr[i * 3] = Math.cos(m.angle) * m.r;
      arr[i * 3 + 2] = Math.sin(m.angle) * m.r;
    }
    posAttr.needsUpdate = true;
    bhView.scene.rotation.y += dt * 0.025;
  };

  // -----------------------------------------------------------------------
  // SCENE 4: NEBULA EXPLORER
  // -----------------------------------------------------------------------
  const nebulaView = createView('nebula', 'stage-nebula', [0, 1.5, 14.5], [0, 0, 0], {
    minDistance: 4.5,
    maxDistance: 30,
    autoRotate: true,
    autoRotateSpeed: 0.28,
  });

  const nebulaBgStars = createStarfieldPoints({
    count: 2600,
    radius: 75,
    minRadius: 18,
    sizeRange: [1.1, 3.6],
  });
  nebulaView.scene.add(nebulaBgStars);

  let activeNebulaGroup = null;
  function loadNebula(key) {
    const cfg = NEBULA_CATALOG[key] || NEBULA_CATALOG.orion;
    if (activeNebulaGroup) {
      nebulaView.scene.remove(activeNebulaGroup);
      disposeObject3D(activeNebulaGroup);
    }
    activeNebulaGroup = buildNebulaGroup(key, cloudTexture, glowTexture);
    activeNebulaGroup.scale.setScalar(0.01);
    nebulaView.scene.add(activeNebulaGroup);
    nebulaView.clickables = activeNebulaGroup.userData.clickables;

    if (window.gsap) {
      window.gsap.to(activeNebulaGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.8,
        ease: 'power3.out',
      });
    } else {
      activeNebulaGroup.scale.setScalar(1);
    }

    document.getElementById('nebula-type').textContent = cfg.type;
    document.getElementById('nebula-name').textContent = cfg.name;
    document.getElementById('nebula-desc').textContent = cfg.description;
    document.getElementById('nebula-distance').textContent = cfg.distance;
    document.getElementById('nebula-span').textContent = cfg.span;
    document.getElementById('nebula-discovery').textContent = cfg.discovery;
    document.getElementById('nebula-hotspot-kicker').textContent = 'Nebula Feature · Interactive Beacon';
    document.getElementById('nebula-hotspot-title').textContent = 'Select a glowing beacon in the nebula';
    document.getElementById('nebula-hotspot-detail').textContent =
      'Click the 3D beacon rings to inspect star-forming pillars, protostars, or neutron pulsars.';
  }

  loadNebula('orion');
  nebulaView.onHotspotSelect = (hs) => {
    document.getElementById('nebula-hotspot-kicker').textContent = `Nebula Feature · ${hs.subtitle}`;
    document.getElementById('nebula-hotspot-title').textContent = hs.title;
    document.getElementById('nebula-hotspot-detail').textContent = hs.detail;
  };

  nebulaView.update = (dt, elapsed) => {
    nebulaBgStars.material.uniforms.uTime.value = elapsed;
    if (activeNebulaGroup) {
      const ud = activeNebulaGroup.userData;
      ud.pMat.uniforms.uTime.value = elapsed;
      if (ud.pulsarGroup) {
        ud.pulsarGroup.rotation.y += dt * 5.2;
      }
      ud.cloudSprites.forEach((c) => {
        c.sprite.material.opacity = c.baseOpacity * (0.88 + 0.12 * Math.sin(elapsed * 0.9 + c.phase));
      });
      ud.hotspots.forEach((marker, i) => {
        marker.lookAt(nebulaView.camera.position);
        const s = 1 + 0.14 * Math.sin(elapsed * 2.4 + i);
        marker.userData.ring.scale.setScalar(s);
      });
    }
  };

  // -----------------------------------------------------------------------
  // SCENE 5: PLANET EXPLORER
  // -----------------------------------------------------------------------
  const planetView = createView('planets', 'stage-planets', [0, 2.2, 10.2], [0, 0, 0], {
    minDistance: 4.2,
    maxDistance: 24,
    autoRotate: false,
  });
  planetView.scene.environment = envTex;

  const planetBgStars = createStarfieldPoints({
    count: 2500,
    radius: 75,
    minRadius: 20,
    sizeRange: [1.1, 3.4],
  });
  planetView.scene.add(planetBgStars);

  // Calibrated 3-point solar lighting rig
  const sunKeyLight = new THREE.DirectionalLight(0xfff5e4, 2.8);
  sunKeyLight.position.set(12, 6, 10);
  const hemiFill = new THREE.HemisphereLight(0x38bdf8, 0x090d1f, 0.35);
  const rimBackLight = new THREE.DirectionalLight(0x818cf8, 0.65);
  rimBackLight.position.set(-10, -4, -10);
  planetView.scene.add(sunKeyLight, hemiFill, rimBackLight);

  let activePlanetGroup = null;
  let currentPlanetKey = 'earth';
  let showAtmosphere = true;

  function loadPlanet(key) {
    currentPlanetKey = key;
    const cfg = PLANET_CATALOG[key] || PLANET_CATALOG.earth;
    if (activePlanetGroup) {
      planetView.scene.remove(activePlanetGroup);
      disposeObject3D(activePlanetGroup);
    }
    activePlanetGroup = buildPlanetGroup(key, maxAnisotropy, showAtmosphere);
    activePlanetGroup.scale.setScalar(0.01);
    planetView.scene.add(activePlanetGroup);

    // Adjust camera distance smoothly for ringed giants vs smaller worlds
    const targetZ = cfg.rings ? 13.5 : cfg.radius > 2.8 ? 11.4 : 9.4;
    planetView.defaultCamPos.set(0, cfg.rings ? 3.4 : 1.8, targetZ);
    planetView.desiredCamPos = planetView.defaultCamPos.clone();

    if (window.gsap) {
      window.gsap.to(activePlanetGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.75,
        ease: 'power3.out',
      });
    } else {
      activePlanetGroup.scale.setScalar(1);
    }

    document.getElementById('planet-class').textContent = cfg.classification;
    document.getElementById('planet-name').textContent = cfg.name;
    document.getElementById('planet-desc').textContent = cfg.description;
    document.getElementById('planet-diameter').textContent = cfg.diameter;
    document.getElementById('planet-distance').textContent = cfg.distance;
    document.getElementById('planet-orbit').textContent = cfg.orbitalPeriod;
    document.getElementById('planet-day').textContent = cfg.dayLength;
    document.getElementById('planet-temp').textContent = cfg.temperature;
    document.getElementById('planet-moons').textContent = cfg.moons;
  }

  loadPlanet('earth');

  const atmoBtn = document.getElementById('toggle-atmosphere-btn');
  atmoBtn?.addEventListener('click', () => {
    showAtmosphere = !showAtmosphere;
    atmoBtn.textContent = `Atmosphere: ${showAtmosphere ? 'On' : 'Off'}`;
    atmoBtn.classList.toggle('is-active-toggle', showAtmosphere);
    if (activePlanetGroup?.userData.atmosphereMesh) {
      activePlanetGroup.userData.atmosphereMesh.visible = showAtmosphere;
    }
    if (activePlanetGroup?.userData.cloudMesh) {
      activePlanetGroup.userData.cloudMesh.visible = showAtmosphere;
    }
  });

  planetView.update = (dt, elapsed) => {
    planetBgStars.material.uniforms.uTime.value = elapsed;
    if (activePlanetGroup) {
      const ud = activePlanetGroup.userData;
      ud.planetMesh.rotation.y += dt * ud.cfg.rotSpeed;
      if (ud.cloudMesh) {
        ud.cloudMesh.rotation.y += dt * (ud.cfg.rotSpeed * 1.24);
      }
      ud.moons.forEach((m) => {
        m.pivot.rotation.y += dt * m.speed;
      });
    }
  };

  // -----------------------------------------------------------------------
  // SCENE 6: DEEP SPACE EXPLORATION
  // -----------------------------------------------------------------------
  const dsView = createView('deepspace', 'stage-deepspace', [0, 3.2, 16], [0, 0, 0], {
    minDistance: 5,
    maxDistance: 40,
    autoRotate: false,
  });

  const dsKeyLight = new THREE.DirectionalLight(0xe0f2fe, 1.9);
  dsKeyLight.position.set(10, 12, 8);
  const dsFill = new THREE.HemisphereLight(0x818cf8, 0x04060d, 0.55);
  dsView.scene.add(dsKeyLight, dsFill);

  const deepSpaceGroup = buildDeepSpaceGroup(glowTexture);
  dsView.scene.add(deepSpaceGroup);
  dsView.clickables = deepSpaceGroup.userData.clickables;

  let dsSpeed = 1.0;
  document.getElementById('ds-speed-slider')?.addEventListener('input', (e) => {
    dsSpeed = parseFloat(e.target.value);
  });

  dsView.onHotspotSelect = (hs) => {
    document.getElementById('ds-kicker').textContent = `Deep Space Telemetry · ${hs.subtitle}`;
    document.getElementById('ds-title').textContent = hs.title;
    document.getElementById('ds-desc').textContent = hs.detail;
  };

  dsView.update = (dt, elapsed) => {
    const ud = deepSpaceGroup.userData;
    ud.deepStars.material.uniforms.uTime.value = elapsed;

    // Tumbling & drifting Asteroid Field
    const states = ud.asteroidStates;
    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      s.rx += s.vrx * dt * dsSpeed;
      s.ry += s.vry * dt * dsSpeed;
      s.z += s.driftZ * dt * dsSpeed;
      if (s.z > 24) s.z = -24;

      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(s.rx, s.ry, 0);
      _dummy.scale.setScalar(s.scale);
      _dummy.updateMatrix();
      ud.asteroidMesh.setMatrixAt(i, _dummy.matrix);
    }
    ud.asteroidMesh.instanceMatrix.needsUpdate = true;

    // Gentle comet gliding oscillation
    ud.cometA.position.x = -4.5 + Math.sin(elapsed * 0.25 * dsSpeed) * 2.2;
    ud.cometA.position.y = 2.2 + Math.cos(elapsed * 0.3 * dsSpeed) * 0.7;
    ud.cometB.position.x = 7.5 - Math.sin(elapsed * 0.2 * dsSpeed) * 2.4;
    ud.quasar.rotation.z += dt * 0.2 * dsSpeed;

    ud.hotspots.forEach((marker, i) => {
      marker.lookAt(dsView.camera.position);
      const s = 1 + 0.14 * Math.sin(elapsed * 2.5 + i);
      marker.userData.ring.scale.setScalar(s);
    });
  };

  setPreloaderProgress(85);

  // -----------------------------------------------------------------------
  // TAB SELECTORS, RAYCASTING & VIEWPORT CONTROL BUTTONS
  // -----------------------------------------------------------------------
  document.querySelectorAll('[data-galaxy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-galaxy]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      loadGalaxy(btn.getAttribute('data-galaxy'));
    });
  });

  document.querySelectorAll('[data-nebula]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-nebula]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      loadNebula(btn.getAttribute('data-nebula'));
    });
  });

  document.querySelectorAll('[data-planet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-planet]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      loadPlanet(btn.getAttribute('data-planet'));
    });
  });

  let fullscreenViewId = null;

  function exitAllFullscreenStages() {
    fullscreenViewId = null;
    document.body.classList.remove('has-fullscreen-stage');
    document.body.style.overflow = '';
    document.querySelectorAll('.is-fullscreen-section').forEach((sec) => sec.classList.remove('is-fullscreen-section'));
    document.querySelectorAll('.explorer-grid.is-fullscreen').forEach((shell) => {
      shell.classList.remove('is-fullscreen');
      const targetId = shell.id.replace('shell-', '');
      const fsBtn = document.querySelector(`[data-action="fullscreen"][data-target="${targetId}"]`);
      if (fsBtn) {
        fsBtn.textContent = 'Fullscreen';
        fsBtn.classList.remove('is-active-toggle');
      }
    });
  }

  // Action buttons (Pause/Resume, Reset Camera, Zoom +/-, Fullscreen)
  document.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-action');
      const targetId = btn.getAttribute('data-target');
      const view = views.get(targetId);
      if (!view) return;

      if (action === 'toggle-pause') {
        view.paused = !view.paused;
        btn.textContent = view.paused ? 'Resume' : 'Pause';
        btn.classList.toggle('is-active-toggle', view.paused);
      } else if (action === 'reset-camera') {
        view.desiredCamPos = view.defaultCamPos.clone();
        view.controls.target.copy(view.defaultTarget);
      } else if (action === 'zoom-in' || action === 'zoom-out') {
        const dir = _vec3.subVectors(view.camera.position, view.controls.target);
        const factor = action === 'zoom-in' ? 0.78 : 1.28;
        const newDist = THREE.MathUtils.clamp(
          dir.length() * factor,
          view.controls.minDistance,
          view.controls.maxDistance
        );
        dir.normalize().multiplyScalar(newDist);
        view.desiredCamPos = view.controls.target.clone().add(dir);
      } else if (action === 'fullscreen') {
        const shell = document.getElementById(`shell-${targetId}`);
        if (!shell) return;
        const wasActive = shell.classList.contains('is-fullscreen');
        exitAllFullscreenStages();
        if (!wasActive) {
          shell.classList.add('is-fullscreen');
          shell.closest('section')?.classList.add('is-fullscreen-section');
          document.body.classList.add('has-fullscreen-stage');
          document.body.style.overflow = 'hidden';
          fullscreenViewId = targetId;
          btn.textContent = 'Exit';
          btn.classList.add('is-active-toggle');
        }
      }
    });
  });

  // Escape key exits any fullscreen 3D stage
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && fullscreenViewId) {
      exitAllFullscreenStages();
    }
  });

  // Raycasting on clickable 3D hotspots (click vs drag detection)
  const raycaster = new THREE.Raycaster();
  views.forEach((view) => {
    let downX = 0;
    let downY = 0;
    let lastHoverCheck = 0;

    view.element.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });

    view.element.addEventListener('pointerup', (e) => {
      if (!view.clickables.length) return;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 6) return;

      const rect = view.element.getBoundingClientRect();
      _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, view.camera);

      const hits = raycaster.intersectObjects(view.clickables, false);
      if (hits.length > 0 && hits[0].object.userData.hotspot && view.onHotspotSelect) {
        view.onHotspotSelect(hits[0].object.userData.hotspot);
      }
    });

    view.element.addEventListener('pointermove', (e) => {
      if (!view.clickables.length) return;
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const rect = view.element.getBoundingClientRect();
      _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, view.camera);
      const hits = raycaster.intersectObjects(view.clickables, false);
      view.element.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    });
  });

  // Resize handler
  function onResize() {
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(
      cosmosCanvas.clientWidth || window.innerWidth,
      cosmosCanvas.clientHeight || window.innerHeight,
      false
    );
  }
  window.addEventListener('resize', onResize);

  // Pre-warm shaders once on real GPUs
  if (!isSoftware) {
    try {
      views.forEach((v) => renderer.compile(v.scene, v.camera));
    } catch (err) {
      console.warn('Shader pre-compile warning:', err);
    }
  }

  // -----------------------------------------------------------------------
  // MASTER RENDER LOOP WITH SOFTWARE-WEBGL PACING
  // -----------------------------------------------------------------------
  const clock = new THREE.Clock();
  let frameId = 0;

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function renderAllVisibleViews() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    const vh = cosmosCanvas.clientHeight || window.innerHeight;
    const vw = cosmosCanvas.clientWidth || window.innerWidth;

    renderer.setScissorTest(false);
    renderer.setClearColor(0x04060d, 1);
    renderer.clear();
    renderer.setScissorTest(true);

    views.forEach((view) => {
      if (fullscreenViewId && view.id !== fullscreenViewId) {
        return;
      }
      const rect = view.element.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0 || rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) {
        return;
      }

      // Smooth damped scripted camera transitions
      if (view.desiredCamPos) {
        view.camera.position.x = THREE.MathUtils.damp(view.camera.position.x, view.desiredCamPos.x, 6, dt);
        view.camera.position.y = THREE.MathUtils.damp(view.camera.position.y, view.desiredCamPos.y, 6, dt);
        view.camera.position.z = THREE.MathUtils.damp(view.camera.position.z, view.desiredCamPos.z, 6, dt);
        if (view.camera.position.distanceTo(view.desiredCamPos) < 0.03) {
          view.desiredCamPos = null;
        }
      }

      if (!view.paused) {
        view.update(dt, elapsed);
      }

      view.controls.update();

      const aspect = rect.width / rect.height;
      if (Math.abs(view.camera.aspect - aspect) > 0.002) {
        view.camera.aspect = aspect;
        view.camera.updateProjectionMatrix();
      }

      const bottom = vh - rect.bottom;
      renderer.setViewport(rect.left, bottom, rect.width, rect.height);
      renderer.setScissor(rect.left, bottom, rect.width, rect.height);
      renderer.render(view.scene, view.camera);
    });
  }

  function tick() {
    renderAllVisibleViews();
    if (isSoftware) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  // Render first frame immediately, then fade out preloader
  renderAllVisibleViews();
  hidePreloader();
  tick();

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    renderer.dispose();
  });
}

// =========================================================================
// BOOTSTRAP
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initScrollAnimations();
  // Failsafe timeout ensures preloader never blocks the site
  const preloaderSafety = window.setTimeout(hidePreloader, 2500);
  try {
    initUniverseEngine();
  } catch (err) {
    console.error('Universe Engine initialization error:', err);
    webglFallbackEl?.classList.remove('hidden');
    hidePreloader();
  } finally {
    window.clearTimeout(preloaderSafety);
  }
});
