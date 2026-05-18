import * as THREE from "three";
import { RayHitResult, screenToRay, raycastModels } from "./RayPicker";
import { uvToCanvasPixel, canvasPixelToUV, calculateUVHighlight } from "./UVResolver";

export interface UVSyncState {
  lastCanvasPixel: { x: number; y: number } | null;
  last3DHit: RayHitResult | null;
  highlightedMesh: THREE.Mesh | null;
}

export class UVSyncController {
  private viewportRef: HTMLElement | null = null;
  private canvasRef: HTMLCanvasElement | null = null;
  private models: THREE.Group[] = [];
  private camera: THREE.Camera | null = null;
  private state: UVSyncState = {
    lastCanvasPixel: null,
    last3DHit: null,
    highlightedMesh: null,
  };

  private on3DTo2DCallback: ((pixel: { x: number; y: number }) => void) | null = null;
  private on2DTo3DCallback: ((uv: { u: number; v: number }) => void) | null = null;

  bindViewport(element: HTMLElement, models: THREE.Group[], camera: THREE.Camera): void {
    this.viewportRef = element;
    this.models = models;
    this.camera = camera;

    this.viewportRef.addEventListener("mousemove", this.handleViewportMouseMove.bind(this));
  }

  bindCanvas(canvas: HTMLCanvasElement, textureWidth: number, textureHeight: number): void {
    this.canvasRef = canvas;
    this.canvasRef.addEventListener("mousemove", this.handleCanvasMouseMove.bind(this));
  }

  on3DTo2D(callback: (pixel: { x: number; y: number }) => void): void {
    this.on3DTo2DCallback = callback;
  }

  on2DTo3D(callback: (uv: { u: number; v: number }) => void): void {
    this.on2DTo3DCallback = callback;
  }

  private handleViewportMouseMove(event: MouseEvent): void {
    if (!this.viewportRef || !this.camera) return;

    const rect = this.viewportRef.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const ray = screenToRay(
      mouseX,
      mouseY,
      rect.width,
      rect.height,
      this.camera
    );

    const hit = raycastModels(ray, this.models);

    if (hit) {
      this.state.last3DHit = hit;
      this.clearHighlight();

      const materials = hit.mesh.material;
      const mats = Array.isArray(materials) ? materials : [materials];
      for (const mat of mats) {
        if ("emissive" in mat) {
          mat.emissive.setHex(0x333333);
        }
      }
      this.state.highlightedMesh = hit.mesh;

      if (hit.uv) {
        const [pixelX, pixelY] = uvToCanvasPixel(
          hit.uv.x * 16,
          hit.uv.y * 16,
          16,
          16
        );

        this.state.lastCanvasPixel = { x: pixelX, y: pixelY };

        if (this.on3DTo2DCallback) {
          this.on3DTo2DCallback({ x: pixelX, y: pixelY });
        }
      }
    } else {
      this.clearHighlight();
      this.state.lastCanvasPixel = null;
    }
  }

  private handleCanvasMouseMove(event: MouseEvent): void {
    if (!this.canvasRef) return;

    const rect = this.canvasRef.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const scaleX = this.canvasRef.width / rect.width;
    const scaleY = this.canvasRef.height / rect.height;

    const pixelX = Math.floor(mouseX * scaleX);
    const pixelY = Math.floor(mouseY * scaleY);

    this.state.lastCanvasPixel = { x: pixelX, y: pixelY };

    const [U, V] = canvasPixelToUV(pixelX, pixelY, 16, 16);

    if (this.on2DTo3DCallback) {
      this.on2DTo3DCallback({ u: U, v: V });
    }

    this.highlight3DFaceAtUV(U, V);
  }

  private highlight3DFaceAtUV(U: number, V: number): void {
    this.clearHighlight();

    for (const model of this.models) {
      model.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        if (!child.geometry) return;

        const intersects = new THREE.Raycaster().intersectObject(child);

        if (intersects.length > 0 && intersects[0].uv) {
          const hitUV = intersects[0].uv;

          const uvDist = Math.sqrt(
            Math.pow(hitUV.x - U / 16, 2) + Math.pow(hitUV.y - V / 16, 2)
          );

          if (uvDist < 0.1) {
            const materials = child.material;
            const mats = Array.isArray(materials) ? materials : [materials];
            for (const mat of mats) {
              if ("emissive" in mat) {
                mat.emissive.setHex(0x555555);
              }
            }
            this.state.highlightedMesh = child;
          }
        }
      });
    }
  }

  private clearHighlight(): void {
    if (this.state.highlightedMesh) {
      const materials = this.state.highlightedMesh.material;
      const mats = Array.isArray(materials) ? materials : [materials];
      for (const mat of mats) {
        if ("emissive" in mat) {
          mat.emissive.setHex(0x000000);
        }
      }
      this.state.highlightedMesh = null;
    }
  }

  getState(): UVSyncState {
    return { ...this.state };
  }

  dispose(): void {
    if (this.viewportRef) {
      this.viewportRef.removeEventListener("mousemove", this.handleViewportMouseMove.bind(this));
    }
    if (this.canvasRef) {
      this.canvasRef.removeEventListener("mousemove", this.handleCanvasMouseMove.bind(this));
    }
    this.clearHighlight();
  }
}

export function createUVSyncController(): UVSyncController {
  return new UVSyncController();
}