import { PixelBuffer, RGBA, Point } from "./PixelBuffer";

export function drawLine(
  buffer: PixelBuffer,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: RGBA
): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const xi = x0 < x1 ? 1 : -1;
  const yi = y0 < y1 ? 1 : -1;

  let x = x0;
  let y = y0;

  let D = 2 * dy - dx;
  const double_dx = dx << 1;
  const double_dy = dy << 1;

  for (let i = 0; i <= dx; i++) {
    buffer.setPixel(x, y, color);

    const mask = ~(D >> 31);
    y += yi & mask;
    D += double_dy - (double_dx & mask);
    x += xi;
  }
}

export function getLinePixels(
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Point[] {
  const pixels: Point[] = [];

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const xi = x0 < x1 ? 1 : -1;
  const yi = y0 < y1 ? 1 : -1;

  let x = x0;
  let y = y0;

  let D = 2 * dy - dx;
  const double_dx = dx << 1;
  const double_dy = dy << 1;

  for (let i = 0; i <= dx; i++) {
    pixels.push({ x, y });

    const mask = ~(D >> 31);
    y += yi & mask;
    D += double_dy - (double_dx & mask);
    x += xi;
  }

  return pixels;
}

export function drawHorizontalLine(
  buffer: PixelBuffer,
  x0: number,
  x1: number,
  y: number,
  color: RGBA
): void {
  const startX = Math.min(x0, x1);
  const endX = Math.max(x0, x1);
  for (let x = startX; x <= endX; x++) {
    buffer.setPixel(x, y, color);
  }
}

export function drawVerticalLine(
  buffer: PixelBuffer,
  x: number,
  y0: number,
  y1: number,
  color: RGBA
): void {
  const startY = Math.min(y0, y1);
  const endY = Math.max(y0, y1);
  for (let y = startY; y <= endY; y++) {
    buffer.setPixel(x, y, color);
  }
}