import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import {
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Layers,
  Flame,
  CircleDot,
  Radio,
  Play,
  Pause,
  MapPin,
  Compass,
} from 'lucide-react';
import { Earthquake } from '../../types';

interface EarthquakeGlobeProps {
  events: Earthquake[];
  onSelectEvent: (event: Earthquake) => void;
  selectedEvent: Earthquake | null;
  className?: string;
  autoRotateDefault?: boolean;
}

// Convert geographic coordinates (lat, lon) to Cartesian coordinates on sphere
function latLongToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

// Simplified continent polygons for dark night-satellite Earth texture
const CONTINENT_POLYGONS: [number, number][][] = [
  // North America
  [[-168, 65], [-160, 71], [-130, 70], [-95, 75], [-60, 70], [-60, 48], [-70, 43], [-80, 25], [-90, 15], [-105, 20], [-120, 35], [-125, 48], [-140, 58], [-168, 65]],
  // South America
  [[-80, 10], [-60, 10], [-35, -5], [-38, -15], [-55, -25], [-65, -55], [-75, -50], [-72, -35], [-80, -10], [-80, 10]],
  // Eurasia
  [[-10, 36], [0, 45], [10, 55], [30, 70], [60, 75], [100, 78], [140, 72], [170, 65], [140, 50], [130, 40], [120, 30], [105, 20], [80, 15], [70, 25], [50, 25], [35, 30], [25, 35], [10, 36], [-10, 36]],
  // Africa
  [[-17, 30], [10, 37], [30, 32], [42, 12], [50, 10], [40, -10], [30, -32], [20, -35], [12, -20], [0, 5], [-15, 12], [-17, 30]],
  // Australia
  [[115, -22], [130, -12], [142, -10], [152, -25], [150, -38], [138, -38], [115, -34], [115, -22]],
  // Antarctica
  [[-180, -70], [-120, -72], [-60, -65], [0, -68], [60, -66], [120, -66], [180, -70], [180, -90], [-180, -90]],
  // Greenland
  [[-55, 60], [-20, 70], [-25, 82], [-60, 82], [-55, 60]],
  // Japan
  [[130, 32], [142, 44], [140, 35], [130, 32]],
  // Indonesia & Philippines
  [[95, 5], [110, -8], [125, -8], [120, 2], [95, 5]],
  [[120, 18], [126, 12], [122, 6], [120, 18]],
];

// Procedural Dark Earth texture generator on HTML Canvas
function createEarthCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep black-charcoal ocean background
    ctx.fillStyle = '#090C0B';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle atmospheric ocean gradient
    const oceanGrad = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, 100,
      canvas.width / 2, canvas.height / 2, canvas.width / 2
    );
    oceanGrad.addColorStop(0, '#0E1310');
    oceanGrad.addColorStop(1, '#080A09');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Lat/Lon graticule lines (subtle dark green)
    ctx.strokeStyle = 'rgba(168, 230, 90, 0.05)';
    ctx.lineWidth = 1;

    // Parallels (Latitude lines)
    for (let lat = -80; lat <= 80; lat += 20) {
      const y = ((90 - lat) / 180) * canvas.height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Meridians (Longitude lines)
    for (let lon = -180; lon <= 180; lon += 30) {
      const x = ((lon + 180) / 360) * canvas.width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }

    // Equator highlight (subtle neon-lime accent)
    ctx.strokeStyle = 'rgba(215, 255, 82, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, canvas.height / 2);
    ctx.lineTo(canvas.width, canvas.height / 2);
    ctx.stroke();

    // Prime Meridian highlight
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();

    // Draw dark green continental landmasses
    ctx.fillStyle = '#141A16';
    ctx.strokeStyle = 'rgba(168, 230, 90, 0.22)';
    ctx.lineWidth = 1.5;

    CONTINENT_POLYGONS.forEach((poly) => {
      ctx.beginPath();
      poly.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * canvas.width;
        const y = ((90 - lat) / 180) * canvas.height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Ring of Fire subduction plate line indicator
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    const rofCoords = [
      [-75, -45], [-71, -30], [-75, -15], [-80, 0], [-92, 15],
      [-105, 20], [-120, 35], [-130, 50], [-160, 55], [-175, 52],
      [175, 52], [160, 50], [142, 40], [138, 30], [145, 15],
      [130, 0], [120, -10], [167, -15], [178, -25], [175, -40]
    ];
    rofCoords.forEach(([lon, lat], i) => {
      const x = ((lon + 180) / 360) * canvas.width;
      const y = ((90 - lat) / 180) * canvas.height;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export const EarthquakeGlobe: React.FC<EarthquakeGlobeProps> = ({
  events,
  onSelectEvent,
  selectedEvent,
  className = '',
  autoRotateDefault = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const globeGroupRef = useRef<THREE.Group | null>(null);
  const pointsMeshRef = useRef<THREE.Points | null>(null);
  const ringMeshRef = useRef<THREE.Mesh | null>(null);

  // Globe control states
  const [viewMode, setViewMode] = useState<'markers' | 'density' | 'clusters'>('markers');
  const [autoRotate, setAutoRotate] = useState<boolean>(autoRotateDefault);
  const [hoveredEvent, setHoveredEvent] = useState<Earthquake | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number } | null>(null);

  // Interaction tracking refs
  const isDraggingRef = useRef<boolean>(false);
  const previousMousePositionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rotationVelocityRef = useRef<{ x: number; y: number }>({ x: 0, y: 0.0015 });
  const targetCameraDistanceRef = useRef<number>(250);
  const animationFrameIdRef = useRef<number | null>(null);

  const GLOBE_RADIUS = 95;

  // Initialize Three.js Scene
  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 600;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
    camera.position.set(0, 20, 250);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Globe Group for unified rotation
    const globeGroup = new THREE.Group();
    scene.add(globeGroup);
    globeGroupRef.current = globeGroup;

    // 5. Earth Sphere with Procedural Canvas Texture
    const earthGeometry = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
    const earthTexture = createEarthCanvasTexture();
    const earthMaterial = new THREE.MeshPhongMaterial({
      map: earthTexture,
      bumpScale: 0.05,
      specular: new THREE.Color(0x1a261e),
      shininess: 8,
      reflectivity: 0.2,
    });
    const earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
    globeGroup.add(earthMesh);

    // 6. Atmospheric Glow Outer Sphere
    const atmosphereGeometry = new THREE.SphereGeometry(GLOBE_RADIUS * 1.025, 48, 48);
    const atmosphereMaterial = new THREE.ShaderMaterial({
      uniforms: {
        glowColor: { value: new THREE.Color(0xd7ff52) },
      },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.8);
          gl_FragColor = vec4(glowColor, intensity * 0.45);
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
    globeGroup.add(atmosphereMesh);

    // 7. Background Distant Stars
    const starsGeometry = new THREE.BufferGeometry();
    const starCount = 350;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 1200;
      starPositions[i + 1] = (Math.random() - 0.5) * 1200;
      starPositions[i + 2] = -300 - Math.random() * 500;
    }
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMaterial = new THREE.PointsMaterial({
      color: 0xa8e65a,
      size: 1.2,
      transparent: true,
      opacity: 0.25,
    });
    const starsMesh = new THREE.Points(starsGeometry, starsMaterial);
    scene.add(starsMesh);

    // 8. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.1);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xd7ff52, 0.35);
    dirLight1.position.set(200, 150, 150);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x00c6c8, 0.25);
    dirLight2.position.set(-200, -100, -150);
    scene.add(dirLight2);

    // 9. Resize Observer for fluid responsiveness
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0 && cameraRef.current && rendererRef.current) {
          cameraRef.current.aspect = w / h;
          cameraRef.current.updateProjectionMatrix();
          rendererRef.current.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(containerRef.current);

    // 10. Animation Loop
    let lastTime = performance.now();
    const animate = (time: number) => {
      animationFrameIdRef.current = requestAnimationFrame(animate);

      const delta = (time - lastTime) / 1000;
      lastTime = time;

      // Smooth camera zoom dampening
      if (cameraRef.current) {
        cameraRef.current.position.z += (targetCameraDistanceRef.current - cameraRef.current.position.z) * 0.1;
      }

      // Smooth rotation with inertia
      if (globeGroupRef.current) {
        if (!isDraggingRef.current && autoRotate) {
          globeGroupRef.current.rotation.y += 0.0022;
        } else if (!isDraggingRef.current) {
          globeGroupRef.current.rotation.y += rotationVelocityRef.current.y;
          globeGroupRef.current.rotation.x += rotationVelocityRef.current.x;
          // Friction decay
          rotationVelocityRef.current.x *= 0.92;
          rotationVelocityRef.current.y *= 0.92;
        }
      }

      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    animate(performance.now());

    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      resizeObserver.disconnect();
      if (rendererRef.current && containerRef.current) {
        containerRef.current.removeChild(rendererRef.current.domElement);
        rendererRef.current.dispose();
      }
      earthGeometry.dispose();
      earthTexture.dispose();
      earthMaterial.dispose();
      atmosphereGeometry.dispose();
      atmosphereMaterial.dispose();
      starsGeometry.dispose();
      starsMaterial.dispose();
    };
  }, [autoRotateDefault]);

  // Update Points Geometry when events or viewMode changes
  useEffect(() => {
    const globeGroup = globeGroupRef.current;
    if (!globeGroup) return;

    // Remove existing points
    if (pointsMeshRef.current) {
      globeGroup.remove(pointsMeshRef.current);
      pointsMeshRef.current.geometry.dispose();
      (pointsMeshRef.current.material as THREE.Material).dispose();
      pointsMeshRef.current = null;
    }

    if (events.length === 0) return;

    const count = events.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    const colorLime = new THREE.Color(0xd7ff52);   // Ordinary M < 5.5
    const colorAmber = new THREE.Color(0xfbbf24);  // Stronger M 5.5 - 6.9
    const colorRed = new THREE.Color(0xef4444);    // Megathrust M >= 7.0

    events.forEach((ev, i) => {
      // Altitude offset based on depth or small pop off surface
      const altitude = GLOBE_RADIUS + 0.8 + (viewMode === 'clusters' ? 1.5 : 0);
      const pos = latLongToVector3(ev.latitude, ev.longitude, altitude);

      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;

      // Color selection
      let c = colorLime;
      if (ev.magnitude >= 7.0) c = colorRed;
      else if (ev.magnitude >= 5.5) c = colorAmber;

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      // Size calculation
      if (viewMode === 'density') {
        sizes[i] = 7.5;
      } else if (viewMode === 'clusters') {
        sizes[i] = Math.max(5, (ev.magnitude - 3.8) * 3.2);
      } else {
        sizes[i] = Math.max(3.5, (ev.magnitude - 4.0) * 2.8);
      }
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // Custom circular glowing sprite texture
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sCtx = spriteCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.35, 'rgba(215, 255, 82, 0.9)');
      grad.addColorStop(0.7, 'rgba(168, 230, 90, 0.4)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 64, 64);
    }
    const pointTexture = new THREE.CanvasTexture(spriteCanvas);

    const material = new THREE.PointsMaterial({
      size: viewMode === 'density' ? 8 : 5,
      vertexColors: true,
      map: pointTexture,
      transparent: true,
      opacity: viewMode === 'density' ? 0.75 : 0.92,
      blending: viewMode === 'density' ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });

    const pointsMesh = new THREE.Points(geometry, material);
    globeGroup.add(pointsMesh);
    pointsMeshRef.current = pointsMesh;
  }, [events, viewMode]);

  // Highlight selected event with animated pulsing ring
  useEffect(() => {
    const globeGroup = globeGroupRef.current;
    if (!globeGroup) return;

    // Remove existing ring
    if (ringMeshRef.current) {
      globeGroup.remove(ringMeshRef.current);
      ringMeshRef.current.geometry.dispose();
      (ringMeshRef.current.material as THREE.Material).dispose();
      ringMeshRef.current = null;
    }

    if (!selectedEvent) return;

    // Create marker ring at selected event position
    const pos = latLongToVector3(selectedEvent.latitude, selectedEvent.longitude, GLOBE_RADIUS + 1.2);
    const ringGeo = new THREE.RingGeometry(1.8, 3.2, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.copy(pos);
    ringMesh.lookAt(new THREE.Vector3(0, 0, 0));
    globeGroup.add(ringMesh);
    ringMeshRef.current = ringMesh;

    // Rotate globe smoothly to face selected event
    const phi = (90 - selectedEvent.latitude) * (Math.PI / 180);
    const theta = (selectedEvent.longitude + 180) * (Math.PI / 180);

    const targetRotY = -theta + Math.PI / 2;
    const targetRotX = phi - Math.PI / 2;

    globeGroup.rotation.y = targetRotY;
    globeGroup.rotation.x = THREE.MathUtils.clamp(targetRotX, -0.6, 0.6);
  }, [selectedEvent]);

  // Pointer interaction: Drag to rotate & Mouse wheel to zoom
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    setAutoRotate(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDraggingRef.current && globeGroupRef.current) {
      const deltaX = e.clientX - previousMousePositionRef.current.x;
      const deltaY = e.clientY - previousMousePositionRef.current.y;

      globeGroupRef.current.rotation.y += deltaX * 0.006;
      globeGroupRef.current.rotation.x += deltaY * 0.006;

      // Clamp vertical tilt so globe doesn't invert
      globeGroupRef.current.rotation.x = THREE.MathUtils.clamp(
        globeGroupRef.current.rotation.x,
        -Math.PI / 3,
        Math.PI / 3
      );

      rotationVelocityRef.current = {
        x: deltaY * 0.002,
        y: deltaX * 0.002,
      };

      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    }

    // Raycasting for hover tooltip
    if (!containerRef.current || !cameraRef.current || events.length === 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const mouseY = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: 4.5 };
    raycaster.setFromCamera(new THREE.Vector2(mouseX, mouseY), cameraRef.current);

    if (pointsMeshRef.current) {
      const intersects = raycaster.intersectObject(pointsMeshRef.current);
      if (intersects.length > 0 && intersects[0].index !== undefined) {
        const evIndex = intersects[0].index;
        if (events[evIndex]) {
          setHoveredEvent(events[evIndex]);
          setHoverPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
          if (containerRef.current) containerRef.current.style.cursor = 'pointer';
          return;
        }
      }
    }

    setHoveredEvent(null);
    setHoverPosition(null);
    if (containerRef.current) containerRef.current.style.cursor = isDraggingRef.current ? 'grabbing' : 'grab';
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    targetCameraDistanceRef.current = THREE.MathUtils.clamp(
      targetCameraDistanceRef.current + e.deltaY * 0.18,
      130,
      450
    );
  };

  const handleClick = (e: React.MouseEvent) => {
    if (hoveredEvent) {
      onSelectEvent(hoveredEvent);
    }
  };

  const handleReset = () => {
    if (globeGroupRef.current) {
      globeGroupRef.current.rotation.set(0, 0, 0);
    }
    targetCameraDistanceRef.current = 250;
    setAutoRotate(true);
  };

  const handleZoom = (direction: 'in' | 'out') => {
    const delta = direction === 'in' ? -35 : 35;
    targetCameraDistanceRef.current = THREE.MathUtils.clamp(
      targetCameraDistanceRef.current + delta,
      130,
      450
    );
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
      onClick={handleClick}
      className={`relative w-full h-full min-h-[480px] select-none overflow-hidden rounded-xl bg-[#090C0B] cursor-grab ${className}`}
    >
      {/* Top Left: 3D Visualization Controls & Mode Selector */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        <div className="glass-panel p-1 rounded-lg flex items-center space-x-1 text-xs font-mono">
          <button
            type="button"
            onClick={() => setViewMode('markers')}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center space-x-1.5 cursor-pointer ${
              viewMode === 'markers'
                ? 'bg-tremor-lime text-slate-950 font-bold shadow-md shadow-tremor-lime/20'
                : 'text-tremor-subtle hover:text-white'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" />
            <span>Markers</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('density')}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center space-x-1.5 cursor-pointer ${
              viewMode === 'density'
                ? 'bg-tremor-lime text-slate-950 font-bold shadow-md shadow-tremor-lime/20'
                : 'text-tremor-subtle hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Heatmap</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('clusters')}
            className={`px-2.5 py-1 rounded-md transition-all flex items-center space-x-1.5 cursor-pointer ${
              viewMode === 'clusters'
                ? 'bg-tremor-lime text-slate-950 font-bold shadow-md shadow-tremor-lime/20'
                : 'text-tremor-subtle hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Clusters</span>
          </button>
        </div>

        {/* Auto-rotation toggle */}
        <button
          type="button"
          onClick={() => setAutoRotate(!autoRotate)}
          className={`glass-panel p-1.5 rounded-lg text-xs font-mono transition-all flex items-center space-x-1.5 cursor-pointer ${
            autoRotate
              ? 'text-tremor-lime border-tremor-lime/40'
              : 'text-tremor-subtle hover:text-white'
          }`}
          title={autoRotate ? 'Pause Globe Rotation' : 'Resume Auto Rotation'}
        >
          {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{autoRotate ? 'Rotating' : 'Static'}</span>
        </button>
      </div>

      {/* Top Right: Zoom and Reset Controls */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-center space-y-1.5">
        <button
          type="button"
          onClick={() => handleZoom('in')}
          className="glass-panel p-2 rounded-lg text-tremor-subtle hover:text-tremor-lime hover:border-tremor-lime/40 transition-colors cursor-pointer"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom('out')}
          className="glass-panel p-2 rounded-lg text-tremor-subtle hover:text-tremor-lime hover:border-tremor-lime/40 transition-colors cursor-pointer"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="glass-panel p-2 rounded-lg text-tremor-subtle hover:text-tremor-lime hover:border-tremor-lime/40 transition-colors cursor-pointer"
          title="Reset Globe Orientation"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Left Legend: Magnitude Sizing & Colors */}
      <div className="absolute bottom-4 left-4 z-20 glass-panel p-3 rounded-xl border border-tremor-border text-[11px] font-mono space-y-2 pointer-events-auto max-w-[200px]">
        <div className="text-white font-bold flex items-center space-x-1.5">
          <Compass className="w-3.5 h-3.5 text-tremor-lime" />
          <span>3D SEISMIC SPHERE</span>
        </div>
        <div className="space-y-1 text-tremor-subtle">
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-tremor-lime shadow-[0_0_8px_#D7FF52]" />
            <span>M 4.5 – 5.4 (Minor)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_8px_#FBBF24]" />
            <span>M 5.5 – 6.9 (Strong)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_#EF4444]" />
            <span>M &ge; 7.0 (Megathrust)</span>
          </div>
        </div>
      </div>

      {/* Bottom Right: Active Rendered Event Count */}
      <div className="absolute bottom-4 right-4 z-20 glass-panel px-3 py-1.5 rounded-lg border border-tremor-border text-xs font-mono text-tremor-subtle">
        <span>Rendered: </span>
        <span className="text-tremor-lime font-bold">{events.length.toLocaleString()}</span>
        <span> 3D events</span>
      </div>

      {/* Hover Tooltip Card */}
      {hoveredEvent && hoverPosition && (
        <div
          className="absolute z-30 pointer-events-none transform -translate-x-1/2 -translate-y-full mb-3"
          style={{ left: hoverPosition.x, top: hoverPosition.y }}
        >
          <div className="glass-panel p-3 rounded-xl border border-tremor-lime/40 shadow-2xl min-w-[220px] bg-[#101412]/95 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-white/10">
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                  hoveredEvent.magnitude >= 7.0
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : hoveredEvent.magnitude >= 5.5
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-tremor-lime/20 text-tremor-lime border border-tremor-lime/40'
                }`}
              >
                M {hoveredEvent.magnitude.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-tremor-subtle uppercase">
                {hoveredEvent.source_label}
              </span>
            </div>
            <div className="text-xs font-semibold text-white truncate mb-1">
              {hoveredEvent.region || 'Epicenter'}
            </div>
            <div className="space-y-0.5 text-[11px] font-mono text-tremor-subtle">
              <div className="flex justify-between">
                <span>Depth:</span>
                <span className="text-white font-medium">{hoveredEvent.depth.toFixed(1)} km</span>
              </div>
              <div className="flex justify-between">
                <span>Coords:</span>
                <span className="text-white">
                  {hoveredEvent.latitude.toFixed(1)}°, {hoveredEvent.longitude.toFixed(1)}°
                </span>
              </div>
              <div className="flex justify-between">
                <span>Time:</span>
                <span className="text-white">{hoveredEvent.time ? hoveredEvent.time.slice(0, 10) : 'N/A'}</span>
              </div>
            </div>
            <div className="mt-1.5 pt-1 border-t border-white/10 text-[10px] font-mono text-tremor-lime text-right">
              Click to inspect event details →
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
