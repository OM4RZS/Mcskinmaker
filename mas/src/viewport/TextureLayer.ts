import * as THREE from "three";

export enum RenderLayer {
  OPAQUE = "opaque",
  CUTOUT = "cutout",
  TRANSLUCENT = "translucent",
}

export interface TextureAnalysis {
  layer: RenderLayer;
  hasPartialAlpha: boolean;
  hasFullyTransparent: boolean;
  hasFullyOpaque: boolean;
}

export function analyzeTextureAlpha(imageData: ImageData | HTMLImageElement): TextureAnalysis {
  let hasFullyTransparent = false;
  let hasFullyOpaque = false;
  let hasPartialAlpha = false;

  if (imageData instanceof HTMLImageElement) {
    const canvas = document.createElement("canvas");
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      return {
        layer: RenderLayer.OPAQUE,
        hasPartialAlpha: false,
        hasFullyTransparent: false,
        hasFullyOpaque: true,
      };
    }

    ctx.drawImage(imageData, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return analyzeTextureAlpha(imgData);
  }

  const data = imageData.data;

  for (let i = 3; i < data.length; i += 4) {
    const alpha = data[i];

    if (alpha === 0) {
      hasFullyTransparent = true;
    } else if (alpha === 255) {
      hasFullyOpaque = true;
    } else {
      hasPartialAlpha = true;
    }

    if (hasPartialAlpha && hasFullyOpaque && hasFullyTransparent) {
      break;
    }
  }

  let layer: RenderLayer;
  if (hasPartialAlpha) {
    layer = RenderLayer.TRANSLUCENT;
  } else if (hasFullyTransparent && hasFullyOpaque) {
    layer = RenderLayer.CUTOUT;
  } else {
    layer = RenderLayer.OPAQUE;
  }

  return {
    layer,
    hasPartialAlpha,
    hasFullyTransparent,
    hasFullyOpaque,
  };
}

export function createMaterialForLayer(
  layer: RenderLayer,
  texture: THREE.Texture
): THREE.Material {
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;

  switch (layer) {
    case RenderLayer.OPAQUE:
      return new THREE.MeshLambertMaterial({
        map: texture,
        transparent: false,
        side: THREE.FrontSide,
      });

    case RenderLayer.CUTOUT:
      return new THREE.MeshLambertMaterial({
        map: texture,
        transparent: false,
        alphaTest: 0.5,
        side: THREE.FrontSide,
      });

    case RenderLayer.TRANSLUCENT:
      return new THREE.MeshLambertMaterial({
        map: texture,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

    default:
      return new THREE.MeshLambertMaterial({
        map: texture,
        transparent: false,
        side: THREE.FrontSide,
      });
  }
}

export function createTextureFromBuffer(
  buffer: ImageData,
  texture: THREE.Texture
): void {
  const canvas = document.createElement("canvas");
  canvas.width = buffer.width;
  canvas.height = buffer.height;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.putImageData(buffer, 0, 0);
    texture.image = canvas;
    texture.needsUpdate = true;
  }
}

export function createNearestFilteredTexture(
  image: HTMLImageElement | HTMLCanvasElement
): THREE.Texture {
  const texture = new THREE.Texture(image);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function applyTint(texture: THREE.Texture, tintColor: number): THREE.Texture {
  const tintedTexture = texture.clone();
  const material = new THREE.MeshLambertMaterial({ map: tintedTexture });
  material.color.setHex(tintColor);
  return tintedTexture;
}

export function sortTransparentMeshes(
  cameraPosition: THREE.Vector3,
  meshes: THREE.Mesh[]
): THREE.Mesh[] {
  return [...meshes].sort((a, b) => {
    const distA = cameraPosition.distanceTo(a.position);
    const distB = cameraPosition.distanceTo(b.position);
    return distB - distA;
  });
}

export function determineOptimalRenderOrder(
  meshes: THREE.Mesh[],
  cameraPosition: THREE.Vector3
): THREE.Mesh[] {
  const opaqueMeshes: THREE.Mesh[] = [];
  const cutoutMeshes: THREE.Mesh[] = [];
  const translucentMeshes: THREE.Mesh[] = [];

  for (const mesh of meshes) {
    const material = mesh.material as THREE.MeshLambertMaterial;

    if (material.alphaTest > 0) {
      cutoutMeshes.push(mesh);
    } else if (material.transparent) {
      translucentMeshes.push(mesh);
    } else {
      opaqueMeshes.push(mesh);
    }
  }

  translucentMeshes.sort(
    (a, b) =>
      cameraPosition.distanceTo(b.position) -
      cameraPosition.distanceTo(a.position)
  );

  return [...opaqueMeshes, ...cutoutMeshes, ...translucentMeshes];
}