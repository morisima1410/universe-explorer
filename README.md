# Universe Explorer — Explore Beyond the Infinite

An interactive, frontend-only 3D space exploration website built with **HTML5**, **CSS3**, **Vanilla JavaScript**, **Three.js (WebGL)**, and **GSAP**.

## Features

- **Hero Cosmos**: Full-screen 3D starfield, drifting cosmic dust, colorful nebula clouds, rotating spiral galaxy, and interactive cursor parallax.
- **Galaxy Explorer**: Interactive 3D models for Spiral, Elliptical, Irregular, Milky Way, and Andromeda galaxies with clickable 3D landmark beacons.
- **Black Hole Simulator**: Rotating event horizon, custom GLSL orange-and-purple Keplerian accretion disk, Einstein gravitational lensing halo, photon sphere, spacetime curvature grid, and live spin/mass controls.
- **Nebula Explorer**: Volumetric 3D visualizations of the Orion, Eagle (Pillars of Creation), Crab (spinning pulsar), and Carina nebulae with clickable hotspots.
- **Planet Explorer**: Procedural 3D spheres and bump/roughness maps for all 8 Solar System planets—including Earth's oceans, rotating cloud deck, Rayleigh atmosphere, Moon, and Saturn's Cassini Division rings.
- **Deep Space Exploration**: Instanced tumbling asteroid field, dual-tail comets, distant quasar, and adjustable transit velocity.
- **Space Facts**: Scroll-triggered animated astrophysics cards.
- **Interactive Controls**: Drag to orbit, scroll to zoom, click 3D beacons to inspect, pause/resume animations, reset camera, and enter fullscreen mode.

## Project Structure

```
universe-explorer/
├── index.html
├── style.css
├── script.js
├── assets/
│   ├── images/
│   │   ├── universe-emblem.svg
│   │   └── webgl-fallback.svg
│   ├── textures/
│   │   └── procedural-textures.js
│   └── models/
│       └── celestial-models.js
└── README.md
```

## Running Without Installation (VS Code Live Server)

1. Open the `universe-explorer` folder in **Visual Studio Code**.
2. Install the **Live Server** extension (by Ritwick Dey) if not already installed.
3. Right-click `index.html` and select **"Open with Live Server"** (or click **Go Live** in the bottom-right status bar).
4. Your default browser will open at `http://127.0.0.1:5500/index.html` with full 3D WebGL rendering.

> **Note**: Opening `index.html` via `file://` is blocked by browser ES module CORS policies—always serve over HTTP via Live Server or any static server (`npx serve .`).
