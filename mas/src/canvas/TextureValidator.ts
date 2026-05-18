export interface ValidationResult {
  valid: boolean;
  type: "standard" | "animation_strip" | "invalid";
  frames?: number;
  error?: string;
}

function isPowerOfTwo(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

export function validateTextureDimensions(
  width: number,
  height: number
): ValidationResult {
  if (width <= 0 || height <= 0) {
    return {
      valid: false,
      type: "invalid",
      error: `Invalid dimensions: ${width}x${height}. Width and height must be positive.`,
    };
  }

  if (width === height) {
    if (!isPowerOfTwo(width)) {
      return {
        valid: false,
        type: "invalid",
        error: `${width}x${height} is not a power of 2. Standard textures must be 16, 32, 64, or 128 pixels.`,
      };
    }
    return {
      valid: true,
      type: "standard",
    };
  }

  if (isPowerOfTwo(width) && height % width === 0) {
    const frames = height / width;
    if (frames < 1 || !Number.isInteger(frames)) {
      return {
        valid: false,
        type: "invalid",
        error: `Invalid animation strip: ${width}x${height}. Height must be a multiple of width.`,
      };
    }
    return {
      valid: true,
      type: "animation_strip",
      frames,
    };
  }

  return {
    valid: false,
    type: "invalid",
    error: `Non-square texture ${width}x${height} will cause mipmap failures. Use square dimensions (16x16, 32x32, etc.) or a valid animation strip (e.g., 16x48 for 3 frames).`,
  };
}

export function getValidSizes(): number[] {
  return [16, 32, 64, 128];
}

export function getRecommendedSize(currentSize: number): number | null {
  const valid = getValidSizes();
  if (valid.includes(currentSize)) {
    return currentSize;
  }

  let closest = valid[0];
  for (const size of valid) {
    if (size < currentSize) {
      closest = size;
    } else {
      return size;
    }
  }
  return closest;
}

export interface DimensionWarning {
  message: string;
  severity: "error" | "warning" | "info";
  suggestion?: string;
}

export function getDimensionWarnings(
  width: number,
  height: number
): DimensionWarning[] {
  const result = validateTextureDimensions(width, height);
  const warnings: DimensionWarning[] = [];

  if (!result.valid) {
    warnings.push({
      message: result.error || "Invalid texture dimensions",
      severity: "error",
      suggestion: result.type === "animation_strip" 
        ? "Add a .mcmeta file for animation"
        : "Use square dimensions like 16x16, 32x32, 64x64, or 128x128",
    });
  } else if (result.type === "animation_strip") {
    warnings.push({
      message: `Animation strip detected: ${result.frames} frames`,
      severity: "info",
      suggestion: "Create a .mcmeta file to define animation speed and frames",
    });
  }

  if (width > 128 || height > 128) {
    warnings.push({
      message: "Large textures may impact performance",
      severity: "warning",
      suggestion: "Consider using 128x128 or smaller for better performance",
    });
  }

  return warnings;
}