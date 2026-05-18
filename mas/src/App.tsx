import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { FileTree, FileNode } from "./components/FileTree";
import { AssetExplorer } from "./components/AssetExplorer";
import { CanvasEditor } from "./components/CanvasEditor";
import { ViewportPreview } from "./components/ViewportPreview";
import "./App.css";

interface DetectedLauncher {
  name: string;
  launcher_type: string;
  base_path: string;
  is_portable: boolean;
  instances: LauncherInstance[];
}

interface LauncherInstance {
  name: string;
  game_version: string | null;
  mods_path: string | null;
  resourcepacks_path: string | null;
  saves_path: string | null;
}

interface ValidationResult {
  is_valid: boolean;
  warnings: string[];
  errors: string[];
  sanitized_path: string | null;
  blocked_reason: string | null;
}

interface ModrinthProfile {
  name: string;
  folder_name: string;
  game_version: string | null;
}

const ASSETS_PATH = "C:\\Users\\coryb\\Desktop\\assets";

function App() {
  const [launchers, setLaunchers] = useState<DetectedLauncher[]>([]);
  const [modrinthProfiles, setModrinthProfiles] = useState<ModrinthProfile[]>([]);
  const [selectedLauncher, setSelectedLauncher] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [workspacePath, setWorkspacePath] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  const [fileTreeVisible, setFileTreeVisible] = useState(true);
  const [assetExplorerVisible, setAssetExplorerVisible] = useState(false);
  const [viewport3DVisible, setViewport3DVisible] = useState(true);
  const [sync3D2D, setSync3D2D] = useState(true);
  const [multiModelMode, setMultiModelMode] = useState(false);

  const [fileTreeFilter, setFileTreeFilter] = useState("all");
  const [selectedAsset, setSelectedAsset] = useState<{ path: string; name: string } | null>(null);
  const [canvasHighlight, setCanvasHighlight] = useState<{ x: number; y: number } | null>(null);
  const [viewportHighlight, setViewportHighlight] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    loadLaunchers();
    loadModrinthProfiles();
  }, []);

  async function loadLaunchers() {
    try {
      setLoading(true);
      const result = await invoke<DetectedLauncher[]>("detect_launchers");
      setLaunchers(result);
    } catch (error) {
      console.error("Failed to detect launchers:", error);
    } finally {
      setLoading(false);
    }
  }

  async function loadModrinthProfiles() {
    try {
      const profiles = await invoke<ModrinthProfile[]>("read_modrinth_profiles");
      setModrinthProfiles(profiles);
    } catch (error) {
      console.error("Failed to load Modrinth profiles:", error);
    }
  }

  async function selectWorkspace(path: string) {
    try {
      const result = await invoke<ValidationResult>("validate_workspace", { path });
      setValidation(result);
      if (result.is_valid) {
        setWorkspacePath(path);
      }
    } catch (error) {
      console.error("Failed to validate workspace:", error);
    }
  }

  function handleSelectFile(path: string, name: string) {
    setSelectedAsset({ path, name });
    if (!fileTreeVisible) setFileTreeVisible(true);
  }

  function handleSelectAsset(path: string, name: string) {
    setSelectedAsset({ path, name });
    if (!assetExplorerVisible) setAssetExplorerVisible(true);
  }

  function handleViewportPixelClick(pixel: { x: number; y: number }, uv: { u: number; v: number }) {
    if (sync3D2D) {
      setCanvasHighlight(pixel);
      setTimeout(() => setCanvasHighlight(null), 500);
    }
  }

  function handleViewportPixelHighlight(pixel: { x: number; y: number } | null) {
    if (sync3D2D && pixel) {
      setViewportHighlight(pixel);
    }
  }

  function handleCanvasPixelHover(pixel: { x: number; y: number } | null) {
    if (sync3D2D && pixel) {
      setViewportHighlight(pixel);
    }
  }

  function getLauncherIcon(type: string): string {
    const icons: Record<string, string> = {
      Vanilla: "V",
      Modrinth: "M",
      Prism: "P",
      CurseForge: "C",
      MultiMC: "MM",
    };
    return icons[type] || "?";
  }

  return (
    <div className="app-container">
      <header className="header">
        <h1>Minecraft Asset Studio</h1>
        <div className="header-status">
          <span className="status-dot" />
          <span>Ready</span>
          <div className="header-toggles">
            <button
              className={`toggle-btn ${fileTreeVisible ? "active" : ""}`}
              onClick={() => setFileTreeVisible(!fileTreeVisible)}
              title="Toggle File Tree"
            >
              📁 Tree
            </button>
            <button
              className={`toggle-btn ${viewport3DVisible ? "active" : ""}`}
              onClick={() => setViewport3DVisible(!viewport3DVisible)}
              title="Toggle 3D Viewport"
            >
              🎲 3D
            </button>
            <button
              className={`toggle-btn ${sync3D2D ? "active" : ""}`}
              onClick={() => setSync3D2D(!sync3D2D)}
              title="Toggle 3D↔2D Sync"
            >
              🔗 Sync
            </button>
            <button
              className={`toggle-btn ${multiModelMode ? "active" : ""}`}
              onClick={() => setMultiModelMode(!multiModelMode)}
              title="Multi-Model Mode"
            >
              📦 Multi
            </button>
            <button
              className={`toggle-btn ${assetExplorerVisible ? "active" : ""}`}
              onClick={() => setAssetExplorerVisible(!assetExplorerVisible)}
              title="Toggle Asset Explorer"
            >
              📋 Assets
            </button>
          </div>
        </div>
      </header>

      <div className="main-content">
        <aside className="sidebar">
          <div className="sidebar-section">
            <h3>Launchers Detected</h3>
            {loading ? (
              <div className="launcher-item">
                <div className="launcher-icon">...</div>
                <div className="launcher-info">
                  <div className="launcher-name">Scanning...</div>
                </div>
              </div>
            ) : launchers.length === 0 ? (
              <div className="launcher-item">
                <div className="launcher-icon">?</div>
                <div className="launcher-info">
                  <div className="launcher-name">No launchers found</div>
                  <div className="launcher-path">Install Minecraft or a launcher</div>
                </div>
              </div>
            ) : (
              launchers.map((launcher, index) => (
                <div
                  key={index}
                  className={`launcher-item ${selectedLauncher === launcher.base_path ? "active" : ""}`}
                  onClick={() => {
                    setSelectedLauncher(launcher.base_path);
                    selectWorkspace(launcher.base_path);
                  }}
                >
                  <div className="launcher-icon">{getLauncherIcon(launcher.launcher_type)}</div>
                  <div className="launcher-info">
                    <div className="launcher-name">
                      {launcher.name}
                      {launcher.is_portable && " (Portable)"}
                    </div>
                    <div className="launcher-path">{launcher.base_path}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          {modrinthProfiles.length > 0 && (
            <div className="sidebar-section">
              <h3>Modrinth Instances</h3>
              {modrinthProfiles.map((profile, index) => (
                <div
                  key={index}
                  className="launcher-item"
                  onClick={() => selectWorkspace(profile.folder_name)}
                >
                  <div className="launcher-icon">M</div>
                  <div className="launcher-info">
                    <div className="launcher-name">{profile.name}</div>
                    <div className="launcher-path">
                      {profile.game_version || "Version unknown"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {fileTreeVisible && workspacePath && (
          <FileTree
            workspacePath={workspacePath}
            visible={fileTreeVisible}
            onToggle={() => setFileTreeVisible(!fileTreeVisible)}
            onSelectFile={handleSelectFile}
            filter={fileTreeFilter}
            onFilterChange={setFileTreeFilter}
          />
        )}

        <main className="content-area">
          <div className="workspace-header">
            <div className="workspace-path">
              <span className="path-breadcrumb">
                {workspacePath ? (
                  <span className="path-segment active">{workspacePath}</span>
                ) : (
                  <span className="path-segment">Select a workspace</span>
                )}
              </span>
              {selectedAsset && (
                <>
                  <span className="path-separator">/</span>
                  <span className="path-segment active">{selectedAsset.name}</span>
                </>
              )}
            </div>
            <div className="header-actions">
              {sync3D2D && <span className="sync-indicator">🔗 Sync Active</span>}
              {multiModelMode && <span className="multi-indicator">📦 Multi-Model (4)</span>}
              <button className="btn btn-secondary" onClick={() => loadLaunchers()}>
                Refresh
              </button>
            </div>
          </div>

          <div className="editor-area">
            {selectedAsset || true ? (
              <div className="split-view">
                {viewport3DVisible && (
                  <div className="viewport-pane">
                    <ViewportPreview
                      assetsPath={ASSETS_PATH}
                      modelName="grass_block"
                      onUVClick={handleViewportPixelClick}
                      onPixelHighlight={handleViewportPixelHighlight}
                      externalHighlight={canvasHighlight}
                    />
                  </div>
                )}

                <div className="canvas-pane">
                  <CanvasEditor
                    width={16}
                    height={16}
                    externalHighlight={viewportHighlight}
                    onPixelHover={handleCanvasPixelHover}
                  />
                </div>
              </div>
            ) : (
              <div className="panel">
                {validation && !validation.is_valid ? (
                  <div className="validation-list">
                    {validation.errors.map((error, index) => (
                      <div key={index} className="validation-item error">
                        <div className="validation-icon error">X</div>
                        <div className="validation-content">
                          <div className="validation-title">Validation Error</div>
                          <div className="validation-message">{error}</div>
                          {validation.blocked_reason && (
                            <div className="validation-code">{validation.blocked_reason}</div>
                          )}
                        </div>
                      </div>
                    ))}
                    {validation.warnings.map((warning, index) => (
                      <div key={index} className="validation-item warning">
                        <div className="validation-icon warning">!</div>
                        <div className="validation-content">
                          <div className="validation-title">Warning</div>
                          <div className="validation-message">{warning}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : workspacePath ? (
                  <div className="panel-empty">
                    <div className="panel-empty-icon">🎨</div>
                    <h2>Ready to Edit</h2>
                    <p>Click on the 3D view to highlight pixels in the canvas</p>
                    <p style={{ marginTop: 8, fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                      Toggle 🔗 Sync for bidirectional highlighting
                    </p>
                  </div>
                ) : (
                  <div className="panel-empty">
                    <div className="panel-empty-icon">[ ]</div>
                    <h2>No Workspace Selected</h2>
                    <p>Select a launcher or open a workspace folder to begin</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {assetExplorerVisible && workspacePath && (
          <AssetExplorer
            workspacePath={workspacePath}
            visible={assetExplorerVisible}
            onSelectAsset={handleSelectAsset}
          />
        )}
      </div>
    </div>
  );
}

export default App;