import { useCallback, useEffect, useState } from "react";
import {
  ScanSearch,
  RefreshCw,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown,
  Lightbulb,
} from "lucide-react";
import { api } from "../services/api";
import { Card, CardHeader, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { EmptyState } from "../components/ui/EmptyState";
import { AspectStackedBar } from "../components/charts/AspectStackedBar";
import { capitalize, formatNumber, formatPct } from "../utils/format";

export function AspectInsightsPage() {
  const [productOptions, setProductOptions] = useState([]);
  const [productId, setProductId] = useState("all");
  const [data, setData] = useState(null);
  const [selectedAspect, setSelectedAspect] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .getProductOptions()
      .then((res) => setProductOptions(res.data || []))
      .catch(() => {});
  }, []);

  const loadAspects = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getAspects({
          productId: productId === "all" ? undefined : productId,
          refresh: refresh ? "true" : undefined,
        });
        setData(res.data);
        const firstActive = (res.data?.aspects || []).find((a) => a.mentions > 0);
        setSelectedAspect(firstActive?.aspect || null);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    },
    [productId]
  );

  useEffect(() => {
    loadAspects(false);
  }, [loadAspects]);

  const aspects = (data?.aspects || []).filter((a) => a.mentions > 0);
  const activeAspectObj = aspects.find((a) => a.aspect === selectedAspect) || aspects[0] || null;
  const appreciated = [...aspects].sort((a, b) => b.positive - a.positive).slice(0, 4);
  const complaints = [...aspects].sort((a, b) => b.negative - a.negative).slice(0, 4);
  const recommendations = aspects.filter((a) => a.recommendation);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Controls */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="aspect-product" className="sr-only">
                Select Product ASIN
              </label>
              <select
                id="aspect-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="all">All Products (Global Snapshot)</option>
                {productOptions.map((p) => (
                  <option key={p.productId} value={p.productId}>
                    {p.productId} ({p.reviewCount} reviews)
                  </option>
                ))}
              </select>
            </div>
            {data && (
              <Badge variant="accent">
                Engine: {data.engineSource === "ml_service" ? "FastAPI Heuristic Analyzer" : "Backend Heuristic Analyzer"}
              </Badge>
            )}
          </div>

          <Button variant="outline" size="sm" onClick={() => loadAspects(true)} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Recompute
          </Button>
        </div>
      </Card>

      {/* Honest Limitations Notice */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-xs font-semibold text-fg">
            Methodology & Heuristic Limitations
          </p>
          <p className="text-xs text-fg-muted leading-relaxed">
            Uses whole-word fashion aspect matching across quality, comfort, size, fit, material, design, durability, price, delivery, and packaging with clause-level contrast splitting, negation windows, and mixed-sentiment tracking.
          </p>
          {data?.limitations?.length > 0 && (
            <ul className="text-[11px] text-fg-subtle list-disc pl-4 space-y-0.5 pt-1">
              {data.limitations.slice(0, 3).map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {error && (
        <ErrorBanner title="Failed to load aspect insights" message={error.message} onRetry={() => loadAspects(false)} />
      )}

      {loading && !error && (
        <div className="space-y-6">
          <Skeleton className="h-80 rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
          </div>
        </div>
      )}

      {!loading && !error && aspects.length === 0 && (
        <EmptyState
          icon={ScanSearch}
          title="No aspect mentions found"
          description="Select another product or import reviews to inspect fashion aspect signals."
        />
      )}

      {!loading && !error && aspects.length > 0 && (
        <>
          <Card>
            <CardHeader
              title="Positive, Mixed, Neutral & Negative Aspect Distribution"
              subtitle={`${formatNumber(data.totalAspectMentions)} total aspect mentions across ${formatNumber(data.reviewsAnalyzed)} reviews`}
            />
            <CardBody>
              <AspectStackedBar data={aspects} height={360} />
            </CardBody>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Most Appreciated Features"
                subtitle="Aspects with highest positive mention count"
              />
              <CardBody className="space-y-2.5">
                {appreciated.map((a) => (
                  <button
                    key={a.aspect}
                    onClick={() => setSelectedAspect(a.aspect)}
                    className="w-full text-left rounded-xl border bg-bg/60 p-3.5 hover:border-emerald-500/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-fg">
                        <ThumbsUp className="h-4 w-4 text-emerald-500" />
                        {capitalize(a.aspect)}
                      </span>
                      <Badge variant="positive" className="tabular-nums">
                        {formatNumber(a.positive)} pos ({formatPct(a.positiveRatio * 100, 0)})
                      </Badge>
                    </div>
                  </button>
                ))}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Most Common Complaints"
                subtitle="Aspects with highest negative mention count"
              />
              <CardBody className="space-y-2.5">
                {complaints.map((a) => (
                  <button
                    key={a.aspect}
                    onClick={() => setSelectedAspect(a.aspect)}
                    className="w-full text-left rounded-xl border bg-bg/60 p-3.5 hover:border-rose-500/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-fg">
                        <ThumbsDown className="h-4 w-4 text-rose-500" />
                        {capitalize(a.aspect)}
                      </span>
                      <Badge variant="negative" className="tabular-nums">
                        {formatNumber(a.negative)} neg ({formatPct(a.negativeRatio * 100, 0)})
                      </Badge>
                    </div>
                  </button>
                ))}
              </CardBody>
            </Card>
          </div>

          {/* Aspect Excerpt Explorer */}
          <Card>
            <CardHeader
              title="Supporting Review Excerpts"
              subtitle="Inspect actual review sentences matched for each aspect"
            />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {aspects.map((a) => (
                  <button
                    key={a.aspect}
                    onClick={() => setSelectedAspect(a.aspect)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeAspectObj?.aspect === a.aspect
                        ? "bg-accent text-white dark:text-[#09090F] border-accent"
                        : "bg-bg text-fg-muted hover:text-fg hover:border-accent/40"
                    }`}
                  >
                    {capitalize(a.aspect)} ({formatNumber(a.mentions)})
                  </button>
                ))}
              </div>

              {activeAspectObj && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      Positive Excerpts ({activeAspectObj.positiveExcerpts?.length || 0})
                    </p>
                    {(activeAspectObj.positiveExcerpts || []).length === 0 ? (
                      <p className="text-xs text-fg-subtle">No positive excerpts recorded.</p>
                    ) : (
                      activeAspectObj.positiveExcerpts.map((ex, i) => (
                        <div key={i} className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs">
                          <p className="text-fg leading-relaxed">"{ex.excerpt}"</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-fg-subtle">
                            <span>{ex.rating ? `${ex.rating}★` : ""}</span>
                            {ex.matchedTerms?.length > 0 && (
                              <span>Matched: {ex.matchedTerms.join(", ")}</span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Negative Excerpts ({activeAspectObj.negativeExcerpts?.length || 0})
                    </p>
                    {(activeAspectObj.negativeExcerpts || []).length === 0 ? (
                      <p className="text-xs text-fg-subtle">No negative excerpts recorded.</p>
                    ) : (
                      activeAspectObj.negativeExcerpts.map((ex, i) => (
                        <div key={i} className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3.5 text-xs">
                          <p className="text-fg leading-relaxed">"{ex.excerpt}"</p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-fg-subtle">
                            <span>{ex.rating ? `${ex.rating}★` : ""}</span>
                            {ex.matchedTerms?.length > 0 && (
                              <span>Matched: {ex.matchedTerms.join(", ")}</span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <Card>
              <CardHeader
                title="Product Improvement Recommendations"
                subtitle="Suggested actions triggered where recurring negative mentions exist"
              />
              <CardBody className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recommendations.map((a) => (
                  <div key={a.aspect} className="rounded-xl border bg-bg/60 p-4 flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                      <Lightbulb className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-fg">{capitalize(a.aspect)}</p>
                        <Badge variant="negative" className="tabular-nums">
                          {formatPct(a.negativeRatio * 100, 0)} negative
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-fg-muted leading-relaxed">{a.recommendation}</p>
                    </div>
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
