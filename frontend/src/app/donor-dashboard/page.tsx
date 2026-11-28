"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Heart,
  Package,
  Handshake,
  Truck,
  TrendingUp,
  Bell,
  Menu,
  X,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  ScanLine,
} from "lucide-react";
import DonationWorkflow from "../../components/DonationWorkflow";

const PIPELINE_STAGES = [
  "Matched",
  "Packaging Notified",
  "Pickup Scheduled",
  "Collected",
  "Delivered",
  "Acknowledged",
];

export default function DonorFullDashboard() {
  const [activeTab, setActiveTab] = useState<
    "history" | "matches" | "pickup" | "impact" | "notifications"
  >("history");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [donations, setDonations] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWorkflow, setSelectedWorkflow] = useState<{
    id: number;
    category: string;
  } | null>(null);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [donRes, ovRes] = await Promise.all([
        fetch("http://localhost:8000/api/workflow/donor-donations"),
        fetch("http://localhost:8000/api/admin/overview"),
      ]);
      if (donRes.ok) {
        const dJson = await donRes.json();
        setDonations(dJson.donations || []);
      }
      if (ovRes.ok) {
        const oJson = await ovRes.json();
        setMatches(oJson.matches || []);
        setNotifications(oJson.notifications || []);
      }
    } catch {
      // silent fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const totalItems = donations.reduce(
    (acc, d) => acc + (Number(d.quantity) || 1),
    0
  );
  const matchedCount = donations.filter(
    (d) => d.matched_ngo && d.matched_ngo !== "Pending Match"
  ).length;
  const scheduledCount = donations.filter(
    (d) => d.pickup_date || d.status === "Pickup Scheduled"
  ).length;
  const deliveredCount = donations.filter((d) =>
    ["Delivered", "Acknowledged"].includes(d.status)
  ).length;

  const sidebarTabs = [
    { id: "history", label: "Donation History", icon: Package, count: donations.length },
    { id: "matches", label: "Match Details", icon: Handshake, count: matches.length },
    { id: "pickup", label: "Pickup Tracker", icon: Truck, count: scheduledCount },
    { id: "impact", label: "Impact Metrics", icon: TrendingUp },
    { id: "notifications", label: "Notifications", icon: Bell, count: notifications.length },
  ];

  const activeTitle =
    sidebarTabs.find((t) => t.id === activeTab)?.label ||
    "Donor Analytics & Tracking";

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
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30">
                <Heart className="w-5 h-5 fill-current" />
              </div>
              <div>
                <div className="font-extrabold text-white text-sm tracking-tight">
                  Donor Analytics
                </div>
                <div className="text-[11px] text-emerald-400 font-medium">
                  Tracking & Impact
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

        {/* Back to Scanner Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <Link
            href="/"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white text-xs font-bold transition"
          >
            <ScanLine className="w-4 h-4" />
            <span>Back to Scan & Donate</span>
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
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
                {activeTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Scan & Donate</span>
            </Link>
            <button
              onClick={fetchAllData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {loading && donations.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 bg-white rounded-3xl border border-slate-200/80 shadow-sm">
              Loading dashboard data...
            </div>
          ) : (
            <>
              {/* 1. DONATION HISTORY */}
              {activeTab === "history" && (
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-slate-100">
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                      Donation History
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      A complete record of all your donated items and pickup status.
                    </p>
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
                          <th className="py-3.5 px-5">Status</th>
                          <th className="py-3.5 px-5">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {donations.map((d) => (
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
                        {donations.length === 0 && (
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

              {/* 2. MATCH DETAILS */}
              {activeTab === "matches" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      AI Match Details
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      See which NGO each donation was matched with and its AI match score.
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
                            Donation ID:{" "}
                            <strong className="text-slate-800">
                              DON-{m.donation_id}
                            </strong>{" "}
                            • {m.message || "AI Vector Match"}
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
                          View Transparency Breakdown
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

              {/* 3. PICKUP TRACKER */}
              {activeTab === "pickup" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      Live Pickup Tracker
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Track the pickup and delivery progress of each donation across 6 stages.
                    </p>
                  </div>
                  <div className="flex flex-col gap-4">
                    {donations.map((d) => {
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
                                    className={`h-2 rounded-full mb-2 transition-all ${
                                      done ? "bg-emerald-500" : "bg-slate-200"
                                    }`}
                                  />
                                  <span
                                    className={`text-[11px] flex items-center justify-center gap-1 ${
                                      done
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
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      Donor Impact Metrics
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Real-time social impact summary of your contributions.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      {
                        label: "Total Donations",
                        value: donations.length,
                        sub: "Logged contributions",
                        accent: "from-emerald-500 to-green-600",
                      },
                      {
                        label: "Total Items Shared",
                        value: totalItems,
                        sub: "Units donated",
                        accent: "from-blue-500 to-indigo-600",
                      },
                      {
                        label: "NGOs Matched",
                        value: matchedCount,
                        sub: "AI-matched items",
                        accent: "from-purple-500 to-pink-600",
                      },
                      {
                        label: "Delivered & Acknowledged",
                        value: deliveredCount,
                        sub: "Completed impact",
                        accent: "from-amber-500 to-orange-500",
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
                        <div className="text-3xl font-extrabold text-slate-900 my-2">
                          {c.value}
                        </div>
                        <div className="text-xs text-slate-400">{c.sub}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. NOTIFICATIONS */}
              {activeTab === "notifications" && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                      Notifications Center
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                      Email, SMS aur WhatsApp alerts ka dedicated live feed.
                    </p>
                  </div>
                  <div className="flex flex-col gap-3">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span
                              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                                n.channel === "WhatsApp"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : n.channel === "SMS"
                                  ? "bg-blue-100 text-blue-700"
                                  : "bg-purple-100 text-purple-700"
                              }`}
                            >
                              {n.channel}
                            </span>
                            <strong className="text-xs sm:text-sm text-slate-900">
                              DON-{n.donation_id}
                            </strong>
                            <span className="text-xs text-slate-500">
                              ({n.recipient})
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm text-slate-700">
                            {n.message}
                          </div>
                        </div>
                        <span className="self-start sm:self-auto text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full shrink-0">
                          {n.delivery_status}
                        </span>
                      </div>
                    ))}
                    {notifications.length === 0 && (
                      <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                        No notifications yet. Alerts will appear here when you update the pickup schedule or status.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {selectedWorkflow && (
        <DonationWorkflow
          donationId={selectedWorkflow.id}
          category={selectedWorkflow.category}
          role="donor"
          onClose={() => setSelectedWorkflow(null)}
          onUpdated={fetchAllData}
        />
      )}
    </div>
  );
}