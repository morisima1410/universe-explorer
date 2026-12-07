import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

// Deterministic pseudo-random & 2D/3D FBM noise helpers for procedural textures
function hash2(x, y, seed = 1337) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2(x, y, seed = 1337) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Seamless spherical equirectangular noise using 3D coordinates mapped to 2D domain folds
function sphereFbm(u, v, scale, octaves, seed) {
  const theta = u * Math.PI * 2;
  const phi = v * Math.PI;
  const sx = Math.sin(phi) * Math.cos(theta);
  const sy = Math.cos(phi);
  const sz = Math.sin(phi) * Math.sin(theta);

  let value = 0;
  let amp = 0.5;
  let freq = scale;
  for (let i = 0; i < octaves; i++) {
    const n1 = valueNoise2(sx * freq + sz * freq * 0.7, sy * freq - sx * freq * 0.4, seed + i * 19);
    const n2 = valueNoise2(sz * freq - sy * freq * 0.6, sx * freq + sy * freq * 0.5, seed + 101 + i * 23);
    value += ((n1 + n2) * 0.5) * amp;
    freq *= 2.05;
    amp *= 0.5;
  }
  return value;
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRGB(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    lerp(c1[0], c2[0], k),
    lerp(c1[1], c2[1], k),
    lerp(c1[2], c2[2], k),
  ];
}

function configureColorTexture(tex, maxAnisotropy = 4) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(tex, maxAnisotropy = 4) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(140,210,255,0.45)', outer = 'rgba(0,0,0,0)') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNebulaCloudTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const ny = (y / size) * 2 - 1;
      const dist = Math.sqrt(nx * nx + ny * ny);
      const radial = Math.max(0, 1 - dist);
      const n1 = valueNoise2(x * 0.032, y * 0.032, 42);
      const n2 = valueNoise2(x * 0.075, y * 0.075, 99);
      const cloud = Math.pow(radial, 1.55) * (0.45 + 0.55 * (n1 * 0.65 + n2 * 0.35));
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = clampByte(cloud * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStarSpriteTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.16, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.45, 'rgba(220,240,255,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRingTexture(planetKey, maxAnisotropy = 4) {
  const width = 512;
  const height = 32;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let x = 0; x < width; x++) {
    const r = x / (width - 1); // 0 inner -> 1 outer
    let rgb = [215, 195, 160];
    let alpha = 0;

    if (planetKey === 'saturn') {
      const fine = 0.78 + 0.22 * Math.sin(r * 190) * Math.cos(r * 63);
      if (r > 0.06 && r < 0.22) {
        // C Ring (faint dusky inner)
        rgb = mixRGB([120, 110, 98], [165, 148, 125], (r - 0.06) / 0.16);
        alpha = 0.28 * fine;
      } else if (r >= 0.22 && r < 0.56) {
        // B Ring (bright dense golden-cream)
        rgb = mixRGB([212, 192, 155], [242, 224, 188], Math.sin((r - 0.22) * 14) * 0.5 + 0.5);
        alpha = (0.78 + 0.18 * Math.sin(r * 85)) * fine;
      } else if (r >= 0.56 && r < 0.625) {
        // Cassini Division (dark gap)
        rgb = [70, 62, 54];
        alpha = 0.06;
      } else if (r >= 0.625 && r < 0.90) {
        // A Ring with subtle Encke Gap around 0.82
        const encke = Math.abs(r - 0.82) < 0.012 ? 0.12 : 1.0;
        rgb = mixRGB([195, 178, 150], [218, 202, 174], (r - 0.625) / 0.275);
        alpha = 0.62 * fine * encke;
      } else if (r >= 0.93 && r < 0.96) {
        // F Ring
        rgb = [228, 212, 185];
        alpha = 0.35;
      }
    } else {
      // Uranus subtle charcoal-ice rings
      const band = Math.sin(r * 110) > 0.45 ? 1 : 0.25;
      const edge = Math.sin(r * Math.PI);
      rgb = [148, 205, 220];
      alpha = (r > 0.2 && r < 0.92) ? 0.28 * band * edge : 0;
    }

    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      data[idx] = clampByte(rgb[0]);
      data[idx + 1] = clampByte(rgb[1]);
      data[idx + 2] = clampByte(rgb[2]);
      data[idx + 3] = clampByte(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

const textureCache = new Map();

export function getPlanetTextureSet(planetKey, maxAnisotropy = 4) {
  if (textureCache.has(planetKey)) {
    return textureCache.get(planetKey);
  }

  const width = 512;
  const height = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d');
  const bumpImg = bumpCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(width, height);

  // Pre-generate crater centers for rocky worlds
  const craters = [];
  if (planetKey === 'mercury' || planetKey === 'mars' || planetKey === 'moon') {
    const count = planetKey === 'mars' ? 32 : 68;
    for (let i = 0; i < count; i++) {
      craters.push({
        u: hash2(i, 1, 77),
        v: 0.12 + hash2(i, 2, 77) * 0.76,
        r: 0.015 + hash2(i, 3, 77) * 0.045,
      });
    }
  }

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const lat = Math.abs(v - 0.5) * 2; // 0 equator -> 1 pole

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const idx = (y * width + x) * 4;

      let rgb = [160, 160, 160];
      let bump = 128;
      let rough = 220;

      if (planetKey === 'mercury' || planetKey === 'moon') {
        const base = sphereFbm(u, v, 3.8, 5, planetKey === 'moon' ? 211 : 17);
        let craterDelta = 0;
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          let du = Math.abs(u - cr.u);
          if (du > 0.5) du = 1 - du;
          const dv = v - cr.v;
          const d = Math.sqrt(du * du * 2.2 + dv * dv);
          if (d < cr.r) {
            const t = d / cr.r;
            craterDelta += t > 0.78 ? 0.18 : -0.25 * (1 - t);
          }
        }
        const h = Math.max(0, Math.min(1, base + craterDelta));
        const darkRegolith = planetKey === 'moon' ? [92, 96, 104] : [102, 97, 92];
        const lightRegolith = planetKey === 'moon' ? [202, 204, 210] : [188, 178, 168];
        rgb = mixRGB(darkRegolith, lightRegolith, h);
        bump = clampByte(h * 255);
        rough = 238;
      } else if (planetKey === 'venus') {
        const swirl = sphereFbm(u + Math.sin(v * 8) * 0.04, v, 3.2, 4, 33);
        const band = 0.5 + 0.5 * Math.sin(v * 22 + swirl * 4.5);
        rgb = mixRGB([194, 146, 86], [244, 218, 162], band * 0.65 + swirl * 0.35);
        bump = clampByte((band * 0.5 + swirl * 0.5) * 180 + 40);
        rough = 190;
      } else if (planetKey === 'earth') {
        const cont = sphereFbm(u, v, 2.4, 5, 55);
        const detail = sphereFbm(u, v, 7.5, 3, 88);
        const elevation = cont * 0.8 + detail * 0.2;
        const iceCap = lat > 0.84 - detail * 0.08;

        if (iceCap) {
          rgb = [240, 246, 255];
          bump = 170;
          rough = 175;
        } else if (elevation < 0.49) {
          const depth = elevation / 0.49;
          rgb = mixRGB([8, 28, 84], [22, 108, 168], Math.pow(depth, 1.5));
          bump = 95;
          rough = 48; // Glossy oceans
        } else {
          const landH = (elevation - 0.49) / 0.51;
          const aridity = Math.max(0, 1 - Math.abs(lat - 0.26) * 3.8);
          const forest = mixRGB([26, 94, 48], [66, 128, 58], detail);
          const desert = mixRGB([188, 158, 106], [214, 184, 132], detail);
          let landRgb = mixRGB(forest, desert, aridity * 0.82);
          if (landH > 0.58) {
            landRgb = mixRGB(landRgb, [195, 198, 206], (landH - 0.58) / 0.42);
          }
          rgb = landRgb;
          bump = clampByte(130 + landH * 125);
          rough = 222;
        }
      } else if (planetKey === 'mars') {
        const terrain = sphereFbm(u, v, 3.0, 5, 121);
        const ridge = sphereFbm(u, v, 8.0, 3, 149);
        const canyon = Math.exp(-Math.pow((v - 0.52) * 18, 2)) * Math.exp(-Math.pow((u - 0.42) * 8, 2));
        const ice = lat > 0.89 - ridge * 0.05;
        if (ice) {
          rgb = [238, 232, 228];
          bump = 180;
          rough = 190;
        } else {
          const t = Math.max(0, Math.min(1, terrain * 0.78 + ridge * 0.22 - canyon * 0.35));
          rgb = mixRGB([112, 46, 26], [216, 114, 62], t);
          bump = clampByte(t * 240);
          rough = 235;
        }
      } else if (planetKey === 'jupiter') {
        const turb = sphereFbm(u, v, 5.2, 4, 202);
        const bandPhase = v * 28 + (turb - 0.5) * 2.2;
        const zone = 0.5 + 0.5 * Math.sin(bandPhase);
        const subBand = 0.5 + 0.5 * Math.cos(v * 52 + turb * 3.0);

        rgb = mixRGB([158, 98, 62], [238, 222, 196], zone * 0.72 + subBand * 0.28);
        if (lat > 0.72) {
          rgb = mixRGB(rgb, [122, 112, 108], (lat - 0.72) / 0.28 * 0.65);
        }

        // Great Red Spot
        let du = u - 0.58;
        if (du > 0.5) du -= 1;
        if (du < -0.5) du += 1;
        const dv = v - 0.61;
        const spotDist = Math.sqrt((du * du) / (0.068 * 0.068) + (dv * dv) / (0.042 * 0.042));
        if (spotDist < 1.1) {
          const swirl = 1 - Math.min(1, spotDist);
          const spotColor = mixRGB([205, 78, 44], [236, 128, 72], 0.5 + 0.5 * Math.sin(spotDist * 14));
          rgb = mixRGB(rgb, spotColor, Math.pow(swirl, 0.7) * 0.92);
        }
        bump = clampByte(115 + zone * 55);
        rough = 168;
      } else if (planetKey === 'saturn') {
        const turb = sphereFbm(u, v, 4.0, 3, 303);
        const band = 0.5 + 0.5 * Math.sin(v * 34 + turb * 1.1);
        rgb = mixRGB([184, 152, 102], [238, 218, 168], band * 0.7 + turb * 0.3);
        if (lat > 0.78) {
          rgb = mixRGB(rgb, [144, 154, 146], (lat - 0.78) / 0.22 * 0.5);
        }
        bump = clampByte(120 + band * 35);
        rough = 175;
      } else if (planetKey === 'uranus') {
        const haze = sphereFbm(u, v, 3.0, 3, 404);
        const band = 0.5 + 0.5 * Math.sin(v * 16 + haze * 0.5);
        rgb = mixRGB([118, 206, 216], [176, 236, 240], band * 0.55 + lat * 0.3);
        bump = 128;
        rough = 150;
      } else if (planetKey === 'neptune') {
        const turb = sphereFbm(u, v, 4.6, 4, 505);
        const band = 0.5 + 0.5 * Math.sin(v * 20 + turb * 1.4);
        rgb = mixRGB([26, 62, 178], [64, 128, 242], band * 0.65 + turb * 0.35);

        // High-altitude white methane cirrus streaks
        if (turb > 0.64 && Math.abs(Math.sin(v * 32)) > 0.82) {
          rgb = mixRGB(rgb, [215, 235, 255], (turb - 0.64) * 2.2);
        }
        // Great Dark Spot
        let du = u - 0.35;
        const dv = v - 0.58;
        const spot = Math.sqrt((du * du) / (0.055 * 0.055) + (dv * dv) / (0.035 * 0.035));
        if (spot < 1.0) {
          rgb = mixRGB(rgb, [16, 34, 112], (1 - spot) * 0.85);
        }
        bump = clampByte(122 + band * 30);
        rough = 148;
      }

      colorImg.data[idx] = clampByte(rgb[0]);
      colorImg.data[idx + 1] = clampByte(rgb[1]);
      colorImg.data[idx + 2] = clampByte(rgb[2]);
      colorImg.data[idx + 3] = 255;

      bumpImg.data[idx] = bump;
      bumpImg.data[idx + 1] = bump;
      bumpImg.data[idx + 2] = bump;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const set = {
    map: configureColorTexture(new THREE.CanvasTexture(colorCanvas), maxAnisotropy),
    bumpMap: configureDataTexture(new THREE.CanvasTexture(bumpCanvas), maxAnisotropy),
    roughnessMap: configureDataTexture(new THREE.CanvasTexture(roughCanvas), maxAnisotropy),
  };

  if (planetKey === 'earth') {
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = width;
    cloudCanvas.height = height;
    const cloudCtx = cloudCanvas.getContext('2d');
    const cloudImg = cloudCtx.createImageData(width, height);
    for (let y = 0; y < height; y++) {
      const v = y / (height - 1);
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const idx = (y * width + x) * 4;
        const cNoise = sphereFbm(u + 0.15, v, 4.4, 5, 912);
        const alpha = Math.max(0, (cNoise - 0.48) * 3.1);
        cloudImg.data[idx] = 248;
        cloudImg.data[idx + 1] = 252;
        cloudImg.data[idx + 2] = 255;
        cloudImg.data[idx + 3] = clampByte(Math.min(1, alpha) * 230);
      }
    }
    cloudCtx.putImageData(cloudImg, 0, 0);
    set.cloudMap = configureColorTexture(new THREE.CanvasTexture(cloudCanvas), maxAnisotropy);
  }

  if (planetKey === 'saturn' || planetKey === 'uranus') {
    set.ringMap = createRingTexture(planetKey, maxAnisotropy);
  }

  textureCache.set(planetKey, set);
  return set;
}
