import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import sneakerEditorial from '../../assets/auth/sneaker-editorial.png';

const SHOE_VERTEX_SHADER = `
  uniform vec2 uPointer;
  uniform vec2 uVelocity;
  uniform float uHover;
  uniform float uTime;
  uniform vec2 uResolution;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vDepth;

  vec3 deform(vec2 uvCoord) {
    vec2 p = uvCoord * 2.0 - 1.0;
    vec3 base = vec3(p.x * (uResolution.x * 0.5), p.y * (uResolution.y * 0.5), 0.0);

    float engage = 0.28 + 0.72 * uHover;
    vec2 delta = p - uPointer;
    float dist2 = dot(delta, delta);

    float radial2 = p.x * p.x + 0.38 * p.y * p.y;
    float arch = (1.0 - 0.52 * radial2) * 0.22 * engage;
    float tilt = (p.x * uPointer.x * 0.18 + p.y * uPointer.y * 0.14) * uHover;

    float alignment = max(dot(p, uPointer), 0.0);
    float cornerPeel = pow(alignment, 1.85) * 0.58 * uHover;
    float pressBowl = -exp(-dist2 * 3.4) * 0.19 * uHover;

    float speed = min(length(uVelocity), 1.8);
    vec2 velDir = speed > 0.001 ? uVelocity / speed : vec2(1.0, 0.0);
    float wavePhase = dot(p, velDir) * 5.6 - uTime * 8.2;
    float ripple = sin(wavePhase) * speed * 0.115 * exp(-dist2 * 1.1);

    float idle =
      sin(p.x * 1.9 + uTime * 1.1) * 0.04 +
      cos(p.y * 1.6 - uTime * 0.9) * 0.03;

    float z = arch + tilt + cornerPeel + pressBowl + ripple + idle;

    base.x -= p.x * z * z * 0.06;
    base.y -= p.y * z * z * 0.06;
    base.z = z;
    return base;
  }

  void main() {
    vUv = uv;

    vec3 displaced = deform(uv);
    float eps = 0.007;
    vec3 stepU = deform(uv + vec2(eps, 0.0)) - displaced;
    vec3 stepV = deform(uv + vec2(0.0, eps)) - displaced;

    vec3 objNormal = normalize(cross(stepU, stepV));
    vNormal = normalize(normalMatrix * objNormal);
    vDepth = displaced.z;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const SHOE_FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform vec2 uPointer;
  uniform vec2 uVelocity;
  uniform float uHover;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vDepth;

  void main() {
    vec4 texCenter = texture2D(uTexture, vUv);
    if (texCenter.a < 0.015) {
      discard;
    }

    float interiorWeight = smoothstep(0.4, 0.95, texCenter.a);
    float height = clamp(0.35 + dot(texCenter.rgb, vec3(0.3, 0.5, 0.2)) * 0.65, 0.0, 1.0);
    vec2 uvParallax = clamp(vUv - uPointer * height * 0.018 * uHover, 0.002, 0.998);
    vec2 sampleUv = mix(vUv, uvParallax, interiorWeight);

    float speed = min(length(uVelocity), 1.6);
    vec2 velDir = speed > 0.001 ? uVelocity / speed : vec2(1.0, 0.0);
    vec2 shift = velDir * speed * 0.0014 * interiorWeight;

    float r = texture2D(uTexture, clamp(sampleUv + shift, 0.002, 0.998)).r;
    float g = texture2D(uTexture, sampleUv).g;
    float b = texture2D(uTexture, clamp(sampleUv - shift, 0.002, 0.998)).b;
    vec3 color = vec3(r, g, b);

    vec3 n = normalize(vNormal);
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 lightDir = normalize(vec3(uPointer.x * 0.95, uPointer.y * 0.75 + 0.3, 1.35));
    vec3 halfVec = normalize(lightDir + viewDir);

    float ndl = max(dot(n, lightDir), 0.0);
    float depthShade = clamp(0.92 + vDepth * 0.18, 0.78, 1.14);
    color *= (0.84 + 0.22 * ndl) * depthShade;

    float spec = pow(max(dot(n, halfVec), 0.0), 24.0) * 0.28 * (0.35 + 0.65 * uHover);
    color += vec3(1.0, 0.95, 0.88) * spec;

    float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 2.8) * 0.24;
    color += vec3(0.93, 0.78, 0.5) * fresnel;

    gl_FragColor = vec4(color, texCenter.a);
  }
`;

const CAST_SHADOW_VERTEX_SHADER = `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CAST_SHADOW_FRAGMENT_SHADER = `
  uniform sampler2D uTexture;
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    float o = 0.022;
    float alpha = 0.0;
    alpha += texture2D(uTexture, clamp(vUv, 0.0, 1.0)).a * 0.2;
    alpha += texture2D(uTexture, clamp(vUv + vec2(o, 0.0), 0.0, 1.0)).a * 0.12;
    alpha += texture2D(uTexture, clamp(vUv + vec2(-o, 0.0), 0.0, 1.0)).a * 0.12;
    alpha += texture2D(uTexture, clamp(vUv + vec2(0.0, o), 0.0, 1.0)).a * 0.12;
    alpha += texture2D(uTexture, clamp(vUv + vec2(0.0, -o), 0.0, 1.0)).a * 0.12;
    alpha += texture2D(uTexture, clamp(vUv + vec2(o * 0.75, o * 0.75), 0.0, 1.0)).a * 0.08;
    alpha += texture2D(uTexture, clamp(vUv + vec2(-o * 0.75, o * 0.75), 0.0, 1.0)).a * 0.08;
    alpha += texture2D(uTexture, clamp(vUv + vec2(o * 0.75, -o * 0.75), 0.0, 1.0)).a * 0.08;
    alpha += texture2D(uTexture, clamp(vUv + vec2(-o * 0.75, -o * 0.75), 0.0, 1.0)).a * 0.08;

    float finalAlpha = alpha * uOpacity;
    if (finalAlpha < 0.005) {
      discard;
    }

    gl_FragColor = vec4(0.0, 0.0, 0.0, finalAlpha);
  }
`;

const createFloorShadowTexture = (): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 128, 16, 256, 128, 240);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.36)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
};

export default function SneakerStage3D() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let animationFrameId = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => {
        if (!disposed) setStatus('error');
      });
      return;
    }

    const initialWidth = Math.max(container.clientWidth, 300);
    const initialHeight = Math.max(container.clientHeight, 260);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialWidth, initialHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const fov = 40;
    const cameraDistance = 4.15;
    const camera = new THREE.PerspectiveCamera(
      fov,
      initialWidth / initialHeight,
      0.1,
      40,
    );
    camera.position.set(0, 0, cameraDistance);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const planeWidth = 3.55;
    const planeHeight = planeWidth * (608 / 894);

    const updateStageScale = (w: number, h: number) => {
      const visibleH =
        2 * Math.tan(THREE.MathUtils.degToRad(fov) * 0.5) * cameraDistance;
      const visibleW = visibleH * (w / h);
      const scale = Math.min(
        (visibleW * 0.92) / planeWidth,
        (visibleH * 0.88) / planeHeight,
        1.22,
      );
      stageGroup.scale.setScalar(scale);
    };
    updateStageScale(initialWidth, initialHeight);

    const textureLoader = new THREE.TextureLoader();
    const photoTexture = textureLoader.load(
      sneakerEditorial,
      () => {
        if (!disposed) {
          setStatus('ready');
        }
      },
      undefined,
      () => {
        if (!disposed) {
          setStatus('error');
        }
      },
    );
    photoTexture.colorSpace = THREE.SRGBColorSpace;
    photoTexture.wrapS = THREE.ClampToEdgeWrapping;
    photoTexture.wrapT = THREE.ClampToEdgeWrapping;
    photoTexture.minFilter = THREE.LinearMipmapLinearFilter;
    photoTexture.magFilter = THREE.LinearFilter;
    photoTexture.anisotropy = Math.min(
      renderer.capabilities.getMaxAnisotropy(),
      8,
    );

    const floorShadowTexture = createFloorShadowTexture();
    const floorShadowGeometry = new THREE.PlaneGeometry(2.9, 1.35);
    const floorShadowMaterial = new THREE.MeshBasicMaterial({
      map: floorShadowTexture,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const floorShadowMesh = new THREE.Mesh(
      floorShadowGeometry,
      floorShadowMaterial,
    );
    floorShadowMesh.rotation.x = -Math.PI * 0.5;
    floorShadowMesh.position.set(0, -1.06, -0.1);
    floorShadowMesh.renderOrder = -2;
    stageGroup.add(floorShadowMesh);

    const orbitArcGeometry = new THREE.TorusGeometry(1.42, 0.0042, 12, 96);
    const orbitArcMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });
    const orbitArcMesh = new THREE.Mesh(orbitArcGeometry, orbitArcMaterial);
    orbitArcMesh.rotation.x = Math.PI * 0.5;
    orbitArcMesh.position.set(0, -1.04, -0.1);
    orbitArcMesh.renderOrder = -1;
    stageGroup.add(orbitArcMesh);

    const castShadowGeometry = new THREE.PlaneGeometry(
      planeWidth * 1.08,
      planeHeight * 1.08,
      1,
      1,
    );
    const castShadowMaterial = new THREE.ShaderMaterial({
      vertexShader: CAST_SHADOW_VERTEX_SHADER,
      fragmentShader: CAST_SHADOW_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTexture: { value: photoTexture },
        uOpacity: { value: 0.54 },
      },
    });
    const castShadowMesh = new THREE.Mesh(
      castShadowGeometry,
      castShadowMaterial,
    );
    castShadowMesh.position.set(0, -0.2, -0.58);
    castShadowMesh.renderOrder = -1;
    stageGroup.add(castShadowMesh);

    const pointerUniform = new THREE.Vector2(0, 0);
    const velocityUniform = new THREE.Vector2(0, 0);
    const resolutionUniform = new THREE.Vector2(planeWidth, planeHeight);

    const shoeGeometry = new THREE.PlaneGeometry(
      planeWidth,
      planeHeight,
      128,
      96,
    );
    const shoeMaterial = new THREE.ShaderMaterial({
      vertexShader: SHOE_VERTEX_SHADER,
      fragmentShader: SHOE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTexture: { value: photoTexture },
        uPointer: { value: pointerUniform },
        uVelocity: { value: velocityUniform },
        uHover: { value: 0 },
        uTime: { value: 0 },
        uResolution: { value: resolutionUniform },
      },
    });
    const shoeMesh = new THREE.Mesh(shoeGeometry, shoeMaterial);
    shoeMesh.position.set(0, 0.06, 0);
    stageGroup.add(shoeMesh);

    const targetPointer = new THREE.Vector2(0, 0);
    let targetHover = 0;

    const handlePointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      targetPointer.set(
        THREE.MathUtils.clamp(nx, -1, 1),
        THREE.MathUtils.clamp(ny, -1, 1),
      );
      targetHover = 1;
    };

    const handlePointerEnter = (event: PointerEvent) => {
      targetHover = 1;
      handlePointerMove(event);
    };

    const handlePointerLeave = () => {
      targetHover = 0;
      targetPointer.set(0, 0);
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerenter', handlePointerEnter);
    container.addEventListener('pointerleave', handlePointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const nextW = Math.max(Math.round(entry.contentRect.width), 1);
        const nextH = Math.max(Math.round(entry.contentRect.height), 1);
        camera.aspect = nextW / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(nextW, nextH);
        updateStageScale(nextW, nextH);
      }
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const prevPointer = new THREE.Vector2(0, 0);
    let currentHover = 0;

    const animate = () => {
      if (disposed) return;
      animationFrameId = window.requestAnimationFrame(animate);

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const smooth = 1 - Math.exp(-8.5 * dt);
      const hoverSmooth = 1 - Math.exp(-5.5 * dt);

      prevPointer.copy(pointerUniform);
      pointerUniform.lerp(targetPointer, smooth);

      const deltaVx = (pointerUniform.x - prevPointer.x) / Math.max(dt, 0.008);
      const deltaVy = (pointerUniform.y - prevPointer.y) / Math.max(dt, 0.008);
      velocityUniform.x = THREE.MathUtils.lerp(
        velocityUniform.x,
        THREE.MathUtils.clamp(deltaVx * 0.28, -1.8, 1.8),
        1 - Math.exp(-10 * dt),
      );
      velocityUniform.y = THREE.MathUtils.lerp(
        velocityUniform.y,
        THREE.MathUtils.clamp(deltaVy * 0.28, -1.8, 1.8),
        1 - Math.exp(-10 * dt),
      );

      currentHover = THREE.MathUtils.lerp(currentHover, targetHover, hoverSmooth);
      shoeMaterial.uniforms.uHover.value = currentHover;
      shoeMaterial.uniforms.uTime.value = elapsed;

      const floatWave = Math.sin(elapsed * 1.4);
      shoeMesh.rotation.y =
        pointerUniform.x * 0.34 * currentHover + Math.sin(elapsed * 0.7) * 0.045;
      shoeMesh.rotation.x =
        -pointerUniform.y * 0.24 * currentHover + Math.cos(elapsed * 0.6) * 0.025;
      shoeMesh.rotation.z = -pointerUniform.x * 0.045 * currentHover;
      shoeMesh.position.y = 0.06 + floatWave * 0.055;

      castShadowMesh.position.x = -pointerUniform.x * 0.42;
      castShadowMesh.position.y = -0.2 - pointerUniform.y * 0.26 + floatWave * 0.02;
      castShadowMesh.rotation.y = shoeMesh.rotation.y * 0.55;
      castShadowMesh.rotation.x = shoeMesh.rotation.x * 0.55;
      castShadowMaterial.uniforms.uOpacity.value = 0.54 - currentHover * 0.1;

      floorShadowMesh.scale.setScalar(1 - floatWave * 0.045);
      floorShadowMaterial.opacity = 0.65 - floatWave * 0.1;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerenter', handlePointerEnter);
      container.removeEventListener('pointerleave', handlePointerLeave);

      shoeGeometry.dispose();
      shoeMaterial.dispose();
      castShadowGeometry.dispose();
      castShadowMaterial.dispose();
      floorShadowGeometry.dispose();
      floorShadowMaterial.dispose();
      floorShadowTexture.dispose();
      orbitArcGeometry.dispose();
      orbitArcMaterial.dispose();
      photoTexture.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="auth-stage-canvas-wrap">
      <div
        ref={containerRef}
        className="auth-stage-canvas"
        aria-label="Zapatilla deportiva 3D interactiva"
      />

      {status === 'loading' && (
        <div className="auth-stage-overlay" role="status">
          <div className="auth-stage-spinner" aria-hidden="true" />
          <span>Cargando estudio 3D…</span>
        </div>
      )}

      {status === 'error' && (
        <div className="auth-stage-overlay">
          <img
            src={sneakerEditorial}
            alt="Zapatilla deportiva edición especial"
            className="auth-stage-fallback-img"
          />
        </div>
      )}
    </div>
  );
}
