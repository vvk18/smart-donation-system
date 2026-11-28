"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  Package,
  Building2,
  ClipboardList,
  Handshake,
  Users,
  Heart,
  Bell,
  UserPlus,
  LogOut,
  Menu,
  X,
  RefreshCw,
  Trash2,
  Mail,
  Check,
  CheckCheck,
} from "lucide-react";

const API_BASE = "http://localhost:8000";

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifRoleFilter, setNotifRoleFilter] = useState<
    "All" | "Donor" | "NGO" | "Admin"
  >("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  // Create Admin Form State
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  useEffect(() => {
    const savedUser = localStorage.getItem("auth_user");
    if (!savedUser) {
      router.push("/login");
      return;
    }
    try {
      const parsed = JSON.parse(savedUser);
      if (parsed.role !== "admin") {
        router.push(parsed.role === "ngo" ? "/ngo" : "/");
        return;
      }
      setUser(parsed);
    } catch {
      localStorage.removeItem("auth_user");
      router.push("/login");
    }
  }, [router]);

  const fetchNotifications = async (
    roleFilter: "All" | "Donor" | "NGO" | "Admin" = notifRoleFilter
  ) => {
    try {
      const res = await fetch(
        `${API_BASE}/api/v2/notifications?role=${roleFilter.toLowerCase()}`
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

  const fetchOverview = async (
    roleFilter: "All" | "Donor" | "NGO" | "Admin" = notifRoleFilter
  ) => {
    setLoading(true);
    setError("");
    try {
      const [ovRes, nRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/overview`),
        fetch(
          `${API_BASE}/api/v2/notifications?role=${roleFilter.toLowerCase()}`
        ),
      ]);

      const json = await ovRes.json();
      if (!ovRes.ok) {
        setError(json.detail || "Failed to load admin overview.");
        return;
      }
      setData(json);

      if (nRes.ok) {
        const nJson = await nRes.json();
        setNotifications(nJson.notifications || []);
        setUnreadCount(nJson.unread_count ?? 0);
      } else {
        setNotifications(json.notifications || []);
      }
    } catch {
      setError("Unable to connect to the backend server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      fetchOverview("All");
    }
  }, [user]);

  const getAuthHeaders = () => {
    const token = localStorage.getItem("auth_token");
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    router.push("/login");
  };

  const handleFilterChange = (role: "All" | "Donor" | "NGO" | "Admin") => {
    setNotifRoleFilter(role);
    fetchNotifications(role);
  };

  const handleToggleNotificationRead = async (notificationId: number) => {
    try {
      const res = await fetch(`${API_BASE}/api/v2/notifications/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notification_id: notificationId }),
      });
      if (res.ok) {
        fetchNotifications(notifRoleFilter);
      }
    } catch {
      // silent
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v2/notifications/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mark_all: true,
          role_filter: notifRoleFilter.toLowerCase(),
        }),
      });
      if (res.ok) {
        fetchNotifications(notifRoleFilter);
      }
    } catch {
      // silent
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg("");
    setCreatingAdmin(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/create-admin`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: adminName,
          email: adminEmail,
          password: adminPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionMsg(`❌ ${json.detail || "Failed to create admin."}`);
        return;
      }
      setActionMsg(`✅ New Admin "${adminName}" created successfully.`);
      setAdminName("");
      setAdminEmail("");
      setAdminPassword("");
      fetchOverview();
    } catch {
      setActionMsg("❌ Unable to connect to the backend server.");
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleVerifyNgo = async (
    ngoId: number,
    ngoName: string,
    nextStatus: "Verified" | "Pending"
  ) => {
    setActionMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/v2/admin/verify-ngo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ngo_id: ngoId,
          status: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionMsg(`❌ ${json.detail || "Failed to update NGO status."}`);
        return;
      }
      setActionMsg(`✅ NGO "${ngoName}" marked as ${nextStatus}.`);
      fetchOverview();
    } catch {
      setActionMsg("❌ Unable to connect to the backend server.");
    }
  };

  const handleDeleteUser = async (userId: number, name: string) => {
    if (
      !confirm(
        `Are you sure you want to delete user "${name}" (ID: ${userId})?`
      )
    ) {
      return;
    }
    setActionMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/user/${userId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionMsg(`❌ ${json.detail || "Failed to delete user."}`);
        return;
      }
      setActionMsg(`✅ User "${name}" deleted.`);
      fetchOverview();
    } catch {
      setActionMsg("❌ Unable to connect to the backend server.");
    }
  };

  const handleDeleteNgo = async (ngoId: number, name: string) => {
    if (
      !confirm(
        `Are you sure you want to delete NGO "${name}" (ID: ${ngoId}) and its demands/matches?`
      )
    ) {
      return;
    }
    setActionMsg("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/ngo/${ngoId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok) {
        setActionMsg(`❌ ${json.detail || "Failed to delete NGO."}`);
        return;
      }
      setActionMsg(`✅ NGO "${name}" deleted.`);
      fetchOverview();
    } catch {
      setActionMsg("❌ Unable to connect to the backend server.");
    }
  };

  if (!user) return null;

  const donations = data?.donations || [];
  const demands = data?.demands || [];
  const usersList = data?.users || [];
  const ngosList = data?.ngos || [];
  const matchesList = data?.matches || [];

  // Dedicated Donors Directory (role === "donor" + donation stats)
  const donorUsers = usersList.filter(
    (u: any) => (u.role || "").toLowerCase() === "donor"
  );
  const enrichedDonors = donorUsers.map((donor: any) => {
    const donorDonations = donations.filter(
      (don: any) =>
        don.donor_id === donor.id ||
        don.user_id === donor.id ||
        (don.donor_email && don.donor_email === donor.email) ||
        (don.donor_name && don.donor_name === donor.name)
    );
    const totalQty = donorDonations.reduce(
      (sum: number, item: any) => sum + (Number(item.quantity) || 1),
      0
    );
    return {
      ...donor,
      donationCount: donorDonations.length,
      totalItems: totalQty,
      latestCategory: donorDonations[0]?.category || "—",
      latestStatus: donorDonations[0]?.status || "Registered",
    };
  });

  // Overview Graphs: Category Demand vs Supply + 6-Stage Pipeline
  const categoryStatsMap: Record<
    string,
    { category: string; demanded: number; donated: number }
  > = {};
  demands.forEach((dem: any) => {
    const cat = (dem.category || "Other").trim();
    if (!categoryStatsMap[cat]) {
      categoryStatsMap[cat] = { category: cat, demanded: 0, donated: 0 };
    }
    categoryStatsMap[cat].demanded += Number(dem.quantity) || 1;
  });
  donations.forEach((don: any) => {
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
    count: donations.filter((d: any) => (d.status || "Matched") === st).length,
  }));
  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const stats = data?.stats || {
    total_ngos: ngosList.length,
    total_donors: enrichedDonors.length,
    total_donations: donations.length,
    total_matches: matchesList.length,
    total_demands: demands.length,
    total_notifications: notifications.length,
  };

  const navItems = [
    { label: "Overview", icon: LayoutDashboard },
    { label: "Donations", icon: Package, badge: stats.total_donations },
    { label: "Donors", icon: Heart, badge: enrichedDonors.length },
    { label: "NGO Partners", icon: Building2, badge: stats.total_ngos },
    { label: "NGO Demands", icon: ClipboardList, badge: stats.total_demands },
    { label: "Matches", icon: Handshake, badge: stats.total_matches },
    { label: "Users", icon: Users, badge: usersList.length },
    { label: "Notifications", icon: Bell, badge: unreadCount },
    { label: "Create Admin", icon: UserPlus },
  ];

  const kpiCards = [
    {
      title: "Total NGOs",
      value: stats.total_ngos,
      accent: "from-blue-500 to-indigo-600",
      icon: Building2,
    },
    {
      title: "Total Donors",
      value: stats.total_donors,
      accent: "from-emerald-500 to-green-600",
      icon: Heart,
    },
    {
      title: "Total Donations",
      value: stats.total_donations,
      accent: "from-sky-500 to-cyan-600",
      icon: Package,
    },
    {
      title: "AI Matches",
      value: stats.total_matches,
      accent: "from-purple-500 to-pink-600",
      icon: Handshake,
    },
    {
      title: "NGO Demands",
      value: stats.total_demands,
      accent: "from-amber-500 to-orange-500",
      icon: ClipboardList,
    },
    {
      title: "Unread Alerts",
      value: unreadCount,
      accent: "from-slate-700 to-slate-900",
      icon: Bell,
    },
  ];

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
          <div className="flex items-center justify-between mb-7">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-white text-sm tracking-tight">
                  GiveMatch Admin
                </div>
                <div className="text-[11px] text-emerald-400 font-medium">
                  Control Center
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
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.label;
              const isNotif = item.label === "Notifications";
              return (
                <button
                  key={item.label}
                  onClick={() => {
                    setActiveTab(item.label);
                    setActionMsg("");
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
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        active
                          ? "bg-white/20 text-white"
                          : isNotif && item.badge > 0
                          ? "bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Admin Profile Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 shrink-0">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-green-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(user.name || "AD").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {user.email}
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
              {activeTab}
            </h1>
          </div>

          <button
            onClick={() => fetchOverview()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold">
              {error}
            </div>
          )}

          {actionMsg && (
            <div
              className={`p-3.5 rounded-2xl text-xs sm:text-sm font-semibold border ${
                actionMsg.startsWith("✅")
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {actionMsg}
            </div>
          )}

          {loading && !data ? (
            <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-3xl border border-slate-200/80 shadow-sm">
              Loading live platform data...
            </div>
          ) : (
            <>
              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {kpiCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/80 shadow-sm relative overflow-hidden"
                    >
                      <div
                        className={`h-1.5 w-full bg-gradient-to-r ${card.accent} absolute top-0 left-0`}
                      />
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold text-slate-500">
                          {card.title}
                        </span>
                        <Icon className="w-4 h-4 text-slate-400" />
                      </div>
                      <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                        {card.value}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Overview Analytics Graphs */}
              {activeTab === "Overview" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Graph 1: Category Demand vs Supply */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-extrabold text-slate-900">
                          Category Demand vs. Supply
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
                                <span className="text-slate-800">
                                  {row.category}
                                </span>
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

                  {/* Graph 2: 6-Stage Delivery Pipeline */}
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
              )}

              {/* Create Admin Tab */}
              {activeTab === "Create Admin" ? (
                <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm max-w-lg">
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                    Create New Admin Account
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-6">
                    Add another administrator with full access to this dashboard.
                  </p>

                  <form onSubmit={handleCreateAdmin} className="flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        placeholder="e.g., Priya Sharma"
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        placeholder="admin2@example.com"
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingAdmin}
                      className="mt-2 w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold text-sm shadow-md transition cursor-pointer"
                    >
                      {creatingAdmin ? "Creating..." : "Create Admin"}
                    </button>
                  </form>
                </div>
              ) : activeTab === "Notifications" ? (
                /* Notifications Center with Role Filter Pills + Read/Unread */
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
                        Filter alerts by role and manage read or unread notifications.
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

                  <div className="flex flex-wrap items-center gap-2">
                    {(["All", "Donor", "NGO", "Admin"] as const).map((role) => {
                      const isSelected = notifRoleFilter === role;
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => handleFilterChange(role)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                            isSelected
                              ? "bg-blue-600 text-white shadow-sm"
                              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-3">
                    {notifications.map((n: any) => {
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
                                {n.target_role && n.target_role !== "all" && (
                                  <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 text-slate-600">
                                    {n.target_role}
                                  </span>
                                )}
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

                          <button
                            type="button"
                            onClick={() => handleToggleNotificationRead(n.id)}
                            className={`self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                              isRead
                                ? "bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200"
                                : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isRead ? "Mark Unread" : "Mark Read"}</span>
                          </button>
                        </div>
                      );
                    })}
                    {notifications.length === 0 && (
                      <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                        No notifications found for "{notifRoleFilter}".
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Data Tables Section */
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-slate-100">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {activeTab === "Overview"
                        ? "Recent Donations"
                        : activeTab === "Donors"
                        ? "Registered Donors Directory"
                        : `${activeTab} Records`}
                    </h2>
                  </div>

                  <div className="overflow-x-auto">
                    {activeTab === "Overview" || activeTab === "Donations" ? (
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[600px]">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                            <th className="py-3.5 px-5">ID</th>
                            <th className="py-3.5 px-5">Category</th>
                            <th className="py-3.5 px-5">Quantity</th>
                            <th className="py-3.5 px-5">Description</th>
                            <th className="py-3.5 px-5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {donations.map((d: any) => (
                            <tr
                              key={d.id}
                              className="hover:bg-slate-50/80 transition"
                            >
                              <td className="py-3.5 px-5 font-semibold">
                                DON-{d.id}
                              </td>
                              <td className="py-3.5 px-5 font-semibold text-slate-900">
                                {d.category}
                              </td>
                              <td className="py-3.5 px-5">{d.quantity}</td>
                              <td className="py-3.5 px-5 text-slate-500 max-w-xs truncate">
                                {d.description}
                              </td>
                              <td className="py-3.5 px-5">
                                <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100 text-[11px] font-bold">
                                  {d.status || "Matched"}
                                </span>
                              </td>
                            </tr>
                          ))}
                          {donations.length === 0 && (
                            <tr>
                              <td
                                colSpan={5}
                                className="py-10 text-center text-slate-400"
                              >
                                No donations found yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    ) : activeTab === "Donors" ? (
                      /* Dedicated Donors Section with Full Details */
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[740px]">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                            <th className="py-3.5 px-5">Donor ID</th>
                            <th className="py-3.5 px-5">Donor Name</th>
                            <th className="py-3.5 px-5">Email</th>
                            <th className="py-3.5 px-5">Donations</th>
                            <th className="py-3.5 px-5">Total Items</th>
                            <th className="py-3.5 px-5">Latest Category</th>
                            <th className="py-3.5 px-5">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {enrichedDonors.map((donor: any) => (
                            <tr
                              key={donor.id}
                              className="hover:bg-slate-50/80 transition"
                            >
                              <td className="py-3.5 px-5 font-bold text-slate-900">
                                DNR-{donor.id}
                              </td>
                              <td className="py-3.5 px-5">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                                    {(donor.name || "DN")
                                      .slice(0, 2)
                                      .toUpperCase()}
                                  </div>
                                  <span className="font-bold text-slate-900">
                                    {donor.name}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-5 text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{donor.email}</span>
                                </span>
                              </td>
                              <td className="py-3.5 px-5 font-semibold text-blue-600">
                                {donor.donationCount} entries
                              </td>
                              <td className="py-3.5 px-5">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                                  <Package className="w-3 h-3" />
                                  <span>{donor.totalItems} items</span>
                                </span>
                              </td>
                              <td className="py-3.5 px-5 font-semibold text-slate-700">
                                {donor.latestCategory}
                              </td>
                              <td className="py-3.5 px-5">
                                <button
                                  onClick={() =>
                                    handleDeleteUser(donor.id, donor.name)
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                          {enrichedDonors.length === 0 && (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-10 text-center text-slate-400"
                              >
                               No registered donors found yet
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    ) : activeTab === "NGO Partners" ? (
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[680px]">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                            <th className="py-3.5 px-5">NGO ID</th>
                            <th className="py-3.5 px-5">NGO Name</th>
                            <th className="py-3.5 px-5">Reg. Number</th>
                            <th className="py-3.5 px-5">Verification</th>
                            <th className="py-3.5 px-5">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {ngosList.map((n: any) => {
                            const currentStatus =
                              n.verification_status === "Verified"
                                ? "Verified"
                                : "Pending";
                            const nextStatus: "Verified" | "Pending" =
                              currentStatus === "Verified"
                                ? "Pending"
                                : "Verified";

                            return (
                              <tr
                                key={n.id}
                                className="hover:bg-slate-50/80 transition"
                              >
                                <td className="py-3.5 px-5 font-semibold">
                                  NGO-{n.id}
                                </td>
                                <td className="py-3.5 px-5 font-semibold text-slate-900">
                                  {n.name}
                                </td>
                                <td className="py-3.5 px-5">
                                  {n.registration_number}
                                </td>
                                <td className="py-3.5 px-5">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                      currentStatus === "Verified"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-amber-50 text-amber-800 border-amber-200"
                                    }`}
                                  >
                                    {currentStatus}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5">
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() =>
                                        handleVerifyNgo(n.id, n.name, nextStatus)
                                      }
                                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                        currentStatus === "Verified"
                                          ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                                          : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200"
                                      }`}
                                    >
                                      {currentStatus === "Verified"
                                        ? "Set Pending"
                                        : "Verify"}
                                    </button>
                                    <button
                                      onClick={() => handleDeleteNgo(n.id, n.name)}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : activeTab === "NGO Demands" ? (
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[680px]">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                            <th className="py-3.5 px-5">ID</th>
                            <th className="py-3.5 px-5">NGO</th>
                            <th className="py-3.5 px-5">Category</th>
                            <th className="py-3.5 px-5">Qty</th>
                            <th className="py-3.5 px-5">Urgency</th>
                            <th className="py-3.5 px-5">Status</th>
                            <th className="py-3.5 px-5">Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {demands.map((dem: any) => {
                            const demStatus = dem.status || "Active";
                            return (
                              <tr
                                key={dem.id}
                                className="hover:bg-slate-50/80 transition"
                              >
                                <td className="py-3.5 px-5 font-semibold">
                                  DEM-{dem.id}
                                </td>
                                <td className="py-3.5 px-5 font-semibold text-blue-600">
                                  {dem.ngo_name}
                                </td>
                                <td className="py-3.5 px-5 font-semibold">
                                  {dem.category}
                                </td>
                                <td className="py-3.5 px-5">{dem.quantity}</td>
                                <td className="py-3.5 px-5">
                                  <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
                                    {dem.urgency}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                                      demStatus === "Active"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : demStatus === "Paused"
                                        ? "bg-amber-50 text-amber-800 border-amber-200"
                                        : "bg-slate-200 text-slate-700 border-slate-300"
                                    }`}
                                  >
                                    {demStatus}
                                  </span>
                                </td>
                                <td className="py-3.5 px-5 text-slate-500">
                                  {dem.description}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : activeTab === "Matches" ? (
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[600px]">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                            <th className="py-3.5 px-5">Match ID</th>
                            <th className="py-3.5 px-5">Donation</th>
                            <th className="py-3.5 px-5">NGO</th>
                            <th className="py-3.5 px-5">Score</th>
                            <th className="py-3.5 px-5">Message</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {matchesList.map((m: any) => (
                            <tr
                              key={m.id}
                              className="hover:bg-slate-50/80 transition"
                            >
                              <td className="py-3.5 px-5 font-semibold">
                                MCH-{m.id}
                              </td>
                              <td className="py-3.5 px-5 font-semibold">
                                DON-{m.donation_id}
                              </td>
                              <td className="py-3.5 px-5 font-semibold text-blue-600">
                                {m.ngo_name}
                              </td>
                              <td className="py-3.5 px-5">
                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                                  {Math.round((m.match_score || 0) * 100)}%
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-slate-500">
                                {m.message}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      /* All Users Table */
                      <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[600px]">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                            <th className="py-3.5 px-5">ID</th>
                            <th className="py-3.5 px-5">Name</th>
                            <th className="py-3.5 px-5">Email</th>
                            <th className="py-3.5 px-5">Role</th>
                            <th className="py-3.5 px-5">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {usersList.map((u: any) => (
                            <tr
                              key={u.id}
                              className="hover:bg-slate-50/80 transition"
                            >
                              <td className="py-3.5 px-5 font-semibold">
                                #{u.id}
                              </td>
                              <td className="py-3.5 px-5 font-semibold text-slate-900">
                                {u.name}
                              </td>
                              <td className="py-3.5 px-5">{u.email}</td>
                              <td className="py-3.5 px-5">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                    u.role === "admin"
                                      ? "bg-purple-50 text-purple-700 border border-purple-200"
                                      : u.role === "ngo"
                                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  }`}
                                >
                                  {u.role.toUpperCase()}
                                </span>
                              </td>
                              <td className="py-3.5 px-5">
                                {u.id === user.id ? (
                                  <span className="text-xs text-slate-400 italic">
                                    Current Admin
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => handleDeleteUser(u.id, u.name)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}