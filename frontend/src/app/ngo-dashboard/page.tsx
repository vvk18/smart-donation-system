"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ClipboardList,
  Handshake,
  Truck,
  BarChart3,
  Bell,
  ArrowLeft,
  Menu,
  X,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import DonationWorkflow from "../../components/DonationWorkflow";

export default function NgoFullDashboard() {
  const [activeTab, setActiveTab] = useState<
    "demands" | "matches" | "pickup" | "impact" | "notifications"
  >("demands");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [demands, setDemands] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [donations, setDonations] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<{
    id: number;
    category: string;
  } | null>(null);

  // Demand Management Form
  const [category, setCategory] = useState("Books");
  const [quantity, setQuantity] = useState(10);
  const [urgency, setUrgency] = useState("High");
  const [expiryDate, setExpiryDate] = useState("");
  const [description, setDescription] = useState("");
  const [formMsg, setFormMsg] = useState("");

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const res = await fetch("http://localhost:8000/api/admin/overview");
      if (res.ok) {
        const json = await res.json();
        setDemands(json.demands || []);
        setMatches(json.matches || []);
        setDonations(json.donations || []);
        setNotifications(json.notifications || []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handlePostDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormMsg("");
    const saved = localStorage.getItem("auth_user");
    const user = saved ? JSON.parse(saved) : {};
    try {
      const res = await fetch("http://localhost:8000/api/ngo/demands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ngo_id: user.ngo_id || 1,
          category,
          quantity: Number(quantity),
          urgency,
          expiry_date: expiryDate || null,
          description: description || `${urgency} priority need for ${category}`,
        }),
      });
      if (res.ok) {
        setFormMsg("✅ NGO Need successfully posted & auto-matching triggered!");
        setDescription("");
        fetchAllData();
      } else {
        setFormMsg("❌ Failed to post need. Please check the backend endpoint.");
      }
    } catch {
      setFormMsg("❌ Failed to connect to the backend.");
    }
  };

  const deliveredCount = donations.filter((d) =>
    ["Delivered", "Acknowledged"].includes(d.status)
  ).length;
  const scheduledCount = donations.filter(
    (d) => d.pickup_date || d.status === "Pickup Scheduled"
  ).length;

  const sidebarTabs = [
    { id: "demands", label: "Demand Management", icon: ClipboardList, count: demands.length },
    { id: "matches", label: "Match Details", icon: Handshake, count: matches.length },
    { id: "pickup", label: "Pickup Tracker", icon: Truck, count: scheduledCount },
    { id: "impact", label: "Impact Metrics", icon: BarChart3 },
    { id: "notifications", label: "Notifications", icon: Bell, count: notifications.length },
  ];

  const activeTitle =
    sidebarTabs.find((t) => t.id === activeTab)?.label ||
    "NGO Operations & Demand";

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
        <div className="p-5">
          {/* Brand */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="font-extrabold text-white text-sm tracking-tight">
                  NGO Operations
                </div>
                <div className="text-[11px] text-emerald-400 font-medium">
                  Demand & Logistics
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

        {/* Back to NGO Portal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <Link
            href="/ngo"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white text-xs font-bold transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to NGO Portal</span>
          </Link>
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

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/ngo"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">NGO Portal</span>
            </Link>
            <button
              onClick={fetchAllData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. DEMAND MANAGEMENT TOOLS */}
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
                  Post a new requirement so AI can match it with donors.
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

              {/* Active NGO Demands List */}
              <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                    Active NGO Demands
                  </h2>
                  <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-extrabold">
                    {demands.length} active
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {demands.map((d) => (
                    <div
                      key={d.id}
                      className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-blue-300 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-bold text-slate-900">
                          {d.category}{" "}
                          <span className="text-blue-600">× {d.quantity}</span>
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
                  ))}
                  {demands.length === 0 && (
                    <div className="p-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-sm text-slate-400">
                      No active demands at the moment.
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

          {/* 4. IMPACT METRICS */}
          {activeTab === "impact" && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  NGO Impact Metrics
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  Live overview of needs fulfilled and ongoing deliveries.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Active Needs Posted",
                    value: demands.length,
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
            </div>
          )}

          {/* 5. NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  NGO Notifications Center
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  A dedicated section for all Email, SMS, and WhatsApp updates.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="text-xs sm:text-sm text-slate-700">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold mr-2 ${
                          n.channel === "WhatsApp"
                            ? "bg-emerald-100 text-emerald-700"
                            : n.channel === "SMS"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-purple-100 text-purple-700"
                        }`}
                      >
                        {n.channel}
                      </span>
                      <strong className="text-slate-900">
                        DON-{n.donation_id}
                      </strong>{" "}
                      — <span>{n.message}</span>
                    </div>
                    <span className="self-start sm:self-auto text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full shrink-0">
                      {n.delivery_status}
                    </span>
                  </div>
                ))}
                {notifications.length === 0 && (
                  <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                    No notification logs yet.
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