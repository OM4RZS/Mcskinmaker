import * as THREE from "three";

export function resolveUVFromHit(
  hitPoint: THREE.Vector3,
  mesh: THREE.Mesh
): THREE.Vector2 | null {
  if (!mesh.geometry || !mesh.geometry.attributes.uv) {
    return hitPoint.clone().multiplyScalar(1 / 16);
  }

  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const index = geometry.index;

  if (!index) return null;

  const intersects = new THREE.Raycaster().setFromCenterAndSize(
    new THREE.Vector3(hitPoint.x, hitPoint.y, hitPoint.z),
    new THREE.Vector3(0.1, 0.1, 0.1)
  );

  const ray = intersects.ray;

  const tempGeometry = new THREE.BufferGeometry();
  tempGeometry.setAttribute("position", position);
  tempGeometry.setIndex(index);

  const meshIntersections = ray.intersectObject(new THREE.Mesh(tempGeometry));

  if (meshIntersections.length > 0 && meshIntersections[0].uv) {
    tempGeometry.dispose();
    return meshIntersections[0].uv.clone();
  }

  tempGeometry.dispose();

  return new THREE.Vector2(
    ((hitPoint.x - Math.floor(hitPoint.x / 1) * 1) % 1),
    ((hitPoint.z - Math.floor(hitPoint.z / 1) * 1) % 1)
  );
}

export function uvToCanvasPixel(
  U: number,
  V: number,
  textureWidth: number,
  textureHeight: number
): [number, number] {
  const Xp = Math.round((U / 16) * textureWidth);
  const Yp = Math.round((V / 16) * textureHeight);

  return [
    Math.max(0, Math.min(Xp, textureWidth - 1)),
    Math.max(0, Math.min(Yp, textureHeight - 1)),
  ];
}

export function canvasPixelToUV(
  Xp: number,
  Yp: number,
  textureWidth: number,
  textureHeight: number
): [number, number] {
  const U = (Xp / textureWidth) * 16;
  const V = (Yp / textureHeight) * 16;

  return [U, V];
}

export function getUVFromMousePosition(
  mouseX: number,
  mouseY: number,
  canvasWidth: number,
  canvasHeight: number,
  textureWidth: number,
  textureHeight: number
): [number, number] | null {
  const pixelX = Math.floor((mouseX / canvasWidth) * textureWidth);
  const pixelY = Math.floor((mouseY / canvasHeight) * textureHeight);

  if (pixelX < 0 || pixelX >= textureWidth || pixelY < 0 || pixelY >= textureHeight) {
    return null;
  }

  return canvasPixelToUV(pixelX, pixelY, textureWidth, textureHeight);
}

export function highlightModelFace(
  model: THREE.Group,
  faceIndex: number,
  highlight: boolean = true
): void {
  let currentFace = 0;

  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;

    if (currentFace === faceIndex && child.material) {
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      for (const mat of materials) {
        if (highlight) {
          (mat as THREE.MeshLambertMaterial).emissive = new THREE.Color(0x444444);
        } else {
          (mat as THREE.MeshLambertMaterial).emissive = new THREE.Color(0x000000);
        }
      }
    }

    currentFace++;
  });
}

export function getFaceNameFromUV(uv: THREE.Vector2, faceIndex: number): string {
  const faces = ["down", "up", "north", "south", "west", "east"];

  if (faceIndex >= 0 && faceIndex < faces.length) {
    return faces[faceIndex];
  }

  return "unknown";
}

export function createCrosshairUV(
  uvX: number,
  uvY: number,
  crosshairSize: number = 0.5
): { u1: number; v1: number; u2: number; v2: number } {
  return {
    u1: Math.max(0, uvX - crosshairSize / 2),
    v1: Math.max(0, uvY - crosshairSize / 2),
    u2: Math.min(16, uvX + crosshairSize / 2),
    v2: Math.min(16, uvY + crosshairSize / 2),
  };
}

export interface UVHighlight {
  faceIndex: number;
  uvRect: { u1: number; v1: number; u2: number; v2: number };
  pixelRect: { x1: number; y1: number; x2: number; y2: number };
}

export function calculateUVHighlight(
  uv: THREE.Vector2,
  textureWidth: number,
  textureHeight: number,
  highlightSize: number = 1.0
): UVHighlight {
  const [pixelX, pixelY] = uvToCanvasPixel(uv.x, uv.y, textureWidth, textureHeight);

  const crosshairUV = createCrosshairUV(uv.x, uv.y, highlightSize);

  return {
    faceIndex: 0,
    uvRect: crosshairUV,
    pixelRect: {
      x1: Math.max(0, pixelX - Math.floor(highlightSize / 2)),
      y1: Math.max(0, pixelY - Math.floor(highlightSize / 2)),
      x2: Math.min(textureWidth - 1, pixelX + Math.ceil(highlightSize / 2)),
      y2: Math.min(textureHeight - 1, pixelY + Math.ceil(highlightSize / 2)),
    },
  };
}