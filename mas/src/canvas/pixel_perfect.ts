import { PixelBuffer, RGBA, Point } from "./PixelBuffer";

interface FreehandState {
  buffer: Point[];
  lastPoints: Point[];
}

export function createFreehandState(): FreehandState {
  return {
    buffer: [],
    lastPoints: [],
  };
}

function arePointsEqual(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

function isDiagonalStep(p1: Point, p2: Point): boolean {
  const dx = Math.abs(p2.x - p1.x);
  const dy = Math.abs(p2.y - p1.y);
  return dx === 1 && dy === 1;
}

function isLCorner(p1: Point, p2: Point, p3: Point): boolean {
  return arePointsEqual(p1, { x: p2.x, y: p3.y }) || arePointsEqual(p1, { x: p3.x, y: p2.y });
}

function shouldPrune(p1: Point, p2: Point, p3: Point): boolean {
  return isDiagonalStep(p1, p3) && isLCorner(p1, p2, p3);
}

export function addFreehandPoint(
  state: FreehandState,
  x: number,
  y: number
): Point[] {
  const newPoint: Point = { x, y };

  if (state.lastPoints.length < 3) {
    state.lastPoints.push(newPoint);
    return [newPoint];
  }

  const p1 = state.lastPoints[state.lastPoints.length - 3];
  const p2 = state.lastPoints[state.lastPoints.length - 2];
  const p3 = newPoint;

  if (shouldPrune(p1, p2, p3)) {
    state.lastPoints.push(newPoint);
    state.lastPoints.shift();
    return [];
  } else {
    const pointsToCommit = state.lastPoints.slice(1);
    state.buffer.push(...pointsToCommit);
    state.lastPoints = [p2, p3];
    return pointsToCommit;
  }
}

export function flushFreehandBuffer(state: FreehandState): Point[] {
  const remaining = [...state.lastPoints];
  state.buffer.push(...remaining);
  state.lastPoints = [];
  const result = [...state.buffer];
  state.buffer = [];
  return result;
}

export function drawFreehandPoints(
  buffer: PixelBuffer,
  points: Point[],
  color: RGBA
): void {
  for (const point of points) {
    buffer.setPixel(point.x, point.y, color);
  }
}

export function drawFreehandFromState(
  pixelBuffer: PixelBuffer,
  state: FreehandState,
  x: number,
  y: number,
  color: RGBA
): void {
  const newPoints = addFreehandPoint(state, x, y);
  drawFreehandPoints(pixelBuffer, newPoints, color);
}