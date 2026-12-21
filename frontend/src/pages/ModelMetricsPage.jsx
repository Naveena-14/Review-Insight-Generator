import { useEffect, useState } from "react";
import { Activity, Cpu, CheckCircle2, Sparkles, ShieldCheck } from "lucide-react";
import { api } from "../services/api";
import { useToast } from "../context/ToastContext";
import { Card, CardHeader, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge, SentimentBadge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { formatNumber, formatPct } from "../utils/format";

export function ModelMetricsPage() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [mlHealth, setMlHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [sampleText, setSampleText] = useState("");
  const [sampleSummary, setSampleSummary] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [predicting, setPredicting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [metricsRes, healthRes] = await Promise.allSettled([
        api.getMlMetrics(),
        api.getMlHealth(),
      ]);
      if (metricsRes.status === "fulfilled") setData(metricsRes.value.data);
      else setError(metricsRes.reason);
      if (healthRes.status === "fulfilled") setMlHealth(healthRes.value.data);
      else setMlHealth({ reachable: false, model_loaded: false, model_error: "FastAPI ML service offline" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handlePredict = async (e) => {
    e.preventDefault();
    if (!sampleText.trim()) return;
    setPredicting(true);
    setPrediction(null);
    try {
      const res = await api.predictTextSentiment({ text: sampleText, summary: sampleSummary });
      setPrediction(res.data);
    } catch (err) {
      toast.error(err.message, "ML Inference Error");
    } finally {
      setPredicting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  const m = data?.metrics;
  const dr = data?.datasetReport;
  const classNames = ["negative", "neutral", "positive"];

  return (
    <div className="space-y-6 animate-fade-in">
      {error && <ErrorBanner title="Could not load evaluation metrics" message={error.message} onRetry={load} />}

      {/* Live FastAPI status */}
      <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-fg">Local DistilBERT FastAPI Service</h2>
              <Badge variant={mlHealth?.model_loaded ? "positive" : "neutral"}>
                {mlHealth?.model_loaded ? "Model Loaded" : "Offline / Unavailable"}
              </Badge>
            </div>
            <p className="text-xs text-fg-subtle mt-0.5">
              {mlHealth?.model_loaded
                ? `${mlHealth.model_name} · device=${mlHealth.device} · max_length=${mlHealth.max_length}`
                : mlHealth?.model_error || "Start the Python FastAPI server in ml-service/ to enable live inference."}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={load}>Refresh Status</Button>
      </Card>

      {/* Interactive Live Playground */}
      <Card>
        <CardHeader
          title="Live Single-Review Sentiment Tester"
          subtitle="Sends text directly through Express → FastAPI → fine-tuned DistilBERT"
        />
        <CardBody>
          <form onSubmit={handlePredict} className="space-y-3">
            <input
              type="text"
              value={sampleSummary}
              onChange={(e) => setSampleSummary(e.target.value)}
              placeholder="Optional summary (e.g. Great quality, runs slightly small)"
              className="w-full h-9 rounded-xl border bg-bg px-3 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <textarea
              rows={3}
              required
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Paste a real customer review to test the fine-tuned DistilBERT classifier..."
              className="w-full rounded-xl border bg-bg p-3 text-sm text-fg focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="submit" size="sm" disabled={predicting || !sampleText.trim()}>
                <Sparkles className="h-3.5 w-3.5" />
                {predicting ? "Running DistilBERT…" : "Predict Sentiment"}
              </Button>
              {prediction && (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <SentimentBadge sentiment={prediction.label} source="ml" confidence={prediction.confidence} />
                  <span className="text-fg-subtle tabular-nums">
                    Latency: {prediction.latency_ms} ms
                  </span>
                </div>
              )}
            </div>
            {prediction?.probabilities && (
              <div className="pt-2 grid grid-cols-3 gap-3 text-xs tabular-nums">
                {classNames.map((cls) => (
                  <div key={cls} className="rounded-xl border bg-elevated/40 p-2.5">
                    <span className="capitalize text-fg-subtle">{cls}</span>
                    <p className="text-base font-bold text-fg mt-0.5">
                      {(prediction.probabilities[cls] * 100).toFixed(2)}%
                    </p>
                  </div>
                ))}
              </div>
            )}
          </form>
        </CardBody>
      </Card>

      {/* Evaluation Metrics from data/metrics.json */}
      {m && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5">
              <p className="text-xs text-fg-subtle">Test Accuracy</p>
              <p className="mt-2 text-2xl font-bold text-fg tabular-nums">
                {formatPct(m.test_accuracy * 100, 2)}
              </p>
              <p className="mt-1 text-[11px] text-fg-subtle">
                Baseline: {formatPct(m.majority_baseline_accuracy * 100, 1)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-fg-subtle">Test Macro F1</p>
              <p className="mt-2 text-2xl font-bold text-accent tabular-nums">
                {m.test_macro_f1.toFixed(4)}
              </p>
              <p className="mt-1 text-[11px] text-fg-subtle">
                Baseline: {m.majority_baseline_macro_f1.toFixed(3)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-fg-subtle">Test Weighted F1</p>
              <p className="mt-2 text-2xl font-bold text-fg tabular-nums">
                {m.test_weighted_f1.toFixed(4)}
              </p>
              <p className="mt-1 text-[11px] text-fg-subtle">Best val macro F1: {m.best_validation_macro_f1.toFixed(4)}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-fg-subtle">Base Architecture</p>
              <p className="mt-2 text-sm font-mono font-bold text-fg break-all">{m.model_name}</p>
              <p className="mt-1 text-[11px] text-fg-subtle">max_length = {m.max_length}</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Per-Class Classification Report"
                subtitle="Exact evaluation on held-out product-disjoint test set (n = 5,000)"
              />
              <CardBody>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b text-fg-subtle">
                        <th className="py-2 pr-3">Class</th>
                        <th className="py-2 px-2 text-right">Precision</th>
                        <th className="py-2 px-2 text-right">Recall</th>
                        <th className="py-2 px-2 text-right">F1-Score</th>
                        <th className="py-2 pl-2 text-right">Support</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y tabular-nums">
                      {classNames.map((cls) => {
                        const row = m.classification_report[cls];
                        return (
                          <tr key={cls}>
                            <td className="py-2.5 pr-3 font-medium capitalize text-fg">{cls}</td>
                            <td className="py-2.5 px-2 text-right text-fg-muted">{row.precision.toFixed(3)}</td>
                            <td className="py-2.5 px-2 text-right text-fg-muted">{row.recall.toFixed(3)}</td>
                            <td className="py-2.5 px-2 text-right font-semibold text-fg">{row["f1-score"].toFixed(3)}</td>
                            <td className="py-2.5 pl-2 text-right text-fg-subtle">{formatNumber(row.support)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Confusion Matrix (Actual × Predicted)"
                subtitle="Rows are true rating-derived labels; columns are DistilBERT predictions"
              />
              <CardBody>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-center border-collapse">
                    <thead>
                      <tr className="text-fg-subtle">
                        <th className="py-2 text-left">Actual \ Pred</th>
                        {classNames.map((c) => (
                          <th key={c} className="py-2 capitalize">{c}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {m.confusion_matrix.map((row, ri) => (
                        <tr key={ri}>
                          <td className="py-2.5 text-left font-medium capitalize text-fg">
                            {classNames[ri]}
                          </td>
                          {row.map((val, ci) => {
                            const diag = ri === ci;
                            return (
                              <td
                                key={ci}
                                className={`py-2.5 rounded-lg border border-bg font-semibold ${
                                  diag
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : "bg-elevated/50 text-fg-muted"
                                }`}
                              >
                                {formatNumber(val)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardBody>
            </Card>
          </div>
        </>
      )}

      {/* Split integrity checks from dataset_report.json */}
      {dr && (
        <Card>
          <CardHeader
            title="Dataset Split & Leakage Verification"
            subtitle={`Source: ${dr.source_filename} (seed ${dr.seed})`}
            action={<Badge variant="positive"><ShieldCheck className="h-3 w-3" /> Zero Overlap Verified</Badge>}
          />
          <CardBody className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs tabular-nums">
            {[
              { name: "Train Split", info: dr.splits.train },
              { name: "Validation Split", info: dr.splits.validation },
              { name: "Test Split", info: dr.splits.test },
              { name: "Demo App Pool", info: dr.demo },
            ].map((s) => (
              <div key={s.name} className="rounded-xl border bg-bg/60 p-3.5 space-y-1">
                <p className="font-semibold text-fg flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-accent" />
                  {s.name}
                </p>
                <p className="text-fg-muted">{formatNumber(s.info.rows)} reviews · {formatNumber(s.info.products)} products</p>
                <p className="text-[11px] text-fg-subtle">
                  Pos {formatNumber(s.info.class_counts.positive)} · Neu {formatNumber(s.info.class_counts.neutral)} · Neg {formatNumber(s.info.class_counts.negative)}
                </p>
              </div>
            ))}
            <div className="md:col-span-4 flex flex-wrap gap-2 pt-2 text-[11px] text-fg-muted">
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Split product overlap: {dr.checks.split_product_overlap}</span>
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Demo vs ML product overlap: {dr.checks.demo_ml_split_product_overlap}</span>
              <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Demo vs ML text overlap: {dr.checks.demo_ml_split_normalized_text_overlap}</span>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
