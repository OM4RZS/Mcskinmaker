import { useState, useEffect } from "react";
import "./FileTree.css";

export interface FileNode {
  name: string;
  path: string;
  type: "file" | "folder";
  asset_type: string | null;
  children?: FileNode[];
  count?: number;
}

interface FileTreeProps {
  workspacePath: string;
  visible: boolean;
  onToggle: () => void;
  onSelectFile: (path: string, name: string) => void;
  filter: string;
  onFilterChange: (filter: string) => void;
}

const AssetBadge: React.FC<{ type: string }> = ({ type }) => {
  const className = `asset-badge asset-badge-${type}`;
  return <span className={className}>{type}</span>;
};

const FolderItem: React.FC<{
  node: FileNode;
  level: number;
  defaultExpanded?: boolean;
}> = ({ node, level, defaultExpanded = false }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (!node.children || node.children.length === 0) {
    return null;
  }

  return (
    <div className="folder-item">
      <div
        className="folder-header"
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => setExpanded(!expanded)}
      >
        <span className={`folder-icon ${expanded ? "expanded" : ""}`}>
          {expanded ? "▼" : "▶"}
        </span>
        <span className="folder-name">{node.name}</span>
        {node.count !== undefined && node.count > 0 && (
          <span className="folder-count">({node.count})</span>
        )}
      </div>
      {expanded && (
        <div className="folder-children">
          {node.children.map((child, index) =>
            child.type === "folder" ? (
              <FolderItem key={index} node={child} level={level + 1} />
            ) : (
              <FileItem key={index} node={child} level={level + 1} />
            )
          )}
        </div>
      )}
    </div>
  );
};

const FileItem: React.FC<{ node: FileNode; level: number }> = ({ node, level }) => {
  return (
    <div
      className="file-item"
      style={{ paddingLeft: `${level * 16 + 24}px` }}
    >
      <span className="file-icon">📄</span>
      <span className="file-name">{node.name}</span>
      {node.asset_type && <AssetBadge type={node.asset_type} />}
    </div>
  );
};

export const FileTree: React.FC<FileTreeProps> = ({
  workspacePath,
  visible,
  onToggle,
  onSelectFile,
  filter,
  onFilterChange,
}) => {
  const [tree, setTree] = useState<FileNode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible && workspacePath) {
      loadTree();
    }
  }, [visible, workspacePath]);

  async function loadTree() {
    setLoading(true);
    setError(null);
    try {
      const result = await window.__TAURI__.core.invoke("read_resource_pack_tree", {
        workspacePath,
      });
      setTree(result as FileNode);
    } catch (err) {
      setError(String(err));
      setTree(null);
    } finally {
      setLoading(false);
    }
  }

  if (!visible) {
    return (
      <div className="file-tree file-tree-collapsed">
        <div className="file-tree-header">
          <button className="toggle-btn" onClick={onToggle}>
            ☰ File Tree
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="file-tree file-tree-expanded">
      <div className="file-tree-header">
        <span className="file-tree-title">📁 File Tree</span>
        <button className="toggle-btn" onClick={onToggle}>
          −
        </button>
      </div>

      <div className="file-tree-toolbar">
        <select
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
          className="filter-select"
        >
          <option value="all">All Assets</option>
          <option value="block">Blocks</option>
          <option value="item">Items</option>
          <option value="particle">Particles</option>
          <option value="model">Models</option>
        </select>
        <button className="refresh-btn" onClick={loadTree} disabled={loading}>
          ⟳
        </button>
      </div>

      <div className="file-tree-content">
        {loading && (
          <div className="file-tree-loading">
            <span className="spinner">◌</span>
            Loading assets...
          </div>
        )}

        {error && (
          <div className="file-tree-error">
            <span className="error-icon">⚠</span>
            {error}
          </div>
        )}

        {!loading && !error && !tree && (
          <div className="file-tree-empty">
            <span>No assets folder found</span>
          </div>
        )}

        {!loading && !error && tree && (
          <div className="tree-root">
            <FolderItem node={tree} level={0} defaultExpanded={true} />
          </div>
        )}
      </div>
    </div>
  );
};

export default FileTree;