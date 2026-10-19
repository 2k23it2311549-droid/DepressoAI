import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export type NeuralColorTheme = 'violet' | 'teal' | 'emerald' | 'amber' | 'rose' | 'aurora';

interface ThreeNeuralSphereProps {
  className?: string;
  variant?: 'hero' | 'companion' | 'ambient';
  interactive?: boolean;
  colorTheme?: NeuralColorTheme;
  pulseSpeed?: number;
  showStardust?: boolean;
}

export const ThreeNeuralSphere: React.FC<ThreeNeuralSphereProps> = ({
  className = 'w-full h-full',
  variant = 'hero',
  interactive = true,
  colorTheme = 'aurora',
  pulseSpeed = 1,
  showStardust = true,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webGlSupported, setWebGlSupported] = useState<boolean>(() => {
    try {
      const testCanvas = document.createElement('canvas');
      return !!(
        window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl'))
      );
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!webGlSupported) return;
    const container = mountRef.current;
    if (!container) return;

    // 1. Measure Container Bounds
    const getContainerSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(120, Math.floor(rect.width || container.clientWidth || 280));
      const h = Math.max(120, Math.floor(rect.height || container.clientHeight || 240));
      return { width: w, height: h };
    };

    let { width, height } = getContainerSize();

    // 2. Scene & Camera Setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);

    const isMobile = width < 640;
    if (variant === 'companion') {
      camera.position.z = isMobile ? 2.4 : 2.7;
    } else if (variant === 'ambient') {
      camera.position.z = isMobile ? 2.8 : 3.2;
    } else {
      camera.position.z = isMobile ? 3.0 : 3.4;
    }

    // 3. WebGL Renderer
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);

      const canvas = renderer.domElement;
      canvas.style.position = 'absolute';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'none';

      container.appendChild(canvas);
    } catch (e) {
      console.warn('ThreeNeuralSphere WebGLRenderer failed, using fallback:', e);
      queueMicrotask(() => setWebGlSupported(false));
      return;
    }

    // 4. Dynamic Theme Colors
    const getThemeColors = (theme: string) => {
      switch (theme) {
        case 'aurora':
          return { primary: 0x38bdf8, secondary: 0xc084fc, core: 0x2dd4bf };
        case 'teal':
          return { primary: 0x2dd4bf, secondary: 0x06b6d4, core: 0x14b8a6 };
        case 'emerald':
          return { primary: 0x34d399, secondary: 0x10b981, core: 0x059669 };
        case 'amber':
          return { primary: 0xfbbf24, secondary: 0xf59e0b, core: 0xd97706 };
        case 'rose':
          return { primary: 0xf43f5e, secondary: 0xe11d48, core: 0xbe123c };
        case 'violet':
        default:
          return { primary: 0x818cf8, secondary: 0xc084fc, core: 0x2dd4bf };
      }
    };

    const colors = getThemeColors(colorTheme);

    // 5. Neural Particle Core
    const particleCount = variant === 'companion' ? 220 : variant === 'ambient' ? 160 : 380;
    const particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const originalPositions = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);

    const radius = variant === 'companion' ? 1.05 : 1.32;
    const colorA = new THREE.Color(colors.primary);
    const colorB = new THREE.Color(colors.secondary);
    const colorCore = new THREE.Color(colors.core);

    for (let i = 0; i < particleCount; i++) {
      const phi = Math.acos(-1 + (2 * i) / particleCount);
      const theta = Math.sqrt(particleCount * Math.PI) * phi;

      const x = radius * Math.cos(theta) * Math.sin(phi);
      const y = radius * Math.sin(theta) * Math.sin(phi);
      const z = radius * Math.cos(phi);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      originalPositions[i * 3] = x;
      originalPositions[i * 3 + 1] = y;
      originalPositions[i * 3 + 2] = z;

      const mixRatio = (y / radius + 1) / 2;
      const c = colorA.clone().lerp(colorB, mixRatio);
      particleColors[i * 3] = c.r;
      particleColors[i * 3 + 1] = c.g;
      particleColors[i * 3 + 2] = c.b;
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

    const particleMaterial = new THREE.PointsMaterial({
      size: variant === 'companion' ? 0.05 : 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
    });

    const pointCloud = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(pointCloud);

    // 6. Synaptic Connection Lines
    const lineIndices: number[] = [];
    const maxDist = variant === 'companion' ? 0.5 : 0.55;

    for (let i = 0; i < particleCount; i++) {
      let connections = 0;
      for (let j = i + 1; j < particleCount; j++) {
        const dx = originalPositions[i * 3] - originalPositions[j * 3];
        const dy = originalPositions[i * 3 + 1] - originalPositions[j * 3 + 1];
        const dz = originalPositions[i * 3 + 2] - originalPositions[j * 3 + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (dist < maxDist && connections < 3) {
          lineIndices.push(i, j);
          connections++;
        }
      }
    }

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    lineGeometry.setIndex(lineIndices);

    const lineMaterial = new THREE.LineBasicMaterial({
      color: colorCore,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
    });

    const lineSegments = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(lineSegments);

    // 7. Glowing Inner Wireframe Core
    const coreGeometry = new THREE.IcosahedronGeometry(radius * 0.45, 1);
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: colors.primary,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
    });
    const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
    scene.add(coreMesh);

    // 8. Outer Cosmic Stardust Layer
    let stardustPoints: THREE.Points | null = null;
    let stardustGeom: THREE.BufferGeometry | null = null;
    let stardustMat: THREE.PointsMaterial | null = null;

    if (showStardust && variant !== 'ambient') {
      const starCount = variant === 'companion' ? 80 : 130;
      stardustGeom = new THREE.BufferGeometry();
      const starPos = new Float32Array(starCount * 3);
      const starColors = new Float32Array(starCount * 3);

      for (let i = 0; i < starCount; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = u * 2.0 * Math.PI;
        const phi = Math.acos(2.0 * v - 1.0);
        const r = radius * (1.35 + Math.random() * 0.75);

        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        starPos[i * 3 + 2] = r * Math.cos(phi);

        const starC = Math.random() > 0.5 ? colorA : colorB;
        starColors[i * 3] = starC.r;
        starColors[i * 3 + 1] = starC.g;
        starColors[i * 3 + 2] = starC.b;
      }

      stardustGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      stardustGeom.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

      stardustMat = new THREE.PointsMaterial({
        size: 0.038,
        vertexColors: true,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
      });

      stardustPoints = new THREE.Points(stardustGeom, stardustMat);
      scene.add(stardustPoints);
    }

    // 9. Pointer & Touch Interaction
    let targetRotationX = 0;
    let targetRotationY = 0;
    let currentRotationX = 0;
    let currentRotationY = 0;

    const updateRotationFromCoords = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((clientY - rect.top) / rect.height) * 2 - 1);
      targetRotationY = x * 1.15;
      targetRotationX = -y * 1.15;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      updateRotationFromCoords(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!interactive || e.touches.length === 0) return;
      updateRotationFromCoords(e.touches[0].clientX, e.touches[0].clientY);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (!interactive || e.touches.length === 0) return;
      updateRotationFromCoords(e.touches[0].clientX, e.touches[0].clientY);
    };

    if (interactive) {
      container.addEventListener('pointermove', handlePointerMove, { passive: true });
      container.addEventListener('touchstart', handleTouchStart, { passive: true });
      container.addEventListener('touchmove', handleTouchMove, { passive: true });
      window.addEventListener('mousemove', (e) => {
        if (!interactive) return;
        updateRotationFromCoords(e.clientX, e.clientY);
      }, { passive: true });
    }

    // 10. ResizeObserver
    const handleResize = () => {
      if (!container || !renderer) return;
      const size = getContainerSize();
      if (size.width === 0 || size.height === 0) return;

      camera.aspect = size.width / size.height;
      const mobileNow = size.width < 640;
      if (variant === 'companion') {
        camera.position.z = mobileNow ? 2.4 : 2.7;
      } else if (variant === 'ambient') {
        camera.position.z = mobileNow ? 2.8 : 3.2;
      } else {
        camera.position.z = mobileNow ? 3.0 : 3.4;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(size.width, size.height, false);
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    // 11. 60fps Animation Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsedTime = clock.getElapsedTime() * pulseSpeed;

      currentRotationX += (targetRotationX - currentRotationX) * 0.06;
      currentRotationY += (targetRotationY - currentRotationY) * 0.06;

      const baseRotY = elapsedTime * 0.28;
      const baseRotX = Math.sin(elapsedTime * 0.16) * 0.12;

      pointCloud.rotation.y = baseRotY + currentRotationY;
      pointCloud.rotation.x = baseRotX + currentRotationX;

      lineSegments.rotation.y = pointCloud.rotation.y;
      lineSegments.rotation.x = pointCloud.rotation.x;

      coreMesh.rotation.y = -baseRotY * 1.4 - currentRotationY;
      coreMesh.rotation.x = -baseRotX * 1.1 - currentRotationX;

      if (stardustPoints) {
        stardustPoints.rotation.y = -baseRotY * 0.45;
        stardustPoints.rotation.z = Math.sin(elapsedTime * 0.2) * 0.12;
      }

      // Harmonic breathing wave
      const posAttr = particleGeometry.attributes.position as THREE.BufferAttribute;
      const posArray = posAttr.array as Float32Array;

      for (let i = 0; i < particleCount; i++) {
        const ox = originalPositions[i * 3];
        const oy = originalPositions[i * 3 + 1];
        const oz = originalPositions[i * 3 + 2];

        const wave = 1 + 0.07 * Math.sin(elapsedTime * 2.2 + ox * 2 + oy * 2);

        posArray[i * 3] = ox * wave;
        posArray[i * 3 + 1] = oy * wave;
        posArray[i * 3 + 2] = oz * wave;
      }
      posAttr.needsUpdate = true;

      const coreScale = 1 + 0.09 * Math.sin(elapsedTime * 2.6);
      coreMesh.scale.set(coreScale, coreScale, coreScale);

      if (renderer) {
        renderer.render(scene, camera);
      }
    };

    animate();

    // 12. Cleanup
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();

      if (interactive) {
        container.removeEventListener('pointermove', handlePointerMove);
        container.removeEventListener('touchstart', handleTouchStart);
        container.removeEventListener('touchmove', handleTouchMove);
      }

      particleGeometry.dispose();
      particleMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      coreGeometry.dispose();
      coreMaterial.dispose();

      if (stardustGeom) stardustGeom.dispose();
      if (stardustMat) stardustMat.dispose();

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentElement) {
          renderer.domElement.parentElement.removeChild(renderer.domElement);
        }
      }
    };
  }, [variant, interactive, colorTheme, pulseSpeed, showStardust, webGlSupported]);

  return (
    <div
      ref={mountRef}
      className={`relative flex items-center justify-center overflow-hidden select-none touch-none ${className}`}
      aria-label="Interactive 3D Neural Emotion Sphere"
      role="img"
    >
      {/* Ambient gradient aura */}
      <div
        className="absolute inset-0 bg-radial from-violet-500/20 via-teal-500/10 to-transparent pointer-events-none blur-2xl"
        aria-hidden="true"
      />

      {/* Fallback for non-WebGL devices */}
      {!webGlSupported && (
        <div className="relative w-32 h-32 rounded-full bg-gradient-to-tr from-violet-600/40 via-teal-400/30 to-indigo-500/40 border border-violet-400/40 flex items-center justify-center animate-pulse shadow-lg shadow-violet-500/20">
          <div className="w-16 h-16 rounded-full bg-teal-400/20 border border-teal-300/40 animate-ping" />
        </div>
      )}
    </div>
  );
};
