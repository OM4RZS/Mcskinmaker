import * as THREE from "three";

export interface MinecraftModel {
  parent?: string;
  gui_light?: string;
  display?: Record<string, DisplayTransform>;
  textures: Record<string, string>;
  elements?: ModelElement[];
  ambientocclusion?: boolean;
}

export interface ModelElement {
  from: [number, number, number];
  to: [number, number, number];
  rotation?: {
    angle: number;
    axis: "x" | "y" | "z";
    origin?: [number, number, number];
  };
  faces: Record<string, FaceData>;
}

export interface FaceData {
  texture: string;
  uv?: [number, number, number, number];
  rotation?: number;
  cullface?: string;
  tintindex?: number;
}

export interface DisplayTransform {
  rotation: [number, number, number];
  translation: [number, number, number];
  scale: [number, number, number];
}

export class ModelLoader {
  private textureCache: Map<string, THREE.Texture> = new Map();
  private basePath: string = "";
  private ambientOcclusion: boolean = true;

  setBasePath(path: string): void {
    this.basePath = path;
  }

  setAmbientOcclusion(enabled: boolean): void {
    this.ambientOcclusion = enabled;
  }

  async loadModel(modelJson: MinecraftModel, textures: Record<string, string>): Promise<THREE.Group> {
    const group = new THREE.Group();

    const resolvedTextures = this.resolveTextures(modelJson, textures);

    const loadedTextures = await this.loadTextures(resolvedTextures);

    if (!modelJson.elements) {
      return group;
    }

    for (const element of modelJson.elements) {
      const mesh = this.createElementMesh(element, loadedTextures);
      group.add(mesh);
    }

    return group;
  }

  private resolveTextures(model: MinecraftModel, externalTextures: Record<string, string>): Record<string, string> {
    const resolved: Record<string, string> = { ...externalTextures };

    for (const [key, value] of Object.entries(model.textures)) {
      if (value.startsWith("block/") || value.startsWith("item/")) {
        resolved[key] = value;
      }
    }

    return resolved;
  }

  private async loadTextures(textures: Record<string, string>): Promise<Map<string, THREE.Texture>> {
    const loaded = new Map<string, THREE.Texture>();

    for (const [key, path] of Object.entries(textures)) {
      if (loaded.has(key)) continue;

      const texture = this.createPlaceholderTexture(key);
      loaded.set(key, texture);

      if (this.textureCache.has(path)) {
        loaded.set(key, this.textureCache.get(path)!);
      }
    }

    return loaded;
  }

  createPlaceholderTexture(name: string): THREE.Texture {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      const hue = this.hashString(name) % 360;
      ctx.fillStyle = `hsl(${hue}, 50%, 50%)`;
      ctx.fillRect(0, 0, 16, 16);

      ctx.fillStyle = `hsl(${hue}, 60%, 40%)`;
      ctx.fillRect(4, 4, 8, 8);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    return texture;
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  private createElementMesh(
    element: ModelElement,
    textures: Map<string, THREE.Texture>
  ): THREE.Group {
    const group = new THREE.Group();

    const from = new THREE.Vector3(...element.from);
    const to = new THREE.Vector3(...element.to);
    const size = new THREE.Vector3().subVectors(to, from);

    const geometry = new THREE.BoxGeometry(size.x, size.y, size.z);

    for (const [faceName, faceData] of Object.entries(element.faces)) {
      const texture = textures.get(faceData.texture.replace("#", ""))
        || textures.get(faceData.texture)
        || this.createPlaceholderTexture(faceData.texture);

      const material = this.createMaterial(texture, faceData);

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(
        from.x + size.x / 2,
        from.y + size.y / 2,
        from.z + size.z / 2
      );

      this.rotateFace(mesh, faceName);

      if (faceData.cullface) {
        this.applyCullface(mesh, faceData.cullface, from, to, size);
      }

      group.add(mesh);
    }

    if (element.rotation && element.rotation.angle !== 0) {
      const axis = element.rotation.axis;
      const angle = (element.rotation.angle * Math.PI) / 180;
      const origin = element.rotation.origin
        ? new THREE.Vector3(...element.rotation.origin)
        : new THREE.Vector3(8, 8, 8);

      group.position.sub(origin);
      if (axis === "x") group.rotateX(angle);
      if (axis === "y") group.rotateY(angle);
      if (axis === "z") group.rotateZ(angle);
      group.position.add(origin);
    }

    return group;
  }

  private createMaterial(texture: THREE.Texture, faceData: FaceData): THREE.Material {
    const material = new THREE.MeshLambertMaterial({
      map: texture,
      transparent: false,
      side: THREE.FrontSide,
    });

    if (faceData.tintindex !== undefined && faceData.tintindex === 0) {
      material.color.setHex(0x5b8731);
    }

    if (faceData.uv) {
      const [u1, v1, u2, v2] = faceData.uv;
      if (texture instanceof THREE.CanvasTexture) {
        const canvas = texture.image as HTMLCanvasElement;
        const ctx = canvas.getContext("2d");
        if (ctx && texture.image.width === 16) {
          material.color.setHex(0x5b8731);
        }
      }
    }

    return material;
  }

  private rotateFace(mesh: THREE.Mesh, faceName: string): void {
    switch (faceName) {
      case "down":
        mesh.rotation.x = -Math.PI / 2;
        break;
      case "up":
        mesh.rotation.x = Math.PI / 2;
        break;
      case "north":
        break;
      case "south":
        mesh.rotation.y = Math.PI;
        break;
      case "west":
        mesh.rotation.y = -Math.PI / 2;
        break;
      case "east":
        mesh.rotation.y = Math.PI / 2;
        break;
    }
  }

  private applyCullface(
    mesh: THREE.Mesh,
    cullface: string,
    from: THREE.Vector3,
    to: THREE.Vector3,
    size: THREE.Vector3
  ): void {
    const center = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);

    switch (cullface) {
      case "down":
        mesh.position.y = from.y - 0.001;
        break;
      case "up":
        mesh.position.y = to.y + 0.001;
        break;
      case "north":
        mesh.position.z = from.z - 0.001;
        break;
      case "south":
        mesh.position.z = to.z + 0.001;
        break;
      case "west":
        mesh.position.x = from.x - 0.001;
        break;
      case "east":
        mesh.position.x = to.x + 0.001;
        break;
    }
  }

  loadGrassBlock(assetsPath: string): Promise<THREE.Group> {
    const modelData: MinecraftModel = {
      parent: "block/block",
      textures: {
        particle: "block/dirt",
        bottom: "block/dirt",
        top: "block/grass_block_top",
        side: "block/grass_block_side",
        overlay: "block/grass_block_side_overlay",
      },
      elements: [
        {
          from: [0, 0, 0],
          to: [16, 16, 16],
          faces: {
            down: { uv: [0, 0, 16, 16], texture: "#bottom", cullface: "down" },
            up: { uv: [0, 0, 16, 16], texture: "#top", cullface: "up", tintindex: 0 },
            north: { uv: [0, 0, 16, 16], texture: "#side", cullface: "north" },
            south: { uv: [0, 0, 16, 16], texture: "#side", cullface: "south" },
            west: { uv: [0, 0, 16, 16], texture: "#side", cullface: "west" },
            east: { uv: [0, 0, 16, 16], texture: "#side", cullface: "east" },
          },
        },
        {
          from: [0, 0, 0],
          to: [16, 16, 16],
          faces: {
            north: { uv: [0, 0, 16, 16], texture: "#overlay", tintindex: 0, cullface: "north" },
            south: { uv: [0, 0, 16, 16], texture: "#overlay", tintindex: 0, cullface: "south" },
            west: { uv: [0, 0, 16, 16], texture: "#overlay", tintindex: 0, cullface: "west" },
            east: { uv: [0, 0, 16, 16], texture: "#overlay", tintindex: 0, cullface: "east" },
          },
        },
      ],
    };

    const textures: Record<string, string> = {
      bottom: "block/dirt",
      top: "block/grass_block_top",
      side: "block/grass_block_side",
      overlay: "block/grass_block_side_overlay",
    };

    this.basePath = assetsPath;
    return this.loadModel(modelData, textures);
  }

  dispose(): void {
    for (const texture of this.textureCache.values()) {
      texture.dispose();
    }
    this.textureCache.clear();
  }
}