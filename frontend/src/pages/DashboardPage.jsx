import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquareText,
  Package,
  Star,
  TrendingUp,
  RotateCcw,
  ArrowRight,
  Info,
  Sparkles,
} from "lucide-react";
import { api } from "../services/api";
import { Card, CardHeader, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge, SentimentBadge } from "../components/ui/Badge";
import { KpiSkeletonGrid, Skeleton } from "../components/ui/Skeleton";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { StarRating } from "../components/ui/StarRating";
import { SentimentDonut } from "../components/charts/SentimentDonut";
import { RatingBarChart } from "../components/charts/RatingBarChart";
import { ReviewTrendChart } from "../components/charts/ReviewTrendChart";
import { AspectStackedBar } from "../components/charts/AspectStackedBar";
import { ProductComparisonChart } from "../components/charts/ProductComparisonChart";
import { formatDate, formatNumber, formatPct } from "../utils/format";

function KpiCard({ label, value, subtitle, icon: Icon, accentClass = "bg-accent-soft text-accent" }) {
  return (
    <Card hover className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-fg-subtle">{label}</p>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accentClass}`}>
          <Icon className="h-4.5 w-4.5" />
        </div>
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-fg tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-fg-subtle">{subtitle}</p>
    </Card>
  );
}

export function DashboardPage() {
  const [productOptions, setProductOptions] = useState([]);
  const [filters, setFilters] = useState({ productId: "all", startDate: "", endDate: "" });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard(filters);
      setData(res.data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    api
      .getProductOptions()
      .then((res) => setProductOptions(res.data || []))
      .catch(() => setProductOptions([]));
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const hasFilters = filters.productId !== "all" || filters.startDate || filters.endDate;
  const resetFilters = () => setFilters({ productId: "all", startDate: "", endDate: "" });

  const s = data?.summary;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Filter bar */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-end gap-3 justify-between">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <div>
              <label htmlFor="dash-product" className="block text-[11px] font-medium text-fg-subtle mb-1">
                Product (ASIN)
              </label>
              <select
                id="dash-product"
                value={filters.productId}
                onChange={(e) => setFilters((f) => ({ ...f, productId: e.target.value }))}
                className="w-full h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="all">All products ({productOptions.length || "—"})</option>
                {productOptions.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.productId} ({p.reviewCount} reviews · {p.averageRating.toFixed(1)}★)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dash-start" className="block text-[11px] font-medium text-fg-subtle mb-1">
                From Date
              </label>
              <input
                id="dash-start"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
                className="w-full h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
            <div>
              <label htmlFor="dash-end" className="block text-[11px] font-medium text-fg-subtle mb-1">
                To Date
              </label>
              <input
                id="dash-end"
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                className="w-full h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Badge variant="default" className="py-1.5 px-3">
              <Info className="h-3 w-3" />
              Rating-derived baseline
            </Badge>
          </div>
        </div>
      </Card>

      {error && (
        <ErrorBanner
          title="Could not load dashboard analytics"
          message={error.message}
          details={error.details}
          onRetry={loadDashboard}
        />
      )}

      {loading && !error && (
        <div className="space-y-6">
          <KpiSkeletonGrid count={4} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      )}

      {!loading && !error && s && s.totalReviews === 0 && (
        <EmptyState
          icon={MessageSquareText}
          title="No reviews match your current view"
          description={
            hasFilters
              ? "Try clearing your product or date-range filters to view stored reviews."
              : "Import data/demo_reviews.json using the backend import script (npm run import:dataset) or add reviews via Review Management."
          }
          action={
            hasFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            ) : (
              <Link to="/reviews">
                <Button size="sm">Go to Reviews</Button>
              </Link>
            )
          }
        />
      )}

      {!loading && !error && s && s.totalReviews > 0 && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Total Reviews"
              value={formatNumber(s.totalReviews)}
              subtitle={
                s.dateRange.min
                  ? `${formatDate(s.dateRange.min)} – ${formatDate(s.dateRange.max)}`
                  : "Stored in MongoDB Atlas"
              }
              icon={MessageSquareText}
            />
            <KpiCard
              label="Unique Products (ASINs)"
              value={formatNumber(s.uniqueProducts)}
              subtitle="Original product identifiers preserved"
              icon={Package}
            />
            <KpiCard
              label="Average Rating"
              value={`${s.averageRating.toFixed(2)} / 5`}
              subtitle="Mean of actual customer star ratings"
              icon={Star}
              accentClass="bg-amber-500/12 text-amber-600 dark:text-amber-400"
            />
            <KpiCard
              label="Positive Sentiment (Rating)"
              value={formatPct(s.ratingSentiment.positivePct)}
              subtitle={`Neu ${formatPct(s.ratingSentiment.neutralPct)} · Neg ${formatPct(s.ratingSentiment.negativePct)}`}
              icon={TrendingUp}
              accentClass="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
            />
          </div>

          {/* Transparent ML coverage banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border bg-surface px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-fg-muted">
              <Sparkles className="h-4 w-4 text-accent shrink-0" />
              <span>
                <strong className="text-fg">Sentiment provenance:</strong> Dashboard aggregates use{" "}
                <strong className="text-fg">rating-derived sentiment</strong> (1–2★ negative, 3★ neutral, 4–5★ positive).{" "}
                <strong className="text-fg tabular-nums">{formatNumber(s.mlSentiment.analyzed)}</strong> of{" "}
                {formatNumber(s.totalReviews)} reviews ({formatPct(s.mlSentiment.coveragePct)}) have stored{" "}
                <strong className="text-fg">DistilBERT ML predictions</strong>.
              </span>
            </div>
            <Link to="/reviews" className="text-accent font-medium hover:underline inline-flex items-center gap-1 shrink-0">
              Analyze reviews <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Sentiment + Ratings */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Sentiment Distribution"
                subtitle="Rating-derived sentiment across filtered reviews"
              />
              <CardBody>
                <SentimentDonut
                  positive={s.ratingSentiment.positive}
                  neutral={s.ratingSentiment.neutral}
                  negative={s.ratingSentiment.negative}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Rating Distribution"
                subtitle="Frequency of 1-star through 5-star customer ratings"
              />
              <CardBody>
                <RatingBarChart data={data.ratingDistribution} />
              </CardBody>
            </Card>
          </div>

          {/* Trends */}
          <Card>
            <CardHeader
              title="Customer Review Trends Over Time"
              subtitle="Monthly volume segmented by rating-derived sentiment"
            />
            <CardBody>
              <ReviewTrendChart data={data.trends} />
            </CardBody>
          </Card>

          {/* Aspects + Product comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Frequently Mentioned Product Aspects"
                subtitle={
                  data.aspectMeta
                    ? `Heuristic contextual matching across ${formatNumber(data.aspectMeta.reviewsAnalyzed)} reviews`
                    : "Top fashion aspects"
                }
                action={
                  <Link to="/aspects" className="text-xs font-medium text-accent hover:underline">
                    Explore all
                  </Link>
                }
              />
              <CardBody>
                <AspectStackedBar data={data.frequentAspects} height={270} />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Product Performance Comparison"
                subtitle="Top 10 ASINs by review volume with average star rating"
                action={
                  <Link to="/products" className="text-xs font-medium text-accent hover:underline">
                    View all
                  </Link>
                }
              />
              <CardBody>
                <ProductComparisonChart data={data.productComparison} />
              </CardBody>
            </Card>
          </div>

          {/* Recent reviews */}
          <Card>
            <CardHeader
              title="Recent Customer Reviews"
              subtitle="Latest stored reviews matching active filters"
              action={
                <Link to="/reviews" className="text-xs font-medium text-accent hover:underline">
                  Manage reviews
                </Link>
              }
            />
            <CardBody className="space-y-3">
              {data.recentReviews.map((r) => (
                <div
                  key={r.reviewId}
                  className="rounded-xl border bg-bg/60 p-4 hover:border-accent/30 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/products/${encodeURIComponent(r.productId)}`}
                        className="font-mono text-xs font-semibold text-accent hover:underline"
                      >
                        {r.productId}
                      </Link>
                      <StarRating rating={r.rating} size={13} />
                      <SentimentBadge sentiment={r.ratingSentiment} source="rating" />
                      {r.mlPrediction?.sentiment && (
                        <SentimentBadge
                          sentiment={r.mlPrediction.sentiment}
                          source="ml"
                          confidence={r.mlPrediction.confidence}
                        />
                      )}
                    </div>
                    <span className="text-[11px] text-fg-subtle">{formatDate(r.reviewDate)}</span>
                  </div>
                  {r.summary && <p className="text-sm font-semibold text-fg mb-1">{r.summary}</p>}
                  <p className="text-xs text-fg-muted leading-relaxed line-clamp-2">{r.review}</p>
                </div>
              ))}
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
