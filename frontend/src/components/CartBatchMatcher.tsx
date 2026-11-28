"use client";

import React, { useState } from "react";
import {
  ShoppingCart,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  Building2,
} from "lucide-react";

const API_BASE = "http://localhost:8000";

export interface CartMatchItem {
  category: string;
  quantity: number;
  description?: string;
}

interface AllocationResult {
  index: number;
  item_category: string;
  quantity: number;
  matched_ngo_id: number | null;
  matched_ngo_name: string;
  match_score: number;
}

interface CartBatchMatcherProps {
  initialItems?: CartMatchItem[];
  donorName?: string;
  onAllocationComplete?: (allocations: AllocationResult[]) => void;
}

export default function CartBatchMatcher({
  initialItems = [
    { category: "Books", quantity: 5, description: "School notebooks & textbooks" },
    { category: "Clothes", quantity: 3, description: "Winter jackets" },
  ],
  donorName = "Donor",
  onAllocationComplete,
}: CartBatchMatcherProps) {
  const [items, setItems] = useState<CartMatchItem[]>(initialItems);
  const [newCategory, setNewCategory] = useState("Electronics");
  const [newQuantity, setNewQuantity] = useState(1);
  const [newDescription, setNewDescription] = useState("");

  const [allocations, setAllocations] = useState<AllocationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    setItems((prev) => [
      ...prev,
      {
        category: newCategory.trim(),
        quantity: Math.max(1, Number(newQuantity) || 1),
        description: newDescription.trim(),
      },
    ]);
    setNewDescription("");
    setNewQuantity(1);
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleRunBatchMatch = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    if (items.length === 0) {
      setErrorMsg("Cart mein kam se kam 1 item add karein.");
      return;
    }

    setLoading(true);
    try {
      const saved = localStorage.getItem("auth_user");
      const parsedUser = saved ? JSON.parse(saved) : null;
      const resolvedDonorName = parsedUser?.name || donorName || "Donor";

      const res = await fetch(`${API_BASE}/api/v2/cart/batch-match`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donor_name: resolvedDonorName,
          items: items.map((it) => ({
            category: it.category,
            quantity: Number(it.quantity) || 1,
            description: it.description || "",
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.detail || "Batch matching failed.");
        return;
      }

      const results: AllocationResult[] = json.allocations || [];
      setAllocations(results);
      setSuccessMsg(
        `✅ ${results.length} cart items evaluated and allocated across NGOs.`
      );
      onAllocationComplete?.(results);
    } catch {
      setErrorMsg("Backend se connect nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Multi-Item Cart Allocation</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-blue-600" />
            <span>Batch Cart Matching</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Multiple items ko ek saath match karke best NGO allocation dekhein.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunBatchMatch}
          disabled={loading || items.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer shrink-0"
        >
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{loading ? "Matching..." : "Match All Cart Items"}</span>
        </button>
      </div>

      {/* Add Item Form */}
      <form
        onSubmit={handleAddItem}
        className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/70"
      >
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Category
          </label>
          <input
            type="text"
            required
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="e.g., Books, Clothes"
            className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Qty
          </label>
          <input
            type="number"
            min={1}
            required
            value={newQuantity}
            onChange={(e) => setNewQuantity(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="sm:col-span-4">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Note (Optional)
          </label>
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Condition / details"
            className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="sm:col-span-2 flex items-end">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Alerts */}
      {errorMsg && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold">
          {successMsg}
        </div>
      )}

      {/* Current Cart Items */}
      <div className="space-y-2">
        <div className="text-xs font-bold text-slate-600">
          Cart Items ({items.length})
        </div>
        {items.map((item, idx) => (
          <div
            key={`${item.category}-${idx}`}
            className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm"
          >
            <div className="min-w-0">
              <span className="font-bold text-slate-900">{item.category}</span>{" "}
              <span className="text-blue-600 font-extrabold">
                × {item.quantity}
              </span>
              {item.description && (
                <p className="text-xs text-slate-500 truncate mt-0.5">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleRemoveItem(idx)}
              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
              aria-label="Remove item"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Allocation Results */}
      {allocations.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Suggested NGO Allocations</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allocations.map((alloc) => {
              const matched = Boolean(alloc.matched_ngo_id);
              return (
                <div
                  key={alloc.index}
                  className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                    matched
                      ? "bg-emerald-50/40 border-emerald-200"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      {alloc.item_category}{" "}
                      <span className="text-slate-500 font-semibold">
                        (Qty: {alloc.quantity})
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 mt-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{alloc.matched_ngo_name}</span>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-extrabold shrink-0 ${
                      matched
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {Math.round((alloc.match_score || 0) * 100)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}