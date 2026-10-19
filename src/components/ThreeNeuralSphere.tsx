import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeNeuralSphereProps {
  className?: string;
  variant?: 'hero' | 'companion' | 'ambient';
  interactive?: boolean;
  colorTheme?: 'violet' | 'teal' | 'emerald' | 'amber' | 'rose';
  pulseSpeed?: number;
}

export const ThreeNeuralSphere: React.FC<ThreeNeuralSphereProps> = ({
  className = 'w-full h-full min-h-[320px]',
  variant = 'hero',
  interactive = true,
  colorTheme = 'violet',
  pulseSpeed = 1,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Check for WebGL capability
    let isWebGLAvailable = true;
    try {
      const canvas = document.createElement('canvas');
      isWebGLAvailable = !!(
        window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
      );
    } catch {
      isWebGLAvailable = false;
    }

    if (!isWebGLAvailable) {
      return;
    }

    // 1. Scene setup
    const scene = new THREE.Scene();

    // 2. Camera setup
    const width = container.clientWidth || 300;
    const height = container.clientHeight || 300;
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.z = variant === 'companion' ? 2.8 : 3.4;

    // 3. Renderer setup
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);
    } catch (e) {
      console.warn('ThreeNeuralSphere WebGLRenderer init failed:', e);
      return;
    }

    // 4. Color Palette Resolution
    const getThemeColors = (theme: string) => {
      switch (theme) {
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

    // 5. Build Neural Particle Sphere
    const particleCount = variant === 'companion' ? 240 : variant === 'ambient' ? 180 : 380;
    const particleGeometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const originalPositions = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);

    const radius = variant === 'companion' ? 1.05 : 1.35;
    const colorA = new THREE.Color(colors.primary);
    const colorB = new THREE.Color(colors.secondary);
    const colorCore = new THREE.Color(colors.core);

    for (let i = 0; i < particleCount; i++) {
      // Fibonacci sphere distribution for uniform beauty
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

      // Color gradient across sphere
      const mixRatio = (y / radius + 1) / 2;
      const c = colorA.clone().lerp(colorB, mixRatio);
      particleColors[i * 3] = c.r;
      particleColors[i * 3 + 1] = c.g;
      particleColors[i * 3 + 2] = c.b;
    }

    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));

    // Particle Material
    const particleMaterial = new THREE.PointsMaterial({
      size: variant === 'companion' ? 0.045 : 0.05,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });

    const pointCloud = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(pointCloud);

    // 6. Connective Neural Synapse Lines
    const lineIndices: number[] = [];
    const maxConnectionDist = variant === 'companion' ? 0.5 : 0.55;

    for (let i = 0; i < particleCount; i++) {
      let connections = 0;
      for (let j = i + 1; j < particleCount; j++) {
        const dx = originalPositions[i * 3] - originalPositions[j * 3];
        const dy = originalPositions[i * 3 + 1] - originalPositions[j * 3 + 1];
        const dz = originalPositions[i * 3 + 2] - originalPositions[j * 3 + 2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        if (dist < maxConnectionDist && connections < 3) {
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
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
    });

    const lineSegments = new THREE.LineSegments(lineGeometry, lineMaterial);
    scene.add(lineSegments);

    // 7. Inner Glowing Core Orb (Wireframe Icosahedron)
    const coreGeometry = new THREE.IcosahedronGeometry(radius * 0.45, 1);
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: colors.primary,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
    });
    const coreMesh = new THREE.Mesh(coreGeometry, coreMaterial);
    scene.add(coreMesh);

    // 8. Interaction & Animation Variables
    let animationFrameId: number;
    let clock = new THREE.Clock();
    let targetRotationX = 0;
    let targetRotationY = 0;
    let currentRotationX = 0;
    let currentRotationY = 0;

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      if (!interactive) return;
      const rect = container.getBoundingClientRect();
      let clientX = 0;
      let clientY = 0;

      if ('touches' in e && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
      } else if ('clientX' in e) {
        clientX = e.clientX;
        clientY = e.clientY;
      }

      const x = ((clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((clientY - rect.top) / rect.height) * 2 - 1);

      targetRotationY = x * 0.8;
      targetRotationX = -y * 0.8;
    };

    if (interactive) {
      window.addEventListener('mousemove', handlePointerMove, { passive: true });
      container.addEventListener('touchmove', handlePointerMove, { passive: true });
    }

    // 9. Resize Handling via ResizeObserver
    const handleResize = () => {
      if (!container || !renderer) return;
      const newWidth = container.clientWidth;
      const newHeight = container.clientHeight;
      if (newWidth === 0 || newHeight === 0) return;

      camera.aspect = newWidth / newHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(newWidth, newHeight);
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    // 10. Main Render Loop
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsedTime = clock.getElapsedTime() * pulseSpeed;

      // Smooth lerp towards target rotation from user interaction
      currentRotationX += (targetRotationX - currentRotationX) * 0.05;
      currentRotationY += (targetRotationY - currentRotationY) * 0.05;

      // Base auto-rotation
      const baseRotY = elapsedTime * 0.25;
      const baseRotX = Math.sin(elapsedTime * 0.15) * 0.1;

      pointCloud.rotation.y = baseRotY + currentRotationY;
      pointCloud.rotation.x = baseRotX + currentRotationX;

      lineSegments.rotation.y = pointCloud.rotation.y;
      lineSegments.rotation.x = pointCloud.rotation.x;

      coreMesh.rotation.y = -baseRotY * 1.5 - currentRotationY;
      coreMesh.rotation.x = -baseRotX * 1.2 - currentRotationX;

      // Subtle breathing harmonic wave on particles
      const posAttr = particleGeometry.attributes.position as THREE.BufferAttribute;
      const posArray = posAttr.array as Float32Array;

      for (let i = 0; i < particleCount; i++) {
        const ox = originalPositions[i * 3];
        const oy = originalPositions[i * 3 + 1];
        const oz = originalPositions[i * 3 + 2];

        // Breathing pulse factor
        const wave = 1 + 0.06 * Math.sin(elapsedTime * 2 + ox * 2 + oy * 2);

        posArray[i * 3] = ox * wave;
        posArray[i * 3 + 1] = oy * wave;
        posArray[i * 3 + 2] = oz * wave;
      }
      posAttr.needsUpdate = true;

      // Core mesh gentle pulse
      const coreScale = 1 + 0.08 * Math.sin(elapsedTime * 2.5);
      coreMesh.scale.set(coreScale, coreScale, coreScale);

      if (renderer) {
        renderer.render(scene, camera);
      }
    };

    animate();

    // 11. Cleanup on Unmount
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();

      if (interactive) {
        window.removeEventListener('mousemove', handlePointerMove);
        container.removeEventListener('touchmove', handlePointerMove);
      }

      particleGeometry.dispose();
      particleMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      coreGeometry.dispose();
      coreMaterial.dispose();

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentElement) {
          renderer.domElement.parentElement.removeChild(renderer.domElement);
        }
      }
    };
  }, [variant, interactive, colorTheme, pulseSpeed]);

  return (
    <div
      ref={mountRef}
      className={`relative flex items-center justify-center overflow-hidden pointer-events-auto select-none ${className}`}
      aria-label="Interactive 3D Neural Emotion Sphere"
      role="img"
    >
      {/* Ambient gradient aura behind the 3D canvas */}
      <div
        className="absolute inset-0 bg-radial from-violet-500/10 via-transparent to-transparent pointer-events-none blur-2xl"
        aria-hidden="true"
      />
    </div>
  );
};
