import React, { useRef, useEffect, useState, useCallback } from "react";
import * as THREE from "three";
import {
  ViewportManager,
  ModelLoader,
  UVSyncController,
  screenToRay,
  raycastModels,
  uvToCanvasPixel,
} from "../viewport";
import "./ViewportPreview.css";

interface ViewportPreviewProps {
  assetsPath: string;
  modelName?: string;
  onUVClick?: (pixel: { x: number; y: number }, uv: { u: number; v: number }) => void;
  onPixelHighlight?: (pixel: { x: number; y: number } | null) => void;
  externalHighlight?: { x: number; y: number } | null;
}

export const ViewportPreview: React.FC<ViewportPreviewProps> = ({
  assetsPath,
  modelName = "grass_block",
  onUVClick,
  onPixelHighlight,
  externalHighlight,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportManagerRef = useRef<ViewportManager | null>(null);
  const modelLoaderRef = useRef<ModelLoader | null>(null);
  const uvSyncRef = useRef<UVSyncController | null>(null);

  const [zoom, setZoom] = useState(1);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [currentPixel, setCurrentPixel] = useState<{ x: number; y: number } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!containerRef.current) return;

    const manager = new ViewportManager();
    const loader = new ModelLoader();
    const uvSync = new UVSyncController();

    const canvas = containerRef.current.querySelector("canvas") as HTMLCanvasElement;
    if (!canvas) {
      const newCanvas = document.createElement("canvas");
      newCanvas.style.width = "100%";
      newCanvas.style.height = "100%";
      containerRef.current.appendChild(newCanvas);
      manager.init(newCanvas);
    } else {
      manager.init(canvas);
    }

    viewportManagerRef.current = manager;
    modelLoaderRef.current = loader;
    uvSyncRef.current = uvSync;

    loadDefaultModel();

    return () => {
      manager.dispose();
      loader.dispose();
      uvSync.dispose();
    };
  }, []);

  useEffect(() => {
    if (externalHighlight && uvSyncRef.current && viewportManagerRef.current) {
      const [U, V] = [externalHighlight.x / 16 * 16, externalHighlight.y / 16 * 16];
      uvSyncRef.current.on2DTo3DCallback?.({ u: U, v: V });

      const models = viewportManagerRef.current.models;
      const camera = viewportManagerRef.current.getCamera();
      const renderer = viewportManagerRef.current.getRenderer();

      if (canvas) {
        uvSyncRef.current.bindViewport(containerRef.current!, models, camera);
      }
    }
  }, [externalHighlight]);

  async function loadDefaultModel() {
    if (!modelLoaderRef.current || !viewportManagerRef.current) return;

    setLoading(true);

    try {
      const model = await modelLoaderRef.current.loadGrassBlock(assetsPath);

      viewportManagerRef.current.addModel(model);

      uvSyncRef.current?.bindViewport(
        containerRef.current!,
        viewportManagerRef.current.models,
        viewportManagerRef.current.getCamera()
      );

      viewportManagerRef.current.render();
    } catch (error) {
      console.error("Failed to load model:", error);
    } finally {
      setLoading(false);
    }
  }

  const handleMouseMove = useCallback(
    (event: React.MouseEvent) => {
      if (!containerRef.current || !viewportManagerRef.current || !uvSyncRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;

      const ray = screenToRay(
        mouseX,
        mouseY,
        rect.width,
        rect.height,
        viewportManagerRef.current.getCamera()
      );

      const hit = raycastModels(ray, viewportManagerRef.current.models);

      if (hit && hit.uv) {
        const [pixelX, pixelY] = uvToCanvasPixel(
          hit.uv.x * 16,
          hit.uv.y * 16,
          16,
          16
        );

        setCursorPos({ x: mouseX, y: mouseY });
        setCurrentPixel({ x: pixelX, y: pixelY });

        if (onPixelHighlight) {
          onPixelHighlight({ x: pixelX, y: pixelY });
        }
      } else {
        setCursorPos(null);
        setCurrentPixel(null);

        if (onPixelHighlight) {
          onPixelHighlight(null);
        }
      }
    },
    [onPixelHighlight]
  );

  const handleMouseLeave = useCallback(() => {
    setCursorPos(null);
    setCurrentPixel(null);
    if (onPixelHighlight) {
      onPixelHighlight(null);
    }
  }, [onPixelHighlight]);

  const handleRotateLeft = () => {
    viewportManagerRef.current?.rotateLeft();
    viewportManagerRef.current?.render();
  };

  const handleRotateRight = () => {
    viewportManagerRef.current?.rotateRight();
    viewportManagerRef.current?.render();
  };

  const handleResetView = () => {
    viewportManagerRef.current?.resetView();
    viewportManagerRef.current?.render();
  };

  const handleZoomChange = (delta: number) => {
    const newZoom = Math.max(0.5, Math.min(4, zoom + delta));
    setZoom(newZoom);
    viewportManagerRef.current?.setZoom(newZoom);
    viewportManagerRef.current?.render();
  };

  return (
    <div className="viewport-preview">
      <div className="viewport-toolbar">
        <button className="viewport-btn" onClick={handleRotateLeft} title="Rotate Left">
          ◀
        </button>
        <button className="viewport-btn" onClick={handleResetView} title="Reset View">
          ⟳
        </button>
        <button className="viewport-btn" onClick={handleRotateRight} title="Rotate Right">
          ▶
        </button>
        <div className="zoom-controls">
          <button className="viewport-btn" onClick={() => handleZoomChange(-0.5)}>
            −
          </button>
          <span className="zoom-level">{zoom.toFixed(1)}x</span>
          <button className="viewport-btn" onClick={() => handleZoomChange(0.5)}>
            +
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        className="viewport-container"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {loading && (
          <div className="viewport-loading">
            <span className="spinner">◌</span>
            Loading model...
          </div>
        )}

        {cursorPos && currentPixel && (
          <div
            className="crosshair-indicator"
            style={{
              left: cursorPos.x,
              top: cursorPos.y,
            }}
          />
        )}
      </div>

      <div className="viewport-status">
        <span>Model: {modelName}</span>
        {currentPixel && (
          <span>
            UV: ({((currentPixel.x / 16) * 16).toFixed(1)}, {((currentPixel.y / 16) * 16).toFixed(1)}) → Pixel: ({currentPixel.x}, {currentPixel.y})
          </span>
        )}
      </div>
    </div>
  );
};

export default ViewportPreview;