import * as THREE from "three";

export class ViewportManager {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public models: THREE.Group[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private animationId: number | null = null;
  private zoom: number = 1;
  private rotation: { x: number; y: number } = { x: 0, y: 0 };
  private isDragging: boolean = false;
  private lastMouse: { x: number; y: number } = { x: 0, y: 0 };

  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);

    this.camera = new THREE.PerspectiveCamera(
      45,
      1,
      0.1,
      1000
    );
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
    });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = false;

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.0);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 7);
    this.scene.add(directionalLight);

    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.3);
    directionalLight2.position.set(-5, 5, -7);
    this.scene.add(directionalLight2);
  }

  init(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.canvas.width = canvas.clientWidth;
    this.canvas.height = canvas.clientHeight;
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);

    canvas.parentElement?.style.position = "relative";
    canvas.parentElement?.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.position = "absolute";
    this.renderer.domElement.style.top = "0";
    this.renderer.domElement.style.left = "0";

    this.setupControls();
  }

  private setupControls(): void {
    if (!this.canvas) return;

    this.canvas.addEventListener("mousedown", (e) => {
      this.isDragging = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener("mouseup", () => {
      this.isDragging = false;
    });

    this.canvas.addEventListener("mouseleave", () => {
      this.isDragging = false;
    });

    this.canvas.addEventListener("mousemove", (e) => {
      if (!this.isDragging) return;

      const deltaX = e.clientX - this.lastMouse.x;
      const deltaY = e.clientY - this.lastMouse.y;

      this.rotation.y += deltaX * 0.01;
      this.rotation.x += deltaY * 0.01;

      this.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.rotation.x));

      this.updateModelRotation();
      this.lastMouse = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom = Math.max(0.5, Math.min(4, this.zoom - e.deltaY * 0.001));
      this.camera.position.z = 10 / this.zoom;
    });
  }

  private updateModelRotation(): void {
    for (const model of this.models) {
      model.rotation.y = this.rotation.y;
      model.rotation.x = this.rotation.x;
    }
  }

  resize(width: number, height: number): void {
    if (!this.canvas) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  addModel(model: THREE.Group): void {
    this.models.push(model);
    this.scene.add(model);
  }

  removeModel(index: number): void {
    if (index >= 0 && index < this.models.length) {
      this.scene.remove(this.models[index]);
      this.models.splice(index, 1);
    }
  }

  clearModels(): void {
    for (const model of this.models) {
      this.scene.remove(model);
    }
    this.models = [];
  }

  updateTexture(modelIndex: number, textureIndex: number, texture: THREE.Texture): void {
    if (modelIndex >= 0 && modelIndex < this.models.length) {
      const model = this.models[modelIndex];
      model.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material) {
          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
          if (textureIndex < materials.length) {
            materials[textureIndex].map = texture;
            materials[textureIndex].needsUpdate = true;
          }
        }
      });
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
    }

    for (const model of this.models) {
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.geometry) child.geometry.dispose();
          if (child.material) {
            if (Array.isArray(child.material)) {
              for (const mat of child.material) {
                if (mat.map) mat.map.dispose();
                mat.dispose();
              }
            } else {
              if (child.material.map) child.material.map.dispose();
              child.material.dispose();
            }
          }
        }
      });
    }

    this.renderer.dispose();
  }

  getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }

  resetView(): void {
    this.rotation = { x: 0, y: 0 };
    this.zoom = 1;
    this.camera.position.set(0, 5, 10);
    this.camera.lookAt(0, 0, 0);
    this.updateModelRotation();
  }

  rotateLeft(): void {
    this.rotation.y -= Math.PI / 4;
    this.updateModelRotation();
  }

  rotateRight(): void {
    this.rotation.y += Math.PI / 4;
    this.updateModelRotation();
  }

  setZoom(value: number): void {
    this.zoom = Math.max(0.5, Math.min(4, value));
    this.camera.position.z = 10 / this.zoom;
  }

  getZoom(): number {
    return this.zoom;
  }
}