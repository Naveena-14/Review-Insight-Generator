import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Plus,
  Upload,
  Sparkles,
  Eye,
  Pencil,
  Trash2,
  RotateCcw,
  MessageSquareText,
  FileSpreadsheet,
} from "lucide-react";
import { api, PUBLIC_DEMO } from "../services/api";
import { useToast } from "../context/ToastContext";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge, SentimentBadge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import { Pagination } from "../components/ui/Pagination";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { StarRating } from "../components/ui/StarRating";
import { formatDate, formatNumber } from "../utils/format";

const INITIAL_FILTERS = {
  search: "",
  productId: "all",
  rating: "",
  sentiment: "",
  sentimentType: "rating",
  source: "",
  startDate: "",
  endDate: "",
  sortBy: "reviewDate",
  sortOrder: "desc",
  page: 1,
  limit: 15,
};

export function ReviewsPage() {
  const { toast } = useToast();
  const [productOptions, setProductOptions] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [reviews, setReviews] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [viewingReview, setViewingReview] = useState(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [formState, setFormState] = useState({
    productId: "",
    summary: "",
    review: "",
    rating: 5,
    reviewDate: new Date().toISOString().slice(0, 10),
  });
  const [submitting, setSubmitting] = useState(false);

  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvFile, setCsvFile] = useState(null);
  const [csvResult, setCsvResult] = useState(null);
  const [uploadingCsv, setUploadingCsv] = useState(false);

  const [analyzingId, setAnalyzingId] = useState(null);

  useEffect(() => {
    api
      .getProductOptions()
      .then((res) => setProductOptions(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getReviews(filters);
      setReviews(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const openCreateModal = () => {
    setEditingReview(null);
    setFormState({
      productId: productOptions[0]?.productId || "",
      summary: "",
      review: "",
      rating: 5,
      reviewDate: new Date().toISOString().slice(0, 10),
    });
    setFormModalOpen(true);
  };

  const openEditModal = (r) => {
    setEditingReview(r);
    setFormState({
      productId: r.productId,
      summary: r.summary || "",
      review: r.review,
      rating: r.rating,
      reviewDate: r.reviewDate ? new Date(r.reviewDate).toISOString().slice(0, 10) : "",
    });
    setFormModalOpen(true);
  };

  const handleSaveReview = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (editingReview) {
        await api.updateReview(editingReview.reviewId, {
          summary: formState.summary,
          review: formState.review,
          rating: Number(formState.rating),
          reviewDate: formState.reviewDate,
        });
        toast.success("Review updated successfully.");
      } else {
        await api.createReview({
          ...formState,
          rating: Number(formState.rating),
        });
        toast.success("Review added and product statistics updated.");
      }
      setFormModalOpen(false);
      loadReviews();
    } catch (err) {
      toast.error(err.message, "Validation / Save Error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (r) => {
    if (!window.confirm("Delete this user-created review? Product stats will be recomputed.")) {
      return;
    }
    try {
      await api.deleteReview(r.reviewId);
      toast.success("Review deleted.");
      loadReviews();
    } catch (err) {
      toast.error(err.message, "Cannot Delete Review");
    }
  };

  const handleAnalyze = async (reviewId) => {
    setAnalyzingId(reviewId);
    try {
      const res = await api.analyzeReviewSentiment(reviewId);
      const updated = res.data.review;
      setReviews((prev) => prev.map((r) => (r.reviewId === reviewId ? updated : r)));
      if (viewingReview?.reviewId === reviewId) setViewingReview(updated);
      toast.success(
        `DistilBERT predicted "${updated.mlPrediction.sentiment}" (${Math.round(
          updated.mlPrediction.confidence * 100
        )}%) in ${res.data.latencyMs} ms`,
        "ML Sentiment Analyzed"
      );
    } catch (err) {
      toast.error(err.message, "ML Service Unavailable");
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) return;
    setUploadingCsv(true);
    setCsvResult(null);
    try {
      const res = await api.uploadReviewsCsv(csvFile);
      setCsvResult(res.data);
      toast.success(`Imported ${res.data.inserted} reviews (${res.data.duplicatesSkipped} duplicates skipped).`);
      loadReviews();
    } catch (err) {
      toast.error(err.message, "CSV Import Failed");
    } finally {
      setUploadingCsv(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setFilters(INITIAL_FILTERS);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Actions & Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={PUBLIC_DEMO ? "Search product ASIN..." : "Search review text, summary, or ASIN..."}
              className="w-full h-9 rounded-xl border bg-bg pl-9 pr-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" disabled={PUBLIC_DEMO} onClick={() => { setCsvResult(null); setCsvFile(null); setCsvModalOpen(true); }}>
              <Upload className="h-3.5 w-3.5" />
              Import CSV
            </Button>
            <Button size="sm" disabled={PUBLIC_DEMO} onClick={openCreateModal}>
              <Plus className="h-3.5 w-3.5" />
              Add Review
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <select
            value={filters.productId}
            onChange={(e) => setFilters((f) => ({ ...f, productId: e.target.value, page: 1 }))}
            className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Filter by product"
          >
            <option value="all">All ASINs</option>
            {productOptions.map((p) => (
              <option key={p.productId} value={p.productId}>
                {p.productId}
              </option>
            ))}
          </select>

          <select
            value={filters.rating}
            onChange={(e) => setFilters((f) => ({ ...f, rating: e.target.value, page: 1 }))}
            className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Filter by rating"
          >
            <option value="">All ratings</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{n} Star{n > 1 ? "s" : ""}</option>
            ))}
          </select>

          <select
            value={filters.sentimentType}
            onChange={(e) => setFilters((f) => ({ ...f, sentimentType: e.target.value, sentiment: "", page: 1 }))}
            className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Sentiment source"
          >
            <option value="rating">By Rating sentiment</option>
            <option value="ml">By ML sentiment</option>
          </select>

          <select
            value={filters.sentiment}
            onChange={(e) => setFilters((f) => ({ ...f, sentiment: e.target.value, page: 1 }))}
            className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Filter by sentiment"
          >
            <option value="">All sentiments</option>
            <option value="positive">Positive</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Negative</option>
            {filters.sentimentType === "ml" && <option value="unanalyzed">Not yet analyzed</option>}
          </select>

          <select
            value={filters.source}
            onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value, page: 1 }))}
            className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Filter by source"
          >
            <option value="">All sources</option>
            <option value="dataset">Dataset (read-only)</option>
            <option value="user">User-created</option>
            <option value="csv">CSV imported</option>
          </select>

          <select
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(":");
              setFilters((f) => ({ ...f, sortBy, sortOrder, page: 1 }));
            }}
            className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            aria-label="Sort reviews"
          >
            <option value="reviewDate:desc">Newest first</option>
            <option value="reviewDate:asc">Oldest first</option>
            <option value="rating:desc">Highest rating</option>
            <option value="rating:asc">Lowest rating</option>
            <option value="helpfulVotes:desc">Most helpful</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-fg-subtle">
          <div className="flex flex-wrap items-center gap-2">
            <span>Date range:</span>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value, page: 1 }))}
              className="h-7 rounded-lg border bg-bg px-2 text-[11px] text-fg"
            />
            <span>to</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value, page: 1 }))}
              className="h-7 rounded-lg border bg-bg px-2 text-[11px] text-fg"
            />
          </div>
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            <RotateCcw className="h-3 w-3" /> Reset filters
          </Button>
        </div>
      </Card>

      {error && (
        <ErrorBanner title="Failed to load reviews" message={error.message} onRetry={loadReviews} />
      )}

      {loading && !error && (
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      )}

      {!loading && !error && reviews.length === 0 && (
        <EmptyState
          icon={MessageSquareText}
          title="No reviews match your filters"
          description="Try resetting your filters or add a new review."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          }
        />
      )}

      {!loading && !error && reviews.length > 0 && (
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between text-xs text-fg-subtle">
            <span>{formatNumber(pagination?.total)} matching reviews</span>
            <span>Original dataset reviews are read-only to preserve source integrity</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
                  <th className="py-2.5 pr-3">Product / Date</th>
                  <th className="py-2.5 px-3">Review</th>
                  <th className="py-2.5 px-3">Rating</th>
                  <th className="py-2.5 px-3">Sentiment (Rating vs ML)</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {reviews.map((r) => {
                  const isEditable = !PUBLIC_DEMO && r.source !== "dataset";
                  return (
                    <tr key={r.reviewId} className="hover:bg-elevated/40 transition-colors align-top">
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        <Link
                          to={`/products/${encodeURIComponent(r.productId)}`}
                          className="font-mono text-xs font-semibold text-accent hover:underline"
                        >
                          {r.productId}
                        </Link>
                        <p className="text-[11px] text-fg-subtle mt-0.5">{formatDate(r.reviewDate)}</p>
                        {r.source !== "dataset" && (
                          <Badge variant="accent" className="mt-1">
                            {r.source}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-3 max-w-md">
                        {r.summary && (
                          <p className="text-xs font-semibold text-fg mb-0.5 line-clamp-1">{r.summary}</p>
                        )}
                        <p className="text-xs text-fg-muted leading-relaxed line-clamp-2">{r.review}</p>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StarRating rating={r.rating} size={13} />
                        {r.totalVotes > 0 && (
                          <p className="text-[10px] text-fg-subtle mt-1">
                            {r.helpfulVotes}/{r.totalVotes} helpful
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <SentimentBadge sentiment={r.ratingSentiment} source="rating" />
                          <SentimentBadge
                            sentiment={r.mlPrediction?.sentiment}
                            source="ml"
                            confidence={r.mlPrediction?.confidence}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 pl-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            title="Analyze with DistilBERT"
                            disabled={PUBLIC_DEMO || analyzingId === r.reviewId}
                            onClick={() => handleAnalyze(r.reviewId)}
                            className="h-8 w-8 text-accent"
                          >
                            <Sparkles className={`h-3.5 w-3.5 ${analyzingId === r.reviewId ? "animate-pulse" : ""}`} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            title="View full review"
                            onClick={() => setViewingReview(r)}
                            className="h-8 w-8"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {isEditable && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Edit review"
                                onClick={() => openEditModal(r)}
                                className="h-8 w-8"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Delete review"
                                onClick={() => handleDelete(r)}
                                className="h-8 w-8 text-rose-500 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={(page) => setFilters((f) => ({ ...f, page }))}
            />
          )}
        </Card>
      )}

      {/* Full Review Viewer */}
      <Modal
        open={Boolean(viewingReview)}
        onClose={() => setViewingReview(null)}
        title={viewingReview?.summary || `Review ${viewingReview?.reviewId}`}
        subtitle={`ASIN ${viewingReview?.productId} · ${formatDate(viewingReview?.reviewDate)} · Source: ${viewingReview?.source}`}
        maxWidth="max-w-2xl"
      >
        {viewingReview && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StarRating rating={viewingReview.rating} size={16} showValue />
              <SentimentBadge sentiment={viewingReview.ratingSentiment} source="rating" />
              <SentimentBadge
                sentiment={viewingReview.mlPrediction?.sentiment}
                source="ml"
                confidence={viewingReview.mlPrediction?.confidence}
              />
            </div>

            <div className="rounded-xl border bg-bg p-4 text-sm text-fg leading-relaxed whitespace-pre-wrap">
              {viewingReview.review}
            </div>

            {viewingReview.mlPrediction && (
              <div className="rounded-xl border bg-elevated/40 p-4 space-y-2">
                <p className="text-xs font-semibold text-fg">
                  DistilBERT Probability Breakdown ({viewingReview.mlPrediction.modelName})
                </p>
                {["positive", "neutral", "negative"].map((cls) => {
                  const val = viewingReview.mlPrediction.probabilities?.[cls] || 0;
                  return (
                    <div key={cls} className="flex items-center gap-3 text-xs">
                      <span className="w-16 capitalize text-fg-muted">{cls}</span>
                      <div className="flex-1 h-2 rounded-full bg-bg overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            cls === "positive"
                              ? "bg-emerald-500"
                              : cls === "neutral"
                                ? "bg-amber-400"
                                : "bg-rose-500"
                          }`}
                          style={{ width: `${val * 100}%` }}
                        />
                      </div>
                      <span className="w-12 text-right tabular-nums text-fg">
                        {(val * 100).toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="primary"
                size="sm"
                disabled={PUBLIC_DEMO || analyzingId === viewingReview.reviewId}
                onClick={() => handleAnalyze(viewingReview.reviewId)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {analyzingId === viewingReview.reviewId ? "Analyzing…" : "Run DistilBERT Sentiment"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Review Modal */}
      <Modal
        open={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingReview ? "Edit Review" : "Add Customer Review"}
        subtitle="Rating-derived sentiment is assigned automatically. ML sentiment can be run via FastAPI."
      >
        <form onSubmit={handleSaveReview} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">Product ID (ASIN)</label>
            <input
              type="text"
              required
              disabled={Boolean(editingReview)}
              value={formState.productId}
              onChange={(e) => setFormState((s) => ({ ...s, productId: e.target.value.toUpperCase() }))}
              placeholder="e.g. B0000AT7N2"
              className="w-full h-9 rounded-xl border bg-bg px-3 text-sm font-mono text-fg disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg mb-1">Star Rating</label>
              <select
                value={formState.rating}
                onChange={(e) => setFormState((s) => ({ ...s, rating: Number(e.target.value) }))}
                className="w-full h-9 rounded-xl border bg-bg px-3 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} Star{n > 1 ? "s" : ""}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-fg mb-1">Review Date</label>
              <input
                type="date"
                value={formState.reviewDate}
                onChange={(e) => setFormState((s) => ({ ...s, reviewDate: e.target.value }))}
                className="w-full h-9 rounded-xl border bg-bg px-3 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">Summary (optional)</label>
            <input
              type="text"
              value={formState.summary}
              onChange={(e) => setFormState((s) => ({ ...s, summary: e.target.value }))}
              placeholder="Brief review headline"
              className="w-full h-9 rounded-xl border bg-bg px-3 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">Review Text</label>
            <textarea
              required
              minLength={5}
              rows={5}
              value={formState.review}
              onChange={(e) => setFormState((s) => ({ ...s, review: e.target.value }))}
              placeholder="Enter genuine customer review text..."
              className="w-full rounded-xl border bg-bg p-3 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setFormModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving…" : editingReview ? "Save Changes" : "Create Review"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* CSV Upload Modal */}
      <Modal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        title="Import Reviews from CSV"
        subtitle="Required columns: product_id (or asin), review (or text), rating (1–5). Optional: summary, review_date."
      >
        <form onSubmit={handleCsvUpload} className="space-y-4">
          <div className="rounded-xl border border-dashed bg-bg/60 p-6 text-center">
            <FileSpreadsheet className="h-8 w-8 mx-auto text-accent mb-2" />
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
              className="block mx-auto text-xs text-fg-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-medium file:bg-accent-soft file:text-accent hover:file:opacity-90"
            />
            <p className="mt-2 text-[11px] text-fg-subtle">Max 5 MB · up to 2,000 rows · automatic duplicate detection</p>
          </div>

          {csvResult && (
            <div className="rounded-xl border bg-elevated/40 p-4 space-y-2 text-xs">
              <p className="font-semibold text-fg">Import Summary</p>
              <div className="grid grid-cols-2 gap-2 tabular-nums">
                <div>Total rows parsed: <strong>{csvResult.totalRows}</strong></div>
                <div className="text-emerald-600 dark:text-emerald-400">Inserted: <strong>{csvResult.inserted}</strong></div>
                <div>Duplicates skipped: <strong>{csvResult.duplicatesSkipped}</strong></div>
                <div className="text-rose-600 dark:text-rose-400">Invalid rows: <strong>{csvResult.invalidRows}</strong></div>
              </div>
              {csvResult.errors?.length > 0 && (
                <ul className="mt-2 max-h-28 overflow-y-auto text-[11px] text-rose-600 dark:text-rose-400 list-disc pl-4 space-y-0.5">
                  {csvResult.errors.map((err, i) => (
                    <li key={i}>Row {err.row}: {err.reason}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCsvModalOpen(false)}>Close</Button>
            <Button type="submit" disabled={!csvFile || uploadingCsv}>
              <Upload className="h-3.5 w-3.5" />
              {uploadingCsv ? "Importing…" : "Upload & Import"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
