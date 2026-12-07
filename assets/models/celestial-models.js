import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { getPlanetTextureSet } from '../textures/procedural-textures.js';

// Shared GLSL starfield shader with smooth glowing circles and subtle twinkling
export function createStarfieldPoints({
  count = 5000,
  radius = 90,
  minRadius = 14,
  sizeRange = [1.4, 4.8],
  palette = [0xe2f1ff, 0x93c5fd, 0xfef3c7, 0xf9a8d4, 0xc4b5fd],
  depthSpread = 1.0,
}) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const tempColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const r = minRadius + Math.pow(Math.random(), 0.7) * (radius - minRadius);

    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) * depthSpread;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const hex = palette[Math.floor(Math.random() * palette.length)];
    tempColor.setHex(hex);
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;

    sizes[i] = sizeRange[0] + Math.pow(Math.random(), 2.2) * (sizeRange[1] - sizeRange[0]);
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 1.8 + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (120.0 / max(10.0, -mvPosition.z)), 1.2, 22.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = exp(-d * d * 24.0);
        float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4) * 0.55;
        float alpha = (core + halo) * vTwinkle;
        gl_FragColor = vec4(vColor * (0.9 + core * 0.6), alpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

// Clickable subtle beacon ring for 3D scene hotspots
function createHotspotMarker(position, colorHex, meta) {
  const group = new THREE.Group();
  group.position.copy(position);

  const hitSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 12, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitSphere.userData.hotspot = meta;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.38, 28),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );

  group.add(hitSphere, ring, core);
  group.userData = { ring, core, hitSphere, hotspot: meta };
  return group;
}

// =========================================================================
// 1. GALAXY EXPLORER MODELS
// =========================================================================
export const GALAXY_CATALOG = {
  spiral: {
    name: 'Grand Design Spiral Galaxy',
    type: 'SA(s)b Spiral Galaxy',
    diameter: '115,000 ly',
    stars: '250 Billion',
    distance: '27 Million ly',
    description:
      'Symmetrical logarithmic spiral arms sweep outward from a luminous golden bulge, lined with glowing magenta hydrogen nurseries and young blue supergiants.',
    arms: 2,
    radius: 13,
    spin: 1.45,
    randomness: 0.42,
    coreColor: 0xffd28e,
    midColor: 0x38bdf8,
    outerColor: 0xc084fc,
    knotColor: 0xf472b6,
    tilt: [0.35, 0.0, 0.12],
    hotspots: [
      {
        title: 'Galactic Bulge',
        subtitle: 'Dense Ancient Core',
        detail: 'Packed with older K- and M-type golden stars orbiting a central supermassive black hole.',
        pos: [0, 0.4, 0],
        color: 0xfbbf24,
      },
      {
        title: 'Perseus Star Nursery',
        subtitle: 'H-II Ionized Region',
        detail: 'Shockwaves along the spiral density wave compress gas clouds into brilliant OB star clusters.',
        pos: [5.4, 0.15, 3.2],
        color: 0xec4899,
      },
      {
        title: 'Outer Disk Halo',
        subtitle: 'Dark Matter Envelope',
        detail: 'Low-density metal-poor stars and globular clusters trace the invisible dark matter gravitational well.',
        pos: [-7.5, -0.1, -4.4],
        color: 0x22d3ee,
      },
    ],
  },
  elliptical: {
    name: 'M87 Giant Elliptical Galaxy',
    type: 'E0p Supergiant Elliptical',
    diameter: '240,000 ly',
    stars: '1 Trillion+',
    distance: '53.5 Million ly',
    description:
      'Forged by ancient galactic mergers, giant ellipticals lack spiral arms and instead form a vast, smooth golden spheroid of trillion-strong stellar populations.',
    arms: 0,
    radius: 11.5,
    spin: 0,
    randomness: 1.0,
    coreColor: 0xfff1c9,
    midColor: 0xf59e0b,
    outerColor: 0x9333ea,
    knotColor: 0xfb7185,
    tilt: [0.18, 0.0, -0.1],
    hotspots: [
      {
        title: 'M87* Relativistic Core',
        subtitle: '6.5 Billion Solar Masses',
        detail: 'First black hole ever directly imaged, launching a 5,000-light-year relativistic plasma jet.',
        pos: [0, 0.2, 0],
        color: 0xf59e0b,
      },
      {
        title: 'Globular Cluster Swarm',
        subtitle: '12,000 Ancient Clusters',
        detail: 'Dense spherical star cities orbit the elliptical halo, far outnumbering those around the Milky Way.',
        pos: [5.6, 2.4, 2.2],
        color: 0x38bdf8,
      },
    ],
  },
  irregular: {
    name: 'Large Magellanic Irregular',
    type: 'SB(s)m Irregular Dwarf',
    diameter: '32,200 ly',
    stars: '30 Billion',
    distance: '163,000 ly',
    description:
      'Gravitational tidal interactions have disrupted symmetric structure, triggering chaotic bursts of ultraviolet star formation across luminous cyan and pink clouds.',
    arms: 0,
    radius: 11,
    spin: 0.2,
    randomness: 1.35,
    coreColor: 0xe0f2fe,
    midColor: 0xa855f7,
    outerColor: 0x22d3ee,
    knotColor: 0xf43f5e,
    tilt: [0.25, 0.15, -0.22],
    hotspots: [
      {
        title: 'Tarantula Nebula',
        subtitle: '30 Doradus Starburst',
        detail: 'The most active starburst region in the Local Group, shining with hundreds of thousands of young stars.',
        pos: [3.2, 0.8, 2.5],
        color: 0xec4899,
      },
      {
        title: 'Tidal Stellar Bridge',
        subtitle: 'Disrupted Gas Stream',
        detail: 'Pulled outward by gravitational tides from neighboring massive galaxies.',
        pos: [-4.8, -0.9, -2.4],
        color: 0x22d3ee,
      },
    ],
  },
  milkyway: {
    name: 'The Milky Way Galaxy',
    type: 'SBbc Barred Spiral',
    diameter: '105,700 ly',
    stars: '100–400 Billion',
    distance: 'Home Galaxy',
    description:
      'Our cosmic home features a luminous central stellar bar feeding four major spiral arms. Earth orbits inside the Orion Spur roughly 26,670 light-years from Sagittarius A*.',
    arms: 4,
    radius: 13.5,
    spin: 1.65,
    randomness: 0.38,
    coreColor: 0xffe4b5,
    midColor: 0x38bdf8,
    outerColor: 0x6366f1,
    knotColor: 0xec4899,
    tilt: [0.42, 0.0, 0.08],
    barred: true,
    hotspots: [
      {
        title: 'Sagittarius A* Core',
        subtitle: 'Galactic Center Bar',
        detail: '4.3 million solar-mass black hole anchored inside a 27,000-light-year central bar of warm stars.',
        pos: [0, 0.35, 0],
        color: 0xfbbf24,
      },
      {
        title: 'Solar System (Orion Spur)',
        subtitle: '26,670 ly from Core',
        detail: 'Our Sun completes one galactic orbit every 230 million years at 828,000 km/h.',
        pos: [5.9, 0.15, -2.8],
        color: 0x22d3ee,
      },
      {
        title: 'Carina-Sagittarius Arm',
        subtitle: 'Major Inner Arm',
        detail: 'Rich with open star clusters, supernova remnants, and giant molecular clouds.',
        pos: [-4.6, 0.1, 5.1],
        color: 0xec4899,
      },
    ],
  },
  andromeda: {
    name: 'Andromeda Galaxy (M31)',
    type: 'SA(s)b Giant Spiral',
    diameter: '152,000 ly',
    stars: '1 Trillion',
    distance: '2.537 Million ly',
    description:
      'The largest spiral galaxy in our Local Group, flanked by dwarf satellites M32 and M110 and hurtling toward a future merger with the Milky Way in 4.5 billion years.',
    arms: 2,
    radius: 15,
    spin: 1.85,
    randomness: 0.34,
    coreColor: 0xfff3d1,
    midColor: 0x818cf8,
    outerColor: 0x22d3ee,
    knotColor: 0xf472b6,
    tilt: [0.56, 0.1, -0.18],
    satellites: true,
    hotspots: [
      {
        title: 'Double Nucleus Core',
        subtitle: '140 Million Solar Masses',
        detail: 'An eccentric disk of hot blue stars orbits M31’s colossal central black hole.',
        pos: [0, 0.3, 0],
        color: 0xfbbf24,
      },
      {
        title: 'M32 Satellite Dwarf',
        subtitle: 'Compact Elliptical Companion',
        detail: 'A stripped galactic core orbiting tightly above Andromeda’s dusty outer disk.',
        pos: [6.8, 2.9, -2.5],
        color: 0xa855f7,
      },
      {
        title: 'Outer Starburst Ring',
        subtitle: 'Dust & OB Associations',
        detail: 'A pronounced ring of cold dust and newborn blue stars sculpted by past galactic collisions.',
        pos: [-8.5, 0.1, 4.2],
        color: 0x22d3ee,
      },
    ],
  },
};

export function buildGalaxyGroup(galaxyKey, cloudTexture) {
  const cfg = GALAXY_CATALOG[galaxyKey] || GALAXY_CATALOG.spiral;
  const group = new THREE.Group();
  group.rotation.set(cfg.tilt[0], cfg.tilt[1], cfg.tilt[2]);

  const count = 14000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);

  const cCore = new THREE.Color(cfg.coreColor);
  const cMid = new THREE.Color(cfg.midColor);
  const cOuter = new THREE.Color(cfg.outerColor);
  const cKnot = new THREE.Color(cfg.knotColor);
  const tempColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const rNorm = Math.pow(Math.random(), 1.35);
    const r = rNorm * cfg.radius;

    let x = 0;
    let y = 0;
    let z = 0;

    if (galaxyKey === 'elliptical') {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const rEll = Math.pow(Math.random(), 1.8) * cfg.radius;
      x = rEll * Math.sin(phi) * Math.cos(theta) * 1.25;
      y = rEll * Math.cos(phi) * 0.85;
      z = rEll * Math.sin(phi) * Math.sin(theta);
    } else if (galaxyKey === 'irregular') {
      const clumps = [
        [0, 0, 0, 4.2],
        [3.6, 0.7, 2.2, 3.0],
        [-3.9, -0.6, -1.8, 3.4],
        [1.5, -0.4, -3.5, 2.6],
      ];
      const clump = clumps[i % clumps.length];
      const spread = (Math.random() - 0.5) * clump[3] * 1.9;
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.pow(Math.random(), 0.7) * clump[3];
      x = clump[0] + Math.cos(ang) * rad + spread * 0.35;
      y = clump[1] + (Math.random() - 0.5) * 2.1;
      z = clump[2] + Math.sin(ang) * rad + spread * 0.35;
    } else {
      const armIndex = i % cfg.arms;
      const branchAngle = (armIndex / cfg.arms) * Math.PI * 2;
      const spinAngle = r * (cfg.spin / cfg.radius) * Math.PI * 1.4;

      const scatter = Math.pow(Math.random(), 2.2) * (Math.random() < 0.5 ? 1 : -1) * cfg.randomness * (1.2 + r * 0.28);
      const rx = Math.pow(Math.random(), 2.4) * (Math.random() < 0.5 ? 1 : -1) * cfg.randomness * 2.2;
      const ry = Math.pow(Math.random(), 2.5) * (Math.random() < 0.5 ? 1 : -1) * (0.45 + (1 - rNorm) * 1.15);
      const rz = Math.pow(Math.random(), 2.4) * (Math.random() < 0.5 ? 1 : -1) * cfg.randomness * 2.2;

      if (cfg.barred && r < 2.8) {
        const barAngle = 0.45;
        const t = (Math.random() - 0.5) * 5.6;
        const w = (Math.random() - 0.5) * 1.4;
        x = Math.cos(barAngle) * t - Math.sin(barAngle) * w;
        z = Math.sin(barAngle) * t + Math.cos(barAngle) * w;
        y = ry * 0.85;
      } else {
        const angle = branchAngle + spinAngle + scatter * 0.25;
        x = Math.cos(angle) * r + rx;
        z = Math.sin(angle) * r + rz;
        y = ry;
      }
    }

    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    if (rNorm < 0.25) {
      tempColor.copy(cCore).lerp(cMid, rNorm / 0.25);
    } else {
      tempColor.copy(cMid).lerp(cOuter, (rNorm - 0.25) / 0.75);
    }
    if (Math.random() < 0.08 && rNorm > 0.22) {
      tempColor.lerp(cKnot, 0.75);
    }

    colors[i3] = tempColor.r;
    colors[i3 + 1] = tempColor.g;
    colors[i3 + 2] = tempColor.b;
    sizes[i] = (1 - rNorm * 0.55) * (1.2 + Math.pow(Math.random(), 2.4) * 3.8);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uOpacity: { value: 1.0 },
    },
    vertexShader: `
      attribute float aSize;
      varying vec3 vColor;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (52.0 / max(4.0, -mvPosition.z)), 1.2, 24.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      uniform float uOpacity;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = exp(-d * d * 20.0);
        gl_FragColor = vec4(vColor * (0.85 + glow * 0.65), glow * uOpacity);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPoints = new THREE.Points(geo, mat);
  starPoints.frustumCulled = false;
  group.add(starPoints);

  // Volumetric-style soft glowing core & spiral gas sprites
  const coreSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cloudTexture,
      color: cfg.coreColor,
      transparent: true,
      opacity: galaxyKey === 'elliptical' ? 0.52 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  coreSprite.scale.set(9.5, 9.5, 1);
  group.add(coreSprite);

  const cloudCount = galaxyKey === 'elliptical' ? 18 : 42;
  for (let i = 0; i < cloudCount; i++) {
    const t = i / cloudCount;
    const arm = cfg.arms > 0 ? i % cfg.arms : 0;
    const ang = cfg.arms > 0
      ? (arm / cfg.arms) * Math.PI * 2 + t * cfg.spin * 1.9
      : Math.random() * Math.PI * 2;
    const rad = 1.6 + t * (cfg.radius * 0.72);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTexture,
        color: i % 3 === 0 ? cfg.knotColor : cfg.midColor,
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.position.set(
      Math.cos(ang) * rad + (Math.random() - 0.5) * 1.6,
      (Math.random() - 0.5) * (galaxyKey === 'elliptical' ? 3.5 : 0.7),
      Math.sin(ang) * rad + (Math.random() - 0.5) * 1.6
    );
    const s = 2.8 + Math.random() * 3.8;
    sprite.scale.set(s, s, 1);
    group.add(sprite);
  }

  // Satellite dwarf galaxies for Andromeda
  if (cfg.satellites) {
    const m32 = createStarfieldPoints({
      count: 450,
      radius: 1.5,
      minRadius: 0.05,
      sizeRange: [1.2, 3.0],
      palette: [0xfef3c7, 0xd8b4fe],
    });
    m32.position.set(6.8, 2.9, -2.5);
    group.add(m32);
  }

  // Clickable hotspots
  const hotspots = [];
  const clickables = [];
  cfg.hotspots.forEach((hs) => {
    const marker = createHotspotMarker(new THREE.Vector3(...hs.pos), hs.color, hs);
    group.add(marker);
    hotspots.push(marker);
    clickables.push(marker.userData.hitSphere);
  });

  group.userData = { starMaterial: mat, hotspots, clickables, cfg };
  return group;
}

// =========================================================================
// 2. BLACK HOLE SIMULATOR MODEL
// =========================================================================
export function buildBlackHoleGroup(glowTexture) {
  const group = new THREE.Group();

  // 1. Event Horizon Sphere
  const horizonGeo = new THREE.SphereGeometry(2.15, 64, 64);
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  horizonMesh.renderOrder = 2;
  group.add(horizonMesh);

  // 2. Photon Sphere / Gravitational Lensing Fresnel Rim
  const photonGeo = new THREE.SphereGeometry(2.42, 64, 64);
  const photonMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMass: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform float uMass;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = max(0.0, dot(vNormal, viewDir));
        float rim = pow(1.0 - ndotv, 4.2);
        float shimmer = 0.88 + 0.12 * sin(uTime * 3.0 + vNormal.y * 8.0);
        vec3 amber = vec3(1.0, 0.56, 0.16);
        vec3 violet = vec3(0.66, 0.34, 0.98);
        vec3 col = mix(amber, violet, smoothstep(0.1, 0.85, rim)) * rim * (1.8 * uMass) * shimmer;
        gl_FragColor = vec4(col, clamp(rim * 1.15, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  const photonMesh = new THREE.Mesh(photonGeo, photonMat);
  photonMesh.renderOrder = 3;
  group.add(photonMesh);

  // 3. Gravitational Lensing Halo Plane (Billboarded Einstein Ring & Warped Upper/Lower Disk)
  const lensGeo = new THREE.PlaneGeometry(16, 16);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpin: { value: 1.0 },
      uMass: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSpin;
      uniform float uMass;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float shadowR = 0.275;
        if (r < shadowR * 0.95) discard;

        float angle = atan(p.y, p.x);
        float arcMask = smoothstep(shadowR, shadowR + 0.04, r) * exp(-(r - shadowR) * (5.2 / max(0.5, uMass)));
        float upperLower = pow(abs(sin(angle)), 0.75);
        float swirl = noise(vec2(angle * 4.0 - uTime * uSpin * 1.4, r * 14.0));
        float einsteinRing = exp(-pow((r - shadowR * 1.09) * 34.0, 2.0));

        vec3 hotGold = vec3(1.0, 0.85, 0.55);
        vec3 fieryOrange = vec3(1.0, 0.42, 0.10);
        vec3 deepPurple = vec3(0.55, 0.22, 0.96);

        vec3 col = mix(fieryOrange, deepPurple, smoothstep(shadowR, shadowR + 0.35, r));
        col = mix(col, hotGold, einsteinRing * 0.85);
        float alpha = (arcMask * upperLower * (0.45 + 0.55 * swirl) + einsteinRing * 0.85) * 0.9;
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lensBillboard = new THREE.Mesh(lensGeo, lensMat);
  lensBillboard.renderOrder = 1;
  group.add(lensBillboard);

  // 4. Primary Swirling Accretion Disk (Orange + Purple Plasma with Doppler Beaming)
  const diskGeo = new THREE.RingGeometry(2.48, 9.5, 160, 12);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpin: { value: 1.0 },
      uMass: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform float uTime;
      uniform float uSpin;
      uniform float uMass;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float r = length(vPos.xz);
        float t = clamp((r - 2.48) / (9.5 - 2.48), 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);

        // Differential Keplerian shear
        float kepler = (3.4 / pow(max(1.5, r), 0.72)) * uTime * uSpin;
        float spiralCoord = angle + kepler + r * 0.75;
        float bands = fbm(vec2(r * 2.4, spiralCoord * 1.4));
        float streaks = sin(r * 11.0 + spiralCoord * 3.0) * 0.5 + 0.5;

        // Relativistic Doppler beaming (approaching side brighter)
        float doppler = 0.78 + 0.34 * cos(angle + 0.6);

        vec3 innerWhite = vec3(1.0, 0.94, 0.78);
        vec3 orange = vec3(1.0, 0.44, 0.08);
        vec3 purple = vec3(0.58, 0.22, 0.96);
        vec3 magenta = vec3(0.92, 0.28, 0.56);

        vec3 col = mix(innerWhite, orange, smoothstep(0.0, 0.28, t));
        col = mix(col, magenta, smoothstep(0.26, 0.62, t));
        col = mix(col, purple, smoothstep(0.55, 0.95, t));

        float radialFade = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.58, 1.0, t));
        float intensity = (0.45 + 0.55 * bands) * (0.7 + 0.3 * streaks) * radialFade * doppler * (0.9 + 0.3 * uMass);

        gl_FragColor = vec4(col * intensity * 1.5, clamp(intensity * 1.15, 0.0, 0.96));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  diskMesh.rotation.set(0.24, 0, -0.14);
  diskMesh.renderOrder = 4;
  group.add(diskMesh);

  // 5. Spacetime Curvature Distortion Grid beneath the black hole
  const gridRadius = 11;
  const gridGeo = new THREE.PlaneGeometry(gridRadius * 2, gridRadius * 2, 42, 42);
  gridGeo.rotateX(-Math.PI / 2);
  const posAttr = gridGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const dist = Math.sqrt(x * x + z * z);
    const well = -4.2 / (1.0 + Math.pow(dist / 2.2, 2.0));
    posAttr.setY(i, well - 1.6);
  }
  gridGeo.computeVertexNormals();
  const gridMesh = new THREE.Mesh(
    gridGeo,
    new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
  );
  group.add(gridMesh);

  // 6. Spiraling Accretion Particles
  const pCount = 2200;
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  const pMeta = [];
  const cA = new THREE.Color(0xfbbf24);
  const cB = new THREE.Color(0xf97316);
  const cC = new THREE.Color(0xa855f7);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pCount; i++) {
    const r = 2.6 + Math.pow(Math.random(), 1.35) * 7.6;
    const angle = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * (0.25 + (r - 2.5) * 0.08);
    pPos[i * 3] = Math.cos(angle) * r;
    pPos[i * 3 + 1] = y;
    pPos[i * 3 + 2] = Math.sin(angle) * r;

    const t = (r - 2.6) / 7.6;
    tmpC.copy(cA).lerp(cB, Math.min(1, t * 2.0)).lerp(cC, Math.max(0, (t - 0.4) * 1.6));
    pCol[i * 3] = tmpC.r;
    pCol[i * 3 + 1] = tmpC.g;
    pCol[i * 3 + 2] = tmpC.b;

    pMeta.push({ r, angle, y, speed: 1.9 / Math.pow(r, 1.15) });
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.14,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const orbitParticles = new THREE.Points(pGeo, pMat);
  orbitParticles.rotation.copy(diskMesh.rotation);
  orbitParticles.frustumCulled = false;
  group.add(orbitParticles);

  // 7. Relativistic Polar Jets
  const jetGeo = new THREE.ConeGeometry(0.9, 10.5, 24, 1, true);
  const jetMat = new THREE.MeshBasicMaterial({
    color: 0x818cf8,
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const jetTop = new THREE.Mesh(jetGeo, jetMat);
  jetTop.position.y = 6.2;
  jetTop.rotation.z = Math.PI;
  const jetBottom = new THREE.Mesh(jetGeo, jetMat);
  jetBottom.position.y = -6.2;
  const jetGroup = new THREE.Group();
  jetGroup.rotation.copy(diskMesh.rotation);
  jetGroup.add(jetTop, jetBottom);
  group.add(jetGroup);

  group.userData = {
    photonMat,
    lensMat,
    lensBillboard,
    diskMat,
    orbitParticles,
    pMeta,
    jetGroup,
    gridMesh,
  };
  return group;
}

// =========================================================================
// 3. NEBULA EXPLORER MODELS
// =========================================================================
export const NEBULA_CATALOG = {
  orion: {
    name: 'Orion Nebula (M42)',
    type: 'Diffuse Emission Nebula',
    distance: '1,344 ly',
    span: '24 ly',
    discovery: 'Trapezium OB Star Cluster',
    description:
      'A glowing stellar nursery visible to the unaided eye, sculpted by fierce ultraviolet radiation from four massive young stars blazing at its heart.',
    colors: [0xec4899, 0x22d3ee, 0xa855f7, 0x38bdf8],
    hotspots: [
      {
        title: 'Trapezium Cluster',
        subtitle: '4 Massive O/B Stars',
        detail: 'Born within the last 300,000 years, their ultraviolet light illuminates the surrounding hydrogen wall.',
        pos: [0.3, 0.4, 0.2],
        color: 0x38bdf8,
      },
      {
        title: 'Proplyd Nursery',
        subtitle: 'Protoplanetary Disks',
        detail: 'Over 150 nascent solar systems observed forming inside dense dusty cocoons.',
        pos: [-3.4, -1.2, 2.2],
        color: 0xec4899,
      },
    ],
  },
  eagle: {
    name: 'Eagle Nebula (M16)',
    type: 'H-II Star-Forming Region',
    distance: '5,700 ly',
    span: '70 × 55 ly',
    discovery: 'Pillars of Creation',
    description:
      'Towering columns of interstellar hydrogen and cosmic dust rise light-years tall while newborn protostars erupt from evaporating gaseous globules at their tips.',
    colors: [0xf59e0b, 0x10b981, 0x06b6d4, 0xa855f7],
    pillars: true,
    hotspots: [
      {
        title: 'Pillars of Creation',
        subtitle: '5-Light-Year Gas Columns',
        detail: 'Dense molecular trunks shielding embryonic stars from intense photoevaporation.',
        pos: [0, 1.5, 0],
        color: 0xf59e0b,
      },
      {
        title: 'Evaporating Globules',
        subtitle: 'EGGs Star Incubators',
        detail: 'Knotty tips where gravity collapses cold molecular gas into glowing new suns.',
        pos: [2.6, 2.8, 0.6],
        color: 0x22d3ee,
      },
    ],
  },
  crab: {
    name: 'Crab Nebula (M1)',
    type: 'Supernova Remnant & Pulsar',
    distance: '6,500 ly',
    span: '11 ly',
    discovery: 'SN 1054 Supernova Pulsar',
    description:
      'The expanding shockwave of a star that exploded in 1054 AD. At its core spins a 30-Hz neutron pulsar sweeping magnetized synchrotron beams across the filamentary shell.',
    colors: [0x38bdf8, 0xf97316, 0xef4444, 0x8b5cf6],
    pulsar: true,
    hotspots: [
      {
        title: 'Crab Pulsar (PSR B0531+21)',
        subtitle: '30.2 Rotations / Second',
        detail: 'A city-sized neutron star spinning 30 times per second, energizing the entire nebula.',
        pos: [0, 0, 0],
        color: 0x38bdf8,
      },
      {
        title: 'Filamentary Ejecta Shell',
        subtitle: 'Expanding at 1,500 km/s',
        detail: 'Tangled webs of ionized sulfur, oxygen, and hydrogen blasted outward from the shattered star.',
        pos: [-3.8, 1.4, 2.2],
        color: 0xf97316,
      },
    ],
  },
  carina: {
    name: 'Carina Nebula (NGC 3372)',
    type: 'Giant Diffuse Nebula',
    distance: '8,500 ly',
    span: '300 ly',
    discovery: 'Eta Carinae & Cosmic Cliffs',
    description:
      'One of the largest and brightest nebulae in the sky, ablaze with dramatic golden-amber cliffs carved by violent stellar winds from hypergiant Eta Carinae.',
    colors: [0xf97316, 0x22d3ee, 0xec4899, 0xfacc15],
    hotspots: [
      {
        title: 'Eta Carinae',
        subtitle: 'Luminous Blue Variable',
        detail: 'A hypergiant binary system 5 million times brighter than the Sun, wrapped in the Homunculus Nebula.',
        pos: [0, 0.2, 0],
        color: 0xfacc15,
      },
      {
        title: 'Cosmic Cliffs Ridge',
        subtitle: 'Sculpted Dust Wall',
        detail: '7-light-year-tall mountain peaks of glowing ionized gas and opaque dust.',
        pos: [3.6, -1.6, 1.8],
        color: 0x22d3ee,
      },
    ],
  },
};

export function buildNebulaGroup(nebulaKey, cloudTexture, glowTexture) {
  const cfg = NEBULA_CATALOG[nebulaKey] || NEBULA_CATALOG.orion;
  const group = new THREE.Group();
  const cloudSprites = [];

  if (cfg.pillars) {
    // Sculpt 3 towering "Pillars of Creation" columns from stacked cloud sprites
    const pillarSpecs = [
      { x: -2.4, yBase: -3.2, height: 6.4, tilt: 0.14, col: 0xf59e0b },
      { x: 0.2, yBase: -3.5, height: 7.4, tilt: -0.06, col: 0x06b6d4 },
      { x: 2.6, yBase: -3.0, height: 5.1, tilt: -0.18, col: 0xa855f7 },
    ];
    pillarSpecs.forEach((p, idx) => {
      for (let s = 0; s < 22; s++) {
        const t = s / 21;
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: cloudTexture,
            color: s > 17 ? 0xfef3c7 : p.col,
            transparent: true,
            opacity: s > 18 ? 0.35 : 0.22,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const w = (1 - t * 0.55) * 3.4 + Math.sin(s * 1.4) * 0.4;
        sprite.position.set(
          p.x + t * p.tilt * 5 + (Math.random() - 0.5) * 0.45,
          p.yBase + t * p.height,
          (Math.random() - 0.5) * 1.4 + idx * 0.3
        );
        sprite.scale.set(w, w * 1.15, 1);
        group.add(sprite);
        cloudSprites.push({ sprite, baseOpacity: sprite.material.opacity, phase: Math.random() * 6 });
      }
    });
  } else {
    // Volumetric cosmic cloud shells
    const spriteCount = 72;
    for (let i = 0; i < spriteCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const rad = Math.pow(Math.random(), 0.75) * 5.6;
      const col = cfg.colors[i % cfg.colors.length];

      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: cloudTexture,
          color: col,
          transparent: true,
          opacity: 0.16 + Math.random() * 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.position.set(
        rad * Math.sin(phi) * Math.cos(theta) * (cfg.pulsar ? 1.15 : 1.35),
        rad * Math.cos(phi) * 0.85,
        rad * Math.sin(phi) * Math.sin(theta)
      );
      const size = 3.2 + Math.random() * 4.5;
      sprite.scale.set(size, size, 1);
      group.add(sprite);
      cloudSprites.push({ sprite, baseOpacity: sprite.material.opacity, phase: Math.random() * Math.PI * 2 });
    }
  }

  // Star formation bursts & ionized dust particles
  const pCount = 3800;
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  const pSize = new Float32Array(pCount);
  const pPhase = new Float32Array(pCount);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = Math.pow(Math.random(), 0.8) * 6.8;
    pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.25;
    pPos[i * 3 + 1] = r * Math.cos(phi) * 0.9;
    pPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const isNewbornStar = Math.random() < 0.14;
    tmpC.setHex(isNewbornStar ? 0xffffff : cfg.colors[i % cfg.colors.length]);
    pCol[i * 3] = tmpC.r;
    pCol[i * 3 + 1] = tmpC.g;
    pCol[i * 3 + 2] = tmpC.b;
    pSize[i] = isNewbornStar ? 3.4 + Math.random() * 2.8 : 1.4 + Math.random() * 2.2;
    pPhase[i] = Math.random() * Math.PI * 2;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));

  const pMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vPulse;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vPulse = 0.65 + 0.35 * sin(uTime * 2.2 + aPhase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (46.0 / max(4.0, -mv.z)), 1.4, 20.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = exp(-d * d * 20.0);
        gl_FragColor = vec4(vColor * (0.9 + glow * 0.5), glow * vPulse);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starParticles = new THREE.Points(pGeo, pMat);
  starParticles.frustumCulled = false;
  group.add(starParticles);

  // Central luminous core or Crab Pulsar
  let pulsarGroup = null;
  if (cfg.pulsar) {
    pulsarGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    const beamGeo = new THREE.ConeGeometry(0.35, 7.0, 20, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamA = new THREE.Mesh(beamGeo, beamMat);
    beamA.position.y = 3.5;
    beamA.rotation.z = Math.PI;
    const beamB = new THREE.Mesh(beamGeo, beamMat);
    beamB.position.y = -3.5;
    pulsarGroup.add(core, beamA, beamB);
    pulsarGroup.rotation.z = 0.55;
    group.add(pulsarGroup);
  } else {
    // Central bright star cluster glow
    const coreGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: cfg.colors[1],
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coreGlow.scale.set(4.5, 4.5, 1);
    group.add(coreGlow);
  }

  // Clickable hotspots
  const hotspots = [];
  const clickables = [];
  cfg.hotspots.forEach((hs) => {
    const marker = createHotspotMarker(new THREE.Vector3(...hs.pos), hs.color, hs);
    group.add(marker);
    hotspots.push(marker);
    clickables.push(marker.userData.hitSphere);
  });

  group.userData = { pMat, cloudSprites, pulsarGroup, hotspots, clickables, cfg };
  return group;
}

// =========================================================================
// 4. PLANET EXPLORER MODELS
// =========================================================================
export const PLANET_CATALOG = {
  mercury: {
    name: 'Mercury',
    classification: 'Terrestrial Planet',
    diameter: '4,879 km',
    distance: '57.9M km (0.39 AU)',
    orbitalPeriod: '88 Earth days',
    dayLength: '58.6 Earth days',
    temperature: '-180°C to 430°C',
    moons: '0',
    radius: 1.9,
    tilt: 0.03,
    rotSpeed: 0.08,
    bumpScale: 0.045,
    description:
      'The smallest and innermost planet of the Solar System. Lacking a substantial atmosphere, its ancient silicate crust preserves billions of years of impact craters.',
  },
  venus: {
    name: 'Venus',
    classification: 'Terrestrial Planet',
    diameter: '12,104 km',
    distance: '108.2M km (0.72 AU)',
    orbitalPeriod: '225 Earth days',
    dayLength: '243 Earth days (Retrograde)',
    temperature: '465°C',
    moons: '0',
    radius: 2.35,
    tilt: 3.09,
    rotSpeed: -0.05,
    bumpScale: 0.015,
    atmosphere: { color: 0xfde68a, power: 2.6, intensity: 0.55 },
    description:
      'Cloaked in dense sulfuric acid clouds that trap runaway greenhouse heat, Venus spins backward so slowly that one solar day outlasts its entire orbital year.',
  },
  earth: {
    name: 'Earth',
    classification: 'Oceanic Terrestrial World',
    diameter: '12,742 km',
    distance: '149.6M km (1.00 AU)',
    orbitalPeriod: '365.25 days',
    dayLength: '23h 56m',
    temperature: '15°C (Mean)',
    moons: '1 (Luna)',
    radius: 2.45,
    tilt: 0.41,
    rotSpeed: 0.18,
    bumpScale: 0.035,
    atmosphere: { color: 0x38bdf8, power: 3.2, intensity: 0.72 },
    hasClouds: true,
    moonSpecs: [{ radius: 0.46, dist: 5.2, speed: 0.42, key: 'moon', color: 0xcbd5e1 }],
    description:
      'Our dynamic blue oasis—the only known world harboring liquid surface oceans, active plate tectonics, a protective magnetosphere, and a thriving biosphere.',
  },
  mars: {
    name: 'Mars',
    classification: 'Terrestrial Planet',
    diameter: '6,779 km',
    distance: '227.9M km (1.52 AU)',
    orbitalPeriod: '687 Earth days',
    dayLength: '24h 37m',
    temperature: '-65°C (Mean)',
    moons: '2 (Phobos & Deimos)',
    radius: 2.1,
    tilt: 0.44,
    rotSpeed: 0.17,
    bumpScale: 0.05,
    atmosphere: { color: 0xfb923c, power: 3.6, intensity: 0.38 },
    moonSpecs: [{ radius: 0.18, dist: 3.7, speed: 0.85, key: 'moon', color: 0xa89f91 }],
    description:
      'Home to Olympus Mons—the tallest volcano in the Solar System—and Valles Marineris, a canyon system spanning the width of a continent across rust-red plains.',
  },
  jupiter: {
    name: 'Jupiter',
    classification: 'Gas Giant',
    diameter: '139,820 km',
    distance: '778.5M km (5.20 AU)',
    orbitalPeriod: '11.86 Earth years',
    dayLength: '9h 55m',
    temperature: '-110°C (Cloud Tops)',
    moons: '95 Confirmed',
    radius: 3.15,
    tilt: 0.05,
    rotSpeed: 0.36,
    bumpScale: 0.012,
    atmosphere: { color: 0xfdba74, power: 3.5, intensity: 0.36 },
    moonSpecs: [
      { radius: 0.22, dist: 4.5, speed: 0.9, key: 'moon', color: 0xfacc15 },
      { radius: 0.2, dist: 5.3, speed: 0.62, key: 'moon', color: 0xe2e8f0 },
      { radius: 0.28, dist: 6.2, speed: 0.44, key: 'moon', color: 0x94a3b8 },
    ],
    description:
      'The king of planets—more massive than all other Solar System worlds combined—whipped into turbulent ammonia belts and the centuries-old Great Red Spot anticyclone.',
  },
  saturn: {
    name: 'Saturn',
    classification: 'Ringed Gas Giant',
    diameter: '116,460 km',
    distance: '1.43B km (9.58 AU)',
    orbitalPeriod: '29.45 Earth years',
    dayLength: '10h 33m',
    temperature: '-140°C (Cloud Tops)',
    moons: '146 Confirmed',
    radius: 2.75,
    tilt: 0.47,
    rotSpeed: 0.32,
    bumpScale: 0.01,
    atmosphere: { color: 0xfde68a, power: 3.4, intensity: 0.34 },
    rings: { inner: 3.45, outer: 6.45 },
    moonSpecs: [{ radius: 0.34, dist: 7.6, speed: 0.34, key: 'moon', color: 0xfbbf24 }],
    description:
      'Crowned by the Solar System’s most dazzling ring system—billions of water-ice and rock fragments sculpted by shepherd moons and separated by the Cassini Division.',
  },
  uranus: {
    name: 'Uranus',
    classification: 'Ice Giant',
    diameter: '50,724 km',
    distance: '2.87B km (19.2 AU)',
    orbitalPeriod: '84 Earth years',
    dayLength: '17h 14m',
    temperature: '-195°C',
    moons: '28 Confirmed',
    radius: 2.45,
    tilt: 1.71, // 97.8 deg extreme tilt!
    rotSpeed: -0.22,
    bumpScale: 0.008,
    atmosphere: { color: 0x67e8f9, power: 3.2, intensity: 0.48 },
    rings: { inner: 3.15, outer: 4.35 },
    description:
      'Tipped onto its side at a dramatic 97.8-degree axial tilt, Uranus rolls around the Sun inside a serene cyan methane haze encircled by vertical charcoal-ice rings.',
  },
  neptune: {
    name: 'Neptune',
    classification: 'Ice Giant',
    diameter: '49,244 km',
    distance: '4.50B km (30.1 AU)',
    orbitalPeriod: '164.8 Earth years',
    dayLength: '16h 06m',
    temperature: '-200°C',
    moons: '16 Confirmed',
    radius: 2.4,
    tilt: 0.49,
    rotSpeed: 0.24,
    bumpScale: 0.01,
    atmosphere: { color: 0x3b82f6, power: 3.0, intensity: 0.58 },
    moonSpecs: [{ radius: 0.25, dist: 4.8, speed: -0.45, key: 'moon', color: 0xcbd5e1 }],
    description:
      'The windiest world in the Solar System, swept by supersonic 2,100 km/h methane gales across deep cobalt-blue cloud decks at the edge of the Kuiper Belt.',
  },
};

function createAtmosphereMesh(radius, cfg) {
  const geo = new THREE.SphereGeometry(radius * 1.045, 64, 64);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(cfg.color) },
      uPower: { value: cfg.power },
      uIntensity: { value: cfg.intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      void main() {
        float fresnel = pow(1.0 - max(0.0, dot(vNormal, vViewDir)), uPower);
        gl_FragColor = vec4(uColor * (1.1 + fresnel * 0.4), fresnel * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  return new THREE.Mesh(geo, mat);
}

function createRadialRingGeometry(innerRadius, outerRadius, segments = 128) {
  const geo = new THREE.RingGeometry(innerRadius, outerRadius, segments, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const len = v3.length();
    const u = (len - innerRadius) / (outerRadius - innerRadius);
    uv.setXY(i, u, 0.5);
  }
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buildPlanetGroup(planetKey, maxAnisotropy = 4, showAtmosphere = true) {
  const cfg = PLANET_CATALOG[planetKey] || PLANET_CATALOG.earth;
  const texSet = getPlanetTextureSet(planetKey, maxAnisotropy);

  const root = new THREE.Group();
  const axialTiltGroup = new THREE.Group();
  axialTiltGroup.rotation.z = cfg.tilt;
  root.add(axialTiltGroup);

  // 1. Primary Planetary Body
  const sphereGeo = new THREE.SphereGeometry(cfg.radius, 64, 64);
  const sphereMat = new THREE.MeshStandardMaterial({
    map: texSet.map,
    bumpMap: texSet.bumpMap,
    bumpScale: cfg.bumpScale,
    roughnessMap: texSet.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  const planetMesh = new THREE.Mesh(sphereGeo, sphereMat);
  planetMesh.castShadow = true;
  planetMesh.receiveShadow = true;
  axialTiltGroup.add(planetMesh);

  // 2. Cloud Layer (Earth)
  let cloudMesh = null;
  if (cfg.hasClouds && texSet.cloudMap) {
    cloudMesh = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.radius * 1.016, 64, 64),
      new THREE.MeshStandardMaterial({
        map: texSet.cloudMap,
        transparent: true,
        opacity: 0.9,
        roughness: 0.85,
        depthWrite: false,
      })
    );
    axialTiltGroup.add(cloudMesh);
  }

  // 3. Atmospheric Fresnel Shell
  let atmosphereMesh = null;
  if (cfg.atmosphere) {
    atmosphereMesh = createAtmosphereMesh(cfg.radius, cfg.atmosphere);
    atmosphereMesh.visible = showAtmosphere;
    axialTiltGroup.add(atmosphereMesh);
  }

  // 4. Planetary Rings (Saturn & Uranus)
  let ringMesh = null;
  if (cfg.rings && texSet.ringMap) {
    const ringGeo = createRadialRingGeometry(cfg.rings.inner, cfg.rings.outer, 128);
    const ringMat = new THREE.MeshStandardMaterial({
      map: texSet.ringMap,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.05,
      depthWrite: false,
    });
    ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.receiveShadow = true;
    axialTiltGroup.add(ringMesh);
  }

  // 5. Orbiting Moons + Hairline Orbital Paths
  const moons = [];
  if (cfg.moonSpecs) {
    const moonTex = getPlanetTextureSet('moon', maxAnisotropy);
    cfg.moonSpecs.forEach((m, idx) => {
      const orbitPivot = new THREE.Group();
      orbitPivot.rotation.x = (idx - 0.5) * 0.08;
      orbitPivot.rotation.y = idx * 2.1;

      const moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(m.radius, 32, 32),
        new THREE.MeshStandardMaterial({
          map: moonTex.map,
          bumpMap: moonTex.bumpMap,
          bumpScale: 0.03,
          color: m.color,
          roughness: 0.92,
        })
      );
      moonMesh.position.set(m.dist, 0, 0);
      orbitPivot.add(moonMesh);

      // Subtle hairline orbital ring
      const orbitRing = new THREE.Mesh(
        new THREE.RingGeometry(m.dist - 0.015, m.dist + 0.015, 96),
        new THREE.MeshBasicMaterial({
          color: 0x94a3b8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        })
      );
      orbitRing.rotation.x = -Math.PI / 2;
      orbitPivot.add(orbitRing);

      root.add(orbitPivot);
      moons.push({ pivot: orbitPivot, mesh: moonMesh, speed: m.speed });
    });
  }

  root.userData = {
    cfg,
    axialTiltGroup,
    planetMesh,
    cloudMesh,
    atmosphereMesh,
    ringMesh,
    moons,
  };
  return root;
}

// =========================================================================
// 5. DEEP SPACE EXPLORATION MODEL
// =========================================================================
export function buildDeepSpaceGroup(glowTexture) {
  const group = new THREE.Group();

  // 1. Multi-layer infinite drifting starfield
  const deepStars = createStarfieldPoints({
    count: 6500,
    radius: 95,
    minRadius: 8,
    sizeRange: [1.3, 4.6],
    palette: [0xf8fafc, 0x38bdf8, 0xc084fc, 0xfde68a, 0xf472b6],
  });
  group.add(deepStars);

  // 2. Procedural Instanced Asteroid Field (150 displaced mineral boulders)
  const rockGeo = new THREE.IcosahedronGeometry(0.45, 1);
  const pos = rockGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = 0.72 + 0.45 * Math.sin(v.x * 5.2 + v.y * 3.7) * Math.cos(v.z * 4.9);
    v.multiplyScalar(n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.88,
    metalness: 0.18,
    flatShading: true,
  });
  const asteroidCount = 140;
  const asteroidMesh = new THREE.InstancedMesh(rockGeo, rockMat, asteroidCount);
  asteroidMesh.frustumCulled = false;

  const asteroidStates = [];
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < asteroidCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 6.5 + Math.random() * 24;
    const y = (Math.random() - 0.5) * 14;
    const scale = 0.4 + Math.random() * 1.45;
    const state = {
      x: Math.cos(angle) * dist,
      y,
      z: Math.sin(angle) * dist,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      vrx: (Math.random() - 0.5) * 0.6,
      vry: (Math.random() - 0.5) * 0.6,
      driftZ: 0.6 + Math.random() * 1.6,
      scale,
    };
    asteroidStates.push(state);
    dummy.position.set(state.x, state.y, state.z);
    dummy.rotation.set(state.rx, state.ry, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    asteroidMesh.setMatrixAt(i, dummy.matrix);

    cTmp.setHSL(0.58 + (Math.random() - 0.5) * 0.12, 0.12, 0.42 + Math.random() * 0.25);
    asteroidMesh.setColorAt(i, cTmp);
  }
  asteroidMesh.instanceMatrix.needsUpdate = true;
  if (asteroidMesh.instanceColor) asteroidMesh.instanceColor.needsUpdate = true;
  group.add(asteroidMesh);

  // 3. Comet Assembly with Ionized Plasma Tail & Dust Trail
  function createComet(colorHex, startPos) {
    const comet = new THREE.Group();
    comet.position.copy(startPos);

    const nucleus = new THREE.Mesh(
      rockGeo,
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7, metalness: 0.2 })
    );
    nucleus.scale.setScalar(0.75);

    const coma = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: colorHex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coma.scale.set(2.4, 2.4, 1);

    const tailGeo = new THREE.ConeGeometry(0.85, 11.5, 20, 1, true);
    tailGeo.translate(0, 5.75, 0);
    tailGeo.rotateZ(-Math.PI / 2);
    const tailMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ionTail = new THREE.Mesh(tailGeo, tailMat);

    // Trailing dust particles
    const tCount = 260;
    const tPos = new Float32Array(tCount * 3);
    for (let i = 0; i < tCount; i++) {
      const d = Math.pow(Math.random(), 1.4) * 12;
      tPos[i * 3] = d;
      tPos[i * 3 + 1] = (Math.random() - 0.5) * (0.25 + d * 0.14);
      tPos[i * 3 + 2] = (Math.random() - 0.5) * (0.25 + d * 0.14);
    }
    const tGeo = new THREE.BufferGeometry();
    tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
    const dustTrail = new THREE.Points(
      tGeo,
      new THREE.PointsMaterial({
        size: 0.16,
        map: glowTexture,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );

    comet.add(nucleus, coma, ionTail, dustTrail);
    return comet;
  }

  const cometA = createComet(0x22d3ee, new THREE.Vector3(-4.5, 2.2, -3.0));
  cometA.rotation.set(0.15, 0.35, 0.18);
  const cometB = createComet(0xa855f7, new THREE.Vector3(7.5, -2.6, -9.0));
  cometB.rotation.set(-0.1, -0.45, -0.15);
  cometB.scale.setScalar(0.72);
  group.add(cometA, cometB);

  // 4. Distant Luminous Quasar Beacon
  const quasar = new THREE.Group();
  quasar.position.set(10.5, 4.4, -14.0);
  const qCore = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: 0xf472b6,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  qCore.scale.set(4.5, 4.5, 1);
  const qJet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 9, 12),
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  qJet.rotation.z = 0.65;
  quasar.add(qCore, qJet);
  group.add(quasar);

  // 5. Clickable Deep Space Inspection Targets
  const hotspotData = [
    {
      title: 'Halley-Class Comet',
      subtitle: 'Volatile Icy Nucleus · 15 km',
      detail: 'Solar wind strips ionized carbon monoxide into a glowing cyan plasma tail stretching millions of kilometers.',
      pos: [-4.5, 2.2, -3.0],
      color: 0x22d3ee,
    },
    {
      title: 'Relativistic Quasar',
      subtitle: 'Active Galactic Nucleus · z = 2.4',
      detail: 'Powered by matter spiraling into a billion-solar-mass black hole, outshining an entire host galaxy.',
      pos: [10.5, 4.4, -14.0],
      color: 0xf472b6,
    },
    {
      title: 'Metallic Belt Asteroid',
      subtitle: 'M-Type Iron-Nickel Body',
      detail: 'Remnant planetary core fragment tumbling through the outer asteroid belt at 18 km/s.',
      pos: [3.4, -1.3, 4.2],
      color: 0xfbbf24,
    },
  ];

  const hotspots = [];
  const clickables = [];
  hotspotData.forEach((hs) => {
    const marker = createHotspotMarker(new THREE.Vector3(...hs.pos), hs.color, hs);
    group.add(marker);
    hotspots.push(marker);
    clickables.push(marker.userData.hitSphere);
  });

  group.userData = {
    deepStars,
    asteroidMesh,
    asteroidStates,
    cometA,
    cometB,
    quasar,
    hotspots,
    clickables,
  };
  return group;
}
