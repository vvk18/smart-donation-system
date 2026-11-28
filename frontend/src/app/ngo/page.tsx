"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  ClipboardList,
  Handshake,
  Truck,
  BarChart3,
  Bell,
  LogOut,
  Menu,
  X,
  Plus,
  RefreshCw,
  Sparkles,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  CheckCheck,
  Check,
} from "lucide-react";
import DonationWorkflow from "../../components/DonationWorkflow";

export default function NgoPortalPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    "demands" | "matches" | "pickup" | "impact" | "notifications"
  >("demands");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [demands, setDemands] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [donations, setDonations] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<{
    id: number;
    category: string;
  } | null>(null);

  // Post New Demand Form
  const [category, setCategory] = useState("Books");
  const [quantity, setQuantity] = useState(10);
  const [urgency, setUrgency] = useState("High");
  const [expiryDate, setExpiryDate] = useState("");
  const [description, setDescription] = useState("");
  const [formMsg, setFormMsg] = useState("");
  const [demandActionMsg, setDemandActionMsg] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("auth_user");
    if (!saved) {
      router.push("/login");
      return;
    }
    const parsed = JSON.parse(saved);
    if (parsed.role === "donor") {
      router.push("/");
      return;
    }
    if (parsed.role === "admin") {
      router.push("/admin");
      return;
    }
    setUser(parsed);
    fetchAllData();
  }, [router]);

  const fetchNotifications = async () => {
    try {
      const res = await fetch(
        "http://localhost:8000/api/v2/notifications?role=ngo"
      );
      if (res.ok) {
        const json = await res.json();
        setNotifications(json.notifications || []);
        setUnreadCount(json.unread_count ?? 0);
      }
    } catch {
      // silent
    }
  };

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [overviewRes, notifRes] = await Promise.all([
        fetch("http://localhost:8000/api/admin/overview"),
        fetch("http://localhost:8000/api/v2/notifications?role=ngo"),
      ]);

      if (overviewRes.ok) {
        const json = await overviewRes.json();
        setDemands(json.demands || []);
        setMatches(json.matches || []);
        setDonations(json.donations || []);
      }

      if (notifRes.ok) {
        const nJson = await notifRes.json();
        setNotifications(nJson.notifications || []);
        setUnreadCount(nJson.unread_count ?? 0);
      }
    } catch {
      // silent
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
        fetchNotifications();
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
        body: JSON.stringify({
          mark_all: true,
          role_filter: "ngo",
        }),
      });
      if (res.ok) {
        fetchNotifications();
      }
    } catch {
      // silent
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    router.push("/login");
  };

  const handlePostDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg("");
    try {
      const res = await fetch("http://localhost:8000/api/ngo/demands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ngo_id: user?.ngo_id || 1,
          category,
          quantity: Number(quantity),
          urgency,
          expiry_date: expiryDate || null,
          description: description || `${urgency} priority need for ${category}`,
        }),
      });
      if (res.ok) {
        setFormMsg(
          "✅ NGO need posted successfully! Automatic matching has been initiated."
        );
        setDescription("");
        fetchAllData();
      } else {
        setFormMsg("❌ Failed to post need.");
      }
    } catch {
      setFormMsg("❌ Unable to connect to the backend.");
    }
  };

  const handleDemandStatus = async (
    demandId: number,
    demandCategory: string,
    nextStatus: "Active" | "Paused" | "Closed"
  ) => {
    setDemandActionMsg("");
    try {
      const res = await fetch("http://localhost:8000/api/v2/ngo/demand-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          demand_id: demandId,
          status: nextStatus,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setDemandActionMsg(
          `✅ Demand "${demandCategory}" (#${demandId}) marked as ${nextStatus}.`
        );
        fetchAllData();
      } else {
        setDemandActionMsg(
          `❌ ${json.detail || "Failed to update demand status."}`
        );
      }
    } catch {
      setDemandActionMsg("❌ Unable to connect to the backend.");
    }
  };

  if (!user) return null;

  const deliveredCount = donations.filter((d) =>
    ["Delivered", "Acknowledged"].includes(d.status)
  ).length;
  const scheduledCount = donations.filter(
    (d) => d.pickup_date || d.status === "Pickup Scheduled"
  ).length;
  const activeDemandsCount = demands.filter(
    (d) => (d.status || "Active") === "Active"
  ).length;

  // Category-wise Demand vs Donated Graph Data
  const categoryStatsMap: Record<
    string,
    { category: string; demanded: number; donated: number }
  > = {};
  demands.forEach((dem) => {
    const cat = (dem.category || "Other").trim();
    if (!categoryStatsMap[cat]) {
      categoryStatsMap[cat] = { category: cat, demanded: 0, donated: 0 };
    }
    categoryStatsMap[cat].demanded += Number(dem.quantity) || 1;
  });
  donations.forEach((don) => {
    const cat = (don.category || "Other").trim();
    if (!categoryStatsMap[cat]) {
      categoryStatsMap[cat] = { category: cat, demanded: 0, donated: 0 };
    }
    categoryStatsMap[cat].donated += Number(don.quantity) || 1;
  });
  const categoryChartData = Object.values(categoryStatsMap);
  const maxChartQty = Math.max(
    1,
    ...categoryChartData.map((c) => Math.max(c.demanded, c.donated))
  );

  // Pipeline Stage Distribution Graph Data
  const stageLabels = [
    "Matched",
    "Packaging Notified",
    "Pickup Scheduled",
    "Collected",
    "Delivered",
    "Acknowledged",
  ];
  const stageCounts = stageLabels.map((st) => ({
    stage: st,
    count: donations.filter((d) => (d.status || "Matched") === st).length,
  }));
  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const sidebarTabs = [
    { id: "demands", label: "Demand Management", icon: ClipboardList, count: demands.length },
    { id: "matches", label: "Match Details", icon: Handshake, count: matches.length },
    { id: "pickup", label: "Pickup Tracker", icon: Truck, count: scheduledCount },
    { id: "impact", label: "Impact & Graphs", icon: BarChart3 },
    { id: "notifications", label: "Notifications", icon: Bell, count: unreadCount },
  ];

  const activeTitle =
    sidebarTabs.find((t) => t.id === activeTab)?.label || "NGO Portal";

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
        className={`fixed md:sticky top-0 inset-y-0 left-0 z-50 h-screen w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 transform transition-transform duration-200 ease-in-out ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-5 overflow-y-auto">
          {/* Brand */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-white text-sm tracking-tight">
                  NGO Portal
                </div>
                <div className="text-[11px] text-emerald-400 font-medium">
                  Operations Hub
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
              const active = activeTab === tab.id;
              const isNotifTab = tab.id === "notifications";
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25 font-semibold"
                      : "text-slate-400 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </span>
                  {typeof tab.count === "number" && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        active
                          ? "bg-white/20 text-white"
                          : isNotifTab && tab.count > 0
                          ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User Profile Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(user.name || "NG").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Verified NGO Partner
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800 hover:bg-red-600/90 text-slate-300 hover:text-white text-xs font-semibold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Glassmorphic Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
              {activeTitle}
            </h1>
          </div>

          <button
            onClick={() => fetchAllData()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. DEMAND MANAGEMENT */}
          {activeTab === "demands" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Post New Need Form */}
              <div className="lg:col-span-5 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Auto-Match</span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Post New NGO Need
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-5">
                  Post a new requirement so our AI can automatically match it with donors.
                </p>

                {formMsg && (
                  <div
                    className={`p-3.5 mb-4 rounded-2xl text-xs sm:text-sm font-semibold border ${
                      formMsg.startsWith("✅")
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-red-50 border-red-200 text-red-700"
                    }`}
                  >
                    {formMsg}
                  </div>
                )}

                <form onSubmit={handlePostDemand} className="flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Category
                    </label>
                    <input
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                      placeholder="Category (e.g., Books, Clothes)"
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Priority
                      </label>
                      <select
                        value={urgency}
                        onChange={(e) => setUrgency(e.target.value)}
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      >
                        <option value="High">High Priority</option>
                        <option value="Medium">Medium Priority</option>
                        <option value="Low">Low Priority</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Needed By (Optional)
                    </label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Details about the need..."
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold shadow-md flex items-center justify-center gap-2 transition cursor-pointer mt-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Post Demand</span>
                  </button>
                </form>
              </div>

              {/* Active & Managed NGO Demands */}
              <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                      My Posted Needs & Demand Lifecycle
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pause, close, or reopen posted demands anytime.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-extrabold shrink-0">
                    {activeDemandsCount} active
                  </span>
                </div>

                {demandActionMsg && (
                  <div
                    className={`p-3 mb-4 rounded-2xl text-xs font-semibold border ${
                      demandActionMsg.startsWith("✅")
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-red-50 border-red-200 text-red-700"
                    }`}
                  >
                    {demandActionMsg}
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  {demands.map((d) => {
                    const lifecycleStatus = d.status || "Active";
                    const isClosed = lifecycleStatus === "Closed";
                    const isPaused = lifecycleStatus === "Paused";

                    return (
                      <div
                        key={d.id}
                        className={`p-4 rounded-2xl border flex flex-col gap-3 transition ${
                          isClosed
                            ? "bg-slate-100/70 border-slate-200 opacity-75"
                            : isPaused
                            ? "bg-amber-50/40 border-amber-200/80"
                            : "bg-slate-50 border-slate-200/80 hover:border-blue-300"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm sm:text-base font-bold text-slate-900">
                                {d.category}{" "}
                                <span className="text-blue-600">
                                  × {d.quantity}
                                </span>
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  lifecycleStatus === "Active"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : lifecycleStatus === "Paused"
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-slate-200 text-slate-700 border-slate-300"
                                }`}
                              >
                                {lifecycleStatus}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {d.ngo_name ? `${d.ngo_name} • ` : ""}
                              {d.description}
                            </div>
                          </div>

                          <span
                            className={`self-start sm:self-auto px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                              d.urgency === "High"
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : d.urgency === "Medium"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {d.urgency} Priority
                          </span>
                        </div>

                        {/* Lifecycle Action Buttons: Pause / Reopen / Close */}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                          {lifecycleStatus === "Active" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDemandStatus(d.id, d.category, "Paused")
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition cursor-pointer"
                            >
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>Pause</span>
                            </button>
                          )}

                          {(isPaused || isClosed) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDemandStatus(d.id, d.category, "Active")
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition cursor-pointer"
                            >
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Reopen</span>
                            </button>
                          )}

                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDemandStatus(d.id, d.category, "Closed")
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-800 text-xs font-bold transition cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Close Need</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {demands.length === 0 && (
                    <div className="p-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-sm text-slate-400">
                      No active demands posted yet.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. MATCH DETAILS */}
          {activeTab === "matches" && (
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-slate-100">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Incoming Donor Matches
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Manage matched donations and schedule pickups.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[680px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                      <th className="py-3.5 px-5">Match ID</th>
                      <th className="py-3.5 px-5">Donation</th>
                      <th className="py-3.5 px-5">NGO</th>
                      <th className="py-3.5 px-5">Details</th>
                      <th className="py-3.5 px-5">AI Score</th>
                      <th className="py-3.5 px-5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {matches.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-4 px-5 font-bold text-slate-900">
                          MCH-{1000 + m.id}
                        </td>
                        <td className="py-4 px-5 font-semibold">
                          DON-{m.donation_id}
                        </td>
                        <td className="py-4 px-5 text-blue-600 font-semibold">
                          {m.ngo_name}
                        </td>
                        <td className="py-4 px-5 text-slate-600 max-w-xs truncate">
                          {m.message}
                        </td>
                        <td className="py-4 px-5">
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                            {Math.round((m.match_score || 0) * 100)}%
                          </span>
                        </td>
                        <td className="py-4 px-5">
                          <button
                            onClick={() =>
                              setSelectedWorkflow({
                                id: m.donation_id,
                                category: "Donation",
                              })
                            }
                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer whitespace-nowrap"
                          >
                            Manage Pickup
                          </button>
                        </td>
                      </tr>
                    ))}
                    {matches.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-10 text-center text-slate-400"
                        >
                          No donor matches found yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. PICKUP TRACKER */}
          {activeTab === "pickup" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  NGO Pickup & Delivery Tracker
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Track scheduled pickups and update delivery stages in real time.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                {donations.map((d) => (
                  <div
                    key={d.id}
                    className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <strong className="text-sm sm:text-base font-extrabold text-slate-900">
                        DON-{d.id} — {d.category} ({d.quantity || 1} qty)
                      </strong>
                      <div className="text-xs text-slate-500 mt-1">
                        Slot:{" "}
                        <strong className="text-slate-700">
                          {d.pickup_date
                            ? `${d.pickup_date} (${d.pickup_slot})`
                            : "Pending Donor Slot"}
                        </strong>{" "}
                        • Stage:{" "}
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100 font-bold">
                          {d.status || "Matched"}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        setSelectedWorkflow({
                          id: d.id,
                          category: d.category || "Item",
                        })
                      }
                      className="self-start sm:self-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer shrink-0"
                    >
                      Update Stage
                    </button>
                  </div>
                ))}
                {donations.length === 0 && (
                  <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                    No pickups to track yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. IMPACT METRICS & GRAPHS */}
          {activeTab === "impact" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  NGO Impact Metrics & Analytics
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Live overview of needs fulfilled, category demand vs supply, and delivery stages.
                </p>
              </div>

              {/* KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Active Needs Posted",
                    value: activeDemandsCount,
                    accent: "from-blue-500 to-indigo-600",
                  },
                  {
                    label: "Total AI Matches",
                    value: matches.length,
                    accent: "from-emerald-500 to-green-600",
                  },
                  {
                    label: "Scheduled Pickups",
                    value: scheduledCount,
                    accent: "from-amber-500 to-orange-500",
                  },
                  {
                    label: "Delivered & Acknowledged",
                    value: deliveredCount,
                    accent: "from-purple-500 to-pink-600",
                  },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden"
                  >
                    <div
                      className={`h-1.5 w-full bg-gradient-to-r ${c.accent} absolute top-0 left-0`}
                    />
                    <div className="text-xs text-slate-500 font-semibold">
                      {c.label}
                    </div>
                    <div className="text-3xl font-extrabold text-slate-900 mt-2">
                      {c.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Graphs Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Graph 1: Category Demand vs Donated Items Bar Chart */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        Category Demand vs. Supply Graph
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        NGO requirement quantity vs received donations
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5 text-blue-600">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                        Needed
                      </span>
                      <span className="flex items-center gap-1.5 text-emerald-600">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        Donated
                      </span>
                    </div>
                  </div>

                  {categoryChartData.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-400">
                      No category data available yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {categoryChartData.map((row) => {
                        const demandPct = Math.round(
                          (row.demanded / maxChartQty) * 100
                        );
                        const donatedPct = Math.round(
                          (row.donated / maxChartQty) * 100
                        );
                        return (
                          <div key={row.category} className="space-y-1.5">
                            <div className="flex justify-between text-xs font-bold">
                              <span className="text-slate-800">{row.category}</span>
                              <span className="text-slate-500">
                                {row.donated} / {row.demanded} items
                              </span>
                            </div>
                            <div className="space-y-1">
                              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 rounded-full transition-all duration-500"
                                  style={{ width: `${demandPct}%` }}
                                />
                              </div>
                              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                                  style={{ width: `${donatedPct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Graph 2: 6-Stage Delivery Pipeline Distribution */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Delivery Pipeline Distribution
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Live donation count across all 6 workflow stages
                    </p>
                  </div>

                  <div className="grid grid-cols-6 gap-2.5 items-end h-44 pt-4 px-2 bg-slate-50 rounded-2xl border border-slate-100">
                    {stageCounts.map((st) => {
                      const heightPct = Math.max(
                        12,
                        Math.round((st.count / maxStageCount) * 100)
                      );
                      return (
                        <div
                          key={st.stage}
                          className="flex flex-col items-center justify-end h-full gap-1.5"
                        >
                          <span className="text-xs font-extrabold text-slate-900">
                            {st.count}
                          </span>
                          <div
                            className="w-full max-w-[34px] rounded-t-xl bg-gradient-to-t from-emerald-600 to-blue-500 transition-all duration-500"
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className="text-[10px] font-semibold text-slate-500 text-center leading-tight line-clamp-2 pb-1">
                            {st.stage}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. NOTIFICATIONS (Strictly NGO Only) */}
          {activeTab === "notifications" && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-xl font-extrabold text-slate-900">
                      Notifications Center
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                      {unreadCount} unread
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Donation matches, pickup updates, and Admin alerts.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-sm transition cursor-pointer"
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
                      className={`p-4 rounded-2xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                        isRead
                          ? "bg-white/70 border-slate-200/70 opacity-75"
                          : "bg-white border-blue-200 ring-1 ring-blue-100"
                      }`}
                    >
                      <div className="flex items-start gap-3 text-xs sm:text-sm text-slate-700 min-w-0">
                        {!isRead && (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1.5 shrink-0"
                            title="Unread"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-blue-100 text-blue-700">
                              {n.channel || "App"}
                            </span>
                            {n.donation_id && (
                              <strong className="text-slate-900">
                                DON-{n.donation_id}
                              </strong>
                            )}
                            {n.recipient && (
                              <span className="text-xs text-slate-400">
                                • {n.recipient}
                              </span>
                            )}
                          </div>
                          <p
                            className={
                              isRead
                                ? "text-slate-500"
                                : "font-semibold text-slate-900"
                            }
                          >
                            {n.message}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleNotificationRead(n.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            isRead
                              ? "bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
                              : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isRead ? "Mark Unread" : "Mark Read"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
                {notifications.length === 0 && (
                  <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                    No notifications yet.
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
          role="ngo"
          onClose={() => setSelectedWorkflow(null)}
          onUpdated={fetchAllData}
        />
      )}
    </div>
  );
}