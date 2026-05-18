import * as THREE from "three";

export interface RayHitResult {
  point: THREE.Vector3;
  face: THREE.Face;
  uv: THREE.Vector2;
  faceIndex: number;
  modelIndex: number;
  mesh: THREE.Mesh;
}

export function screenToRay(
  mouseX: number,
  mouseY: number,
  viewportWidth: number,
  viewportHeight: number,
  camera: THREE.Camera
): THREE.Ray {
  const x_ndc = (2 * mouseX / viewportWidth) - 1;
  const y_ndc = 1 - (2 * mouseY / viewportHeight);

  const ndc = new THREE.Vector3(x_ndc, y_ndc, -1);
  ndc.unproject(camera);

  const direction = ndc.sub(camera.position).normalize();

  return new THREE.Ray(camera.position, direction);
}

export function raycastModels(
  ray: THREE.Ray,
  models: THREE.Group[],
  pixelSize: number = 1
): RayHitResult | null {
  let closestHit: RayHitResult | null = null;
  let closestDistance = Infinity;

  for (let modelIndex = 0; modelIndex < models.length; modelIndex++) {
    const model = models[modelIndex];

    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (!child.geometry) return;

      const intersects = ray.intersectObject(child, false);

      for (const hit of intersects) {
        if (hit.distance < closestDistance && hit.face && hit.uv) {
          closestDistance = hit.distance;
          closestHit = {
            point: hit.point.clone(),
            face: hit.face,
            uv: hit.uv.clone(),
            faceIndex: hit.faceIndex || 0,
            modelIndex,
            mesh: child,
          };
        }
      }
    });
  }

  return closestHit;
}

export function raycastMesh(
  ray: THREE.Ray,
  mesh: THREE.Mesh
): { point: THREE.Vector3; face: THREE.Face; uv: THREE.Vector2 } | null {
  if (!mesh.geometry) return null;

  const intersects = ray.intersectObject(mesh, false);

  if (intersects.length > 0 && intersects[0].face && intersects[0].uv) {
    return {
      point: intersects[0].point.clone(),
      face: intersects[0].face,
      uv: intersects[0].uv.clone(),
    };
  }

  return null;
}

export function getMousePositionInCanvas(
  event: MouseEvent,
  canvas: HTMLCanvasElement
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

export function getRayFromMouseEvent(
  event: MouseEvent,
  canvas: HTMLCanvasElement,
  camera: THREE.Camera
): THREE.Ray {
  const pos = getMousePositionInCanvas(event, canvas);
  return screenToRay(pos.x, pos.y, canvas.width, canvas.height, camera);
}