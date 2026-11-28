"use client";

import React, { useEffect, useState } from "react";

const STAGES = [
  "Matched",
  "Packaging Notified",
  "Pickup Scheduled",
  "Collected",
  "Delivered",
  "Acknowledged",
];

const TIME_SLOTS = [
  "09:00 AM - 11:00 AM",
  "11:00 AM - 01:00 PM",
  "02:00 PM - 04:00 PM",
  "04:00 PM - 06:00 PM",
];

interface Props {
  donationId: number;
  category: string;
  role: "donor" | "ngo";
  onClose: () => void;
  onUpdated?: () => void;
}

export default function DonationWorkflow({
  donationId,
  category,
  role,
  onClose,
  onUpdated,
}: Props) {
  const [donation, setDonation] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [transparency, setTransparency] = useState<any[]>([]);
  const [checklist, setChecklist] = useState<string[]>([]);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [msg, setMsg] = useState("");

  const [pickupDate, setPickupDate] = useState("");
  const [pickupSlot, setPickupSlot] = useState(TIME_SLOTS[0]);
  const [pickupAddress, setPickupAddress] = useState("");
  const [donorPhone, setDonorPhone] = useState("");

  useEffect(() => {
    loadDetails();
    loadChecklist();
  }, [donationId, category, role]);

  const loadDetails = async () => {
    try {
      const res = await fetch(
        `http://localhost:8000/api/workflow/details/${donationId}?role=${role}`
      );
      if (res.ok) {
        const json = await res.json();
        setDonation(json.donation);
        setNotifications(json.notifications || []);
        setTransparency(json.match_transparency || []);
        if (json.donation?.pickup_date) setPickupDate(json.donation.pickup_date);
        if (json.donation?.pickup_slot) setPickupSlot(json.donation.pickup_slot);
        if (json.donation?.pickup_address)
          setPickupAddress(json.donation.pickup_address);
        if (json.donation?.donor_phone) setDonorPhone(json.donation.donor_phone);
      }
    } catch {
      // silent
    }
  };

  const loadChecklist = async () => {
    try {
      const res = await fetch(
        `http://localhost:8000/api/workflow/checklist/${encodeURIComponent(
          category || "default"
        )}`
      );
      if (res.ok) {
        const json = await res.json();
        setChecklist(json.steps || []);
      }
    } catch {
      // silent
    }
  };

  const handleSchedulePickup = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const savedUser = localStorage.getItem("auth_user");
    const email = savedUser ? JSON.parse(savedUser).email : "";

    const res = await fetch(
      "http://localhost:8000/api/workflow/schedule-pickup",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donation_id: donationId,
          pickup_date: pickupDate,
          pickup_slot: pickupSlot,
          pickup_address: pickupAddress,
          donor_phone: donorPhone,
          donor_email: email,
        }),
      }
    );
    if (res.ok) {
      setMsg("✅ Pickup scheduled! App notification sent.");
      loadDetails();
      onUpdated?.();
    } else {
      setMsg("❌ Failed to schedule pickup.");
    }
  };

  const handleUpdateStage = async (nextStage: string) => {
    setMsg("");
    const res = await fetch("http://localhost:8000/api/workflow/update-stage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donation_id: donationId, stage: nextStage }),
    });
    if (res.ok) {
      setMsg(`✅ Status updated to '${nextStage}' & App notification sent!`);
      loadDetails();
      onUpdated?.();
    }
  };

  const currentStage = donation?.status || "Matched";
  const currentIdx = Math.max(STAGES.indexOf(currentStage), 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 font-sans">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl p-4 sm:p-6 shadow-2xl border border-slate-200">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
              Donation #{donationId} — {category}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              AI Match Transparency • 6-Stage Pipeline • Packaging Guide • Pickup
              Scheduler
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
          >
            ✕ Close
          </button>
        </div>

        {/* Status Feedback Banner */}
        {msg && (
          <div
            className={`p-3 mb-5 rounded-xl text-xs sm:text-sm font-semibold border ${
              msg.startsWith("✅")
                ? "bg-green-50 border-green-200 text-green-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {msg}
          </div>
        )}

        {/* 1. AI MATCH TRANSPARENCY */}
        <div className="bg-blue-50/70 p-4 sm:p-5 rounded-2xl border border-blue-200 mb-5">
          <div className="text-xs sm:text-sm font-extrabold text-blue-900 mb-3">
            🔍 Why This NGO Was Matched (Match Transparency)
          </div>

          {transparency.length === 0 ? (
            <p className="text-xs text-slate-600">
              No NGO match records yet. Once an NGO&apos;s need matches this
              item, the detailed AI match breakdown will appear here.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {transparency.map((t, idx) => (
                <div
                  key={idx}
                  className="bg-white p-4 rounded-xl border border-blue-100 shadow-2xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <strong className="text-sm text-slate-900">
                        {t.ngo_name}
                      </strong>
                      <div className="text-[11px] text-slate-500">
                        {t.summary}
                      </div>
                    </div>
                    <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-extrabold shrink-0">
                      {t.overall_score}% Match
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {t.factors.map((f: any, fi: number) => {
                      const pct = Math.min(
                        Math.round((f.score / f.max) * 100),
                        100
                      );
                      return (
                        <div key={fi}>
                          <div className="flex justify-between text-xs mb-1">
                            <strong className="text-slate-700">{f.label}</strong>
                            <span className="text-blue-600 font-bold">
                              +{f.score} / {f.max} pts
                            </span>
                          </div>
                          <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden mb-1">
                            <div
                              className="h-full bg-blue-600 rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {f.reason}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. 6-STAGE PIPELINE */}
        <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 mb-5">
          <div className="text-xs sm:text-sm font-bold text-slate-900 mb-4">
            Live Status Pipeline
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {STAGES.map((st, idx) => {
              const done = idx <= currentIdx;
              return (
                <div key={st} className="text-center flex flex-col items-center">
                  <div
                    className={`w-8 h-8 mb-1.5 rounded-full flex items-center justify-center text-xs font-bold transition ${
                      done
                        ? "bg-green-600 text-white shadow-xs"
                        : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {done ? "✓" : idx + 1}
                  </div>
                  <div
                    className={`text-[11px] leading-tight ${
                      done
                        ? "font-bold text-green-700"
                        : "font-medium text-slate-500"
                    }`}
                  >
                    {st}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-200/70 flex flex-wrap justify-center gap-2">
            {role === "donor" && currentIdx < 1 && (
              <button
                onClick={() => handleUpdateStage("Packaging Notified")}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
              >
                Mark Packaging Ready →
              </button>
            )}
            {role === "ngo" && currentIdx < 5 && (
              <>
                {["Collected", "Delivered", "Acknowledged"].map((st) => {
                  const isDisabled = STAGES.indexOf(st) <= currentIdx;
                  return (
                    <button
                      key={st}
                      onClick={() => handleUpdateStage(st)}
                      disabled={isDisabled}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                        isDisabled
                          ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                          : "bg-green-600 hover:bg-green-700 text-white shadow-xs cursor-pointer"
                      }`}
                    >
                      Mark as {st}
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* 3. PACKAGING CHECKLIST & PICKUP SCHEDULER */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          {/* Packaging Checklist */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <h3 className="text-sm font-extrabold text-blue-600 mb-3">
              📦 Packaging Checklist ({category})
            </h3>
            <div className="flex flex-col gap-2.5">
              {checklist.map((step, i) => (
                <label
                  key={i}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={!!checkedItems[i]}
                    onChange={(e) =>
                      setCheckedItems({ ...checkedItems, [i]: e.target.checked })
                    }
                    className="mt-0.5 rounded accent-blue-600 cursor-pointer"
                  />
                  <span
                    className={
                      checkedItems[i]
                        ? "line-through text-slate-400"
                        : "text-slate-700"
                    }
                  >
                    {step}
                  </span>
                </label>
              ))}
              {checklist.length === 0 && (
                <p className="text-xs text-slate-400">
                  Loading packaging steps...
                </p>
              )}
            </div>
          </div>

          {/* Pickup Slot Scheduling */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <h3 className="text-sm font-extrabold text-green-600 mb-3">
              📅 Pickup Slot Scheduling
            </h3>
            <form
              onSubmit={handleSchedulePickup}
              className="flex flex-col gap-2.5"
            >
              <input
                type="date"
                required
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <select
                value={pickupSlot}
                onChange={(e) => setPickupSlot(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Pickup Address"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <input
                type="tel"
                placeholder="Contact Phone (+91...)"
                value={donorPhone}
                onChange={(e) => setDonorPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <button
                type="submit"
                className="w-full py-2.5 mt-1 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
              >
                Confirm Pickup Slot
              </button>
            </form>
          </div>
        </div>

        {/* 4. SINGLE-CHANNEL APP NOTIFICATIONS */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 mb-3">
            🔔 App Notifications
          </h3>

          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400">
              Notifications will be logged here when the pickup schedule or
              status is updated.
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-40 overflow-y-auto pr-1">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 bg-white px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                >
                  <div className="text-slate-700">
                    <strong className="text-green-600">
                      [{n.channel || "App"}]
                    </strong>{" "}
                    <span>{n.message}</span>
                  </div>
                  <span className="self-start sm:self-auto text-[11px] font-semibold text-green-700 bg-green-50 px-2.5 py-0.5 rounded-full shrink-0">
                    {n.delivery_status || "Delivered"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}