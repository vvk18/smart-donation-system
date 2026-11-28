"use client";

import React from "react";
import Link from "next/link";
import {
  Heart,
  Building2,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  LogIn,
} from "lucide-react";

export default function DashboardPage() {
  const portals = [
    {
      title: "Donor Portal",
      desc: "Scan items with YOLOv8 AI vision, manage your donation cart, and track live pickups.",
      href: "/",
      icon: Heart,
      color: "from-emerald-500 to-green-600 shadow-emerald-500/25",
      badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    {
      title: "NGO Portal",
      desc: "Post item requirements, review AI donor matches, and coordinate deliveries.",
      href: "/ngo",
      icon: Building2,
      color: "from-blue-500 to-indigo-600 shadow-blue-500/25",
      badge: "bg-blue-50 text-blue-700 border-blue-200",
    },
    {
      title: "Admin Portal",
      desc: "Monitor platform-wide donations, NGOs, AI matches, and multi-channel alerts.",
      href: "/admin",
      icon: ShieldCheck,
      color: "from-slate-800 to-slate-900 shadow-slate-800/25",
      badge: "bg-slate-100 text-slate-700 border-slate-200",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/40 to-emerald-50/50 flex flex-col items-center justify-center p-4 sm:p-8 font-sans text-slate-900">
      <div className="w-full max-w-5xl">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI-Powered Smart Donation Platform</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            GiveMatch Workspace Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-2.5 max-w-md mx-auto">
            Select your role-based portal below to manage donations, NGO needs, or live platform analytics.
          </p>
        </div>

        {/* Portal Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {portals.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.title}
                href={p.href}
                className="group bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/80 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${p.color} text-white flex items-center justify-center shadow-lg mb-5`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900 group-hover:text-emerald-600 transition">
                    {p.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
                    {p.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border ${p.badge}`}
                  >
                    Open Workspace
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition" />
                </div>
              </Link>
            );
          })}
        </div>

        {/* Footer Action */}
        <div className="text-center mt-10">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md transition"
          >
            <LogIn className="w-4 h-4" />
            <span>Switch Account / Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
}