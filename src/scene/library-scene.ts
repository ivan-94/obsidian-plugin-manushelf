import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

import { createBookCoverTexture } from "./book-cover-texture";
import { layoutBooks, resolveSceneProfile, type SceneProfileConfig } from "./scene-layout";
import type { LibrarySceneAssetUrls, LibrarySceneTheme, SceneBook } from "./types";
import type { ResolvedMotionMode } from "../motion/motion-policy";
import type { RenderingQuality } from "../settings-model";

interface SurfaceMaps {
  normal: THREE.Texture;
  roughness: THREE.Texture;
  ao: THREE.Texture;
}

interface LoadedAssets {
  shelf: GLTF;
  hardcover: GLTF;
  paperback: GLTF;
  wood: SurfaceMaps & { color: THREE.Texture };
  cloth: SurfaceMaps & { paper: THREE.Texture };
  leather: SurfaceMaps;
}

interface BookInstance {
  book: SceneBook;
  root: THREE.Group;
  basePosition: THREE.Vector3;
  baseScale: THREE.Vector3;
  coverTexture: THREE.Texture;
  artworkMaterial?: THREE.MeshPhysicalMaterial;
  coverMixer?: THREE.AnimationMixer;
  coverAction?: THREE.AnimationAction;
  coverAnimationRemaining: number;
}

export interface LibrarySceneOptions {
  assets: LibrarySceneAssetUrls;
  continuous?: boolean;
  theme?: LibrarySceneTheme;
  quality?: RenderingQuality;
  onReady?: () => void;
  onError?: (error: Error) => void;
  onSelect?: (book: SceneBook, openInNewLeaf: boolean) => void;
}

const COVER_COLORS = ["#315047", "#d8cbb2", "#304866", "#738995", "#9a5c49"] as const;
const COVER_OPEN_DURATION_SECONDS = 0.78;
const COVER_CLOSE_DURATION_SECONDS = 0.52;

export type SceneTransitionResult = "completed" | "cancelled";

interface SceneTransition {
  kind: "open" | "restore";
  bookId: string;
  resolve: (result: SceneTransitionResult) => void;
}

function visualSeed(id: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function sameBooks(left: SceneBook[], right: SceneBook[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((book, index) => {
    const other = right[index];
    return other !== undefined &&
      book.id === other.id &&
      book.title === other.title &&
      book.subtitle === other.subtitle &&
      book.coverUrl === other.coverUrl &&
      book.accent === other.accent &&
      book.material === other.material &&
      book.navigable === other.navigable;
  });
}

function ensureAoUv(mesh: THREE.Mesh): void {
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const uv = geometry.getAttribute("uv");
  if (uv && !geometry.getAttribute("uv1")) geometry.setAttribute("uv1", uv);
}

function tuneTexture(texture: THREE.Texture, color = false): THREE.Texture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function transformedTexture(source: THREE.Texture, horizontal: boolean, seed: number): THREE.Texture {
  const texture = source.clone();
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.center.set(0.5, 0.5);
  texture.rotation = horizontal ? Math.PI / 2 : 0;
  texture.repeat.set(horizontal ? 2.2 : 1.35, horizontal ? 1.25 : 1.8);
  texture.offset.set((seed * 0.173) % 1, (seed * 0.097) % 1);
  texture.needsUpdate = true;
  return texture;
}

function isMesh(value: THREE.Object3D): value is THREE.Mesh {
  return (value as THREE.Mesh).isMesh === true;
}

export class LibraryScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private readonly pointer = new THREE.Vector2(10, 10);
  private readonly raycaster = new THREE.Raycaster();
  private readonly bookLayer = new THREE.Group();
  private readonly materialResources = new Set<THREE.Material>();
  private readonly woodMaterials = new Set<THREE.MeshPhysicalMaterial>();
  private readonly brassMaterials = new Set<THREE.MeshPhysicalMaterial>();
  private readonly textureResources = new Set<THREE.Texture>();
  private readonly options: LibrarySceneOptions;
  private readonly resizeObserver: ResizeObserver;
  private readonly directionalLight: THREE.DirectionalLight;
  private readonly hemisphereLight: THREE.HemisphereLight;
  private shelf?: THREE.Group;
  private assets?: LoadedAssets;
  private books: SceneBook[] = [];
  private bookInstances: BookInstance[] = [];
  private profile: SceneProfileConfig = resolveSceneProfile(1024);
  private hoveredIndex = -1;
  private selectedIndex = -1;
  private animationFrame?: number;
  private lastFrameTime = performance.now();
  private disposed = false;
  private theme: LibrarySceneTheme = "light";
  private transition?: SceneTransition;

  constructor(private readonly canvas: HTMLCanvasElement, options: LibrarySceneOptions) {
    this.options = options;
    const quality = options.quality ?? "auto";
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== "battery",
      alpha: false,
      powerPreference: quality === "high" ? "high-performance" : "default",
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = quality !== "battery";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.add(this.bookLayer);

    this.directionalLight = new THREE.DirectionalLight(0xfff3df, 3.1);
    this.directionalLight.position.set(-4.6, 10.5, 8.5);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.bias = -0.00015;
    this.directionalLight.shadow.normalBias = 0.025;
    this.directionalLight.shadow.camera.near = 1;
    this.directionalLight.shadow.camera.far = 28;
    this.directionalLight.shadow.camera.left = -7;
    this.directionalLight.shadow.camera.right = 7;
    this.directionalLight.shadow.camera.top = 9;
    this.directionalLight.shadow.camera.bottom = -1;
    this.scene.add(this.directionalLight);
    this.hemisphereLight = new THREE.HemisphereLight(0xfff8ec, 0x796b5d, 0.68);
    this.scene.add(this.hemisphereLight);

    this.camera.position.set(0, 3.75, 16);
    this.camera.lookAt(0, 3.75, 0);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerleave", this.onPointerLeave);
    canvas.addEventListener("click", this.onClick);
    canvas.addEventListener("webglcontextlost", this.onContextLost);
    canvas.addEventListener("webglcontextrestored", this.onContextRestored);
    this.setTheme(options.theme ?? "light");
  }

  setTheme(theme: LibrarySceneTheme): void {
    this.theme = theme;
    const dark = theme === "dark";
    const background = dark ? 0x15191f : 0xf3ede4;
    this.renderer.setClearColor(background, 1);
    this.scene.background = new THREE.Color(background);
    this.renderer.toneMappingExposure = dark ? 0.72 : 1.08;
    this.directionalLight.color.setHex(dark ? 0xe0c9a8 : 0xfff3df);
    this.directionalLight.intensity = dark ? 2.15 : 3.1;
    this.hemisphereLight.color.setHex(dark ? 0x7e8a99 : 0xfff8ec);
    this.hemisphereLight.groundColor.setHex(dark ? 0x201914 : 0x796b5d);
    this.hemisphereLight.intensity = dark ? 0.34 : 0.68;
    this.applyShelfTheme();
    this.requestFrame();
  }

  private applyShelfTheme(): void {
    const dark = this.theme === "dark";
    this.woodMaterials.forEach((material) => {
      material.color.setHex(dark ? 0x8a7560 : 0xe2d3bd);
      material.roughness = dark ? 0.8 : 0.72;
      material.envMapIntensity = dark ? 0.3 : 0.46;
    });
    this.brassMaterials.forEach((material) => {
      material.color.setHex(dark ? 0x8f682f : 0xb78a43);
      material.roughness = dark ? 0.38 : 0.3;
      material.envMapIntensity = dark ? 0.54 : 0.8;
    });
  }

  async initialize(books: SceneBook[]): Promise<void> {
    this.books = books;
    try {
      const textureLoader = new THREE.TextureLoader();
      const gltfLoader = new GLTFLoader();
      const [
        shelf,
        hardcover,
        paperback,
        woodColor,
        woodNormal,
        woodRoughness,
        woodAo,
        paperColor,
        clothNormal,
        clothRoughness,
        clothAo,
        leatherNormal,
        leatherRoughness,
        leatherAo,
        hdr,
      ] = await Promise.all([
        gltfLoader.loadAsync(this.options.assets.shelfModel),
        gltfLoader.loadAsync(this.options.assets.hardcoverModel),
        gltfLoader.loadAsync(this.options.assets.paperbackModel),
        textureLoader.loadAsync(this.options.assets.woodColor),
        textureLoader.loadAsync(this.options.assets.woodNormal),
        textureLoader.loadAsync(this.options.assets.woodRoughness),
        textureLoader.loadAsync(this.options.assets.woodAo),
        textureLoader.loadAsync(this.options.assets.paperColor),
        textureLoader.loadAsync(this.options.assets.clothNormal),
        textureLoader.loadAsync(this.options.assets.clothRoughness),
        textureLoader.loadAsync(this.options.assets.clothAo),
        textureLoader.loadAsync(this.options.assets.leatherNormal),
        textureLoader.loadAsync(this.options.assets.leatherRoughness),
        textureLoader.loadAsync(this.options.assets.leatherAo),
        new RGBELoader().loadAsync(this.options.assets.environment),
      ]);

      const textures = [woodColor, woodNormal, woodRoughness, woodAo, paperColor, clothNormal, clothRoughness, clothAo, leatherNormal, leatherRoughness, leatherAo];
      if (this.disposed) {
        textures.forEach((texture) => texture.dispose());
        hdr.dispose();
        return;
      }
      textures.forEach((texture) => this.textureResources.add(texture));
      tuneTexture(woodColor, true);
      tuneTexture(woodNormal);
      tuneTexture(woodRoughness);
      tuneTexture(woodAo);
      tuneTexture(paperColor, true);
      tuneTexture(clothNormal);
      tuneTexture(clothRoughness);
      tuneTexture(clothAo);
      tuneTexture(leatherNormal);
      tuneTexture(leatherRoughness);
      tuneTexture(leatherAo);

      this.assets = {
        shelf,
        hardcover,
        paperback,
        wood: { color: woodColor, normal: woodNormal, roughness: woodRoughness, ao: woodAo },
        cloth: { paper: paperColor, normal: clothNormal, roughness: clothRoughness, ao: clothAo },
        leather: { normal: leatherNormal, roughness: leatherRoughness, ao: leatherAo },
      };

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const environment = pmrem.fromEquirectangular(hdr).texture;
      this.textureResources.add(environment);
      this.scene.environment = environment;
      hdr.dispose();
      pmrem.dispose();

      this.installShelf();
      this.replaceBooks(books);
      this.resize();
      this.renderer.compile(this.scene, this.camera);
      this.options.onReady?.();
      this.requestFrame();
    } catch (error) {
      const reason = error instanceof Error ? error : new Error(String(error));
      this.options.onError?.(reason);
      throw reason;
    }
  }

  setBooks(books: SceneBook[]): void {
    if (sameBooks(this.books, books)) return;
    this.cancelSelection("books-changed");
    this.books = books;
    if (!this.assets) return;
    this.replaceBooks(books);
    this.layout();
    this.requestFrame();
  }

  select(index: number): void {
    this.beginSelection(index);
    this.requestFrame();
  }

  openBook(bookId: string, motionMode: ResolvedMotionMode): Promise<SceneTransitionResult> {
    const index = this.bookInstances.findIndex((instance) => instance.book.id === bookId);
    if (index < 0 || this.disposed) return Promise.resolve("cancelled");
    this.cancelTransition("cancelled");
    if (motionMode === "reduced") return Promise.resolve("completed");
    this.beginSelection(index);
    this.requestFrame();
    return new Promise((resolve) => {
      this.transition = { kind: "open", bookId, resolve };
    });
  }

  restoreBook(bookId: string, motionMode: ResolvedMotionMode): Promise<void> {
    const selected = this.bookInstances[this.selectedIndex];
    if (!selected || selected.book.id !== bookId || this.disposed) return Promise.resolve();
    this.cancelTransition("cancelled");
    if (motionMode === "reduced") {
      this.snapClosed();
      return Promise.resolve();
    }
    this.beginSelection(-1);
    this.requestFrame();
    return new Promise((resolve) => {
      this.transition = { kind: "restore", bookId, resolve: () => resolve() };
    });
  }

  cancelSelection(_reason: string): void {
    this.cancelTransition("cancelled");
    if (this.selectedIndex >= 0) {
      this.beginSelection(-1);
      this.requestFrame();
    }
  }

  private cancelTransition(result: SceneTransitionResult): void {
    const transition = this.transition;
    this.transition = undefined;
    transition?.resolve(result);
  }

  private snapClosed(): void {
    this.selectedIndex = -1;
    this.bookInstances.forEach((instance) => {
      instance.coverAction?.stop();
      if (instance.coverAction) instance.coverAction.time = 0;
      instance.coverAnimationRemaining = 0;
      instance.root.position.copy(instance.basePosition);
      instance.root.rotation.y = 0;
      instance.root.scale.copy(instance.baseScale);
    });
    this.requestFrame();
  }

  private installShelf(): void {
    if (!this.assets) return;
    this.shelf = cloneSkinned(this.assets.shelf.scene) as THREE.Group;
    let woodIndex = 0;
    this.shelf.traverse((object) => {
      if (!isMesh(object)) return;
      ensureAoUv(object);
      object.castShadow = !object.name.includes("BackPanel");
      object.receiveShadow = true;
      if (object.name.includes("Brass")) {
        const material = this.trackMaterial(new THREE.MeshPhysicalMaterial({ color: 0xb78a43, metalness: 0.88, roughness: 0.3, envMapIntensity: 0.8 }));
        this.brassMaterials.add(material);
        object.material = material;
        return;
      }
      const horizontal = /Shelf_|TopPanel|FrontTrim/.test(object.name);
      object.material = this.createWoodMaterial(horizontal, woodIndex++);
    });
    this.scene.add(this.shelf);
    this.applyShelfTheme();
  }

  private createWoodMaterial(horizontal: boolean, seed: number): THREE.MeshPhysicalMaterial {
    if (!this.assets) throw new Error("Assets are not loaded.");
    const map = transformedTexture(this.assets.wood.color, horizontal, seed);
    const normalMap = transformedTexture(this.assets.wood.normal, horizontal, seed);
    const roughnessMap = transformedTexture(this.assets.wood.roughness, horizontal, seed);
    const aoMap = transformedTexture(this.assets.wood.ao, horizontal, seed);
    [map, normalMap, roughnessMap, aoMap].forEach((texture) => this.textureResources.add(texture));
    const material = this.trackMaterial(new THREE.MeshPhysicalMaterial({
      color: 0xe2d3bd,
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.72,
      roughnessMap,
      aoMap,
      aoMapIntensity: 0.62,
      metalness: 0,
      envMapIntensity: 0.46,
    }));
    this.woodMaterials.add(material);
    return material;
  }

  private replaceBooks(books: SceneBook[]): void {
    for (const instance of this.bookInstances) {
      instance.coverMixer?.stopAllAction();
      instance.coverTexture.dispose();
      this.textureResources.delete(instance.coverTexture);
      instance.root.traverse((object) => {
        if (!isMesh(object)) return;
        if (object.name.includes("Artwork")) object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((value) => {
          value.dispose();
          this.materialResources.delete(value);
        });
      });
      this.bookLayer.remove(instance.root);
    }
    this.bookInstances = [];
    this.hoveredIndex = -1;
    this.selectedIndex = -1;
    if (!this.assets) return;

    books.forEach((book, index) => {
      const seed = visualSeed(book.id);
      const usePaperback = seed % 4 === 1;
      const model = cloneSkinned((usePaperback ? this.assets!.paperback : this.assets!.hardcover).scene) as THREE.Group;
      const root = new THREE.Group();
      root.name = `BookInstance_${index}`;
      root.userData.bookIndex = index;
      root.userData.navigable = book.navigable !== false;
      root.add(model);
      const widthScale = [1.05, 0.97, 1.1, 1.02, 1.08][seed % 5] ?? 1;
      const heightScale = [1.0, 0.96, 1.03, 0.94, 0.99][(seed >>> 3) % 5] ?? 1;
      const depthScale = [1.08, 0.88, 1.0, 0.9, 1.12][(seed >>> 6) % 5] ?? 1;
      root.scale.set(widthScale, heightScale, depthScale);
      root.rotation.z = [0.012, -0.008, 0.007, -0.01, 0.014][(seed >>> 9) % 5] ?? 0;
      const coverTexture = createBookCoverTexture(book, seed);
      this.textureResources.add(coverTexture);
      const artworkMaterial = this.configureBook(model, book, seed, coverTexture, usePaperback);
      const coverClip = usePaperback ? undefined : this.assets!.hardcover.animations.find((clip) => clip.name === "cover_open");
      const coverMixer = coverClip ? new THREE.AnimationMixer(model) : undefined;
      const coverAction = coverMixer && coverClip ? coverMixer.clipAction(coverClip) : undefined;
      if (coverAction) {
        coverAction.setLoop(THREE.LoopOnce, 1);
        coverAction.clampWhenFinished = true;
      }
      const instance: BookInstance = {
        book,
        root,
        basePosition: new THREE.Vector3(),
        baseScale: root.scale.clone(),
        coverTexture,
        artworkMaterial,
        coverMixer,
        coverAction,
        coverAnimationRemaining: 0,
      };
      this.bookInstances.push(instance);
      this.bookLayer.add(root);
      if (book.coverUrl) void this.loadBookCover(instance, book.coverUrl);
    });
    this.layout();
  }

  private configureBook(model: THREE.Group, book: SceneBook, index: number, coverTexture: THREE.Texture, paperback: boolean): THREE.MeshPhysicalMaterial | undefined {
    if (!this.assets) return undefined;
    const surface = book.material === "leather" ? this.assets.leather : this.assets.cloth;
    const baseColor = book.accent ?? COVER_COLORS[index % COVER_COLORS.length] ?? COVER_COLORS[0];
    const coverMaterial = this.trackMaterial(new THREE.MeshPhysicalMaterial({
      color: baseColor,
      normalMap: surface.normal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: book.material === "leather" ? 0.58 : paperback ? 0.82 : 0.74,
      roughnessMap: surface.roughness,
      aoMap: surface.ao,
      aoMapIntensity: 0.42,
      clearcoat: book.material === "leather" ? 0.1 : 0,
      clearcoatRoughness: 0.72,
      envMapIntensity: 0.48,
    }));
    const pageMaterial = this.trackMaterial(new THREE.MeshPhysicalMaterial({
      color: 0xfff4dd,
      map: this.assets.cloth.paper,
      normalMap: this.assets.cloth.normal,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughness: 0.93,
      roughnessMap: this.assets.cloth.roughness,
      aoMap: this.assets.cloth.ao,
      aoMapIntensity: 0.24,
      envMapIntensity: 0.22,
    }));
    const foilMaterial = this.trackMaterial(new THREE.MeshPhysicalMaterial({ color: 0xd2aa59, metalness: 0.9, roughness: 0.26, envMapIntensity: 0.82 }));

    model.traverse((object) => {
      if (!isMesh(object)) return;
      ensureAoUv(object);
      object.castShadow = true;
      object.receiveShadow = true;
      if (object.name.startsWith("Page")) object.material = pageMaterial;
      else if (object.name.startsWith("Foil")) object.material = foilMaterial;
      else object.material = coverMaterial;
    });

    if (paperback) {
      const artworkGeometry = new THREE.PlaneGeometry(1.13, 1.84);
      const artworkMaterial = this.trackMaterial(new THREE.MeshPhysicalMaterial({
        map: coverTexture,
        normalMap: surface.normal,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughness: 0.8,
        roughnessMap: surface.roughness,
        envMapIntensity: 0.45,
        side: THREE.DoubleSide,
      }));
      const artwork = new THREE.Mesh(artworkGeometry, artworkMaterial);
      artwork.name = "PaperbackArtwork";
      artwork.position.set(0, 1.02, 0.151);
      artwork.castShadow = false;
      artwork.receiveShadow = true;
      model.add(artwork);
      return artworkMaterial;
    }

    const cover = model.getObjectByName("CoverFront");
    if (!cover || !isMesh(cover)) return undefined;
    cover.geometry.computeBoundingBox();
    const bounds = cover.geometry.boundingBox;
    if (!bounds) return undefined;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);
    const artworkGeometry = new THREE.PlaneGeometry(size.x * 0.9, size.y * 0.9);
    const uv = artworkGeometry.getAttribute("uv");
    artworkGeometry.setAttribute("uv1", uv);
    const artworkMaterial = this.trackMaterial(new THREE.MeshPhysicalMaterial({
      map: coverTexture,
      normalMap: surface.normal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: book.material === "leather" ? 0.58 : paperback ? 0.8 : 0.72,
      roughnessMap: surface.roughness,
      envMapIntensity: 0.5,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }));
    const artwork = new THREE.Mesh(artworkGeometry, artworkMaterial);
    artwork.name = "CoverArtwork";
    artwork.position.set(center.x, center.y, bounds.max.z + 0.004);
    artwork.castShadow = false;
    artwork.receiveShadow = true;
    cover.add(artwork);
    const reverseArtwork = artwork.clone();
    reverseArtwork.name = "CoverArtworkReverse";
    reverseArtwork.position.z = bounds.min.z - 0.004;
    reverseArtwork.rotation.y = Math.PI;
    cover.add(reverseArtwork);
    return artworkMaterial;
  }

  private async loadBookCover(instance: BookInstance, url: string): Promise<void> {
    try {
      const texture = await new THREE.TextureLoader().loadAsync(url);
      if (this.disposed || !this.bookInstances.includes(instance)) {
        texture.dispose();
        return;
      }
      tuneTexture(texture, true);
      this.textureResources.add(texture);
      this.textureResources.delete(instance.coverTexture);
      instance.coverTexture.dispose();
      instance.coverTexture = texture;
      if (instance.artworkMaterial) {
        instance.artworkMaterial.map = texture;
        instance.artworkMaterial.needsUpdate = true;
      }
      this.requestFrame();
    } catch {
      // The deterministic generated cover remains visible and Catalog exposes the diagnostic.
    }
  }

  private layout(): void {
    const positions = layoutBooks(this.bookInstances.length, this.profile.columns, this.profile.shelfWidth);
    positions.forEach((position) => {
      const instance = this.bookInstances[position.index];
      if (!instance) return;
      instance.basePosition.set(position.x, position.y, position.z);
      if (instance.root.position.lengthSq() === 0) instance.root.position.copy(instance.basePosition);
    });
  }

  private configureShelfWidth(width: number): void {
    if (!this.shelf) return;
    this.shelf.traverse((object) => {
      if (/^BackPanel$/.test(object.name)) object.scale.x = width / 10.0;
      else if (/^Shelf_/.test(object.name) || object.name === "TopPanel") object.scale.x = width / 10.2;
      else if (/^FrontTrim_/.test(object.name)) object.scale.x = width / 10.28;
      else if (/^BrassInlay_/.test(object.name)) object.scale.x = Math.max(0.1, (width - 0.06) / 9.94);
      else if (object.name === "SideLeft") object.position.x = -(width / 2 + 0.18);
      else if (object.name === "SideRight") object.position.x = width / 2 + 0.18;
    });
  }

  private resize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.profile = resolveSceneProfile(width);
    const qualityCap = this.options.quality === "battery"
      ? 1
      : this.options.quality === "balanced"
        ? 1.5
        : this.options.quality === "high"
          ? 2
          : this.profile.dprCap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityCap));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * this.camera.aspect);
    const exteriorWidth = this.profile.shelfWidth + 0.72;
    const visualHeight = 8.05;
    const distance = Math.max(
      exteriorWidth / 2 / Math.tan(horizontalFov / 2),
      visualHeight / 2 / Math.tan(verticalFov / 2),
    ) * 1.04;
    this.camera.position.set(0, 3.78, distance);
    this.camera.lookAt(0, 3.72, 0.08);
    this.camera.updateProjectionMatrix();
    this.directionalLight.shadow.mapSize.set(this.profile.shadowMapSize, this.profile.shadowMapSize);
    this.configureShelfWidth(this.profile.shelfWidth);
    this.layout();
    this.requestFrame();
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    const next = this.pickBookIndex(event.clientX, event.clientY);
    if (next !== this.hoveredIndex) {
      this.hoveredIndex = next;
      this.canvas.classList.toggle("is-book-hovered", next >= 0);
      this.requestFrame();
    }
  };

  private readonly onPointerLeave = (): void => {
    this.hoveredIndex = -1;
    this.canvas.classList.remove("is-book-hovered");
    this.requestFrame();
  };

  private readonly onClick = (event: MouseEvent): void => {
    const index = this.pickBookIndex(event.clientX, event.clientY);
    if (index < 0) return;
    const instance = this.bookInstances[index];
    if (!instance || instance.book.navigable === false) return;
    this.options.onSelect?.(instance.book, event.metaKey || event.ctrlKey);
  };

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault();
    this.cancelSelection("webgl-context-lost");
    this.options.onError?.(new Error("WebGL context was lost."));
  };

  private readonly onContextRestored = (): void => {
    this.requestFrame();
  };

  private beginSelection(index: number): void {
    const previousIndex = this.selectedIndex;
    const previous = previousIndex >= 0 ? this.bookInstances[previousIndex] : undefined;
    if (previous && previousIndex !== index) this.closeCover(previous);
    if (index < 0 || index >= this.bookInstances.length) {
      this.selectedIndex = -1;
      this.requestFrame();
      return;
    }
    this.selectedIndex = index;
    const instance = this.bookInstances[index];
    if (!instance?.coverAction) return;
    instance.coverAction.reset();
    instance.coverAction.setEffectiveTimeScale(
      instance.coverAction.getClip().duration / COVER_OPEN_DURATION_SECONDS,
    );
    instance.coverAction.play();
    instance.coverAnimationRemaining = COVER_OPEN_DURATION_SECONDS;
  }

  private closeCover(instance: BookInstance): void {
    const action = instance.coverAction;
    if (!action) return;
    action.reset();
    action.time = action.getClip().duration;
    action.setEffectiveTimeScale(
      -action.getClip().duration / COVER_CLOSE_DURATION_SECONDS,
    );
    action.play();
    instance.coverAnimationRemaining = COVER_CLOSE_DURATION_SECONDS;
  }

  private pickBookIndex(clientX: number, clientY: number): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return -1;
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObjects(this.bookLayer.children, true)[0]?.object;
    const root = this.findBookRoot(hit);
    return root ? Number(root.userData.bookIndex) : -1;
  }

  private findBookRoot(start?: THREE.Object3D): THREE.Group | undefined {
    let current = start;
    while (current && current !== this.bookLayer) {
      if (typeof current.userData.bookIndex === "number") return current as THREE.Group;
      current = current.parent ?? undefined;
    }
    return undefined;
  }

  private requestFrame(): void {
    if (this.animationFrame !== undefined || this.disposed) return;
    this.animationFrame = requestAnimationFrame(this.renderFrame);
  }

  private readonly renderFrame = (time: number): void => {
    this.animationFrame = undefined;
    const delta = Math.min(0.05, Math.max(0.001, (time - this.lastFrameTime) / 1000));
    this.lastFrameTime = time;
    const ease = 1 - Math.exp(-delta * 13);
    let unsettled = false;

    this.bookInstances.forEach((instance, index) => {
      const selected = index === this.selectedIndex;
      const hovered = index === this.hoveredIndex;
      if (instance.coverMixer && instance.coverAnimationRemaining > 0) {
        instance.coverMixer.update(delta);
        instance.coverAnimationRemaining = Math.max(0, instance.coverAnimationRemaining - delta);
        unsettled = true;
      }
      const target = instance.basePosition.clone();
      if (selected) {
        target.x = THREE.MathUtils.lerp(instance.basePosition.x, 0, 0.82);
        target.y = THREE.MathUtils.lerp(instance.basePosition.y, 3.8, 0.86);
        target.z += 1.25;
      } else {
        target.z += hovered ? 0.18 : 0;
        target.y += hovered ? 0.025 : 0;
      }
      const targetRotation = selected ? -0.07 : hovered ? -0.018 : 0;
      const targetScale = instance.baseScale.clone().multiplyScalar(selected ? 1.05 : hovered ? 1.012 : 1);
      instance.root.position.lerp(target, ease);
      instance.root.rotation.y = THREE.MathUtils.lerp(instance.root.rotation.y, targetRotation, ease);
      instance.root.scale.lerp(targetScale, ease);
      if (instance.root.position.distanceToSquared(target) > 0.000002 || Math.abs(instance.root.rotation.y - targetRotation) > 0.0003 || instance.root.scale.distanceToSquared(targetScale) > 0.000002) {
        unsettled = true;
      }
    });
    this.renderer.render(this.scene, this.camera);
    if (!unsettled && this.transition) {
      const transition = this.transition;
      this.transition = undefined;
      transition.resolve("completed");
    }
    if (unsettled || this.options.continuous) this.requestFrame();
  };

  private trackMaterial<T extends THREE.Material>(material: T): T {
    this.materialResources.add(material);
    return material;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelTransition("cancelled");
    if (this.animationFrame !== undefined) cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.canvas.removeEventListener("click", this.onClick);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.replaceBooks([]);
    this.materialResources.forEach((material) => material.dispose());
    this.woodMaterials.clear();
    this.brassMaterials.clear();
    this.textureResources.forEach((texture) => texture.dispose());
    this.materialResources.clear();
    this.textureResources.clear();
    this.renderer.dispose();
  }
}
