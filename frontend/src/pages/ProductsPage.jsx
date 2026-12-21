import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, Search, ArrowRight, RotateCcw } from "lucide-react";
import { api } from "../services/api";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { Pagination } from "../components/ui/Pagination";
import { StarRating } from "../components/ui/StarRating";
import { formatDate, formatNumber, formatPct } from "../utils/format";

export function ProductsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    minRating: "",
    sortBy: "reviewCount",
    sortOrder: "desc",
    page: 1,
    limit: 24,
  });
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getProducts(filters);
      setProducts(res.data || []);
      setPagination(res.pagination || null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const reset = () => {
    setSearchInput("");
    setFilters({
      search: "",
      minRating: "",
      sortBy: "reviewCount",
      sortOrder: "desc",
      page: 1,
      limit: 24,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by ASIN (e.g. B0000AT7N2)..."
              className="w-full h-9 rounded-xl border bg-bg pl-9 pr-3 text-xs text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.minRating}
              onChange={(e) => setFilters((f) => ({ ...f, minRating: e.target.value, page: 1 }))}
              className="h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              aria-label="Filter by minimum rating"
            >
              <option value="">All ratings</option>
              <option value="4.5">4.5★ & up</option>
              <option value="4">4.0★ & up</option>
              <option value="3.5">3.5★ & up</option>
              <option value="3">3.0★ & up</option>
            </select>

            <select
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(":");
                setFilters((f) => ({ ...f, sortBy, sortOrder, page: 1 }));
              }}
              className="h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              aria-label="Sort products"
            >
              <option value="reviewCount:desc">Most reviewed</option>
              <option value="reviewCount:asc">Fewest reviews</option>
              <option value="averageRating:desc">Highest rated</option>
              <option value="averageRating:asc">Lowest rated</option>
              <option value="lastReviewDate:desc">Most recently reviewed</option>
              <option value="productId:asc">ASIN (A–Z)</option>
            </select>

            {(filters.search || filters.minRating) && (
              <Button variant="ghost" size="sm" onClick={reset}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </div>
        <p className="mt-2.5 text-[11px] text-fg-subtle">
          Products are identified strictly by original Amazon ASINs. Product titles and images are not fabricated when absent from the source dataset.
        </p>
      </Card>

      {error && (
        <ErrorBanner title="Failed to load products" message={error.message} onRetry={loadProducts} />
      )}

      {loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      )}

      {!loading && !error && products.length === 0 && (
        <EmptyState
          icon={Package}
          title="No products found"
          description="Try broadening your ASIN search or rating filter."
          action={
            <Button variant="secondary" size="sm" onClick={reset}>
              Clear filters
            </Button>
          }
        />
      )}

      {!loading && !error && products.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {products.map((p) => {
              const total = p.reviewCount || 1;
              const rs = p.ratingSentimentCounts || { positive: 0, neutral: 0, negative: 0 };
              const posPct = (rs.positive / total) * 100;
              const neuPct = (rs.neutral / total) * 100;
              const negPct = (rs.negative / total) * 100;

              return (
                <Link key={p.productId} to={`/products/${encodeURIComponent(p.productId)}`} className="group block">
                  <Card hover className="p-5 h-full flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                            <Package className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-mono text-sm font-bold text-fg truncate group-hover:text-accent transition-colors">
                              {p.productId}
                            </p>
                            <p className="text-[11px] text-fg-subtle">
                              {formatNumber(p.reviewCount)} reviews
                            </p>
                          </div>
                        </div>
                        <Badge variant="default" className="tabular-nums shrink-0">
                          {p.averageRating.toFixed(2)}★
                        </Badge>
                      </div>

                      <div className="mt-4 flex items-center justify-between">
                        <StarRating rating={p.averageRating} size={14} />
                        <span className="text-[11px] text-fg-subtle">
                          Last: {formatDate(p.lastReviewDate)}
                        </span>
                      </div>

                      {/* Rating-derived sentiment bar */}
                      <div className="mt-3 space-y-1.5">
                        <div className="h-2 w-full rounded-full bg-elevated overflow-hidden flex">
                          <div className="bg-emerald-500 h-full" style={{ width: `${posPct}%` }} />
                          <div className="bg-amber-400 h-full" style={{ width: `${neuPct}%` }} />
                          <div className="bg-rose-500 h-full" style={{ width: `${negPct}%` }} />
                        </div>
                        <div className="flex justify-between text-[11px] text-fg-subtle tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Pos {formatPct(posPct, 0)}
                          </span>
                          <span className="text-amber-600 dark:text-amber-400">
                            Neu {formatPct(neuPct, 0)}
                          </span>
                          <span className="text-rose-600 dark:text-rose-400">
                            Neg {formatPct(negPct, 0)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t flex items-center justify-between text-xs">
                      <span className="text-fg-subtle">
                        {p.mlSentimentCounts?.analyzed > 0
                          ? `ML analyzed: ${p.mlSentimentCounts.analyzed}`
                          : "Title unavailable (ASIN only)"}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium text-accent group-hover:translate-x-0.5 transition-transform">
                        Inspect <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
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
        </>
      )}
    </div>
  );
}
