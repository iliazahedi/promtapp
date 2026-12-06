import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Flag,
  Lock,
  Plus,
  Search,
  Star,
  Store,
  Unlock,
} from 'lucide-react';
import {
  MarketplaceCategory,
  MarketplaceProduct,
  MarketplacePurchase,
  MarketplaceReport,
  MarketplaceReview,
  ModelProfile,
  UILocale,
} from '../core/types';
import { apiClient } from '../services/apiClient';

interface PromptMarketplaceProps {
  locale: UILocale;
  models: ModelProfile[];
}

type MarketplaceProductView = MarketplaceProduct & { isUnlocked: boolean };

export const PromptMarketplace: React.FC<PromptMarketplaceProps> = ({ locale, models }) => {
  const isFa = locale === 'fa';
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [products, setProducts] = useState<MarketplaceProductView[]>([]);
  const [purchases, setPurchases] = useState<MarketplacePurchase[]>([]);
  const [reviews, setReviews] = useState<MarketplaceReview[]>([]);
  const [reports, setReports] = useState<MarketplaceReport[]>([]);
  const [paymentConfigured, setPaymentConfigured] = useState(false);

  const [viewMode, setViewMode] = useState<'browse' | 'creator' | 'purchases'>('browse');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [selectedProduct, setSelectedProduct] = useState<MarketplaceProductView | null>(null);

  // Review / Report state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reportReason, setReportReason] = useState<MarketplaceReport['reason']>('broken_prompt');
  const [reportDetails, setReportDetails] = useState('');

  // Creator Publish form
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newCat, setNewCat] = useState<MarketplaceCategory>('Software Engineering');
  const [newModelId, setNewModelId] = useState('anthropic-claude');
  const [newPricingType, setNewPricingType] = useState<'free' | 'paid'>('free');
  const [newPriceUsd, setNewPriceUsd] = useState(0);
  const [newPreview, setNewPreview] = useState('');
  const [newBody, setNewBody] = useState('');

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.getMarketplace();
      setCategories(res.categories);
      setProducts(res.products);
      setPurchases(res.purchases);
      setReviews(res.reviews);
      setReports(res.reports);
      setPaymentConfigured(res.paymentProviderConfigured);
      if (selectedProduct) {
        const refreshed = res.products.find((p) => p.id === selectedProduct.id);
        if (refreshed) setSelectedProduct(refreshed);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load Marketplace');
    }
  }, [selectedProduct?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (priceFilter !== 'all' && p.pricingType !== priceFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [products, search, categoryFilter, priceFilter]);

  const handleAcquire = async (id: string) => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiClient.acquireMarketplaceProduct(id);
      setMsg(isFa ? 'پرامپت با موفقیت به مالکیت شما اضافه و باز شد.' : 'Listing claimed and unlocked.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Acquisition failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await apiClient.publishMarketplaceProduct({
        title: newTitle,
        summary: newSummary,
        category: newCat,
        targetModelId: newModelId,
        pricingType: newPricingType,
        priceUsd: newPricingType === 'free' ? 0 : newPriceUsd,
        licenseType: newPricingType === 'free' ? 'open_mit' : 'standard_commercial',
        refundPolicy: '14-day reviewable refund policy',
        tags: [newModelId, newCat.toLowerCase().split(' ')[0]],
        previewSnippet: newPreview || newBody.slice(0, 140),
        fullPromptBody: newBody,
      });
      setNewTitle('');
      setNewSummary('');
      setNewPreview('');
      setNewBody('');
      setViewMode('browse');
      setMsg(isFa ? 'محصول در بازارچه منتشر شد.' : 'Listing published to Marketplace.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Publish failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!selectedProduct || !reviewComment.trim()) return;
    setBusy(true);
    try {
      await apiClient.addMarketplaceReview(selectedProduct.id, {
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewComment('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReport = async () => {
    if (!selectedProduct || !reportDetails.trim()) return;
    setBusy(true);
    try {
      await apiClient.reportMarketplaceProduct(selectedProduct.id, {
        reason: reportReason,
        details: reportDetails,
      });
      setReportDetails('');
      setMsg(isFa ? 'گزارش شما برای بررسی ثبت شد.' : 'Report submitted for moderation review.');
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Store className="w-5 h-5 text-violet-500" />
            <span>{isFa ? 'بازارچه پرامپت و استودیو سازندگان' : 'Prompt Marketplace & Creator Studio'}</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {paymentConfigured
              ? isFa
                ? 'درگاه پرداخت واقعی متصل است.'
                : 'Real payment provider configured on server.'
              : isFa
              ? 'فهرست‌های رایگان قابل دریافت فوری هستند؛ خرید پولی نیازمند تنظیم کلید Stripe در سرور است (متن پرامپت پولی قبل از خرید محافظت می‌شود).'
              : 'Free prompts claim immediately; paid checkout requires STRIPE_SECRET_KEY on server (paid bodies remain strictly server-locked).'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['browse', isFa ? 'مرور بازارچه' : 'Browse'],
              ['creator', isFa ? 'استودیو خالق (انتشار)' : 'Creator Studio'],
              ['purchases', isFa ? `خریدها (${purchases.length})` : `My Claims (${purchases.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 ${
                viewMode === id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
          {err}
        </div>
      )}

      {viewMode === 'browse' && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isFa ? 'جستجو در پرامپت‌ها و برچسب‌ها...' : 'Search marketplace listings...'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] ps-9 pe-3 py-2 text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-3 py-2 text-xs"
            >
              <option value="all">{isFa ? 'همه ۱۳ دسته‌بندی' : 'All 13 Categories'}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as typeof priceFilter)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131822] px-3 py-2 text-xs"
            >
              <option value="all">{isFa ? 'همه قیمت‌ها' : 'Free & Paid'}</option>
              <option value="free">{isFa ? 'رایگان' : 'Free Only'}</option>
              <option value="paid">{isFa ? 'تجاری / پولی' : 'Premium Paid'}</option>
            </select>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-blue-600 dark:text-blue-400">
                      {item.category}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {item.pricingType === 'free' ? (isFa ? 'رایگان' : 'FREE') : `$${item.priceUsd}`}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.summary}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>{item.authorName}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Star className="w-3 h-3 text-amber-500" />
                      {item.ratingAvg} ({item.ratingCount})
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedProduct(item)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
                >
                  {item.isUnlocked ? (
                    <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  <span>{isFa ? 'مشاهده جزئیات و دریافت' : 'Inspect Listing'}</span>
                </button>
              </div>
            ))}
          </div>

          {/* Detail Drawer / Card */}
          {selectedProduct && (
            <div className="rounded-xl border border-blue-500/40 bg-white dark:bg-[#131822] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                    {selectedProduct.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedProduct.authorName} · v{selectedProduct.version} · License:{' '}
                    {selectedProduct.licenseType}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedProduct.pricingType === 'free' ? (
                    selectedProduct.isUnlocked ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-semibold whitespace-nowrap shrink-0">
                        <Unlock className="w-3.5 h-3.5" />
                        <span>{isFa ? 'دریافت‌شده و باز' : 'Claimed & Unlocked'}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAcquire(selectedProduct.id)}
                        className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap shrink-0"
                      >
                        {isFa ? 'دریافت رایگان' : 'Claim Free'}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAcquire(selectedProduct.id)}
                      className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold hover:bg-violet-700 whitespace-nowrap shrink-0"
                    >
                      {isFa
                        ? `خرید ($${selectedProduct.priceUsd})`
                        : `Purchase ($${selectedProduct.priceUsd})`}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {selectedProduct.isUnlocked
                    ? isFa
                      ? 'متن کامل پرامپت (بازشده)'
                      : 'Full Prompt Body (Unlocked)'
                    : isFa
                    ? 'پیش‌نمایش محدود (متن اصلی تا پیش از خرید در سرور قفل است)'
                    : 'Public Preview (Full Body Locked Server-Side)'}
                </div>
                <pre className="text-xs font-mono whitespace-pre-wrap bg-slate-50 dark:bg-[#0B0E14] p-4 rounded-lg border border-slate-200 dark:border-slate-800">
                  {selectedProduct.isUnlocked
                    ? selectedProduct.fullPromptBody
                    : selectedProduct.previewSnippet}
                </pre>
                {selectedProduct.isUnlocked && (
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(selectedProduct.fullPromptBody)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isFa ? 'کپی پرامپت' : 'Copy Full Prompt'}</span>
                  </button>
                )}
              </div>

              {/* Reviews & Reporting */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <div className="text-xs font-semibold">{isFa ? 'نظرات و امتیاز' : 'Reviews'}</div>
                  <div className="flex gap-2">
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(Number(e.target.value))}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} ★
                        </option>
                      ))}
                    </select>
                    <input
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder={isFa ? 'نظر خود را بنویسید...' : 'Write review...'}
                      className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSubmitReview}
                      className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-semibold"
                    >
                      {isFa ? 'ثبت' : 'Post'}
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {reviews
                      .filter((r) => r.productId === selectedProduct.id)
                      .map((r) => (
                        <div key={r.id} className="text-xs text-slate-600 dark:text-slate-300">
                          <strong>{r.authorName}</strong> ({r.rating}★): {r.comment}
                        </div>
                      ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <Flag className="w-3.5 h-3.5" />
                    <span>{isFa ? 'گزارش تخلف یا شکایت بازپرداخت' : 'Report / Refund Complaint'}</span>
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value as MarketplaceReport['reason'])}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2 py-1 text-xs"
                    >
                      <option value="broken_prompt">Broken Prompt</option>
                      <option value="misleading">Misleading</option>
                      <option value="unsafe_content">Unsafe Content</option>
                      <option value="refund_complaint">Refund Complaint</option>
                    </select>
                    <input
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder={isFa ? 'توضیحات...' : 'Details...'}
                      className="flex-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleSubmitReport}
                      className="px-3 py-1 rounded bg-amber-600 text-white text-xs font-semibold"
                    >
                      {isFa ? 'ارسال' : 'Send'}
                    </button>
                  </div>
                  <div className="text-[11px] text-slate-400">{selectedProduct.refundPolicy}</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {viewMode === 'creator' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isFa ? 'انتشار پرامپت جدید در بازارچه (Creator Studio)' : 'Publish New Listing (Creator Studio)'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isFa ? 'عنوان محصول' : 'Listing title'}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as MarketplaceCategory)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={newModelId}
              onChange={(e) => setNewModelId(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                value={newPricingType}
                onChange={(e) => setNewPricingType(e.target.value as 'free' | 'paid')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
              >
                <option value="free">Free</option>
                <option value="paid">Paid (USD)</option>
              </select>
              {newPricingType === 'paid' && (
                <input
                  type="number"
                  min={1}
                  value={newPriceUsd}
                  onChange={(e) => setNewPriceUsd(Number(e.target.value))}
                  placeholder="USD"
                  className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs font-mono"
                />
              )}
            </div>
          </div>
          <input
            value={newSummary}
            onChange={(e) => setNewSummary(e.target.value)}
            placeholder={isFa ? 'توضیح کوتاه محصول...' : 'Short summary...'}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={newPreview}
            onChange={(e) => setNewPreview(e.target.value)}
            placeholder={isFa ? 'پیش‌نمایش عمومی (بدون لو دادن کل پرامپت)...' : 'Public preview snippet...'}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 text-xs font-mono"
          />
          <textarea
            rows={5}
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder={isFa ? 'متن کامل پرامپت...' : 'Full prompt body...'}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E14] p-2.5 text-xs font-mono"
          />
          <button
            type="button"
            disabled={busy || !newTitle.trim() || !newBody.trim()}
            onClick={handlePublish}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isFa ? 'انتشار محصول' : 'Publish Listing'}</span>
          </button>
        </div>
      )}

      {viewMode === 'purchases' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-5 space-y-3">
          <h2 className="text-sm font-semibold">
            {isFa ? 'تاریخچه دریافت‌ها و لایسنس‌ها' : 'Claimed & Purchased Licenses'}
          </h2>
          {purchases.length === 0 ? (
            <p className="text-xs text-slate-400">
              {isFa ? 'هنوز پرامپتی دریافت نکرده‌اید.' : 'No claims or purchases yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {purchases.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-medium">{p.productTitle}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      License: {p.licenseKey} · {p.paymentProvider}
                    </div>
                  </div>
                  <span className="font-mono">${p.amountUsd}</span>
                </div>
              ))}
            </div>
          )}
          {reports.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="text-xs font-semibold flex items-center gap-1.5 text-amber-500">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isFa ? 'گزارش‌های ثبت‌شده' : 'Submitted Reports'}</span>
              </div>
              {reports.map((r) => (
                <div key={r.id} className="text-xs text-slate-500">
                  [{r.status}] {r.reason}: {r.details}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
