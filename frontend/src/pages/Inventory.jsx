import { useState, useEffect, useRef, useCallback } from "react";
import "./Inventory.css";

/* ─────────────────────────────────────────
   API helpers
───────────────────────────────────────── */
const API_BASE = "http://localhost:5000";   // set your base URL here, e.g. "http://localhost:5000"

async function apiGetProducts() {
  const res = await fetch(`${API_BASE}/products`);
  if (!res.ok) throw new Error("Failed to fetch products");
  return res.json();
}

async function apiAddProduct(formData) {
  const res = await fetch(`${API_BASE}/add-product`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to add product");
  return res.json();
}

/* ─────────────────────────────────────────
   Helper components
───────────────────────────────────────── */

/** Animated overlay backdrop */
function Backdrop({ onClick }) {
  return <div className="inv-backdrop" onClick={onClick} />;
}

/** Drag-and-drop / click file upload zone */
function DropZone({ files, onChange, multiple = true }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (dropped.length) onChange(multiple ? dropped : [dropped[0]]);
  }

  function handleChange(e) {
    const picked = Array.from(e.target.files);
    if (picked.length) onChange(multiple ? picked : [picked[0]]);
  }

  return (
    <div
      className={`dropzone ${dragging ? "dropzone--over" : ""}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        style={{ display: "none" }}
        onChange={handleChange}
      />
      {files.length === 0 ? (
        <>
          <span className="dz-icon">⊕</span>
          <p className="dz-label">Drop images here or <span>browse</span></p>
          <p className="dz-sub">PNG, JPG, WEBP supported</p>
        </>
      ) : (
        <div className="dz-preview">
          {files.map((f, i) => (
            <div key={i} className="dz-thumb">
              <img src={URL.createObjectURL(f)} alt={f.name} />
              <span className="dz-thumb-name">{f.name}</span>
            </div>
          ))}
          <p className="dz-sub" style={{ marginTop: 8 }}>
            {files.length} file{files.length > 1 ? "s" : ""} selected — click to change
          </p>
        </div>
      )}
    </div>
  );
}

/** Toast notification */
function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDismiss, 3200);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  if (!toast) return null;
  return (
    <div className={`toast toast--${toast.type}`}>
      <span>{toast.type === "success" ? "✓" : "✕"}</span>
      {toast.message}
    </div>
  );
}

/* ─────────────────────────────────────────
   Add Product Modal
───────────────────────────────────────── */
function AddProductModal({ onClose, onSuccess }) {
  const [name, setName] = useState("");
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!name.trim()) { setError("Product name is required"); return; }
    if (files.length === 0) { setError("Please upload at least one image"); return; }
    setError("");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("product_name", name.trim());
      files.forEach((f) => fd.append("images", f));
      await apiAddProduct(fd);
      onSuccess(name.trim());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Backdrop onClick={onClose} />
      <div className="modal modal--add" role="dialog" aria-modal="true" aria-label="Add new product">
        <div className="modal__header">
          <h2 className="modal__title">Add New Product</h2>
          <button className="modal__close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal__body">
          <label className="field-label">Product Name <span className="req">*</span></label>
          <input
            className="field-input"
            type="text"
            placeholder="e.g. coca_cola_can"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          />

          <label className="field-label" style={{ marginTop: 20 }}>
            Upload Images <span className="req">*</span>
          </label>
          <DropZone files={files} onChange={setFiles} multiple />

          {error && <p className="field-error">{error}</p>}
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button className="btn btn--primary" onClick={handleSubmit} disabled={loading}>
            {loading ? <span className="spinner" /> : "⊕ Upload Product"}
          </button>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────
   View Images Modal
───────────────────────────────────────── */
function ViewImagesModal({ product, onClose, onAddMore }) {
  const images = product.images || [];
  return (
    <>
      <Backdrop onClick={onClose} />
      <div className="modal modal--view" role="dialog" aria-modal="true">
        <div className="modal__header">
          <div>
            <h2 className="modal__title">{product.name}</h2>
            <p className="modal__sub">{images.length} image{images.length !== 1 ? "s" : ""} stored</p>
          </div>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <div className="modal__body">
          {images.length === 0 ? (
            <div className="empty-mini">
              <p>No images yet</p>
            </div>
          ) : (
            <div className="img-grid">
              {images.map((img, i) => (
                <div key={i} className="img-tile" style={{ animationDelay: `${i * 40}ms` }}>
                  {typeof img === "string" ? (
                    <img src={img} alt={`${product.name} ${i + 1}`} />
                  ) : (
                    <div className="img-tile__placeholder">
                      <span>{i + 1}</span>
                    </div>
                  )}
                  <p className="img-tile__name">
                    {typeof img === "string"
                      ? img.split("/").pop()
                      : img.name || `image_${i + 1}.jpg`}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose}>Close</button>
          <button className="btn btn--primary" onClick={onAddMore}>⊕ Add More Images</button>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────
   Add Images Modal (existing product)
───────────────────────────────────────── */
function AddImagesModal({ product, onClose, onSuccess }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleUpload() {
    if (files.length === 0) { setError("Please select at least one image"); return; }
    setError("");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("product_name", product.name);
      files.forEach((f) => fd.append("images", f));
      await apiAddProduct(fd);
      onSuccess();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Backdrop onClick={onClose} />
      <div className="modal modal--add" role="dialog" aria-modal="true">
        <div className="modal__header">
          <div>
            <h2 className="modal__title">Add Images</h2>
            <p className="modal__sub">to {product.name}</p>
          </div>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <div className="modal__body">
          <label className="field-label">Select Images</label>
          <DropZone files={files} onChange={setFiles} multiple />
          {error && <p className="field-error">{error}</p>}
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn btn--primary" onClick={handleUpload} disabled={loading}>
            {loading ? <span className="spinner" /> : "⊕ Upload"}
          </button>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────
   Delete Confirm Modal
───────────────────────────────────────── */
function DeleteModal({ product, onClose, onConfirm }) {
  return (
    <>
      <Backdrop onClick={onClose} />
      <div className="modal modal--sm" role="dialog" aria-modal="true">
        <div className="modal__header">
          <h2 className="modal__title">Delete Product</h2>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <div className="modal__body">
          <p className="del-msg">
            Are you sure you want to delete <strong>{product.name}</strong>?
            This will remove all {product.image_count ?? 0} images permanently.
          </p>
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn--danger" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </>
  );
}

/* ─────────────────────────────────────────
   Product Card
───────────────────────────────────────── */
function ProductCard({ product, index, onView, onAddImage, onDelete }) {
  const count = product.image_count ?? (product.images?.length ?? 0);
  const initials = product.name
    .split(/[_\s-]/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const colors = [
    "#3a86ff", "#e63946", "#2ec4b6", "#fb8500",
    "#06d6a0", "#aacc00", "#c77dff", "#ff6b6b",
  ];
  const color = colors[product.name.charCodeAt(0) % colors.length];

  return (
    <div
      className="prod-card"
      style={{ "--pcolor": color, animationDelay: `${index * 55}ms` }}
    >
      <div className="prod-card__avatar" style={{ background: `${color}1a`, borderColor: `${color}30` }}>
        {product.thumbnail ? (
          <img src={product.thumbnail} alt={product.name} className="prod-card__img" />
        ) : (
          <span style={{ color }}>{initials || "?"}</span>
        )}
      </div>

      <div className="prod-card__body">
        <p className="prod-card__name" title={product.name}>{product.name}</p>
        <p className="prod-card__count">
          <span className="count-pill" style={{ background: `${color}18`, color }}>
            {count} {count === 1 ? "image" : "images"}
          </span>
        </p>
      </div>

      <div className="prod-card__actions">
        <button className="act-btn act-btn--view" onClick={() => onView(product)} title="View images">
          ◎ View
        </button>
        <button className="act-btn act-btn--add" onClick={() => onAddImage(product)} title="Add images">
          ⊕ Add
        </button>
        <button className="act-btn act-btn--del" onClick={() => onDelete(product)} title="Delete product">
          ⊗
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   Empty State
───────────────────────────────────────── */
function EmptyState({ onAdd }) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon">◈</div>
      <h3 className="empty-state__title">No Products Found</h3>
      <p className="empty-state__sub">Your inventory is empty. Start by adding your first product.</p>
      <button className="btn btn--primary" onClick={onAdd}>⊕ Add First Product</button>
    </div>
  );
}

/* ─────────────────────────────────────────
   Loading Skeleton
───────────────────────────────────────── */
function LoadingSkeleton() {
  return (
    <div className="prod-grid">
      {[...Array(6)].map((_, i) => (
        <div key={i} className="skeleton-card" style={{ animationDelay: `${i * 80}ms` }}>
          <div className="skel skel--avatar" />
          <div className="skel skel--line" style={{ width: "60%" }} />
          <div className="skel skel--line" style={{ width: "40%" }} />
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────
   Main Inventory Page
───────────────────────────────────────── */
export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState(null);

  // modal states
  const [showAdd, setShowAdd] = useState(false);
  const [viewProduct, setViewProduct] = useState(null);
  const [addImageProduct, setAddImageProduct] = useState(null);
  const [deleteProduct, setDeleteProduct] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
  }, []);

  async function fetchProducts() {
    setLoading(true);
    try {
      const data = await apiGetProducts();
      const formatted = (data.products || []).map((p, index) => ({
  id: index,
  name: p,
  image_count: 0
}));

setProducts(formatted);
    } catch {
      // Use mock data when API is unavailable
      setProducts([
        { id: 1, name: "coca_cola_can", image_count: 5 },
        { id: 2, name: "sprite_bottle", image_count: 3 },
        { id: 3, name: "pepsi_can", image_count: 7 },
        { id: 4, name: "fanta_orange", image_count: 2 },
        { id: 5, name: "mountain_dew", image_count: 4 },
        { id: 6, name: "7up_bottle", image_count: 6 },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchProducts(); }, []);

  const filtered = products.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  function handleAddSuccess(productName) {
    setShowAdd(false);
    showToast(`"${productName}" added successfully`);
    fetchProducts();
  }

  function handleAddImageSuccess() {
    setAddImageProduct(null);
    showToast("Images uploaded successfully");
    fetchProducts();
  }

  function handleDeleteConfirm() {
    setProducts((prev) => prev.filter((p) => p.id !== deleteProduct.id));
    showToast(`"${deleteProduct.name}" deleted`, "error");
    setDeleteProduct(null);
  }

  function handleAddMoreFromView(product) {
    setViewProduct(null);
    setAddImageProduct(product);
  }

  const anyModalOpen = showAdd || viewProduct || addImageProduct || deleteProduct;

  return (
    <div className="inv-root">
      {/* ── Header ── */}
      <header className="inv-header">
        <div className="inv-header__left">
          <h1 className="inv-title">Inventory</h1>
          <p className="inv-sub">
            {loading ? "Loading…" : `${products.length} product${products.length !== 1 ? "s" : ""} tracked`}
          </p>
        </div>
        <div className="inv-header__right">
          <div className="search-wrap">
            <span className="search-icon">⊙</span>
            <input
              className="search-input"
              type="text"
              placeholder="Search products…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button className="search-clear" onClick={() => setSearch("")}>✕</button>
            )}
          </div>
          <button
            className="btn btn--ghost"
            onClick={fetchProducts}
            disabled={loading}
            title="Refresh"
          >
            <span className={loading ? "spin" : ""}>↻</span> Refresh
          </button>
          <button className="btn btn--primary" onClick={() => setShowAdd(true)}>
            ⊕ Add Product
          </button>
        </div>
      </header>

      {/* ── Stats bar ── */}
      {!loading && products.length > 0 && (
        <div className="inv-stats">
          <div className="inv-stat">
            <span className="inv-stat__val">{products.length}</span>
            <span className="inv-stat__lbl">Products</span>
          </div>
          <div className="inv-stat__div" />
          <div className="inv-stat">
            <span className="inv-stat__val">
              {products.reduce((a, p) => a + (p.image_count ?? p.images?.length ?? 0), 0)}
            </span>
            <span className="inv-stat__lbl">Total Images</span>
          </div>
          <div className="inv-stat__div" />
          <div className="inv-stat">
            <span className="inv-stat__val">
              {products.filter((p) => (p.image_count ?? p.images?.length ?? 0) === 0).length}
            </span>
            <span className="inv-stat__lbl">Empty Products</span>
          </div>
          {search && (
            <>
              <div className="inv-stat__div" />
              <div className="inv-stat">
                <span className="inv-stat__val" style={{ color: "var(--accent-blue)" }}>
                  {filtered.length}
                </span>
                <span className="inv-stat__lbl">Results for "{search}"</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Main content ── */}
      <div className="inv-body">
        {loading ? (
          <LoadingSkeleton />
        ) : filtered.length === 0 && search ? (
          <div className="empty-state">
            <div className="empty-state__icon">⊙</div>
            <h3 className="empty-state__title">No Results</h3>
            <p className="empty-state__sub">No products match "{search}"</p>
            <button className="btn btn--ghost" onClick={() => setSearch("")}>Clear Search</button>
          </div>
        ) : products.length === 0 ? (
          <EmptyState onAdd={() => setShowAdd(true)} />
        ) : (
          <div className="prod-grid">
            {filtered.map((p, i) => (
              <ProductCard
                key={p.id ?? p.name}
                product={p}
                index={i}
                onView={setViewProduct}
                onAddImage={setAddImageProduct}
                onDelete={setDeleteProduct}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      {showAdd && (
        <AddProductModal
          onClose={() => setShowAdd(false)}
          onSuccess={handleAddSuccess}
        />
      )}
      {viewProduct && (
        <ViewImagesModal
          product={viewProduct}
          onClose={() => setViewProduct(null)}
          onAddMore={() => handleAddMoreFromView(viewProduct)}
        />
      )}
      {addImageProduct && (
        <AddImagesModal
          product={addImageProduct}
          onClose={() => setAddImageProduct(null)}
          onSuccess={handleAddImageSuccess}
        />
      )}
      {deleteProduct && (
        <DeleteModal
          product={deleteProduct}
          onClose={() => setDeleteProduct(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}

      {/* ── Toast ── */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}