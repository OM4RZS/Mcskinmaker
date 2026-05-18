import { useState, useEffect } from "react";
import "./AssetExplorer.css";

export interface AssetItem {
  name: string;
  path: string;
  type: "file" | "folder";
  asset_type: string | null;
  children?: AssetItem[];
  count?: number;
}

interface AssetCounts {
  block: number;
  item: number;
  particle: number;
  model: number;
  other: number;
}

interface AssetExplorerProps {
  workspacePath: string;
  visible: boolean;
  onSelectAsset: (path: string, name: string) => void;
}

type SortField = "name" | "type";
type SortOrder = "asc" | "desc";

export const AssetExplorer: React.FC<AssetExplorerProps> = ({
  workspacePath,
  visible,
  onSelectAsset,
}) => {
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [counts, setCounts] = useState<AssetCounts | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);

  useEffect(() => {
    if (visible && workspacePath) {
      loadAssets();
      loadCounts();
    }
  }, [visible, workspacePath]);

  async function loadAssets() {
    setLoading(true);
    setError(null);
    try {
      const filter = activeFilter === "all" ? null : activeFilter;
      const result = await window.__TAURI__.core.invoke("get_asset_list", {
        workspacePath,
        filter,
      });
      setAssets(result as AssetItem[]);
    } catch (err) {
      setError(String(err));
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadCounts() {
    try {
      const result = await window.__TAURI__.core.invoke("count_assets_by_type", {
        workspacePath,
      });
      setCounts(result as AssetCounts);
    } catch (err) {
      console.error("Failed to load counts:", err);
    }
  }

  useEffect(() => {
    if (visible && workspacePath) {
      loadAssets();
    }
  }, [activeFilter]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  }

  function getSortedAssets() {
    let filtered = assets;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = assets.filter((a) => a.name.toLowerCase().includes(query));
    }

    return [...filtered].sort((a, b) => {
      let comparison = 0;
      if (sortField === "name") {
        comparison = a.name.localeCompare(b.name);
      } else if (sortField === "type") {
        comparison = (a.asset_type || "other").localeCompare(b.asset_type || "other");
      }
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }

  function handleAssetClick(asset: AssetItem) {
    setSelectedPath(asset.path);
    onSelectAsset(asset.path, asset.name);
  }

  if (!visible) {
    return null;
  }

  return (
    <div className="asset-explorer">
      <div className="asset-explorer-header">
        <h3>Assets</h3>
      </div>

      <div className="asset-explorer-toolbar">
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            placeholder="Search assets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>
      </div>

      <div className="asset-counts">
        {counts && (
          <>
            <button
              className={`count-badge ${activeFilter === "all" ? "active" : ""}`}
              onClick={() => setActiveFilter("all")}
            >
              All ({counts.block + counts.item + counts.particle + counts.model + counts.other})
            </button>
            <button
              className={`count-badge count-badge-block ${activeFilter === "block" ? "active" : ""}`}
              onClick={() => setActiveFilter("block")}
            >
              Blocks ({counts.block})
            </button>
            <button
              className={`count-badge count-badge-item ${activeFilter === "item" ? "active" : ""}`}
              onClick={() => setActiveFilter("item")}
            >
              Items ({counts.item})
            </button>
            <button
              className={`count-badge count-badge-particle ${activeFilter === "particle" ? "active" : ""}`}
              onClick={() => setActiveFilter("particle")}
            >
              Particles ({counts.particle})
            </button>
            <button
              className={`count-badge count-badge-model ${activeFilter === "model" ? "active" : ""}`}
              onClick={() => setActiveFilter("model")}
            >
              Models ({counts.model})
            </button>
          </>
        )}
      </div>

      <div className="asset-list-header">
        <button className="sort-btn" onClick={() => handleSort("name")}>
          Name {sortField === "name" && (sortOrder === "asc" ? "▲" : "▼")}
        </button>
        <button className="sort-btn" onClick={() => handleSort("type")}>
          Type {sortField === "type" && (sortOrder === "asc" ? "▲" : "▼")}
        </button>
      </div>

      <div className="asset-list">
        {loading && (
          <div className="asset-list-loading">
            <span className="spinner">◌</span> Loading...
          </div>
        )}

        {error && (
          <div className="asset-list-error">
            <span>⚠</span> {error}
          </div>
        )}

        {!loading && !error && getSortedAssets().length === 0 && (
          <div className="asset-list-empty">No assets found</div>
        )}

        {!loading &&
          !error &&
          getSortedAssets().map((asset, index) => (
            <div
              key={index}
              className={`asset-list-item ${selectedPath === asset.path ? "selected" : ""}`}
              onClick={() => handleAssetClick(asset)}
            >
              <span className="asset-icon">
                {asset.asset_type === "block" && "🧱"}
                {asset.asset_type === "item" && "💎"}
                {asset.asset_type === "particle" && "✨"}
                {asset.asset_type === "model" && "📐"}
                {asset.asset_type === "other" && "📄"}
              </span>
              <span className="asset-name">{asset.name}</span>
              <span className={`asset-type-badge asset-type-${asset.asset_type || "other"}`}>
                {asset.asset_type || "other"}
              </span>
            </div>
          ))}
      </div>

      <div className="asset-list-footer">
        <span>{getSortedAssets().length} assets</span>
      </div>
    </div>
  );
};

export default AssetExplorer;