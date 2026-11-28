"use client";

import { useState, useEffect } from "react";

type CartItem = {
  id: string;
  category: string;
  quantity: number;
  description: string;
};

type MatchBreakdown = {
  semantic_match: string;
  quantity_fit: string;
  distance: string;
  priority: string;
};

type MatchedNGO = {
  ngo_name: string;
  demand_category: string;
  total_score: number;
  breakdown: MatchBreakdown;
};

type ItemMatch = {
  donated_item: string;
  matched_ngos: MatchedNGO[];
};

const CATEGORIES = [
  "Book",
  "Cloth",
  "Electronics",
  "Food",
  "Furniture",
  "Utensils",
];

export default function DonationCart({
  initialItems,
}: {
  initialItems: CartItem[];
}) {
  const [items, setItems] = useState<CartItem[]>(initialItems);
  const [matchResults, setMatchResults] = useState<ItemMatch[]>([]);
  const [saving, setSaving] = useState(false);

  // Cart hamesha update hoga jab naya item detect ho
  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  const updateQuantity = (id: string, delta: number) => {
    setItems(
      items.map((item) =>
        item.id === id
          ? { ...item, quantity: Math.max(1, item.quantity + delta) }
          : item
      )
    );
  };

  const updateCategory = (id: string, newCategory: string) => {
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, category: newCategory } : item
      )
    );
  };

  const removeItem = (id: string) =>
    setItems(items.filter((item) => item.id !== id));

  const addManualItem = () => {
    setItems([
      ...items,
      {
        id: Date.now().toString(),
        category: "Book",
        quantity: 1,
        description: "Added manually",
      },
    ]);
  };

  // MODULE 2 & 3: Save to PostgreSQL + Real-Time AI Matching
  const submitDraft = async () => {
    setSaving(true);
    try {
      const response = await fetch("http://localhost:8000/api/donations/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ items: items, donor_id: "test_user_1" }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.matches) {
          setMatchResults(data.matches);
        }
        alert("Donation Saved & AI Matching Completed!");
        setItems([]); // Save hone ke baad cart empty kar dein
      } else {
        alert("Failed to save to database. Is backend running?");
      }
    } catch (error) {
      console.error("Database connection error:", error);
      alert("Error connecting to database API.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cart Review Card */}
      <div className="mt-5 p-4 sm:p-6 border-2 border-green-600 rounded-2xl bg-green-50/40 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              Review Donation Cart
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Please verify AI detections. Select the correct category, adjust
              quantities, or add missing items manually.
            </p>
          </div>
          <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold shrink-0">
            {items.length} {items.length === 1 ? "item" : "items"}
          </span>
        </div>

        {items.length === 0 ? (
          <div className="p-6 text-center bg-white rounded-xl border border-dashed border-red-200 mb-5">
            <p className="text-xs sm:text-sm text-red-600 font-bold">
              Cart is empty. Please detect items or add them manually.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3 mb-5">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 bg-white border border-slate-200 rounded-xl shadow-2xs"
              >
                <div className="flex flex-col gap-1.5 min-w-0">
                  <select
                    value={item.category}
                    onChange={(e) => updateCategory(item.id, e.target.value)}
                    className="w-full sm:w-48 px-3 py-2 text-sm font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  <span
                    className={`text-xs font-semibold ${
                      item.description.includes("AI")
                        ? "text-green-600"
                        : "text-slate-500"
                    }`}
                  >
                    {item.description}
                  </span>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, -1)}
                      className="w-8 h-8 flex items-center justify-center bg-white hover:bg-slate-200 text-slate-800 rounded-md font-bold text-base shadow-2xs transition cursor-pointer"
                    >
                      −
                    </button>
                    <span className="text-sm sm:text-base font-extrabold text-slate-900 min-w-[28px] text-center">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, 1)}
                      className="w-8 h-8 flex items-center justify-center bg-white hover:bg-slate-200 text-slate-800 rounded-md font-bold text-base shadow-2xs transition cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={addManualItem}
            className="px-5 py-2.5 bg-slate-600 hover:bg-slate-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
          >
            + Add Item Manually
          </button>

          {items.length > 0 && (
            <button
              type="button"
              onClick={submitDraft}
              disabled={saving}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white rounded-xl text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {saving ? "Matching with NGOs..." : "Confirm & Save Draft"}
            </button>
          )}
        </div>
      </div>

      {/* AI Match Transparency Report */}
      {matchResults.length > 0 && (
        <div className="p-5 sm:p-6 bg-white rounded-2xl border border-slate-200 shadow-md shadow-slate-200/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <h3 className="text-base sm:text-lg font-extrabold text-blue-600">
              AI Match Transparency Report
            </h3>
            <span className="self-start sm:self-auto bg-blue-50 text-blue-600 border border-blue-200 px-3 py-1 rounded-full text-xs font-bold">
              Real-Time Vector AI
            </span>
          </div>

          <div className="space-y-5">
            {matchResults.map((itemMatch, idx) => (
              <div key={idx}>
                <div className="font-bold text-xs sm:text-sm text-slate-800 mb-2.5">
                  Donated Item:{" "}
                  <span className="text-green-600">{itemMatch.donated_item}</span>
                </div>

                {itemMatch.matched_ngos.length === 0 ? (
                  <p className="text-xs sm:text-sm text-slate-500 p-3 bg-slate-50 rounded-xl border border-slate-100">
                    No matching NGO demands found for this item yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {itemMatch.matched_ngos.map((ngo, nIdx) => (
                      <div
                        key={nIdx}
                        className="p-4 bg-slate-50 rounded-xl border border-slate-200 border-l-4 border-l-green-600"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                          <div>
                            <strong className="text-sm sm:text-base text-slate-900">
                              {ngo.ngo_name}
                            </strong>
                            <span className="text-xs text-slate-500 ml-2">
                              (Needed: {ngo.demand_category})
                            </span>
                          </div>
                          <span className="self-start sm:self-auto bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-extrabold shrink-0">
                            ✦ {ngo.total_score}% Match
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs text-slate-700">
                          <span className="bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg">
                            <strong className="text-slate-900">AI Similarity:</strong>{" "}
                            {ngo.breakdown.semantic_match}
                          </span>
                          <span className="bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg">
                            <strong className="text-slate-900">Quantity:</strong>{" "}
                            {ngo.breakdown.quantity_fit}
                          </span>
                          <span className="bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg">
                            <strong className="text-slate-900">Distance:</strong>{" "}
                            {ngo.breakdown.distance}
                          </span>
                          <span className="bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg">
                            <strong className="text-slate-900">Priority:</strong>{" "}
                            {ngo.breakdown.priority}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}