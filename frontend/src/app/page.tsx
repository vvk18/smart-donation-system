"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Heart,
  Camera,
  Upload,
  Sparkles,
  ShoppingCart,
  Package,
  Truck,
  TrendingUp,
  Bell,
  LogOut,
  Menu,
  X,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  ScanLine,
  Building2,
  Check,
  CheckCheck,
} from "lucide-react";
import DonationWorkflow from "../components/DonationWorkflow";

const PIPELINE_STAGES = [
  "Matched",
  "Packaging Notified",
  "Pickup Scheduled",
  "Collected",
  "Delivered",
  "Acknowledged",
];

interface CartItem {
  id: number;
  category: string;
  quantity: number;
  description: string;
}

interface BatchAllocation {
  index: number;
  item_category: string;
  quantity: number;
  matched_ngo_id: number | null;
  matched_ngo_name: string;
  match_score: number;
}

export default function DonorPortalPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    "scan" | "donations" | "matches" | "pickup" | "impact" | "notifications"
  >("scan");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Data States
  const [myDonations, setMyDonations] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<{
    id: number;
    category: string;
  } | null>(null);

  // Scan, Manual Form & Cart State
  const [category, setCategory] = useState("Books");
  const [quantity, setQuantity] = useState(1);
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detectedItems, setDetectedItems] = useState<
    { category: string; quantity: number; maxConf: number }[]
  >([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [batchAllocations, setBatchAllocations] = useState<BatchAllocation[]>([]);
  const [batchMatching, setBatchMatching] = useState(false);
  const [scanMsg, setScanMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Live Camera & Preview Canvas State
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("auth_user");
    if (!saved) {
      router.push("/login");
      return;
    }
    try {
      const parsed = JSON.parse(saved);
      if (parsed.role === "ngo") {
        router.push("/ngo");
        return;
      }
      if (parsed.role === "admin") {
        router.push("/admin");
        return;
      }
      setUser(parsed);
      fetchAllDonorData();
    } catch {
      localStorage.removeItem("auth_user");
      router.push("/login");
    }

    return () => {
      stopCamera();
    };
  }, [router]);

  const fetchNotifications = async () => {
    try {
      const nRes = await fetch("http://localhost:8000/api/v2/notifications?role=donor");
      if (nRes.ok) {
        const nJson = await nRes.json();
        setNotifications(nJson.notifications || []);
        setUnreadCount(nJson.unread_count ?? 0);
      }
    } catch {
      // silent fallback
    }
  };

  const fetchAllDonorData = async () => {
    setLoading(true);
    try {
      const [donRes, ovRes, nRes] = await Promise.all([
        fetch("http://localhost:8000/api/workflow/donor-donations"),
        fetch("http://localhost:8000/api/admin/overview"),
        fetch("http://localhost:8000/api/v2/notifications?role=donor"),
      ]);
      if (donRes.ok) {
        const json = await donRes.json();
        setMyDonations(json.donations || []);
      }
      if (ovRes.ok) {
        const oJson = await ovRes.json();
        setMatches(oJson.matches || []);
        if (!nRes.ok) {
          setNotifications(oJson.notifications || []);
        }
      }
      if (nRes.ok) {
        const nJson = await nRes.json();
        setNotifications(nJson.notifications || []);
        setUnreadCount(nJson.unread_count ?? 0);
      }
    } catch {
      // silent fallback
    } finally {
      setLoading(false);
    }
  };

  const handleToggleNotificationRead = async (notificationId: number) => {
    try {
      const res = await fetch("http://localhost:8000/api/v2/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notification_id: notificationId }),
      });
      if (res.ok) {
        await fetchNotifications();
      }
    } catch {
      // silent
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch("http://localhost:8000/api/v2/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mark_all: true, role_filter: "donor" }),
      });
      if (res.ok) {
        await fetchNotifications();
      }
    } catch {
      // silent
    }
  };

  const handleLogout = () => {
    stopCamera();
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    router.push("/login");
  };

  // --- LIVE CAMERA ---
  const startCamera = async () => {
    setScanMsg("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 100);
    } catch {
      setScanMsg("❌ Camera access not available. Please allow browser permission.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  // --- AI VISION AUTO-DETECT ---
  const detectFileWithAI = async (fileToScan: File) => {
    setScanMsg("🔍 AI scanning image...");

    let targetUrl = "http://localhost:8000/api/detect";
    try {
      const specRes = await fetch("http://localhost:8000/openapi.json");
      if (specRes.ok) {
        const spec = await specRes.json();
        const paths = Object.keys(spec.paths || {});
        const matchPath = paths.find(
          (p) =>
            spec.paths[p]?.post &&
            /detect|scan|predict|yolo|vision|classify|analyze/i.test(p)
        );
        if (matchPath) {
          targetUrl = `http://localhost:8000${matchPath}`;
        }
      }
    } catch {
      // fallback
    }

    const tryUpload = async (fieldName: string) => {
      const fd = new FormData();
      fd.append(fieldName, fileToScan);
      return fetch(targetUrl, { method: "POST", body: fd });
    };

    try {
      let res = await tryUpload("file");
      if (res.status === 422) {
        res = await tryUpload("image");
      }

      if (res.ok) {
        const data = await res.json();
        const allDetections =
          data.detections ||
          data.items ||
          data.results ||
          data.predictions ||
          (data.category || data.label ? [data] : []);

        const imgUrl = data.annotated_image
          ? data.annotated_image.startsWith("data:")
            ? data.annotated_image
            : `data:image/jpeg;base64,${data.annotated_image}`
          : URL.createObjectURL(fileToScan);
        setPreviewUrl(imgUrl);

        setTimeout(() => {
          const img = new Image();
          img.onload = () => {
            const canvas = previewCanvasRef.current;
            if (!canvas) return;
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            ctx.drawImage(img, 0, 0);

            if (!data.annotated_image && allDetections.length > 0) {
              allDetections.forEach((det: any) => {
                const box = det.bbox || det.box || det.xyxy || det.coordinates;
                if (!box || box.length < 4) return;
                let [x1, y1, x2, y2] = box.map(Number);
                if (x2 <= 1 && y2 <= 1) {
                  x1 *= img.width;
                  y1 *= img.height;
                  x2 *= img.width;
                  y2 *= img.height;
                }
                const lbl =
                  det.category ||
                  det.label ||
                  det.class_name ||
                  det.class ||
                  det.name ||
                  "Item";
                const rawC = Number(det.confidence ?? 0.9);
                const pct = rawC <= 1 ? Math.round(rawC * 100) : Math.round(rawC);

                ctx.strokeStyle = "#16a34a";
                ctx.lineWidth = Math.max(2, img.width / 250);
                ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

                ctx.fillStyle = "#16a34a";
                const fontSize = Math.max(14, Math.round(img.width / 35));
                ctx.font = `bold ${fontSize}px sans-serif`;
                const text = `${lbl} ${pct}%`;
                const tw = ctx.measureText(text).width + 10;
                const th = fontSize + 8;
                ctx.fillRect(x1, Math.max(0, y1 - th), tw, th);
                ctx.fillStyle = "#ffffff";
                ctx.fillText(text, x1 + 5, Math.max(fontSize, y1 - 5));
              });
            }
          };
          img.src = imgUrl;
        }, 50);

        if (allDetections.length > 0) {
          const grouped: Record<
            string,
            { category: string; quantity: number; maxConf: number }
          > = {};
          allDetections.forEach((det: any) => {
            const lbl =
              det.category ||
              det.label ||
              det.class_name ||
              det.class ||
              det.name ||
              "Item";
            const rawC = Number(det.confidence ?? 0.9);
            const pct = rawC <= 1 ? Math.round(rawC * 100) : Math.round(rawC);
            if (!grouped[lbl]) {
              grouped[lbl] = { category: lbl, quantity: 1, maxConf: pct };
            } else {
              grouped[lbl].quantity += 1;
              grouped[lbl].maxConf = Math.max(grouped[lbl].maxConf, pct);
            }
          });

          const summaryList = Object.values(grouped);
          setDetectedItems(summaryList);

          setCategory(summaryList[0].category);
          setQuantity(summaryList[0].quantity);
          setDescription(`AI Detected (${summaryList[0].maxConf}% confidence)`);

          const summaryText = summaryList
            .map((g) => `${g.quantity} ${g.category}`)
            .join(", ");
          setScanMsg(
            `✅ AI Detected: ${summaryText} — Click "+ Add All Detected to Cart" below!`
          );
        } else {
          setDetectedItems([]);
          setScanMsg(
            "⚠️ Item not detected. You can manually select a category and click Add to Cart."
          );
        }
      } else {
        setScanMsg(
          `⚠️ Vision API error (${res.status}). Manually select a category and click Add to Cart.`
        );
      }
    } catch {
      setScanMsg("⚠️ Failed to connect to the backend.");
    }
  };

  const handleCaptureAndDetect = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const capturedFile = new File([blob], "camera_capture.jpg", {
        type: "image/jpeg",
      });
      setImageFile(capturedFile);
      stopCamera();
      await detectFileWithAI(capturedFile);
    }, "image/jpeg");
  };

  // --- ADD TO CART ---
  const handleAddToCart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!category.trim()) return;
    const newItem: CartItem = {
      id: Date.now(),
      category: category.trim(),
      quantity: Number(quantity) || 1,
      description: description.trim() || "Added manually",
    };
    setCart((prev) => [...prev, newItem]);
    setBatchAllocations([]);
    setDescription("");
    setQuantity(1);
    setImageFile(null);
    setScanMsg(`🛒 "${newItem.category}" (Qty: ${newItem.quantity}) added to cart!`);
  };

  const handleRemoveFromCart = (id: number) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
    setBatchAllocations([]);
  };

  // --- BATCH / MULTI-ITEM CART MATCHING ---
  const handleBatchMatchCart = async () => {
    if (cart.length === 0) return;
    setBatchMatching(true);
    setScanMsg("");
    try {
      const res = await fetch("http://localhost:8000/api/v2/cart/batch-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donor_name: user?.name || "Donor",
          items: cart.map(({ category, quantity, description }) => ({
            category,
            quantity,
            description,
          })),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setBatchAllocations(json.allocations || []);
        setScanMsg(
          `✅ Batch matched ${cart.length} cart items — see NGO allocation below.`
        );
        await fetchNotifications();
      } else {
        setScanMsg(`❌ ${json.detail || "Batch matching failed."}`);
      }
    } catch {
      setScanMsg("❌ Failed to connect to the backend.");
    } finally {
      setBatchMatching(false);
    }
  };

  // --- SUBMIT CART TO POSTGRESQL ---
  const handleCheckoutCart = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setScanMsg("");

    try {
      const res = await fetch("http://localhost:8000/api/workflow/donate-cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donor_id: user?.id,
          donor_name: user?.name,
          donor_email: user?.email,
          items: cart.map(({ category, quantity, description }) => ({
            category,
            quantity,
            description,
          })),
        }),
      });

      if (res.ok) {
        setCart([]);
        setBatchAllocations([]);
        setScanMsg(
          "✅ All items have been saved and automatically matched with NGOs!"
        );
        await fetchAllDonorData();
        setActiveTab("donations");
      } else {
        const err = await res.json();
        setScanMsg(
          `❌ Error: ${err.detail || "Failed to save to the database."}`
        );
      }
    } catch {
      setScanMsg("❌ Failed to connect to the backend.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  const totalItems = myDonations.reduce(
    (acc, d) => acc + (Number(d.quantity) || 1),
    0
  );
  const scheduledCount = myDonations.filter(
    (d) => d.pickup_date || d.status === "Pickup Scheduled"
  ).length;
  const deliveredCount = myDonations.filter((d) =>
    ["Delivered", "Acknowledged"].includes(d.status)
  ).length;

  const sidebarTabs = [
    { id: "scan", label: "Scan & Donate", icon: ScanLine },
    { id: "donations", label: "Donation History", icon: Package, badge: myDonations.length },
    { id: "matches", label: "AI Matches", icon: Heart, badge: matches.length },
    { id: "pickup", label: "Pickup Tracker", icon: Truck, badge: scheduledCount },
    { id: "impact", label: "Impact Metrics", icon: TrendingUp },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
  ];

  const activeTitle =
    sidebarTabs.find((t) => t.id === activeTab)?.label || "Donor Portal";

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 font-sans">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-950/60 z-40 md:hidden backdrop-blur-sm"
        />
      )}

      {/* Sleek Dark Slate Sidebar */}
      <aside
        className={`fixed md:sticky top-0 inset-y-0 left-0 z-50 h-screen w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 transform transition-transform duration-200 ease-in-out ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          }`}
      >
        <div className="p-5">
          {/* Brand */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30">
                <Heart className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="font-extrabold text-white text-sm tracking-tight">
                  GiveMatch
                </div>
                <div className="text-[11px] text-emerald-400 font-medium">
                  Donor Workspace
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1.5">
            {sidebarTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (tab.id !== "scan") stopCamera();
                    setActiveTab(tab.id as any);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25 font-semibold"
                    : "text-slate-400 hover:bg-slate-800/80 hover:text-white"
                    }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </span>
                  {typeof tab.badge === "number" && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-800 text-slate-300"
                        }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(user.name || "D").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {user.email || "Verified Donor"}
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800 hover:bg-red-600/90 text-slate-300 hover:text-white text-xs font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Glassmorphic Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {activeTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchAllDonorData}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
              title="Refresh data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => setActiveTab("scan")}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Cart ({cart.length})</span>
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Quick Impact Strip (Visible on Scan Tab) */}
          {activeTab === "scan" && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {[
                {
                  label: "Total Donations",
                  value: myDonations.length,
                  icon: Package,
                  color: "text-emerald-600 bg-emerald-50",
                },
                {
                  label: "Items Shared",
                  value: totalItems,
                  icon: Heart,
                  color: "text-blue-600 bg-blue-50",
                },
                {
                  label: "AI NGO Matches",
                  value: matches.length,
                  icon: Sparkles,
                  color: "text-indigo-600 bg-indigo-50",
                },
                {
                  label: "Pickups Scheduled",
                  value: scheduledCount,
                  icon: Truck,
                  color: "text-amber-600 bg-amber-50",
                },
              ].map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition flex items-center gap-3.5"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${stat.color}`}
                    >
                      <StatIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-none">
                        {stat.value}
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-500 font-medium mt-1 truncate">
                        {stat.label}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 1: SCAN, ADD TO CART & DONATE */}
          {activeTab === "scan" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: AI Scanner & Manual Form */}
              <div className="lg:col-span-7 xl:col-span-8 bg-white p-5 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm space-y-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>YOLOv8 AI Vision Powered</span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Scan & Add Items to Donate
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Upload a photo or use your live camera to auto-detect items,
                    or fill in details manually below.
                  </p>
                </div>

                {scanMsg && (
                  <div
                    className={`p-3.5 rounded-2xl text-xs sm:text-sm font-semibold border flex items-center gap-2 ${scanMsg.startsWith("❌")
                      ? "bg-red-50 border-red-200 text-red-700"
                      : scanMsg.startsWith("⚠️")
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-emerald-50 border-emerald-200 text-emerald-800"
                      }`}
                  >
                    <span>{scanMsg}</span>
                  </div>
                )}

                {/* Modern AI Vision Dropzone */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-50 via-blue-50/30 to-emerald-50/40 border-2 border-dashed border-slate-300 hover:border-emerald-400 transition space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                    <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-blue-600 shrink-0">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                          {imageFile ? imageFile.name : "Choose an item photo"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          JPG, PNG supported for AI detection
                        </div>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>

                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => imageFile && detectFileWithAI(imageFile)}
                        disabled={!imageFile}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>AI Detect</span>
                      </button>

                      {!cameraOpen ? (
                        <button
                          type="button"
                          onClick={startCamera}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Camera</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Stop</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {cameraOpen && (
                    <div className="flex flex-col items-center gap-3 pt-2">
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="w-full max-h-72 rounded-2xl bg-slate-950 object-cover border border-slate-700"
                      />
                      <button
                        type="button"
                        onClick={handleCaptureAndDetect}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold shadow-md transition cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Capture & AI Detect</span>
                      </button>
                    </div>
                  )}
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Bounding Box Preview & All Detected Items */}
                  {previewUrl && (
                    <div className="pt-2 flex flex-col gap-3">
                      <canvas
                        ref={previewCanvasRef}
                        className="w-full max-h-80 object-contain rounded-2xl border border-slate-300 bg-slate-950"
                      />
                      {detectedItems.length > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-white rounded-xl border border-emerald-200 shadow-sm">
                          <div className="flex flex-wrap gap-2">
                            {detectedItems.map((g) => (
                              <button
                                key={g.category}
                                type="button"
                                onClick={() => {
                                  setCategory(g.category);
                                  setQuantity(g.quantity);
                                  setDescription(
                                    `AI Detected (${g.maxConf}% confidence)`
                                  );
                                }}
                                className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold transition cursor-pointer"
                              >
                                {g.category} × {g.quantity} ({g.maxConf}%)
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const newItems = detectedItems.map((g, idx) => ({
                                id: Date.now() + idx,
                                category: g.category,
                                quantity: g.quantity,
                                description: `AI Detected (${g.maxConf}% confidence)`,
                              }));
                              setCart((prev) => [...prev, ...newItems]);
                              setBatchAllocations([]);
                              const totalQty = detectedItems.reduce(
                                (a, b) => a + b.quantity,
                                0
                              );
                              setScanMsg(
                                `🛒 Added all ${detectedItems.length} categories (${totalQty} items) to Cart!`
                              );
                            }}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer whitespace-nowrap"
                          >
                            + Add All Detected to Cart
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Manual Entry Form */}
                <form onSubmit={handleAddToCart} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Item Category
                      </label>
                      <input
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        required
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        required
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Description & Condition
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="e.g., Gently used story books for school kids"
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold shadow-md transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add to Donation Cart</span>
                  </button>
                </form>
              </div>

              {/* Right: Elevated Sticky Donation Cart */}
              <div className="lg:col-span-5 xl:col-span-4 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm lg:sticky lg:top-24">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <ShoppingCart className="w-4 h-4" />
                    </div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Donation Cart
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-extrabold">
                    {cart.length} {cart.length === 1 ? "item" : "items"}
                  </span>
                </div>

                {cart.length === 0 ? (
                  <div className="py-10 px-4 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 shadow-sm">
                      <Package className="w-6 h-6" />
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-700">
                      Your cart is empty
                    </p>
                    <p className="text-xs text-slate-400 mt-1 max-w-[220px] mx-auto">
                      Scan an item with AI or add one manually to match with nearby NGOs.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {cart.map((item) => (
                      <div
                        key={item.id}
                        className="flex justify-between items-center gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">
                            {item.category}{" "}
                            <span className="text-emerald-600">
                              × {item.quantity}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {item.description}
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveFromCart(item.id)}
                          className="p-2 bg-white hover:bg-red-50 text-slate-400 hover:text-red-600 border border-slate-200 rounded-xl transition cursor-pointer shrink-0"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}

                    {/* Batch / Multi-Item Cart Allocation Preview */}
                    {batchAllocations.length > 0 && (
                      <div className="p-3.5 bg-blue-50/60 rounded-2xl border border-blue-200/80 space-y-2">
                        <div className="text-xs font-extrabold text-slate-900">
                          Batch NGO Allocation
                        </div>
                        {batchAllocations.map((alloc) => (
                          <div
                            key={alloc.index}
                            className="flex items-center justify-between gap-2 text-xs bg-white p-2.5 rounded-xl border border-slate-200/70"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-slate-900">
                                {alloc.item_category} × {alloc.quantity}
                              </span>
                              <div className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 truncate mt-0.5">
                                <Building2 className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {alloc.matched_ngo_name}
                                </span>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold shrink-0">
                              {Math.round((alloc.match_score || 0) * 100)}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleBatchMatchCart}
                      disabled={batchMatching}
                      className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-2xl text-xs sm:text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {batchMatching
                          ? "Allocating Batch..."
                          : `Match Cart Batch (${cart.length})`}
                      </span>
                    </button>

                    <button
                      onClick={handleCheckoutCart}
                      disabled={submitting}
                      className="mt-1 w-full py-3.5 px-4 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 disabled:opacity-60 text-white rounded-2xl text-sm font-bold shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <span>
                        {submitting
                          ? "Matching with NGOs..."
                          : `Confirm & Donate (${cart.length})`}
                      </span>
                      {!submitting && <ArrowRight className="w-4 h-4" />}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: DONATION HISTORY */}
          {activeTab === "donations" && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">
                    Donation History
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Track all your past donations and schedule pickups.
                  </p>
                </div>
                <button
                  onClick={fetchAllDonorData}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[680px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                      <th className="py-3.5 px-5">ID</th>
                      <th className="py-3.5 px-5">Category</th>
                      <th className="py-3.5 px-5">Qty</th>
                      <th className="py-3.5 px-5">Description</th>
                      <th className="py-3.5 px-5">Matched NGO</th>
                      <th className="py-3.5 px-5">Stage</th>
                      <th className="py-3.5 px-5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myDonations.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-4 px-5 font-bold text-slate-900">
                          DON-{d.id}
                        </td>
                        <td className="py-4 px-5 font-semibold text-slate-800">
                          {d.category}
                        </td>
                        <td className="py-4 px-5">{d.quantity || 1}</td>
                        <td className="py-4 px-5 text-slate-500 max-w-xs truncate">
                          {d.description}
                        </td>
                        <td className="py-4 px-5 font-semibold text-blue-600">
                          {d.matched_ngo || "Pending Match"}
                        </td>
                        <td className="py-4 px-5">
                          <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-100">
                            {d.status || "Matched"}
                          </span>
                        </td>
                        <td className="py-4 px-5">
                          <button
                            onClick={() =>
                              setSelectedWorkflow({
                                id: d.id,
                                category: d.category || "Item",
                              })
                            }
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer whitespace-nowrap"
                          >
                            Track & Schedule
                          </button>
                        </td>
                      </tr>
                    ))}
                    {myDonations.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-slate-400"
                        >
                          No donations found yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: MATCH DETAILS */}
          {activeTab === "matches" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  AI Match Details
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  See which NGOs your donations matched with and their vector AI
                  scores.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <strong className="text-base font-extrabold text-slate-900 truncate">
                          {m.ngo_name || `NGO #${m.ngo_id}`}
                        </strong>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold shrink-0">
                          {Math.round((m.match_score || 0) * 100)}% Match
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mb-5 leading-relaxed">
                        Donation:{" "}
                        <strong className="text-slate-800">
                          DON-{m.donation_id}
                        </strong>{" "}
                        — {m.message || "AI Vector Match"}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        setSelectedWorkflow({
                          id: m.donation_id,
                          category: "Matched Item",
                        })
                      }
                      className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                    >
                      View Transparency Report
                    </button>
                  </div>
                ))}
                {matches.length === 0 && (
                  <div className="col-span-full bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                    No matches found yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PICKUP TRACKER */}
          {activeTab === "pickup" && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  Live Pickup Tracker
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Track your 6-stage pickup and delivery pipeline in real time.
                </p>
              </div>
              <div className="flex flex-col gap-4">
                {myDonations.map((d) => {
                  const idx = Math.max(
                    PIPELINE_STAGES.indexOf(d.status || "Matched"),
                    0
                  );
                  return (
                    <div
                      key={d.id}
                      className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                        <div>
                          <strong className="text-sm sm:text-base font-extrabold text-slate-900">
                            DON-{d.id} — {d.category} ({d.quantity || 1} qty)
                          </strong>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Pickup Slot:{" "}
                            <strong className="text-slate-700">
                              {d.pickup_date
                                ? `${d.pickup_date} (${d.pickup_slot})`
                                : "Not Scheduled Yet"}
                            </strong>
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            setSelectedWorkflow({
                              id: d.id,
                              category: d.category || "Item",
                            })
                          }
                          className="self-start sm:self-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          Schedule / Update
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        {PIPELINE_STAGES.map((st, sIdx) => {
                          const done = sIdx <= idx;
                          return (
                            <div key={st} className="text-center">
                              <div
                                className={`h-2 rounded-full mb-2 transition-all ${done ? "bg-emerald-500" : "bg-slate-200"
                                  }`}
                              />
                              <span
                                className={`text-[11px] flex items-center justify-center gap-1 ${done
                                  ? "font-bold text-emerald-700"
                                  : "text-slate-400"
                                  }`}
                              >
                                {done && <CheckCircle2 className="w-3 h-3" />}
                                <span>{st}</span>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: IMPACT METRICS */}
          {activeTab === "impact" && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  Impact Metrics
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Live summary of the real-world impact of your donations.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    title: "Total Donations",
                    value: myDonations.length,
                    sub: "Logged entries",
                    accent: "from-emerald-500 to-green-600",
                  },
                  {
                    title: "Total Items Donated",
                    value: totalItems,
                    sub: "Items shared",
                    accent: "from-blue-500 to-indigo-600",
                  },
                  {
                    title: "Pickups Scheduled",
                    value: scheduledCount,
                    sub: "Ready for collection",
                    accent: "from-amber-500 to-orange-500",
                  },
                  {
                    title: "Delivered & Acknowledged",
                    value: deliveredCount,
                    sub: "Reached NGOs",
                    accent: "from-purple-500 to-pink-600",
                  },
                ].map((c) => (
                  <div
                    key={c.title}
                    className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden"
                  >
                    <div
                      className={`h-1.5 w-full bg-gradient-to-r ${c.accent} absolute top-0 left-0`}
                    />
                    <div className="text-xs text-slate-500 font-semibold">
                      {c.title}
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900 my-2">
                      {c.value}
                    </div>
                    <div className="text-xs text-slate-400">{c.sub}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 6: NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    Notifications Center ({unreadCount} unread)
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Real-time App delivery alerts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>Mark All Read</span>
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {notifications.map((n) => {
                  const isRead = Boolean(n.is_read);
                  return (
                    <div
                      key={n.id}
                      className={`bg-white p-4 rounded-2xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        isRead
                          ? "border-slate-200/80 opacity-75"
                          : "border-emerald-200"
                      }`}
                    >
                      <div className="text-xs sm:text-sm text-slate-700">
                        <span className="inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold mr-2 bg-emerald-100 text-emerald-700">
                          {n.channel || "App"}
                        </span>
                        {n.donation_id && (
                          <strong className="text-slate-900">
                            DON-{n.donation_id} —{" "}
                          </strong>
                        )}
                        <span className={isRead ? "text-slate-500" : "font-semibold text-slate-900"}>
                          {n.message}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleNotificationRead(n.id)}
                        className="self-start sm:self-auto inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1 rounded-full shrink-0 transition cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>{isRead ? "Read" : "Mark Read"}</span>
                      </button>
                    </div>
                  );
                })}
                {notifications.length === 0 && (
                  <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                    No notifications yet. Alerts will appear here when pickup
                    schedules or stages are updated.
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedWorkflow && (
        <DonationWorkflow
          donationId={selectedWorkflow.id}
          category={selectedWorkflow.category}
          role="donor"
          onClose={() => setSelectedWorkflow(null)}
          onUpdated={fetchAllDonorData}
        />
      )}
    </div>
  );
}