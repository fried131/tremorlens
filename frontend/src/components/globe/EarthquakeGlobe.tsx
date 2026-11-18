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
  Grid,
  Shield,
  Activity,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Earthquake } from '../../types';

interface EarthquakeGlobeProps {
  events: Earthquake[];
  onSelectEvent: (event: Earthquake) => void;
  selectedEvent: Earthquake | null;
  className?: string;
  autoRotateDefault?: boolean;
  visibleCount?: number;
  densityLimit?: number;
  onDensityChange?: (limit: number) => void;
}

// Cached point texture singleton to eliminate per-update texture creation & GPU stalls
let sharedPointTexture: THREE.CanvasTexture | null = null;
function getSharedPointTexture(): THREE.CanvasTexture {
  if (!sharedPointTexture) {
    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 64;
    spriteCanvas.height = 64;
    const sCtx = spriteCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.3, 'rgba(215, 255, 82, 0.95)');
      grad.addColorStop(0.65, 'rgba(168, 230, 90, 0.45)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 64, 64);
    }
    sharedPointTexture = new THREE.CanvasTexture(spriteCanvas);
  }
  return sharedPointTexture;
}

// Convert geographic coordinates (lat, lon) to exact Cartesian coordinates on sphere
// Mathematically aligned with Three.js SphereGeometry equirectangular UV mapping:
// u = (lon + 180) / 360  ->  phi = (lon + 180) * (PI / 180)
// v = (90 - lat) / 180   ->  theta = (90 - lat) * (PI / 180)
export function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (lon + 180) * (Math.PI / 180);
  const theta = (90 - lat) * (Math.PI / 180);
  const x = -radius * Math.cos(phi) * Math.sin(theta);
  const y = radius * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

export const EarthquakeGlobe: React.FC<EarthquakeGlobeProps> = ({
  events,
  onSelectEvent,
  selectedEvent,
  className = '',
  autoRotateDefault = false,
  visibleCount,
  densityLimit,
  onDensityChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const globeGroupRef = useRef<THREE.Group | null>(null);
  const pointsMeshRef = useRef<THREE.Points | null>(null);
  const raycasterRef = useRef<THREE.Raycaster>(new THREE.Raycaster());
  const raycastRafRef = useRef<number | null>(null);
  const selectedRingRef = useRef<THREE.Group | null>(null);
  const platesLinesRef = useRef<THREE.LineSegments | null>(null);
  const coastlinesRef = useRef<THREE.LineSegments | null>(null);
  const graticuleRef = useRef<THREE.LineSegments | null>(null);

  // Globe control states
  const [viewMode, setViewMode] = useState<'markers' | 'density' | 'clusters'>('markers');
  const [autoRotate, setAutoRotate] = useState<boolean>(autoRotateDefault);
  const [showPlates, setShowPlates] = useState<boolean>(true);
  const [showCoastlines, setShowCoastlines] = useState<boolean>(true);
  const [showGraticule, setShowGraticule] = useState<boolean>(false);
  const [hoveredEvent, setHoveredEvent] = useState<Earthquake | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number } | null>(null);
  const [isLegendOpen, setIsLegendOpen] = useState<boolean>(true);

  // Interaction tracking refs
  const isDraggingRef = useRef<boolean>(false);
  const dragStartPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDraggedRef = useRef<boolean>(false);
  const previousMousePositionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rotationVelocityRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const targetCameraDistanceRef = useRef<number>(240);
  const animationFrameIdRef = useRef<number | null>(null);

  // Mobile Touch tracking refs
  const touchStartPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchPinchStartDistRef = useRef<number | null>(null);
  const touchPinchStartCamDistRef = useRef<number>(240);
  const touchStartTimeRef = useRef<number>(0);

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
    camera.position.set(0, 15, 240);
    cameraRef.current = camera;

    // 3. High-Performance WebGL Renderer
    const isMobileInit = typeof window !== 'undefined' && window.innerWidth < 768;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobileInit,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileInit ? 1.5 : 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Globe Parent Group for unified rotation & tilt
    const globeGroup = new THREE.Group();
    // Start with slight tilt to show Northern & Southern seismicity
    globeGroup.rotation.x = 0.22;
    globeGroup.rotation.y = -1.2;
    scene.add(globeGroup);
    globeGroupRef.current = globeGroup;

    // 5. Earth Sphere Geometry with High Subdivision (128x128 for smooth curvature)
    const earthGeometry = new THREE.SphereGeometry(GLOBE_RADIUS, 128, 128);

    // Texture Loader for real NASA satellite textures
    const textureLoader = new THREE.TextureLoader();

    const nightTexture = textureLoader.load(
      '/textures/earth-night.jpg',
      () => {
        if (rendererRef.current && sceneRef.current && cameraRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
      }
    );
    nightTexture.colorSpace = THREE.SRGBColorSpace;

    const bumpTexture = textureLoader.load('/textures/earth-topology.png');

    const earthMaterial = new THREE.MeshStandardMaterial({
      map: nightTexture,
      bumpMap: bumpTexture,
      bumpScale: 1.4,
      roughness: 0.75,
      metalness: 0.15,
      color: 0xffffff,
    });
    const earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
    globeGroup.add(earthMesh);

    // 6. Atmospheric Outer Glow Shader Sphere
    const atmosphereGeometry = new THREE.SphereGeometry(GLOBE_RADIUS * 1.028, 64, 64);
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
          float intensity = pow(0.68 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.6);
          gl_FragColor = vec4(glowColor, intensity * 0.38);
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
    globeGroup.add(atmosphereMesh);

    // 7. Subtle Lat/Lon Graticule Sphere (Equator, Tropics, Meridians)
    const graticuleLines: number[] = [];
    // Parallels (every 30 degrees)
    for (let lat = -60; lat <= 60; lat += 30) {
      for (let lon = -180; lon < 180; lon += 5) {
        const p1 = latLonToVector3(lat, lon, GLOBE_RADIUS + 0.15);
        const p2 = latLonToVector3(lat, lon + 5, GLOBE_RADIUS + 0.15);
        graticuleLines.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    }
    // Meridians (every 45 degrees)
    for (let lon = -180; lon < 180; lon += 45) {
      for (let lat = -80; lat < 80; lat += 5) {
        const p1 = latLonToVector3(lat, lon, GLOBE_RADIUS + 0.15);
        const p2 = latLonToVector3(lat + 5, lon, GLOBE_RADIUS + 0.15);
        graticuleLines.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    }
    const graticuleGeo = new THREE.BufferGeometry();
    graticuleGeo.setAttribute('position', new THREE.Float32BufferAttribute(graticuleLines, 3));
    const graticuleMat = new THREE.LineBasicMaterial({
      color: 0x4a6350,
      transparent: true,
      opacity: 0.22,
    });
    const graticuleMesh = new THREE.LineSegments(graticuleGeo, graticuleMat);
    graticuleMesh.visible = false;
    globeGroup.add(graticuleMesh);
    graticuleRef.current = graticuleMesh;

    // 8. Load Real Coastlines Vector Dataset
    fetch('/data/coastlines.json')
      .then((res) => res.json())
      .then((geojson) => {
        const lineCoords: number[] = [];
        const features = geojson.features || [];

        features.forEach((feat: any) => {
          const geom = feat.geometry;
          if (!geom) return;

          const addLine = (coords: number[][]) => {
            for (let i = 0; i < coords.length - 1; i++) {
              const [lon1, lat1] = coords[i];
              const [lon2, lat2] = coords[i + 1];
              // Avoid wrap-around line crossing the anti-meridian
              if (Math.abs(lon1 - lon2) > 180) continue;
              const p1 = latLonToVector3(lat1, lon1, GLOBE_RADIUS + 0.25);
              const p2 = latLonToVector3(lat2, lon2, GLOBE_RADIUS + 0.25);
              lineCoords.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
            }
          };

          if (geom.type === 'LineString') {
            addLine(geom.coordinates);
          } else if (geom.type === 'MultiLineString') {
            geom.coordinates.forEach((line: number[][]) => addLine(line));
          }
        });

        if (lineCoords.length > 0 && globeGroupRef.current) {
          const coastlineGeo = new THREE.BufferGeometry();
          coastlineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineCoords, 3));
          const coastlineMat = new THREE.LineBasicMaterial({
            color: 0x82a88e,
            transparent: true,
            opacity: 0.35,
          });
          const coastlinesMesh = new THREE.LineSegments(coastlineGeo, coastlineMat);
          globeGroupRef.current.add(coastlinesMesh);
          coastlinesRef.current = coastlinesMesh;
        }
      })
      .catch((err) => console.warn('Coastlines load notice:', err));

    // 9. Load Real Tectonic Plates Boundary Dataset (PB2002)
    fetch('/data/plates.json')
      .then((res) => res.json())
      .then((geojson) => {
        const plateCoords: number[] = [];
        const features = geojson.features || [];

        features.forEach((feat: any) => {
          const geom = feat.geometry;
          if (!geom) return;

          const addPlateLine = (coords: number[][]) => {
            for (let i = 0; i < coords.length - 1; i++) {
              const [lon1, lat1] = coords[i];
              const [lon2, lat2] = coords[i + 1];
              if (Math.abs(lon1 - lon2) > 180) continue;
              const p1 = latLonToVector3(lat1, lon1, GLOBE_RADIUS + 0.45);
              const p2 = latLonToVector3(lat2, lon2, GLOBE_RADIUS + 0.45);
              plateCoords.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
            }
          };

          if (geom.type === 'LineString') {
            addPlateLine(geom.coordinates);
          } else if (geom.type === 'MultiLineString') {
            geom.coordinates.forEach((line: number[][]) => addPlateLine(line));
          }
        });

        if (plateCoords.length > 0 && globeGroupRef.current) {
          const plateGeo = new THREE.BufferGeometry();
          plateGeo.setAttribute('position', new THREE.Float32BufferAttribute(plateCoords, 3));
          const plateMat = new THREE.LineBasicMaterial({
            color: 0xd7ff52,
            transparent: true,
            opacity: 0.42,
          });
          const plateMesh = new THREE.LineSegments(plateGeo, plateMat);
          globeGroupRef.current.add(plateMesh);
          platesLinesRef.current = plateMesh;
        }
      })
      .catch((err) => console.warn('Plates load notice:', err));

    // 10. Background Deep Space Starfield
    const starsGeometry = new THREE.BufferGeometry();
    const starCount = 450;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i += 3) {
      starPositions[i] = (Math.random() - 0.5) * 1400;
      starPositions[i + 1] = (Math.random() - 0.5) * 1400;
      starPositions[i + 2] = -250 - Math.random() * 600;
    }
    starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMaterial = new THREE.PointsMaterial({
      color: 0xa8e65a,
      size: 1.1,
      transparent: true,
      opacity: 0.35,
    });
    const starsMesh = new THREE.Points(starsGeometry, starsMaterial);
    scene.add(starsMesh);

    // 11. Multi-Directional Lighting for High-Def Dimensional Relief
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.25);
    scene.add(ambientLight);

    // Key Light
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(200, 150, 180);
    scene.add(keyLight);

    // Rim Lime Fill
    const fillLight = new THREE.DirectionalLight(0xd7ff52, 0.45);
    fillLight.position.set(-180, -100, -160);
    scene.add(fillLight);

    // 12. Fluid Resize Observer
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

    // 13. High-Framerate Render & Physics Inertia Loop
    let lastTime = performance.now();
    const animate = (time: number) => {
      animationFrameIdRef.current = requestAnimationFrame(animate);

      // Smooth camera zoom dampening
      if (cameraRef.current) {
        cameraRef.current.position.z += (targetCameraDistanceRef.current - cameraRef.current.position.z) * 0.12;
      }

      // Smooth rotation with inertia
      if (globeGroupRef.current) {
        if (!isDraggingRef.current && autoRotate) {
          globeGroupRef.current.rotation.y += 0.0018;
        } else if (!isDraggingRef.current) {
          globeGroupRef.current.rotation.y += rotationVelocityRef.current.y;
          globeGroupRef.current.rotation.x += rotationVelocityRef.current.x;
          // Inertia decay
          rotationVelocityRef.current.x *= 0.93;
          rotationVelocityRef.current.y *= 0.93;
        }
      }

      // Pulse selected event ring if active
      if (selectedRingRef.current) {
        const scale = 1.0 + 0.15 * Math.sin(time * 0.005);
        selectedRingRef.current.scale.set(scale, scale, scale);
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
      nightTexture.dispose();
      bumpTexture.dispose();
      earthMaterial.dispose();
      atmosphereGeometry.dispose();
      atmosphereMaterial.dispose();
      starsGeometry.dispose();
      starsMaterial.dispose();
      graticuleGeo.dispose();
      graticuleMat.dispose();
    };
  }, [autoRotateDefault]);

  // Toggle Plate Boundaries Visibility
  useEffect(() => {
    if (platesLinesRef.current) {
      platesLinesRef.current.visible = showPlates;
    }
  }, [showPlates]);

  // Toggle Coastlines Visibility
  useEffect(() => {
    if (coastlinesRef.current) {
      coastlinesRef.current.visible = showCoastlines;
    }
  }, [showCoastlines]);

  // Toggle Graticule Visibility
  useEffect(() => {
    if (graticuleRef.current) {
      graticuleRef.current.visible = showGraticule;
    }
  }, [showGraticule]);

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

    const colorLime = new THREE.Color(0xd7ff52);   // M < 5.5
    const colorAmber = new THREE.Color(0xfbbf24);  // M 5.5 - 6.9
    const colorRed = new THREE.Color(0xef4444);    // M >= 7.0

    events.forEach((ev, i) => {
      // Hypocenter depth displacement:
      // Shallow quakes sit slightly above surface; deep quakes stay close to crust
      const depthOffset = Math.max(0.6, 1.2 - Math.min(ev.depth, 600) / 1000);
      const altitude = GLOBE_RADIUS + depthOffset;
      const pos = latLonToVector3(ev.latitude, ev.longitude, altitude);

      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;

      // Color selection based on Richter magnitude
      let c = colorLime;
      if (ev.magnitude >= 7.0) c = colorRed;
      else if (ev.magnitude >= 5.5) c = colorAmber;

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      // Size calculation
      if (viewMode === 'density') {
        sizes[i] = 12.0;
      } else if (viewMode === 'clusters') {
        sizes[i] = Math.max(7.0, (ev.magnitude - 3.8) * 4.2);
      } else {
        sizes[i] = Math.max(4.5, (ev.magnitude - 4.0) * 3.6);
      }
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    if (typeof visibleCount === 'number' && visibleCount >= 0) {
      geometry.setDrawRange(0, visibleCount);
    }

    // Use cached high-definition circular radial gradient sprite
    const pointTexture = getSharedPointTexture();

    const material = new THREE.PointsMaterial({
      size: viewMode === 'density' ? 10 : 6,
      vertexColors: true,
      map: pointTexture,
      transparent: true,
      opacity: viewMode === 'density' ? 0.72 : 0.95,
      blending: viewMode === 'density' ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });

    const pointsMesh = new THREE.Points(geometry, material);
    globeGroup.add(pointsMesh);
    pointsMeshRef.current = pointsMesh;
  }, [events, viewMode]);

  // High-performance dynamic draw range update for instant zero-allocation replay
  useEffect(() => {
    if (pointsMeshRef.current && pointsMeshRef.current.geometry) {
      if (typeof visibleCount === 'number' && visibleCount >= 0) {
        pointsMeshRef.current.geometry.setDrawRange(0, visibleCount);
      } else {
        pointsMeshRef.current.geometry.setDrawRange(0, Infinity);
      }
    }
  }, [visibleCount]);

  // Selected Event Visual Marker
  useEffect(() => {
    const globeGroup = globeGroupRef.current;
    if (!globeGroup) return;

    if (selectedRingRef.current) {
      globeGroup.remove(selectedRingRef.current);
      selectedRingRef.current.traverse((child) => {
        if ((child as any).geometry) (child as any).geometry.dispose();
        if ((child as any).material) (child as any).material.dispose();
      });
      selectedRingRef.current = null;
    }

    if (!selectedEvent) return;

    const ringGroup = new THREE.Group();
    const pos = latLonToVector3(selectedEvent.latitude, selectedEvent.longitude, GLOBE_RADIUS + 1.2);
    ringGroup.position.copy(pos);
    ringGroup.lookAt(new THREE.Vector3(0, 0, 0));

    // Outer Target Reticle Ring
    const ringGeo = new THREE.RingGeometry(2.0, 3.4, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringGroup.add(ringMesh);

    // Inner Dot
    const dotGeo = new THREE.CircleGeometry(1.2, 24);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xd7ff52,
      side: THREE.DoubleSide,
    });
    const dotMesh = new THREE.Mesh(dotGeo, dotMat);
    ringGroup.add(dotMesh);

    globeGroup.add(ringGroup);
    selectedRingRef.current = ringGroup;

    // Smoothly orient globe to center the selected event
    const phi = (selectedEvent.longitude + 180) * (Math.PI / 180);
    const theta = (90 - selectedEvent.latitude) * (Math.PI / 180);

    const targetRotY = -phi + Math.PI / 2;
    const targetRotX = theta - Math.PI / 2;

    globeGroup.rotation.y = targetRotY;
    globeGroup.rotation.x = THREE.MathUtils.clamp(targetRotX, -0.65, 0.65);
  }, [selectedEvent]);

  // Pointer Interaction Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    hasDraggedRef.current = false;
    dragStartPosRef.current = { x: e.clientX, y: e.clientY };
    previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    setAutoRotate(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDraggingRef.current && globeGroupRef.current) {
      const deltaX = e.clientX - previousMousePositionRef.current.x;
      const deltaY = e.clientY - previousMousePositionRef.current.y;

      const totalDist = Math.hypot(
        e.clientX - dragStartPosRef.current.x,
        e.clientY - dragStartPosRef.current.y
      );
      if (totalDist > 4) {
        hasDraggedRef.current = true;
        setHoveredEvent(null);
        setHoverPosition(null);
      }

      globeGroupRef.current.rotation.y += deltaX * 0.0055;
      globeGroupRef.current.rotation.x += deltaY * 0.0055;

      // Clamp vertical tilt
      globeGroupRef.current.rotation.x = THREE.MathUtils.clamp(
        globeGroupRef.current.rotation.x,
        -Math.PI / 2.8,
        Math.PI / 2.8
      );

      rotationVelocityRef.current = {
        x: deltaY * 0.0018,
        y: deltaX * 0.0018,
      };

      previousMousePositionRef.current = { x: e.clientX, y: e.clientY };
    }

    // Suppress raycast hover while actively dragging the globe to prevent accidental point selection
    if (isDraggingRef.current || hasDraggedRef.current) {
      if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
      return;
    }

    // High-performance RAF-throttled raycast detection for hover tooltip
    if (!containerRef.current || !cameraRef.current || events.length === 0) return;
    if (raycastRafRef.current !== null) return;

    const clientX = e.clientX;
    const clientY = e.clientY;

    raycastRafRef.current = requestAnimationFrame(() => {
      raycastRafRef.current = null;
      if (isDraggingRef.current || hasDraggedRef.current || !containerRef.current || !cameraRef.current || events.length === 0) return;
      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = ((clientX - rect.left) / rect.width) * 2 - 1;
      const mouseY = -((clientY - rect.top) / rect.height) * 2 + 1;

      const raycaster = raycasterRef.current;
      raycaster.params.Points = { threshold: 5.5 };
      raycaster.setFromCamera(new THREE.Vector2(mouseX, mouseY), cameraRef.current);

      if (pointsMeshRef.current) {
        const intersects = raycaster.intersectObject(pointsMeshRef.current);
        if (intersects.length > 0 && intersects[0].index !== undefined) {
          const evIndex = intersects[0].index;
          if (typeof visibleCount === 'number' && evIndex >= visibleCount) {
            // Beyond current historical replay horizon
          } else if (events[evIndex]) {
            setHoveredEvent(events[evIndex]);
            setHoverPosition({ x: clientX - rect.left, y: clientY - rect.top });
            if (containerRef.current) containerRef.current.style.cursor = 'pointer';
            return;
          }
        }
      }

      setHoveredEvent(null);
      setHoverPosition(null);
      if (containerRef.current) containerRef.current.style.cursor = isDraggingRef.current ? 'grabbing' : 'grab';
    });
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
    if (containerRef.current) containerRef.current.style.cursor = 'grab';
    setTimeout(() => {
      hasDraggedRef.current = false;
    }, 120);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    targetCameraDistanceRef.current = THREE.MathUtils.clamp(
      targetCameraDistanceRef.current + e.deltaY * 0.18,
      135,
      440
    );
  };

  const handleClick = (e: React.MouseEvent) => {
    // If the user was dragging/rotating the globe, suppress opening event detail drawer
    if (hasDraggedRef.current) {
      return;
    }
    if (hoveredEvent) {
      onSelectEvent(hoveredEvent);
    }
  };

  const handleReset = () => {
    if (globeGroupRef.current) {
      globeGroupRef.current.rotation.set(0.22, -1.2, 0);
    }
    targetCameraDistanceRef.current = 240;
    setAutoRotate(false);
  };

  const handleZoom = (direction: 'in' | 'out') => {
    const delta = direction === 'in' ? -35 : 35;
    targetCameraDistanceRef.current = THREE.MathUtils.clamp(
      targetCameraDistanceRef.current + delta,
      135,
      440
    );
  };

  // Mobile Touch Handlers for Smooth Mobile Globe Navigation & Pinch Zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      isDraggingRef.current = true;
      hasDraggedRef.current = false;
      touchStartTimeRef.current = performance.now();
      dragStartPosRef.current = { x: touch.clientX, y: touch.clientY };
      touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };
      previousMousePositionRef.current = { x: touch.clientX, y: touch.clientY };
      setAutoRotate(false);
      setHoveredEvent(null);
      setHoverPosition(null);
    } else if (e.touches.length === 2) {
      isDraggingRef.current = false;
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      touchPinchStartDistRef.current = dist;
      touchPinchStartCamDistRef.current = targetCameraDistanceRef.current;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && isDraggingRef.current && globeGroupRef.current) {
      const touch = e.touches[0];
      const deltaX = touch.clientX - previousMousePositionRef.current.x;
      const deltaY = touch.clientY - previousMousePositionRef.current.y;

      const totalDist = Math.hypot(
        touch.clientX - dragStartPosRef.current.x,
        touch.clientY - dragStartPosRef.current.y
      );
      if (totalDist > 6) {
        hasDraggedRef.current = true;
      }

      globeGroupRef.current.rotation.y += deltaX * 0.007;
      globeGroupRef.current.rotation.x += deltaY * 0.007;

      globeGroupRef.current.rotation.x = THREE.MathUtils.clamp(
        globeGroupRef.current.rotation.x,
        -Math.PI / 2.8,
        Math.PI / 2.8
      );

      rotationVelocityRef.current = {
        x: deltaY * 0.0022,
        y: deltaX * 0.0022,
      };

      previousMousePositionRef.current = { x: touch.clientX, y: touch.clientY };
    } else if (e.touches.length === 2 && touchPinchStartDistRef.current !== null) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const currentDist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
      if (currentDist > 0) {
        const factor = touchPinchStartDistRef.current / currentDist;
        targetCameraDistanceRef.current = THREE.MathUtils.clamp(
          touchPinchStartCamDistRef.current * factor,
          135,
          440
        );
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length === 0) {
      isDraggingRef.current = false;
      touchPinchStartDistRef.current = null;

      const elapsed = performance.now() - touchStartTimeRef.current;
      if (!hasDraggedRef.current && elapsed < 350 && containerRef.current && cameraRef.current && pointsMeshRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const mouseX = ((touchStartPosRef.current.x - rect.left) / rect.width) * 2 - 1;
        const mouseY = -((touchStartPosRef.current.y - rect.top) / rect.height) * 2 + 1;

        const raycaster = raycasterRef.current;
        raycaster.params.Points = { threshold: 8.0 };
        raycaster.setFromCamera(new THREE.Vector2(mouseX, mouseY), cameraRef.current);

        const intersects = raycaster.intersectObject(pointsMeshRef.current);
        if (intersects.length > 0 && intersects[0].index !== undefined) {
          const evIndex = intersects[0].index;
          if (events[evIndex]) {
            onSelectEvent(events[evIndex]);
          }
        }
      }

      setTimeout(() => {
        hasDraggedRef.current = false;
      }, 150);
    } else if (e.touches.length === 1) {
      touchPinchStartDistRef.current = null;
      isDraggingRef.current = true;
      const touch = e.touches[0];
      previousMousePositionRef.current = { x: touch.clientX, y: touch.clientY };
      dragStartPosRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onWheel={handleWheel}
      onClick={handleClick}
      style={{ touchAction: 'none' }}
      className={`relative w-full h-full min-h-[340px] sm:min-h-[480px] select-none overflow-hidden rounded-2xl bg-[#090C0B] cursor-grab ${className}`}
    >
      {/* Top Left: 3D Visualization Controls & Mode Selector */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
        {/* View Mode Toggle: Markers, Heatmap, Clusters */}
        <div className="glass-panel p-1 rounded-xl flex items-center space-x-1 text-xs font-mono border border-[#232F26]">
          <button
            type="button"
            onClick={() => setViewMode('markers')}
            className={`px-3 py-1 rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer ${
              viewMode === 'markers'
                ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_12px_rgba(215,255,82,0.3)]'
                : 'text-[#A1AAA1] hover:text-white'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" />
            <span>Markers</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('density')}
            className={`px-3 py-1 rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer ${
              viewMode === 'density'
                ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_12px_rgba(215,255,82,0.3)]'
                : 'text-[#A1AAA1] hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Heatmap</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('clusters')}
            className={`px-3 py-1 rounded-lg transition-all flex items-center space-x-1.5 cursor-pointer ${
              viewMode === 'clusters'
                ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_12px_rgba(215,255,82,0.3)]'
                : 'text-[#A1AAA1] hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Clusters</span>
          </button>
        </div>

        {/* Geological Layers Toggles: Tectonic Plates, Coastlines, Graticule */}
        <div className="glass-panel p-1 rounded-xl flex items-center space-x-1 text-xs font-mono border border-[#232F26]">
          <button
            type="button"
            onClick={() => setShowPlates(!showPlates)}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center space-x-1 cursor-pointer ${
              showPlates
                ? 'bg-[#151A17] text-[#D7FF52] border border-[#D7FF52]/40 font-bold'
                : 'text-[#A1AAA1] hover:text-white'
            }`}
            title="Toggle Tectonic Plate Boundaries (PB2002)"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Plates: {showPlates ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCoastlines(!showCoastlines)}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center space-x-1 cursor-pointer ${
              showCoastlines
                ? 'bg-[#151A17] text-[#00C6C8] border border-[#00C6C8]/40 font-bold'
                : 'text-[#A1AAA1] hover:text-white'
            }`}
            title="Toggle Country & Coastline Borders"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Borders: {showCoastlines ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGraticule(!showGraticule)}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center space-x-1 cursor-pointer ${
              showGraticule
                ? 'bg-[#151A17] text-[#A8E65A] border border-[#A8E65A]/40 font-bold'
                : 'text-[#A1AAA1] hover:text-white'
            }`}
            title="Toggle Coordinate Graticule"
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>
        </div>

        {/* Auto-rotation toggle */}
        <button
          type="button"
          onClick={() => setAutoRotate(!autoRotate)}
          className={`glass-panel px-3 py-1.5 rounded-xl text-xs font-mono transition-all flex items-center space-x-1.5 cursor-pointer border border-[#232F26] ${
            autoRotate
              ? 'text-[#D7FF52] border-[#D7FF52]/40 bg-[#151A17]'
              : 'text-[#A1AAA1] hover:text-white'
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
          className="glass-panel p-2 rounded-xl text-[#A1AAA1] hover:text-[#D7FF52] border border-[#232F26] hover:border-[#D7FF52]/40 transition-colors cursor-pointer bg-[#101412]/90"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom('out')}
          className="glass-panel p-2 rounded-xl text-[#A1AAA1] hover:text-[#D7FF52] border border-[#232F26] hover:border-[#D7FF52]/40 transition-colors cursor-pointer bg-[#101412]/90"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="glass-panel p-2 rounded-xl text-[#A1AAA1] hover:text-[#D7FF52] border border-[#232F26] hover:border-[#D7FF52]/40 transition-colors cursor-pointer bg-[#101412]/90"
          title="Reset Globe Orientation"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Left Legend: Magnitude Sizing & Colors with Hide/Show Toggle */}
      {isLegendOpen ? (
        <div className="absolute bottom-4 left-4 z-20 glass-panel p-3.5 rounded-2xl border border-[#232F26] text-[11px] font-mono space-y-2 pointer-events-auto max-w-[210px] bg-[#101412]/95 shadow-xl animate-in fade-in duration-200">
          <div className="text-white font-bold flex items-center justify-between">
            <div className="flex items-center space-x-1.5">
              <Compass className="w-3.5 h-3.5 text-[#D7FF52]" />
              <span>3D SEISMIC SPHERE</span>
            </div>
            <button
              type="button"
              onClick={() => setIsLegendOpen(false)}
              className="text-[#A1AAA1] hover:text-white p-1 rounded hover:bg-[#1E2621] transition-colors cursor-pointer"
              title="Hide legend"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1 text-[#A1AAA1]">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D7FF52] shadow-[0_0_8px_#D7FF52]" />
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
      ) : (
        <button
          type="button"
          onClick={() => setIsLegendOpen(true)}
          className="absolute bottom-2 left-2 sm:bottom-4 sm:left-4 z-20 glass-panel px-2.5 py-1.5 rounded-xl border border-[#232F26] text-[10px] sm:text-xs font-mono text-[#A1AAA1] hover:text-[#D7FF52] hover:border-[#D7FF52]/40 transition-all flex items-center space-x-1.5 bg-[#101412]/90 shadow-xl cursor-pointer pointer-events-auto"
          title="Show Magnitude Legend"
        >
          <Eye className="w-3.5 h-3.5 text-[#D7FF52]" />
          <span className="font-semibold">Legend</span>
        </button>
      )}

      {/* Bottom Right: Active Rendered Event Count & Density Quick Toggle */}
      <div className="absolute bottom-2 right-2 sm:bottom-4 sm:right-4 z-20 glass-panel px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-[#232F26] text-[10px] sm:text-xs font-mono text-[#A1AAA1] bg-[#101412]/90 flex items-center space-x-1.5 sm:space-x-2 shadow-xl">
        <div>
          <span>Rendered: </span>
          <span className="text-[#D7FF52] font-bold">
            {typeof visibleCount === 'number' && visibleCount >= 0
              ? `${visibleCount.toLocaleString()} / ${events.length.toLocaleString()}`
              : events.length.toLocaleString()}
          </span>
          <span> 3D events</span>
        </div>
        {onDensityChange && (
          <div className="flex items-center space-x-1 pl-2 border-l border-[#232F26]">
            {[500, 1000, 2500, 5000].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onDensityChange(d)}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
                  densityLimit === d
                    ? 'bg-[#D7FF52] text-[#090C0B] font-bold shadow-[0_0_8px_rgba(215,255,82,0.3)]'
                    : 'text-[#A1AAA1] hover:text-white'
                }`}
                title={`Render up to ${d.toLocaleString()} 3D events`}
              >
                {d >= 1000 ? `${d / 1000}k` : d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Hover Tooltip Card */}
      {hoveredEvent && hoverPosition && (
        <div
          className="absolute z-30 pointer-events-none transform -translate-x-1/2 -translate-y-full mb-3"
          style={{ left: hoverPosition.x, top: hoverPosition.y }}
        >
          <div className="glass-panel p-3.5 rounded-xl border border-[#D7FF52]/40 shadow-2xl min-w-[230px] bg-[#090C0B]/95 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-[#232F26]">
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${
                  hoveredEvent.magnitude >= 7.0
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : hoveredEvent.magnitude >= 5.5
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-[#D7FF52]/20 text-[#D7FF52] border border-[#D7FF52]/40'
                }`}
              >
                M {hoveredEvent.magnitude.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-[#A1AAA1] uppercase">
                {hoveredEvent.source_label}
              </span>
            </div>
            <div className="text-xs font-semibold text-white truncate mb-1.5">
              {hoveredEvent.region || 'Epicenter'}
            </div>
            <div className="space-y-0.5 text-[11px] font-mono text-[#A1AAA1]">
              <div className="flex justify-between">
                <span>Depth:</span>
                <span className="text-white font-medium">{hoveredEvent.depth.toFixed(1)} km</span>
              </div>
              <div className="flex justify-between">
                <span>Coords:</span>
                <span className="text-white">
                  {hoveredEvent.latitude.toFixed(2)}°, {hoveredEvent.longitude.toFixed(2)}°
                </span>
              </div>
              <div className="flex justify-between">
                <span>Time:</span>
                <span className="text-white">{hoveredEvent.time ? hoveredEvent.time.slice(0, 10) : 'N/A'}</span>
              </div>
            </div>
            <div className="mt-2 pt-1.5 border-t border-[#232F26] text-[10px] font-mono text-[#D7FF52] text-right">
              Click to inspect event details →
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
