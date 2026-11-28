"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  LayoutDashboard,
  PlusCircle,
  Handshake,
  UserCheck,
  LogOut,
  Menu,
  X,
  RefreshCw,
  ClipboardList,
  Users,
  MapPin,
  Hash,
  FileBadge,
  Sparkles,
  ArrowRight,
  Link2,
} from "lucide-react";
import DonationWorkflow from "../../components/DonationWorkflow";

export default function NGODashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "demand" | "matches" | "profile"
  >("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [myNgo, setMyNgo] = useState<any>(null);
  const [myDemands, setMyDemands] = useState<any[]>([]);
  const [myMatches, setMyMatches] = useState<any[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedWorkflow, setSelectedWorkflow] = useState<{
    id: number;
    category: string;
  } | null>(null);

  // Demand Form
  const [category, setCategory] = useState("Books");
  const [quantity, setQuantity] = useState(10);
  const [urgency, setUrgency] = useState("High");
  const [expiryDate, setExpiryDate] = useState("");
  const [description, setDescription] = useState("");

  // Register NGO Form (First-time setup)
  const [ngoName, setNgoName] = useState("");
  const [regNum, setRegNum] = useState("");
  const [lat, setLat] = useState("28.6139");
  const [lng, setLng] = useState("77.2090");

  useEffect(() => {
    const saved = localStorage.getItem("auth_user");
    if (!saved) {
      router.push("/login");
      return;
    }
    try {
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
      if (parsed.ngo_id) {
        loadMyWorkspace(parsed.ngo_id);
      }
    } catch {
      localStorage.removeItem("auth_user");
      router.push("/login");
    }
  }, [router]);

  const loadMyWorkspace = async (ngoId: number) => {
    setLoading(true);
    try {
      const res = await fetch(`http://localhost:8000/api/ngo/workspace/${ngoId}`);
      if (res.ok) {
        const json = await res.json();
        setMyNgo(json.ngo || null);
        setMyDemands(json.demands || []);
        setMyMatches(json.matches || []);
      }
    } catch {
      // silent fallback
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    setUser(null);
    router.push("/login");
  };

  const linkNgoToAccount = async (ngoIdToLink: number) => {
    if (!user) return;
    try {
      await fetch("http://localhost:8000/api/auth/link-ngo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: user.id, ngo_id: ngoIdToLink }),
      });
      const updatedUser = { ...user, ngo_id: ngoIdToLink };
      localStorage.setItem("auth_user", JSON.stringify(updatedUser));
      setUser(updatedUser);
      loadMyWorkspace(ngoIdToLink);
      setActiveTab("dashboard");
      setMsg(
        "✅ NGO linked to your account! Your Dashboard will open automatically every time you log in."
      );
    } catch {
      setMsg("❌ Error linking NGO.");
    }
  };

  const handleRegisterNgo = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    try {
      const res = await fetch("http://localhost:8000/api/ngo/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: ngoName,
          registration_number: regNum,
          latitude: parseFloat(lat),
          longitude: parseFloat(lng),
        }),
      });
      if (res.ok) {
        const created = await res.json();
        const newNgoId =
          created.id || created.ngo_id || created.ngo?.id || created.data?.id;
        if (newNgoId) {
          await linkNgoToAccount(Number(newNgoId));
        } else {
          setMsg(
            "✅ NGO registered successfully! Now link your ID using Link Existing NGO ID."
          );
        }
        setNgoName("");
        setRegNum("");
      } else {
        const err = await res.json();
        setMsg(`❌ Registration failed: ${err.detail || "Please check details."}`);
      }
    } catch {
      setMsg("❌ Backend se connect nahi ho paya.");
    }
  };

  const handlePostDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (!user?.ngo_id) return;

    try {
      const res = await fetch("http://localhost:8000/api/ngo/demand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ngo_id: Number(user.ngo_id),
          category,
          quantity: Number(quantity),
          urgency,
          description,
          expiry_date: expiryDate || null,
        }),
      });
      if (res.ok) {
        setMsg(
          "✅ Need posted successfully! Matching donors will be notified automatically."
        );
        setDescription("");
        setExpiryDate("");
        loadMyWorkspace(user.ngo_id);
      } else {
        const err = await res.json();
        setMsg(`❌ Error: ${err.detail || "Failed to post demand"}`);
      }
    } catch {
      setMsg("❌ Unable to connect to the backend.");
    }
  };

  if (!user) return null;

  const uniqueDonors = new Set(myMatches.map((m) => m.donor_name)).size;

  const sidebarTabs = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "demand", label: "Post Need", icon: PlusCircle },
    { id: "matches", label: "Matches & Donors", icon: Handshake, badge: myMatches.length },
    { id: "profile", label: "My NGO Profile", icon: UserCheck },
  ];

  const activeTitle =
    sidebarTabs.find((t) => t.id === activeTab)?.label || "NGO Workspace";

  // --- FIRST-TIME SETUP SCREEN (NO NGO LINKED YET) ---
  if (!user.ngo_id) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-blue-50/40 to-emerald-50/50 text-slate-900 font-sans">
        <header className="sticky top-0 z-30 h-16 bg-white/80 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-slate-900">
                GiveMatch NGO
              </div>
              <div className="text-[11px] text-slate-500">One-Time Setup</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-lg bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Partner Onboarding</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Register Your NGO
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 mb-6">
              Complete your registration once, and you&apos;ll go straight to your
              NGO Dashboard every time you log in.
            </p>

            {msg && (
              <div
                className={`p-3.5 mb-5 rounded-2xl text-xs sm:text-sm font-semibold border ${
                  msg.startsWith("✅")
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {msg}
              </div>
            )}

            <form onSubmit={handleRegisterNgo} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  NGO Name
                </label>
                <input
                  placeholder="e.g., Asha Foundation"
                  value={ngoName}
                  onChange={(e) => setNgoName(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Registration Number
                </label>
                <input
                  placeholder="e.g., NGO-2026-01"
                  value={regNum}
                  onChange={(e) => setRegNum(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Latitude
                  </label>
                  <input
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Longitude
                  </label>
                  <input
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full py-3 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <span>Complete NGO Registration</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-500 mb-2.5">
                Already registered as an NGO?
              </p>
              <button
                type="button"
                onClick={() => {
                  const id = prompt("Apna NGO ID enter karein (e.g., 1):");
                  if (id && !isNaN(Number(id))) linkNgoToAccount(Number(id));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Link Existing NGO ID</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- LOGGED-IN REGISTERED NGO WORKSPACE ---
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
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-600/30 shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-white text-sm tracking-tight truncate">
                  {myNgo ? myNgo.name : "NGO Portal"}
                </div>
                <div className="text-[11px] text-emerald-400 font-medium">
                  Partner Workspace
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
                    setActiveTab(tab.id as any);
                    setMsg("");
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    isActive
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
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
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
              {(user.name || "NG").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {user.name}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                NGO ID #{user.ngo_id}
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

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => loadMyWorkspace(user.ngo_id)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
              title="Refresh workspace"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={() => setActiveTab("demand")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Post New Need</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {msg && (
            <div
              className={`p-3.5 rounded-2xl text-xs sm:text-sm font-semibold border ${
                msg.startsWith("✅")
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {msg}
            </div>
          )}

          {/* TAB 1: UNIFIED DASHBOARD */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {/* 3 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    title: "My Posted Needs",
                    value: myDemands.length,
                    sub: "Active requirements",
                    icon: ClipboardList,
                    iconStyle: "text-blue-600 bg-blue-50",
                  },
                  {
                    title: "Matched Donations",
                    value: myMatches.length,
                    sub: "AI matched items",
                    icon: Handshake,
                    iconStyle: "text-emerald-600 bg-emerald-50",
                  },
                  {
                    title: "Donors Connected",
                    value: uniqueDonors,
                    sub: "Contributing donors",
                    icon: Users,
                    iconStyle: "text-indigo-600 bg-indigo-50",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.title}
                      className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition flex items-center gap-4"
                    >
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${card.iconStyle}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-none">
                          {card.value}
                        </div>
                        <div className="text-xs font-bold text-slate-700 mt-1.5">
                          {card.title}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {card.sub}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Recent Matches & Donor Names */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      Matched Donations & Donor Details
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Coordinate pickups and update delivery stages with matched donors.
                    </p>
                  </div>
                </div>

                {loading ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Loading matches...
                  </div>
                ) : myMatches.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-400">
                    No donors have been matched yet. Click &quot;Post New Need&quot; to
                    post your requirement.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[620px]">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                          <th className="py-3.5 px-5">Donor Name</th>
                          <th className="py-3.5 px-5">Item Donated</th>
                          <th className="py-3.5 px-5">Qty</th>
                          <th className="py-3.5 px-5">AI Match</th>
                          <th className="py-3.5 px-5">Pipeline / Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {myMatches.map((m) => (
                          <tr key={m.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-4 px-5 font-bold text-slate-900">
                              {m.donor_name}
                              {m.donor_email && (
                                <div className="text-[11px] font-normal text-slate-500">
                                  {m.donor_email}
                                </div>
                              )}
                            </td>
                            <td className="py-4 px-5">
                              <strong className="text-slate-900">
                                {m.item_category || "Matched Item"}
                              </strong>
                              <div className="text-[11px] text-slate-500 max-w-xs truncate">
                                {m.item_description || m.message}
                              </div>
                            </td>
                            <td className="py-4 px-5">{m.item_quantity || 1}</td>
                            <td className="py-4 px-5">
                              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold">
                                {Math.round((m.match_score || 0) * 100)}%
                              </span>
                            </td>
                            <td className="py-4 px-5">
                              <button
                                onClick={() =>
                                  setSelectedWorkflow({
                                    id:
                                      m.donation_id || m.donation_item_id || m.id,
                                    category: m.item_category || "Donation",
                                  })
                                }
                                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer whitespace-nowrap"
                              >
                                Track / Update
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* My Posted Needs */}
              <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-slate-100">
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                    My Posted Needs
                  </h2>
                </div>
                {myDemands.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    No needs have been posted yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[560px]">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/70">
                          <th className="py-3.5 px-5">Category</th>
                          <th className="py-3.5 px-5">Qty</th>
                          <th className="py-3.5 px-5">Priority</th>
                          <th className="py-3.5 px-5">Expiry Date</th>
                          <th className="py-3.5 px-5">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {myDemands.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-5 font-semibold text-slate-900">
                              {d.category}
                            </td>
                            <td className="py-3.5 px-5">{d.quantity}</td>
                            <td className="py-3.5 px-5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  d.urgency === "High"
                                    ? "bg-red-50 text-red-700 border border-red-200"
                                    : d.urgency === "Medium"
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {d.urgency}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-red-600 font-semibold">
                              {d.expiry_date || "—"}
                            </td>
                            <td className="py-3.5 px-5 text-slate-500">
                              {d.description}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: POST NEED */}
          {activeTab === "demand" && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm max-w-3xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Auto-Matching Enabled</span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Post New Item Need
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-6">
                Apne NGO ki zaroorat post karein — AI automatically matching
                donors se connect kar dega.
              </p>

              <form onSubmit={handlePostDemand} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Category
                    </label>
                    <input
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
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
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Priority
                    </label>
                    <select
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Description (AI Matching ke liye)
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g., Winter blankets and warm clothes for children"
                    required
                    className="w-full px-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full sm:w-auto self-start px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold shadow-md transition cursor-pointer"
                >
                  Post Need
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: MATCHES & DONORS */}
          {activeTab === "matches" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    All Matches & Donors ({myMatches.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    Review matched items and update collection or delivery status.
                  </p>
                </div>
                <button
                  onClick={() => loadMyWorkspace(user.ngo_id)}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 shadow-sm transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              {myMatches.length === 0 ? (
                <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-sm text-slate-400">
                  No donors have been matched yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {myMatches.map((m) => (
                    <div
                      key={m.id}
                      className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <strong className="text-base font-extrabold text-slate-900">
                            Donor: {m.donor_name}
                          </strong>
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold shrink-0">
                            {Math.round((m.match_score || 0) * 100)}% AI Match
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          <strong className="text-slate-800">Item:</strong>{" "}
                          {m.item_category || "Donated Item"} (Qty:{" "}
                          {m.item_quantity || 1}) —{" "}
                          {m.item_description || m.message}
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          setSelectedWorkflow({
                            id: m.donation_id || m.donation_item_id || m.id,
                            category: m.item_category || "Donation",
                          })
                        }
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                      >
                        Track / Update Pipeline
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PROFILE */}
          {activeTab === "profile" && (
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm max-w-xl">
              <h2 className="text-xl font-extrabold text-slate-900 mb-5">
                My NGO Profile
              </h2>
              {myNgo ? (
                <div className="grid gap-3.5 text-sm">
                  {[
                    { label: "NGO Name", value: myNgo.name, icon: Building2 },
                    { label: "NGO ID", value: `#${myNgo.id}`, icon: Hash },
                    {
                      label: "Registration Number",
                      value: myNgo.registration_number,
                      icon: FileBadge,
                    },
                    {
                      label: "Location Coordinates",
                      value: `${myNgo.latitude}, ${myNgo.longitude}`,
                      icon: MapPin,
                    },
                  ].map((field) => {
                    const FieldIcon = field.icon;
                    return (
                      <div
                        key={field.label}
                        className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3.5"
                      >
                        <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                          <FieldIcon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs text-slate-500 block">
                            {field.label}
                          </span>
                          <strong className="text-slate-900">
                            {field.value}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  Loading your NGO profile...
                </p>
              )}
            </div>
          )}
        </main>
      </div>

      {/* 6-Stage Donation Workflow Modal */}
      {selectedWorkflow && (
        <DonationWorkflow
          donationId={selectedWorkflow.id}
          category={selectedWorkflow.category}
          role="ngo"
          onClose={() => setSelectedWorkflow(null)}
          onUpdated={() => user?.ngo_id && loadMyWorkspace(user.ngo_id)}
        />
      )}
    </div>
  );
}