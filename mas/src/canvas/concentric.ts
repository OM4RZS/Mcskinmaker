import { PixelBuffer, RGBA } from "./PixelBuffer";

export function fillCircle(
  buffer: PixelBuffer,
  cx: number,
  cy: number,
  R: number,
  strokeWidth: number,
  color: RGBA
): void {
  const R_inner = Math.max(0, R - strokeWidth);

  if (R === 0) {
    buffer.setPixel(cx, cy, color);
    return;
  }

  for (let y = -R; y <= R; y++) {
    const yCoord = cy + y;

    const outerXMax = Math.round(Math.sqrt(R * R - y * y));

    let innerXMax = 0;
    if (R_inner > 0) {
      innerXMax = Math.round(Math.sqrt(R_inner * R_inner - y * y));
    }

    const minX = cx - outerXMax;
    const maxOuterX = cx - innerXMax;
    const minInnerX = cx + innerXMax;
    const maxX = cx + outerXMax;

    for (let x = minX; x <= maxOuterX; x++) {
      buffer.setPixel(x, yCoord, color);
    }

    for (let x = minInnerX; x <= maxX; x++) {
      buffer.setPixel(x, yCoord, color);
    }
  }
}

export function drawCircleOutline(
  buffer: PixelBuffer,
  cx: number,
  cy: number,
  R: number,
  color: RGBA
): void {
  if (R === 0) {
    buffer.setPixel(cx, cy, color);
    return;
  }

  let x = R;
  let y = 0;
  let err = 0;

  while (x >= y) {
    buffer.setPixel(cx + x, cy + y, color);
    buffer.setPixel(cx + y, cy + x, color);
    buffer.setPixel(cx - y, cy + x, color);
    buffer.setPixel(cx - x, cy + y, color);
    buffer.setPixel(cx - x, cy - y, color);
    buffer.setPixel(cx - y, cy - x, color);
    buffer.setPixel(cx + y, cy - x, color);
    buffer.setPixel(cx + x, cy - y, color);

    y++;
    err += 1 + 2 * y;
    if (2 * (err - x) + 1 > 0) {
      x--;
      err += 1 - 2 * x;
    }
  }
}

export function drawEllipse(
  buffer: PixelBuffer,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: RGBA
): void {
  if (rx === 0 || ry === 0) {
    return;
  }

  let x = 0;
  let y = ry;

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const twoRx2 = 2 * rx2;
  const twoRy2 = 2 * ry2;

  let px = 0;
  let py = twoRx2 * y;

  buffer.setPixel(cx + x, cy + y, color);
  buffer.setPixel(cx - x, cy + y, color);
  buffer.setPixel(cx + x, cy - y, color);
  buffer.setPixel(cx - x, cy - y, color);

  let p = Math.round(ry2 - rx2 * ry + 0.25 * rx2);

  while (px < py) {
    x++;
    px += twoRy2;
    if (p >= 0) {
      y--;
      py -= twoRx2;
      p += ry2 - px + py;
    } else {
      p += ry2 + px;
    }

    buffer.setPixel(cx + x, cy + y, color);
    buffer.setPixel(cx - x, cy + y, color);
    buffer.setPixel(cx + x, cy - y, color);
    buffer.setPixel(cx - x, cy - y, color);
  }

  p = Math.round(
    ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2
  );

  while (y > 0) {
    y--;
    py -= twoRx2;
    if (p <= 0) {
      x++;
      px += twoRy2;
      p += rx2 - py + px;
    } else {
      p += rx2 - py;
    }

    buffer.setPixel(cx + x, cy + y, color);
    buffer.setPixel(cx - x, cy + y, color);
    buffer.setPixel(cx + x, cy - y, color);
    buffer.setPixel(cx - x, cy - y, color);
  }
}