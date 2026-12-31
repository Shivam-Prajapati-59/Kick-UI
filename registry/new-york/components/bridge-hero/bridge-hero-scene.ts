import type * as THREE from "three";

const COIN_RADIUS = 1;
// A 6s loop in four beats, all coins in step:
// 1. wide ring, coins tipped and turning slowly on their radial line;
// 2. the ring pulls in tight behind the centre, coins settling into a turbine
//    tilt, so they stack like blades;
// 3. it breathes out to an even clock ring, then pulls in tight again;
// 4. it bursts back out wide while every coin tumbles, and settles into beat 1.
const LOOP = 6;
// Ten coins clear each other at any turn from 3.4 radii out; tilted TURBINE,
// they stack like blades even in the tight ring. The wide ring leaves a large
// open centre for content.
const WIDE = COIN_RADIUS * 4.85;
const MID = COIN_RADIUS * 4.5;
const TIGHT = COIN_RADIUS * 2.85;
const TURBINE = 30 * (Math.PI / 180);
// Clockwise drift of the whole ring, radians per second.
const DRIFT = 1;
const RIM_SILVER = 0xd9dde3;
const LIP_SILVER = 0xf2f4f7;
const COIN_THICKNESS = COIN_RADIUS * 0.22;
const LIP_WIDTH = COIN_RADIUS * 0.055;
const FACE_RADIUS = COIN_RADIUS - LIP_WIDTH * 1.35;
const SEGMENTS = 96;
const REEDS = 64;
const FIELD_OF_VIEW = 30;
const MAX_LEAN = (6 * Math.PI) / 180;
// Entrance: the ring blooms out from behind the headline and its swirl settles into the drift.
const INTRO = 1.1; // seconds
const INTRO_FROM = 0.55; // share of the radius it starts at
const INTRO_SWIRL = 0.9; // extra clockwise turn (radians) that unwinds
const INTRO_STAGGER = 0.04; // seconds between coins, clockwise from the top
const INTRO_SCALE = 0.4; // a coin's size as it first appears
// Screens faster than 100Hz draw every second or third frame; the ring looks the same and costs half.
const MIN_FRAME_MS = 9.5;

const DEG = Math.PI / 180;
// CSS-style cubic-bezier easing: solve x for t, return y.
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  return (x: number) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const easeOut = bezier(0.23, 1, 0.32, 1);
const easeInOut = bezier(0.77, 0, 0.175, 1);
// Gentle both ends, so a coin's roll never starts or stops with a jerk.
const easeInOutSine = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
// Eases in briefly, then a long glide: the flip winds up instead of jerking.
const easeFlip = bezier(0.5, 0, 0.1, 1);

type Key = [
  start: number,
  end: number,
  from: number,
  to: number,
  ease: (x: number) => number,
];
// Piecewise timeline: holds the last value between keys.
function track(keys: Key[], u: number) {
  let value = keys[0][2];
  for (const [start, end, from, to, ease] of keys) {
    if (u < start) break;
    const k = Math.min((u - start) / (end - start), 1);
    value = from + (to - from) * ease(k);
  }
  return value;
}
const RADIUS_KEYS: Key[] = [
  [2.6, 2.95, WIDE, TIGHT, easeInOut],
  [3.0, 3.3, TIGHT, MID, easeOut],
  [4.0, 4.55, MID, TIGHT, easeInOut],
  [4.6, 4.9, TIGHT, WIDE, easeOut],
];
// Turn about each coin's radial line; 0 is face-on. Every rest is the turbine
// tilt (half a turn apart shows the same pose: the back face lands exactly
// where the front was), so the loop is seamless. The burst flip is a full turn
// that starts fast and glides out, passing the light twice.
const PITCH_KEYS: Key[] = [
  [0, 2.55, TURBINE, 180 * DEG + TURBINE, easeInOutSine],
  [4.7, 5.9, 180 * DEG + TURBINE, 540 * DEG + TURBINE, easeFlip],
];
// How far each coin's roll lags its neighbour, as a share of its place round
// the ring. Out of step, the wide ring always mixes faces and edges and never
// goes edge-on all at once; in step, the tight and clock rings stack cleanly.
// Any lag clears at the wide radius. A coin looks the same half a turn on, so
// each lag is kept within a quarter turn and every coin flips about as far.
const LAG_KEYS: Key[] = [
  [0, 2.55, 1, 0, easeInOutSine],
  [4.7, 5.9, 0, 1, easeFlip],
];

/** Coin data the scene draws. Brand colours are allowed here. */
export type BridgeHeroCoin = {
  /** Chain or token name. */
  name: string;
  /** Logo image URL. */
  logo?: string;
  /** Rim/face brand colour as a CSS hex string. */
  color: string;
  /** Face colour behind the logo. */
  face?: string;
  /** Logo size as a share of the face; use a smaller value for a bare mark. */
  markScale?: number;
  /** Paint the logo white. */
  whiteMark?: boolean;
};

// The widest ring, coin edges included, in world units.
const RING_EXTENT = WIDE + COIN_RADIUS;
// Rendered ring diameter as a multiple of the section height, and the pixel
// gap the ring keeps from the section top and (on narrow views) its sides.
const RING_RATIO = 1.19;
const TOP_GAP = 12;
const SIDE_GAP = 10;
const HALF_FOV_TAN = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);

// Gives the browser a turn once a setup slice has run ~40ms, so no task runs long
// but fast machines are not slowed by needless pauses.
const SLICE_MS = 40;
let sliceStart = 0;
const yieldIfLong = async () => {
  if (performance.now() - sliceStart < SLICE_MS) return;
  const scheduler = (
    globalThis as { scheduler?: { yield?: () => Promise<void> } }
  ).scheduler;
  if (scheduler?.yield) await scheduler.yield();
  else await new Promise<void>((resolve) => setTimeout(resolve, 0));
  sliceStart = performance.now();
};

type Context2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
const get2d = (target: HTMLCanvasElement | OffscreenCanvas): Context2D | null =>
  (target as HTMLCanvasElement).getContext("2d") as Context2D | null;

export type CoinScene = {
  resize(width: number, height: number, pixelRatio: number): void;
  setRunning(running: boolean): void;
  setLean(nx: number, ny: number): void;
  dispose(): void;
};

export async function createCoinScene(options: {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  three: typeof import("./bridge-hero-three");
  coins: BridgeHeroCoin[];
  logos: Promise<CanvasImageSource | undefined>[];
  createCanvas: (
    width: number,
    height: number,
  ) => HTMLCanvasElement | OffscreenCanvas;
  reduced: boolean;
  size: { width: number; height: number; pixelRatio: number };
  onReady: () => void;
  /** Play the bloom-in. False when this ring replaces one already on screen. */
  intro: boolean;
  /** The browser gave the GPU context back after a reset; the scene has to be built again. */
  onRestored: () => void;
  /** The ring could not be drawn. */
  onError: () => void;
  isCancelled: () => boolean;
}): Promise<CoinScene | undefined> {
  const {
    canvas,
    three,
    coins: coinList,
    logos,
    createCanvas,
    reduced,
    size,
    onReady,
  } = options;
  let disposed = false;
  const cancelled = () => disposed || options.isCancelled();
  // Small screens draw coins under 200 pixels wide, so a quarter of the texture memory is enough.
  const faceSize = size.width < 640 ? 256 : 512;
  sliceStart = performance.now();

  const renderer = new three.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = three.SRGBColorSpace;
  renderer.toneMapping = three.NoToneMapping;
  renderer.toneMappingExposure = 1;
  // Only three's built-in materials here: skip its sync shader checks (they block and log driver noise).
  renderer.debug.checkShaderErrors = false;
  // Read before PMREM queues GPU work: this is a sync round-trip.
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  // A restored context loses the baked reflections, which turns the rims black.
  const canvasEvents = canvas as EventTarget;
  const onContextRestored = () => {
    if (!cancelled()) options.onRestored();
  };
  canvasEvents.addEventListener("webglcontextrestored", onContextRestored);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const instancedMeshes: InstanceType<typeof three.InstancedMesh>[] = [];
  let envTarget: THREE.WebGLRenderTarget | undefined = undefined;
  const disposeAll = () => {
    canvasEvents.removeEventListener("webglcontextrestored", onContextRestored);
    instancedMeshes.forEach((mesh) => mesh.dispose());
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
    envTarget?.dispose();
    renderer.dispose();
  };

  const scene = new three.Scene();
  const camera = new three.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 100);

  const pmrem = new three.PMREMGenerator(renderer);
  const envScene = new three.RoomEnvironment();
  const target = pmrem.fromScene(envScene, 0.04);
  envTarget = target;
  scene.environment = target.texture;
  envScene.dispose();
  pmrem.dispose();
  await yieldIfLong();
  if (cancelled()) {
    disposeAll();
    return;
  }

  // A low, side-on key: faces turned towards it flash bright, faces
  // turned away fall into shadow, like the reference.
  const key = new three.DirectionalLight(0xffffff, 3.4);
  key.position.set(-8, 6, 1.5);
  scene.add(key);
  const fill = new three.DirectionalLight(0xe8f0ff, 0.2);
  fill.position.set(6, -4, 7);
  scene.add(fill);

  const renderFrame = () => {
    if (!cancelled()) renderer.render(scene, camera);
  };

  const bumpCanvas = createCanvas(1024, 8);
  const bumpCtx = get2d(bumpCanvas);
  if (!bumpCtx) {
    disposeAll();
    return;
  }
  for (let x = 0; x < bumpCanvas.width; x++) {
    const value = Math.round(
      128 + 100 * Math.sin((x / bumpCanvas.width) * Math.PI * 2 * REEDS),
    );
    bumpCtx.fillStyle = `rgb(${value}, ${value}, ${value})`;
    bumpCtx.fillRect(x, 0, 1, bumpCanvas.height);
  }
  const bumpMap = new three.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = three.RepeatWrapping;
  bumpMap.wrapT = three.RepeatWrapping;
  textures.push(bumpMap);
  await yieldIfLong();
  if (cancelled()) {
    disposeAll();
    return;
  }

  const bodyGeometry = new three.CylinderGeometry(
    COIN_RADIUS,
    COIN_RADIUS,
    COIN_THICKNESS,
    SEGMENTS,
    1,
    false,
  );
  const lipGeometry = new three.TorusGeometry(
    COIN_RADIUS - LIP_WIDTH / 2,
    LIP_WIDTH / 2,
    8,
    SEGMENTS,
  );
  lipGeometry.rotateX(Math.PI / 2);
  lipGeometry.translate(0, COIN_THICKNESS / 2, 0);
  const backLipGeometry = lipGeometry.clone();
  backLipGeometry.translate(0, -COIN_THICKNESS, 0);
  const faceGeometry = new three.CircleGeometry(FACE_RADIUS, SEGMENTS);
  faceGeometry.rotateX(-Math.PI / 2);
  faceGeometry.rotateY(Math.PI / 2);
  faceGeometry.translate(0, COIN_THICKNESS / 2 + 0.002, 0);
  const backFaceGeometry = faceGeometry.clone();
  backFaceGeometry.rotateX(Math.PI);
  const lipPairGeometry = three.mergeGeometries(
    [lipGeometry, backLipGeometry],
    false,
  );
  const facePairGeometry = three.mergeGeometries(
    [faceGeometry, backFaceGeometry],
    false,
  );
  geometries.push(
    bodyGeometry,
    lipGeometry,
    backLipGeometry,
    lipPairGeometry,
    faceGeometry,
    backFaceGeometry,
    facePairGeometry,
  );

  const ring = new three.Group();
  scene.add(ring);

  const zAxis = new three.Vector3(0, 0, 1);
  const spinQuat = new three.Quaternion();
  const instanceMatrix = new three.Matrix4();
  const coins: {
    anchor: THREE.Group;
    pivot: THREE.Group;
    // Face-on, logo pointing outward from the centre.
    rest: THREE.Quaternion;
    radial: THREE.Vector3;
    lag: number;
    index: number;
  }[] = [];
  // Reveal the ring once every logo is drawn, so faces never pop in one
  // by one. A failed logo still counts, so the ring always shows. The
  // count starts at 1 so logos finishing mid-build cannot reveal early;
  // it is released once setup is done.
  let pendingFaces = 1;
  const logoSettled = coinList.map((coin) => !coin.logo);
  const drawFallbackFaces: (() => void)[] = [];
  let revealStarted = false;
  let revealTimer = 0;
  let ready = false;
  let syncRef: () => void = () => {};
  let updateRef: (dt: number) => void = () => {};
  const reveal = async () => {
    // Compile off the main thread where the browser can; otherwise compile up front.
    if (renderer.extensions.has("KHR_parallel_shader_compile"))
      await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
    if (cancelled()) return;
    updateRef(0);
    renderFrame();
    // The canvas is already drawn at 1% opacity, so one frame is enough for
    // the GPU to upload the textures.
    await new Promise<void>((r) =>
      requestAnimationFrame(() => {
        renderFrame();
        r();
      }),
    );
    if (cancelled()) return;
    onReady();
    ready = true;
    syncRef();
  };
  const faceDone = () => {
    pendingFaces -= 1;
    if (pendingFaces === 0 && !cancelled() && !revealStarted) {
      revealStarted = true;
      reveal().catch(() => {
        if (!cancelled()) options.onError();
      });
    }
  };

  // Stands the coin (a Y-up cylinder) face-on to the camera, logo upright.
  const base = new three.Quaternion().setFromRotationMatrix(
    new three.Matrix4().makeBasis(
      new three.Vector3(0, -1, 0),
      new three.Vector3(0, 0, 1),
      new three.Vector3(-1, 0, 0),
    ),
  );

  // One polished silver border for every coin, glossy like a clear-coated
  // metal finish. The shine lives here, not on the faces.
  const rimMaterial = new three.MeshPhysicalMaterial({
    color: RIM_SILVER,
    metalness: 1,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const edgeMaterial = new three.MeshPhysicalMaterial({
    color: RIM_SILVER,
    metalness: 1,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    bumpMap,
    bumpScale: 0.02,
  });
  const lipMaterial = new three.MeshPhysicalMaterial({
    color: LIP_SILVER,
    metalness: 1,
    roughness: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  materials.push(rimMaterial, edgeMaterial, lipMaterial);

  const bodyMesh = new three.InstancedMesh(
    bodyGeometry,
    [edgeMaterial, rimMaterial, rimMaterial],
    coinList.length,
  );
  bodyMesh.instanceMatrix.setUsage(three.DynamicDrawUsage);
  bodyMesh.frustumCulled = false;
  ring.add(bodyMesh);
  instancedMeshes.push(bodyMesh);
  const lipsMesh = new three.InstancedMesh(
    lipPairGeometry,
    lipMaterial,
    coinList.length,
  );
  lipsMesh.instanceMatrix.setUsage(three.DynamicDrawUsage);
  lipsMesh.frustumCulled = false;
  ring.add(lipsMesh);
  instancedMeshes.push(lipsMesh);

  for (const [index, coin] of coinList.entries()) {
    const theta = (index / coinList.length) * Math.PI * 2;
    const anchor = new three.Group();
    ring.add(anchor);

    const pivot = new three.Group();
    anchor.add(pivot);

    const faceCanvas = createCanvas(faceSize, faceSize);
    const drawFace = (image?: CanvasImageSource) => {
      const context = get2d(faceCanvas);
      if (!context) return;
      context.globalCompositeOperation = "source-over";
      context.clearRect(0, 0, faceSize, faceSize);
      context.fillStyle = coin.face ?? coin.color;
      context.fillRect(0, 0, faceSize, faceSize);
      if (image) {
        const size = faceSize * (coin.markScale ?? 1);
        const dx = (faceSize - size) / 2;
        const dy = (faceSize - size) / 2;
        let source: CanvasImageSource = image;
        if (coin.whiteMark) {
          // 2D `filter` is unreliable on OffscreenCanvas, so recolour on a
          // scratch canvas instead.
          const scratch = createCanvas(faceSize, faceSize);
          const scratchContext = get2d(scratch);
          if (scratchContext) {
            scratchContext.imageSmoothingEnabled = true;
            scratchContext.imageSmoothingQuality = "high";
            // Full size here; markScale applies once, in the final draw.
            scratchContext.drawImage(image, 0, 0, faceSize, faceSize);
            scratchContext.globalCompositeOperation = "source-in";
            scratchContext.fillStyle = "#ffffff";
            scratchContext.fillRect(0, 0, faceSize, faceSize);
            source = scratch;
          }
        }
        context.save();
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.beginPath();
        context.arc(faceSize / 2, faceSize / 2, faceSize / 2, 0, Math.PI * 2);
        context.clip();
        context.drawImage(source, dx, dy, size, size);
        context.restore();
      }
      // Baked studio gradient: hue-preserving multiply, lit top-left.
      context.globalCompositeOperation = "multiply";
      const shade = context.createLinearGradient(0, 0, faceSize, faceSize);
      shade.addColorStop(0, "#ffffff");
      shade.addColorStop(0.5, "#dcdcdc");
      shade.addColorStop(1, "#9a9a9a");
      context.fillStyle = shade;
      context.fillRect(0, 0, faceSize, faceSize);
      context.globalCompositeOperation = "source-over";
      if (!image) {
        context.fillStyle = "#ffffff";
        context.font = `700 ${faceSize * 0.46}px system-ui, sans-serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(
          coin.name.charAt(0).toUpperCase(),
          faceSize / 2,
          faceSize / 2,
        );
      }
    };
    const faceTexture = new three.CanvasTexture(faceCanvas);
    faceTexture.colorSpace = three.SRGBColorSpace;
    faceTexture.anisotropy = anisotropy;
    textures.push(faceTexture);

    const faceMaterial = new three.MeshPhysicalMaterial({
      map: faceTexture,
      color: 0xffffff,
      metalness: 0.2,
      roughness: 0.62,
      // A broad clear-coat glint that only lights up as a face sweeps
      // past the key: the reference's white flash.
      clearcoat: 0.6,
      clearcoatRoughness: 0.3,
      // Own envMap: with only scene.environment, three ignores
      // envMapIntensity. Faces get a little, so the key still leads.
      envMap: target.texture,
      envMapIntensity: 0.3,
    });
    materials.push(faceMaterial);
    drawFallbackFaces[index] = () => {
      drawFace();
      faceTexture.needsUpdate = true;
    };
    if (!coin.logo) drawFallbackFaces[index]();

    const face = new three.Mesh(facePairGeometry, faceMaterial);
    pivot.add(face);

    if (coin.logo) {
      pendingFaces += 1;
      void logos[index].then(
        (image) => {
          if (cancelled()) {
            if (image && "close" in image) image.close();
            return;
          }
          // Without an image this draws the letter face.
          drawFace(image);
          faceTexture.needsUpdate = true;
          // Reduced motion has no loop, so a late logo needs its own frame.
          if (ready) renderFrame();
          if (!logoSettled[index]) {
            logoSettled[index] = true;
            faceDone();
          }
          if (image && "close" in image) image.close();
        },
        () => {
          if (!cancelled()) {
            drawFace();
            faceTexture.needsUpdate = true;
            if (!logoSettled[index]) {
              logoSettled[index] = true;
              faceDone();
            }
          }
        },
      );
    }

    coins.push({
      anchor,
      pivot,
      rest: new three.Quaternion()
        .setFromAxisAngle(zAxis, -theta)
        .multiply(base),
      radial: new three.Vector3(Math.sin(theta), Math.cos(theta), 0),
      lag: ((theta + Math.PI / 2) % Math.PI) - Math.PI / 2,
      index,
    });
    await yieldIfLong();
    if (cancelled()) {
      disposeAll();
      return;
    }
  }

  let targetX = 0;
  let targetY = 0;
  let lastWidth = 0;
  let lastHeight = 0;
  let lastPixelRatio = 0;
  let running = false;
  let raf = 0;
  let last = performance.now();
  // Without the bloom-in, start at the point where every coin has arrived.
  const startAt = options.intro ? 0 : INTRO + INTRO_STAGGER * coinList.length;
  let elapsed = startAt;

  // A slow logo cannot keep the ring hidden forever; it can still replace the
  // letter face when it arrives after the reveal.
  const revealUnsettledLogos = () => {
    if (cancelled()) return;
    for (const [index, coin] of coinList.entries()) {
      if (coin.logo && !logoSettled[index]) {
        drawFallbackFaces[index]?.();
        logoSettled[index] = true;
        faceDone();
      }
    }
  };
  revealTimer = setTimeout(revealUnsettledLogos, 2000) as unknown as number;

  const update = (dt: number) => {
    elapsed += dt;
    // Reduced motion holds the calm clock beat.
    const u = reduced ? 3.6 : elapsed % LOOP;
    const intro = reduced ? 1 : easeOut(Math.min(elapsed / INTRO, 1));
    ring.rotation.z = -elapsed * DRIFT - (1 - intro) * INTRO_SWIRL;
    const ease = 1 - Math.exp(-dt * 5);
    ring.rotation.x += (targetX - ring.rotation.x) * ease;
    ring.rotation.y += (targetY - ring.rotation.y) * ease;
    const radius = track(RADIUS_KEYS, u);
    const pitch = track(PITCH_KEYS, u);
    const lag = track(LAG_KEYS, u);
    for (const coin of coins) {
      const k = reduced
        ? 1
        : easeOut(
            Math.min(
              Math.max((elapsed - coin.index * INTRO_STAGGER) / INTRO, 0),
              1,
            ),
          );
      // Waiting coins stay in the scene, tiny, so their textures upload in the first hidden frame.
      const waiting = !reduced && elapsed < coin.index * INTRO_STAGGER;
      coin.anchor.position
        .copy(coin.radial)
        .multiplyScalar(radius * (INTRO_FROM + (1 - INTRO_FROM) * k));
      coin.anchor.scale.setScalar(
        waiting ? 1e-4 : INTRO_SCALE + (1 - INTRO_SCALE) * k,
      );
      spinQuat.setFromAxisAngle(coin.radial, pitch + lag * coin.lag);
      coin.pivot.quaternion.copy(spinQuat).multiply(coin.rest);
      coin.anchor.updateMatrix();
      coin.pivot.updateMatrix();
      instanceMatrix.copy(coin.anchor.matrix).multiply(coin.pivot.matrix);
      bodyMesh.setMatrixAt(coin.index, instanceMatrix);
      lipsMesh.setMatrixAt(coin.index, instanceMatrix);
    }
    bodyMesh.instanceMatrix.needsUpdate = true;
    lipsMesh.instanceMatrix.needsUpdate = true;
  };
  updateRef = update;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (now - last < MIN_FRAME_MS) return;
    const dt = Math.min((now - last) / 1000, 0.06);
    last = now;
    update(dt);
    renderFrame();
  };

  let started = false;
  const sync = () => {
    const shouldRun = ready && running && !reduced;
    if (shouldRun && !raf) {
      if (!started) {
        started = true;
        elapsed = startAt;
        last = performance.now();
      }
      raf = requestAnimationFrame(frame);
    } else if (!shouldRun && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  syncRef = sync;

  const resize = (width: number, height: number, pixelRatio: number) => {
    if (disposed || !width || !height) return;
    const ratio = Math.min(pixelRatio || 1, 1.5);
    if (
      width === lastWidth &&
      height === lastHeight &&
      ratio === lastPixelRatio
    )
      return;
    lastWidth = width;
    lastHeight = height;
    lastPixelRatio = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // The ring is 19% taller than the section where width allows; on
    // portrait views the width wins and the side gap holds.
    const ringPx = Math.min(RING_RATIO * height, width - SIDE_GAP * 2);
    const scale = ringPx / (RING_EXTENT * 2);
    const halfHeight = height / (2 * scale);
    camera.position.z = halfHeight / HALF_FOV_TAN;
    // Slide the view down so the ring centre sits TOP_GAP plus half the
    // ring below the section top; the lower ring runs under the fade.
    camera.position.y = (TOP_GAP + ringPx / 2 - height / 2) / scale;
    camera.updateProjectionMatrix();
    if (ready) renderFrame();
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearTimeout(revealTimer);
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    disposeAll();
  };

  resize(size.width, size.height, size.pixelRatio);
  update(0);
  sync();
  faceDone();

  return {
    resize,
    setRunning: (value) => {
      running = value;
      sync();
    },
    setLean: (nx, ny) => {
      targetX = -ny * MAX_LEAN;
      targetY = nx * MAX_LEAN;
    },
    dispose,
  };
}
