  import { useState, useEffect, useRef } from "react";
  import { Link } from "react-router-dom";
  import "./DashBoard.css"; 

  const API_BASE = "http://localhost:5000";

  function getStatus(count, max) {
    if (count === 0) return "out";
    if (count / max <= 0.3) return "low";
    return "ok";
  }

  function formatTime(date) {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function StockBar({ count, max, status }) {
    const pct = max === 0 ? 0 : Math.round((count / max) * 100);
    return (
      <div className="stock-bar-track">
        <div
          className={`stock-bar-fill stock-bar--${status}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    );
  }

  function ProductCard({ product, index }) {
    const status = getStatus(product.count, product.max);
    
    return (
      <div
        className={`product-card product-card--${status}`}
        style={{
          "--card-accent": product.color,
          animationDelay: `${index * 60}ms`,
        }}
      >
        <div className="product-card__header">
          <span className="product-icon">{product.icon}</span>

          <div className="product-info">
            <p className="product-name">{product.name}</p>
            <p className="product-sub">Shelf unit</p>
          </div>

          {status === "out" && (
            <span className="badge badge--out">Out of stock</span>
          )}

          {status === "low" && (
            <span className="badge badge--low">Low stock</span>
          )}

          {status === "ok" && (
            <span className="badge badge--ok">In stock</span>
          )}
        </div>

        <div className="product-count-row">
          <span className="product-count" style={{ color: product.color }}>
            {product.count}
          </span>
          <span className="product-count-max">/ {product.max}</span>
        </div>

        <StockBar count={product.count} max={product.max} status={status} />

        <p className="stock-label">
          {product.count === 0
            ? "Restock required immediately"
            : `${Math.round((product.count / product.max) * 100)}% stocked`}
        </p>
      </div>
    );
  }

  function AlertBanner({ alerts }) {
    const [visible, setVisible] = useState(true);

    if (!visible || alerts.length === 0) return null;

    return (
      <div className="alert-banner">
        <div className="alert-banner__icon">⚠</div>

        <div className="alert-banner__content">
          <p className="alert-banner__title">Stock Alerts Detected</p>
          <p className="alert-banner__body">
            {alerts.map((a) => a.name).join(", ")} need immediate attention
          </p>
        </div>

        <button
          className="alert-banner__close"
          onClick={() => setVisible(false)}
        >
          ✕
        </button>
      </div>
    );
  }

  function CameraFeed({ videoRef, isRunning }) {
    return (
      <div className="camera-feed">
        <div className="camera-feed__screen">
          <div className="camera-feed__labels">
            <span className="cam-label cam-label--tl">
              SHELF CAM 01
            </span>

            <span
              className={`cam-label cam-label--tr ${
                isRunning ? "pulse-dot" : ""
              }`}
            >
              {isRunning ? "● REC" : "○ IDLE"}
            </span>
          </div>

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="live-video"
          />
        </div>
      </div>
    );
  }
  function StatCard({ label, value, sub, accent }) {
    return (
      <div className="stat-card" style={{ "--stat-accent": accent }}>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {sub && <p className="stat-sub">{sub}</p>}
      </div>
    );
  }

  export default function Dashboard() {
      const videoRef = useRef(null);

    const [products, setProducts] = useState([]);
    const [isRunning, setIsRunning] = useState(true);
    const [lastUpdated, setLastUpdated] = useState(new Date());
    const intervalRef = useRef(null);
    const [loading, setLoading] = useState(true);

  async function fetchShelfData() {
    try {
      if (!videoRef.current) return;

      const video = videoRef.current;

      // VERY IMPORTANT FIX
      if (
        video.readyState < 2 ||
        video.videoWidth === 0 ||
        video.videoHeight === 0
      ) {
        console.log("Video not ready yet...");
        return;
      }

      setLoading(true);

      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0);

      canvas.toBlob(async (blob) => {
        // Extra safety check
        if (!blob) {
          console.log("Blob creation failed");
          setLoading(false);
          return;
        }

        const formData = new FormData();
        formData.append("frame", blob, "frame.jpg");

        const res = await fetch(
          `${API_BASE}/detect-frame`,
          {
            method: "POST",
            body: formData,
          }
        );

        const data = await res.json();

        console.log("Detection:", data);

        const productRes = await fetch(`${API_BASE}/products`);
const productData = await productRes.json();

const allProducts = productData.products || [];
const detectedCounts = data || {};

const colors = [
  "#3a86ff",
  "#2ec4b6",
  "#fb8500",
  "#e63946",
  "#06d6a0",
  "#8338ec",
];

const icons = [
  "🥤",
  "🧃",
  "📦",
  "🍊",
  "⚡",
  "🥫",
];

const formatted = allProducts.map((productName, index) => ({
  id: index,
  name: productName.replace(/_/g, " "),
  count: detectedCounts[productName] || 0, // VERY IMPORTANT
  max: 10,
  color: colors[index % colors.length],
  icon: icons[index % icons.length],
}));

        setProducts(formatted);
        setLastUpdated(new Date());
        setLoading(false);

      }, "image/jpeg");

    } catch (error) {
      console.error("Detection Error:", error);
      setLoading(false);
    }
  }
  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        console.log("Camera started successfully");

      } catch (error) {
        console.error("Camera Error:", error);
      }
    }

    startCamera();
  }, []);

  useEffect(() => {

    fetchShelfData();

    intervalRef.current = setInterval(() => {
      fetchShelfData();
    }, 8000);

    return () => clearInterval(intervalRef.current);

  }, []);

    const alerts = products.filter(
      (p) => getStatus(p.count, p.max) !== "ok"
    );

    const outOfStock = products.filter((p) => p.count === 0).length;

    const lowStock = products.filter((p) => {
      const s = getStatus(p.count, p.max);
      return s === "low";
    }).length;

    const totalItems = products.reduce((a, p) => a + p.count, 0);

  function handleToggle() {
    setIsRunning((prev) => {
      const newState = !prev;

      if (newState) {
        fetchShelfData();
      }

      return newState;
    });
  }

    function handleRefresh() {
      fetchShelfData();
      setLastUpdated(new Date());
    }

    return (
      <div className="sv-root">
        <aside className="sv-sidebar">
          <div className="sv-logo">
            <span className="sv-logo__icon">◈</span>
            <span className="sv-logo__text">ShelfVision</span>
          </div>

          <nav className="sv-nav">
            <a href="#" className="sv-nav__item sv-nav__item--active">
              Dashboard
            </a>

            <Link to="/inventory" className="sv-nav__item">
              Inventory
            </Link>
          </nav>
        </aside>

        <main className="sv-main">
          <header className="sv-header">
            <div>
              <h1 className="sv-title">Live Shelf Monitor</h1>
              <p>
                Last updated: {formatTime(lastUpdated)}
              </p>
            </div>

            <div>
              <button onClick={handleRefresh}>Refresh</button>

              <button onClick={handleToggle}>
                {isRunning ? "Stop" : "Start"}
              </button>
            </div>
          </header>

          <AlertBanner alerts={alerts} />

          <section className="sv-stats">
            <StatCard
              label="Total Items"
              value={totalItems}
              accent="#3a86ff"
            />

            <StatCard
              label="Products"
              value={products.length}
              accent="#2ec4b6"
            />

            <StatCard
              label="Out of Stock"
              value={outOfStock}
              accent="#e63946"
            />

            <StatCard
              label="Low Stock"
              value={lowStock}
              accent="#fb8500"
            />
          </section>

          <div className="sv-content">
            <section>
              <h2>Live Feed</h2>
              <CameraFeed
    videoRef={videoRef}
    isRunning={isRunning}
  />
            </section>

            <section>
              <h2>Product Summary</h2>

              {loading ? (
    <p className="loading-text">Running Shelf Detection...</p>
  ) : (
    <div className="products-grid">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} index={i} />
      ))}
    </div>
  )}
            </section>
          </div>
        </main>
      </div>
    );
  }
