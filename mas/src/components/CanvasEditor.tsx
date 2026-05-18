import React, { useRef, useEffect, useState, useCallback } from "react";
import {
  PixelBuffer,
  RGBA,
  drawLine,
  fillCircle,
  createFreehandState,
  drawFreehandFromState,
  flushFreehandBuffer,
  validateTextureDimensions,
  getDimensionWarnings,
  DimensionWarning,
} from "../canvas";
import "./CanvasEditor.css";

type Tool = "pencil" | "eraser" | "line" | "circle" | "fill" | "select";

interface CanvasEditorProps {
  width: number;
  height: number;
  onDimensionChange?: (width: number, height: number) => void;
  externalHighlight?: { x: number; y: number } | null;
  onPixelHover?: (pixel: { x: number; y: number } | null) => void;
}

interface HistoryState {
  buffer: PixelBuffer;
}

export const CanvasEditor: React.FC<CanvasEditorProps> = ({
  width: initialWidth,
  height: initialHeight,
  onDimensionChange,
  externalHighlight,
  onPixelHover,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(initialWidth);
  const [height, setHeight] = useState(initialHeight);
  const [zoom, setZoom] = useState(8);
  const [showGrid, setShowGrid] = useState(true);
  const [tool, setTool] = useState<Tool>("pencil");
  const [color, setColor] = useState<RGBA>({ r: 85, g: 170, b: 85, a: 255 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<{ x: number; y: number } | null>(null);
  const [currentPoint, setCurrentPoint] = useState<{ x: number; y: number } | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [warnings, setWarnings] = useState<DimensionWarning[]>([]);
  const [undoStack, setUndoStack] = useState<HistoryState[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryState[]>([]);

  const freehandState = useRef(createFreehandState());
  const bufferRef = useRef<PixelBuffer>(new PixelBuffer(initialWidth, initialHeight));
  const previewBufferRef = useRef<PixelBuffer>(new PixelBuffer(initialWidth, initialHeight));

  useEffect(() => {
    const validation = validateTextureDimensions(width, height);
    setWarnings(getDimensionWarnings(width, height));
    onDimensionChange?.(width, height);
  }, [width, height, onDimensionChange]);

  useEffect(() => {
    bufferRef.current = new PixelBuffer(width, height);
    previewBufferRef.current = new PixelBuffer(width, height);
    freehandState.current = createFreehandState();
    setUndoStack([]);
    setRedoStack([]);
  }, [width, height]);

  useEffect(() => {
    if (externalHighlight) {
      render();
    }
  }, [externalHighlight]);

  const saveToHistory = useCallback(() => {
    const currentBuffer = bufferRef.current.copy();
    setUndoStack((prev) => {
      const newStack = [...prev, { buffer: currentBuffer }];
      if (newStack.length > 50) {
        newStack.shift();
      }
      return newStack;
    });
    setRedoStack([]);
  }, []);

  const undo = useCallback(() => {
    if (undoStack.length === 0) return;

    const previousState = undoStack[undoStack.length - 1];
    const currentBuffer = bufferRef.current.copy();

    setRedoStack((prev) => [...prev, { buffer: currentBuffer }]);
    setUndoStack((prev) => prev.slice(0, -1));
    bufferRef.current = previousState.buffer.copy();
    previewBufferRef.current = previousState.buffer.copy();
    render();
  }, [undoStack]);

  const redo = useCallback(() => {
    if (redoStack.length === 0) return;

    const nextState = redoStack[redoStack.length - 1];
    const currentBuffer = bufferRef.current.copy();

    setUndoStack((prev) => [...prev, { buffer: currentBuffer }]);
    setRedoStack((prev) => prev.slice(0, -1));
    bufferRef.current = nextState.buffer.copy();
    previewBufferRef.current = nextState.buffer.copy();
    render();
  }, [redoStack]);

  useEffect(() => {
    render();
  }, [width, height]);

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scaledWidth = width * zoom;
    const scaledHeight = height * zoom;
    canvas.width = scaledWidth;
    canvas.height = scaledHeight;

    ctx.imageSmoothingEnabled = false;

    const imageData = previewBufferRef.current.toImageData();
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = width;
    tempCanvas.height = height;
    const tempCtx = tempCanvas.getContext("2d");
    if (tempCtx) {
      tempCtx.putImageData(imageData, 0, 0);
      ctx.drawImage(tempCanvas, 0, 0, scaledWidth, scaledHeight);
    }

    if (showGrid && zoom >= 4) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x++) {
        ctx.beginPath();
        ctx.moveTo(x * zoom, 0);
        ctx.lineTo(x * zoom, scaledHeight);
        ctx.stroke();
      }
      for (let y = 0; y <= height; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * zoom);
        ctx.lineTo(scaledWidth, y * zoom);
        ctx.stroke();
      }
    }

    if (tool === "line" || tool === "circle") {
      if (startPoint && currentPoint) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(
          Math.min(startPoint.x, currentPoint.x) * zoom,
          Math.min(startPoint.y, currentPoint.y) * zoom,
          Math.abs(currentPoint.x - startPoint.x) * zoom,
          Math.abs(currentPoint.y - startPoint.y) * zoom
        );
        ctx.setLineDash([]);
      }
    }

    if (cursorPos) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
      ctx.lineWidth = 1;
      ctx.strokeRect(cursorPos.x * zoom, cursorPos.y * zoom, zoom, zoom);
    }

    if (externalHighlight) {
      ctx.strokeStyle = "rgba(255, 107, 96, 0.9)";
      ctx.lineWidth = 3;
      ctx.strokeRect(
        externalHighlight.x * zoom - 2,
        externalHighlight.y * zoom - 2,
        zoom + 4,
        zoom + 4
      );

      ctx.fillStyle = "rgba(233, 69, 96, 0.3)";
      ctx.fillRect(
        externalHighlight.x * zoom - 2,
        externalHighlight.y * zoom - 2,
        zoom + 4,
        zoom + 4
      );
    }
  }, [width, height, zoom, showGrid, tool, startPoint, currentPoint, cursorPos, externalHighlight]);

  const getPixelCoords = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };

      const rect = canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) / zoom);
      const y = Math.floor((e.clientY - rect.top) / zoom);

      return {
        x: Math.max(0, Math.min(x, width - 1)),
        y: Math.max(0, Math.min(y, height - 1)),
      };
    },
    [zoom, width, height]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const coords = getPixelCoords(e);
      setIsDrawing(true);
      setStartPoint(coords);
      setCurrentPoint(coords);

      previewBufferRef.current = bufferRef.current.copy();

      if (tool === "pencil") {
        saveToHistory();
        drawFreehandFromState(
          bufferRef.current,
          freehandState.current,
          coords.x,
          coords.y,
          color
        );
        render();
      } else if (tool === "eraser") {
        saveToHistory();
        drawFreehandFromState(bufferRef.current, freehandState.current, coords.x, coords.y, {
          r: 0,
          g: 0,
          b: 0,
          a: 0,
        });
        render();
      } else if (tool === "fill") {
        saveToHistory();
        floodFill(bufferRef.current, coords.x, coords.y, color);
        render();
      }
    },
    [tool, color, getPixelCoords, saveToHistory, render]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const coords = getPixelCoords(e);
      setCursorPos(coords);

      onPixelHover?.(coords);

      if (!isDrawing) return;

      setCurrentPoint(coords);

      if (tool === "pencil") {
        drawFreehandFromState(bufferRef.current, freehandState.current, coords.x, coords.y, color);
        render();
      } else if (tool === "eraser") {
        drawFreehandFromState(bufferRef.current, freehandState.current, coords.x, coords.y, {
          r: 0,
          g: 0,
          b: 0,
          a: 0,
        });
        render();
      } else if (tool === "line" || tool === "circle") {
        previewBufferRef.current = bufferRef.current.copy();
        if (startPoint) {
          if (tool === "line") {
            drawLine(previewBufferRef.current, startPoint.x, startPoint.y, coords.x, coords.y, color);
          } else if (tool === "circle") {
            const radius = Math.max(
              Math.abs(coords.x - startPoint.x),
              Math.abs(coords.y - startPoint.y)
            );
            fillCircle(previewBufferRef.current, startPoint.x, startPoint.y, radius, 1, color);
          }
        }
        render();
      }
    },
    [tool, color, isDrawing, startPoint, getPixelCoords, render]
  );

  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!isDrawing || !startPoint) {
        setIsDrawing(false);
        return;
      }

      const coords = getPixelCoords(e);

      if (tool === "line") {
        saveToHistory();
        drawLine(bufferRef.current, startPoint.x, startPoint.y, coords.x, coords.y, color);
      } else if (tool === "circle") {
        saveToHistory();
        const radius = Math.max(Math.abs(coords.x - startPoint.x), Math.abs(coords.y - startPoint.y));
        fillCircle(bufferRef.current, startPoint.x, startPoint.y, radius, 1, color);
      } else {
        flushFreehandBuffer(freehandState.current);
      }

      setIsDrawing(false);
      setStartPoint(null);
      setCurrentPoint(null);
      render();
    },
    [tool, color, isDrawing, startPoint, getPixelCoords, saveToHistory, render]
  );

  const handleMouseLeave = useCallback(() => {
    setCursorPos(null);
    if (isDrawing) {
      flushFreehandBuffer(freehandState.current);
      setIsDrawing(false);
      setStartPoint(null);
      setCurrentPoint(null);
      render();
    }
  }, [isDrawing, render]);

  const floodFill = (buffer: PixelBuffer, startX: number, startY: number, fillColor: RGBA) => {
    const targetColor = buffer.getPixel(startX, startY);

    if (
      targetColor.r === fillColor.r &&
      targetColor.g === fillColor.g &&
      targetColor.b === fillColor.b &&
      targetColor.a === fillColor.a
    ) {
      return;
    }

    const stack: { x: number; y: number }[] = [{ x: startX, y: startY }];
    const visited = new Set<string>();

    while (stack.length > 0) {
      const { x, y } = stack.pop()!;
      const key = `${x},${y}`;

      if (visited.has(key)) continue;
      if (x < 0 || x >= width || y < 0 || y >= height) continue;

      const currentColor = buffer.getPixel(x, y);
      if (
        currentColor.r !== targetColor.r ||
        currentColor.g !== targetColor.g ||
        currentColor.b !== targetColor.b ||
        currentColor.a !== targetColor.a
      ) {
        continue;
      }

      visited.add(key);
      buffer.setPixel(x, y, fillColor);

      stack.push({ x: x + 1, y });
      stack.push({ x: x - 1, y });
      stack.push({ x, y: y + 1 });
      stack.push({ x, y: y - 1 });
    }
  };

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    },
    [undo, redo]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div className="canvas-editor">
      <div className="canvas-toolbar">
        <div className="tool-group">
          <button
            className={`tool-btn ${tool === "pencil" ? "active" : ""}`}
            onClick={() => setTool("pencil")}
            title="Pencil (P)"
          >
            ✏️
          </button>
          <button
            className={`tool-btn ${tool === "eraser" ? "active" : ""}`}
            onClick={() => setTool("eraser")}
            title="Eraser (E)"
          >
            🧹
          </button>
          <button
            className={`tool-btn ${tool === "fill" ? "active" : ""}`}
            onClick={() => setTool("fill")}
            title="Fill Bucket (F)"
          >
            🪣
          </button>
          <button
            className={`tool-btn ${tool === "line" ? "active" : ""}`}
            onClick={() => setTool("line")}
            title="Line (L)"
          >
            📏
          </button>
          <button
            className={`tool-btn ${tool === "circle" ? "active" : ""}`}
            onClick={() => setTool("circle")}
            title="Circle (C)"
          >
            ⭕
          </button>
        </div>

        <div className="tool-group">
          <label className="color-picker">
            <input
              type="color"
              value={`#${color.r.toString(16).padStart(2, "0")}${color.g.toString(16).padStart(2, "0")}${color.b.toString(16).padStart(2, "0")}`}
              onChange={(e) => {
                const hex = e.target.value;
                const r = parseInt(hex.slice(1, 3), 16);
                const g = parseInt(hex.slice(3, 5), 16);
                const b = parseInt(hex.slice(5, 7), 16);
                setColor({ r, g, b, a: 255 });
              }}
            />
          </label>
        </div>

        <div className="tool-group">
          <button className="tool-btn" onClick={() => setZoom(Math.min(zoom * 2, 32))} title="Zoom In">
            🔍+
          </button>
          <span className="zoom-level">{zoom}x</span>
          <button className="tool-btn" onClick={() => setZoom(Math.max(zoom / 2, 1))} title="Zoom Out">
            🔍-
          </button>
          <button
            className={`tool-btn ${showGrid ? "active" : ""}`}
            onClick={() => setShowGrid(!showGrid)}
            title="Toggle Grid"
          >
            #️⃣
          </button>
        </div>

        <div className="tool-group">
          <button className="tool-btn" onClick={undo} title="Undo (Ctrl+Z)">
            ↩️
          </button>
          <button className="tool-btn" onClick={redo} title="Redo (Ctrl+Shift+Z)">
            ↪️
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <div className="canvas-warnings">
          {warnings.map((warning, index) => (
            <div key={index} className={`warning warning-${warning.severity}`}>
              <span className="warning-icon">
                {warning.severity === "error" ? "❌" : warning.severity === "warning" ? "⚠️" : "ℹ️"}
              </span>
              <span className="warning-message">{warning.message}</span>
              {warning.suggestion && <span className="warning-suggestion">{warning.suggestion}</span>}
            </div>
          ))}
        </div>
      )}

      <div className="canvas-container">
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          className="pixel-canvas"
        />
      </div>

      <div className="canvas-status">
        <span>
          {width}×{height}
        </span>
        <span>|</span>
        <span>
          {cursorPos ? `Position: ${cursorPos.x}, ${cursorPos.y}` : "Position: -, -"}
        </span>
        <span>|</span>
        <span>Zoom: {zoom}x</span>
      </div>
    </div>
  );
};

export default CanvasEditor;