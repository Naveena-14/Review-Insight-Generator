import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Megaphone,
  Package,
  ThumbsUp,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { api, PUBLIC_DEMO } from "../services/api";
import { useToast } from "../context/ToastContext";
import { Card, CardHeader, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge, SentimentBadge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { Pagination } from "../components/ui/Pagination";
import { StarRating } from "../components/ui/StarRating";
import { SentimentDonut } from "../components/charts/SentimentDonut";
import { ReviewTrendChart } from "../components/charts/ReviewTrendChart";
import { capitalize, formatDate, formatNumber, formatPct } from "../utils/format";

export function ProductDetailPage() {
  const { productId } = useParams();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getProductDetail(productId, {
        page,
        limit: 12,
        sentiment: sentimentFilter || undefined,
      });
      setData(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [productId, page, sentimentFilter]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleAnalyze = async (reviewId) => {
    setAnalyzingId(reviewId);
    try {
      const res = await api.analyzeReviewSentiment(reviewId);
      const updated = res.data.review;
      setData((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) => (r.reviewId === reviewId ? updated : r)),
      }));
      toast.success(
        `DistilBERT predicted "${updated.mlPrediction.sentiment}" (${Math.round(
          updated.mlPrediction.confidence * 100
        )}%)`,
        "ML Analysis Complete"
      );
    } catch (err) {
      toast.error(err.message, "ML Service Error");
    } finally {
      setAnalyzingId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/products" className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> Back to products
        </Link>
        <ErrorBanner title="Could not load product" message={error.message} onRetry={loadDetail} />
      </div>
    );
  }

  if (!data) return null;
  const { product, strengths, weaknesses, trends, reviews, reviewPagination } = data;
  const rs = product.ratingSentimentCounts || { positive: 0, neutral: 0, negative: 0 };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/products" className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> Back to Products
        </Link>
        <Link to={`/ads?productId=${encodeURIComponent(product.productId)}`}>
          <Button size="sm">
            <Megaphone className="h-3.5 w-3.5" />
            Generate Ad for ASIN
          </Button>
        </Link>
      </div>

      {/* Product summary header */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <Package className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-mono text-xl font-bold text-fg">{product.productId}</h2>
                <Badge variant="default">ASIN Identifier</Badge>
              </div>
              <p className="text-xs text-fg-subtle mt-1">
                Product title and images unavailable in source dataset — showing verified customer feedback only.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <StarRating rating={product.averageRating} size={16} showValue />
                <span className="text-xs text-fg-subtle">
                  {formatNumber(product.reviewCount)} reviews · {formatDate(product.firstReviewDate)} –{" "}
                  {formatDate(product.lastReviewDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 border-t md:border-t-0 md:border-l pt-4 md:pt-0 md:pl-6 shrink-0">
            <div>
              <p className="text-[11px] text-fg-subtle">Positive</p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {formatPct((rs.positive / Math.max(1, product.reviewCount)) * 100)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-fg-subtle">Neutral</p>
              <p className="text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatPct((rs.neutral / Math.max(1, product.reviewCount)) * 100)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-fg-subtle">Negative</p>
              <p className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {formatPct((rs.negative / Math.max(1, product.reviewCount)) * 100)}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Sentiment + Strengths/Weaknesses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Sentiment Breakdown"
            subtitle="Rating-derived sentiment counts for this product"
          />
          <CardBody>
            <SentimentDonut positive={rs.positive} neutral={rs.neutral} negative={rs.negative} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Review Activity Over Time"
            subtitle="Monthly volume & rating-derived sentiment"
          />
          <CardBody>
            <ReviewTrendChart data={trends} />
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader
            title="Key Product Strengths"
            subtitle="Aspects with predominantly positive customer mentions"
          />
          <CardBody className="space-y-2.5">
            {strengths.length === 0 ? (
              <p className="text-xs text-fg-subtle">No dominant positive aspects detected.</p>
            ) : (
              strengths.map((s) => (
                <div key={s.aspect} className="rounded-xl border bg-bg/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg">
                      <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />
                      {capitalize(s.aspect)}
                    </span>
                    <Badge variant="positive" className="tabular-nums">
                      {s.positive} pos / {s.mentions} mentions
                    </Badge>
                  </div>
                  {s.positiveExcerpts?.[0]?.excerpt && (
                    <p className="mt-2 text-xs text-fg-muted italic leading-relaxed">
                      "{s.positiveExcerpts[0].excerpt}"
                    </p>
                  )}
                </div>
              ))
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Reported Weaknesses"
            subtitle="Aspects with customer complaints or friction points"
          />
          <CardBody className="space-y-2.5">
            {weaknesses.length === 0 ? (
              <p className="text-xs text-fg-subtle">No recurring negative aspects detected for this product.</p>
            ) : (
              weaknesses.map((w) => (
                <div key={w.aspect} className="rounded-xl border bg-bg/60 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg">
                      <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                      {capitalize(w.aspect)}
                    </span>
                    <Badge variant="negative" className="tabular-nums">
                      {w.negative} neg / {w.mentions} mentions
                    </Badge>
                  </div>
                  {w.negativeExcerpts?.[0]?.excerpt && (
                    <p className="mt-2 text-xs text-fg-muted italic leading-relaxed">
                      "{w.negativeExcerpts[0].excerpt}"
                    </p>
                  )}
                </div>
              ))
            )}
          </CardBody>
        </Card>
      </div>

      {/* Review history */}
      <Card>
        <CardHeader
          title="Customer Review History"
          subtitle="Full stored reviews with rating-derived and optional ML sentiment"
          action={
            <select
              value={sentimentFilter}
              onChange={(e) => {
                setSentimentFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border bg-bg px-2.5 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">All sentiments</option>
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="negative">Negative</option>
            </select>
          }
        />
        <CardBody className="space-y-3">
          {reviews.map((r) => (
            <div key={r.reviewId} className="rounded-xl border bg-bg/50 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StarRating rating={r.rating} size={13} />
                  <SentimentBadge sentiment={r.ratingSentiment} source="rating" />
                  <SentimentBadge
                    sentiment={r.mlPrediction?.sentiment}
                    source="ml"
                    confidence={r.mlPrediction?.confidence}
                  />
                  {r.source !== "dataset" && <Badge variant="accent">{r.source}</Badge>}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-fg-subtle">{formatDate(r.reviewDate)}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={PUBLIC_DEMO || analyzingId === r.reviewId}
                    onClick={() => handleAnalyze(r.reviewId)}
                  >
                    <Sparkles className="h-3 w-3" />
                    {analyzingId === r.reviewId ? "Analyzing…" : "Run ML"}
                  </Button>
                </div>
              </div>
              {r.summary && <h4 className="text-sm font-semibold text-fg">{r.summary}</h4>}
              <p className="text-xs text-fg-muted leading-relaxed whitespace-pre-wrap">{r.review}</p>
            </div>
          ))}

          {reviewPagination && (
            <Pagination
              page={reviewPagination.page}
              totalPages={reviewPagination.totalPages}
              total={reviewPagination.total}
              limit={reviewPagination.limit}
              onPageChange={setPage}
            />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
