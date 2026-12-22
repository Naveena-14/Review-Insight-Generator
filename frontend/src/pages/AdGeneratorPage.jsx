import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Megaphone,
  Copy,
  Check,
  Bookmark,
  Trash2,
  Sparkles,
  Info,
} from "lucide-react";
import { api, PUBLIC_DEMO } from "../services/api";
import { useToast } from "../context/ToastContext";
import { Card, CardHeader, CardBody } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { ErrorBanner } from "../components/ui/ErrorBanner";
import { EmptyState } from "../components/ui/EmptyState";
import {
  FORMAT_OPTIONS,
  TONE_OPTIONS,
  capitalize,
  formatDate,
  formatNumber,
} from "../utils/format";

export function AdGeneratorPage() {
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [productOptions, setProductOptions] = useState([]);
  const [productId, setProductId] = useState(searchParams.get("productId") || "");
  const [evidence, setEvidence] = useState(null);
  const [selectedAspects, setSelectedAspects] = useState([]);
  const [tone, setTone] = useState("professional");
  const [outputFormat, setOutputFormat] = useState("social_caption");

  const [draft, setDraft] = useState(null);
  const [editedText, setEditedText] = useState("");
  const [savedAds, setSavedAds] = useState([]);

  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api
      .getProductOptions()
      .then((res) => {
        const list = res.data || [];
        setProductOptions(list);
        if (!productId && list.length > 0) {
          setProductId(list[0].productId);
        }
      })
      .catch((err) => setError(err));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const loadSavedAds = useCallback(async () => {
    try {
      const res = await api.getAds();
      setSavedAds(res.data || []);
    } catch {
      // handled when main actions fail
    }
  }, []);

  useEffect(() => {
    loadSavedAds();
  }, [loadSavedAds]);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    setLoadingEvidence(true);
    setError(null);
    api
      .getAdEvidence(productId)
      .then((res) => {
        if (!active) return;
        setEvidence(res.data);
        setSelectedAspects((res.data.positiveAspects || []).slice(0, 3).map((a) => a.aspect));
      })
      .catch((err) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoadingEvidence(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  const toggleAspect = (aspect) => {
    setSelectedAspects((prev) =>
      prev.includes(aspect) ? prev.filter((a) => a !== aspect) : [...prev, aspect]
    );
  };

  const handleGenerate = async () => {
    if (!productId) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateAd({
        productId,
        tone,
        outputFormat,
        selectedAspects,
      });
      setDraft(res.data);
      setEditedText(res.data.fullText);
      toast.success("Grounded advertisement draft created.");
    } catch (err) {
      toast.error(err.message, "Generation Error");
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!draft || !editedText.trim()) return;
    setSaving(true);
    try {
      await api.saveAd({
        productId: draft.productId,
        tone: draft.tone,
        outputFormat: draft.outputFormat,
        headline: draft.headline,
        body: draft.body,
        callToAction: draft.callToAction,
        fullText: editedText.trim(),
        groundedAspects: draft.groundedAspects,
        evidenceSnapshot: draft.evidenceSnapshot,
        generationMode: draft.generationMode,
        providerLabel: draft.providerLabel,
        isEdited: editedText.trim() !== draft.fullText.trim(),
      });
      toast.success("Advertisement saved to MongoDB Atlas.");
      loadSavedAds();
    } catch (err) {
      toast.error(err.message, "Save Failed");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (text, key = "draft") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      toast.success("Copied to clipboard.");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error("Clipboard permission denied.");
    }
  };

  const handleDeleteAd = async (id) => {
    if (!window.confirm("Delete this saved advertisement?")) return;
    try {
      await api.deleteAd(id);
      setSavedAds((prev) => prev.filter((a) => a._id !== id));
      toast.success("Saved advertisement deleted.");
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {error && <ErrorBanner title="Ad Generator Notice" message={error.message} />}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Configuration Panel */}
        <div className="xl:col-span-2 space-y-5">
          <Card>
            <CardHeader
              title="1. Select Product & Evidence"
              subtitle="Only verified positive customer feedback is used"
            />
            <CardBody className="space-y-4">
              <div>
                <label htmlFor="ad-product" className="block text-xs font-medium text-fg mb-1">
                  Product ASIN
                </label>
                <select
                  id="ad-product"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full h-9 rounded-xl border bg-bg px-3 text-xs font-mono text-fg focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  {productOptions.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.productId} ({p.reviewCount} reviews · {p.averageRating.toFixed(1)}★)
                    </option>
                  ))}
                </select>
              </div>

              {loadingEvidence && <Skeleton className="h-32 rounded-xl" />}

              {!loadingEvidence && evidence && (
                <div className="space-y-3">
                  <div className="rounded-xl border bg-bg/60 p-3 flex items-center justify-between text-xs tabular-nums">
                    <span className="text-fg-muted">
                      <strong className="text-fg">{formatNumber(evidence.reviewCount)}</strong> reviews
                    </span>
                    <span className="text-fg-muted">
                      <strong className="text-fg">{evidence.averageRating.toFixed(2)}★</strong> avg
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      {evidence.positivePercentage}% positive
                    </span>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-fg mb-2">
                      Evidence-backed positive aspects (select to emphasize)
                    </p>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                      {(evidence.positiveAspects || []).map((a) => {
                        const checked = selectedAspects.includes(a.aspect);
                        return (
                          <label
                            key={a.aspect}
                            className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                              checked ? "border-accent bg-accent-soft/50" : "bg-bg/50 hover:bg-elevated/40"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAspect(a.aspect)}
                              className="mt-0.5 rounded border-border accent-indigo-600"
                            />
                            <div className="min-w-0 flex-1 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-fg">{capitalize(a.aspect)}</span>
                                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {a.positive} pos / {a.mentions}
                                </span>
                              </div>
                              {a.positiveExcerpts?.[0]?.excerpt && (
                                <p className="text-[11px] text-fg-subtle line-clamp-1 mt-0.5 italic">
                                  "{a.positiveExcerpts[0].excerpt}"
                                </p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="2. Tone & Output Format" />
            <CardBody className="space-y-4">
              <div>
                <p className="text-xs font-medium text-fg mb-2">Tone</p>
                <div className="grid grid-cols-2 gap-2">
                  {TONE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTone(opt.value)}
                      className={`text-left rounded-xl border p-2.5 transition-colors ${
                        tone === opt.value
                          ? "border-accent bg-accent-soft text-accent"
                          : "bg-bg/50 text-fg hover:border-accent/40"
                      }`}
                    >
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className="text-[10px] text-fg-subtle mt-0.5">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-fg mb-2">Output Format</p>
                <div className="space-y-2">
                  {FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setOutputFormat(opt.value)}
                      className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors ${
                        outputFormat === opt.value
                          ? "border-accent bg-accent-soft text-accent"
                          : "bg-bg/50 text-fg hover:border-accent/40"
                      }`}
                    >
                      <p className="text-xs font-semibold">{opt.label}</p>
                      <p className="text-[11px] text-fg-subtle">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <Button
                className="w-full"
                size="lg"
                disabled={!productId || generating || loadingEvidence}
                onClick={handleGenerate}
              >
                <Sparkles className="h-4 w-4" />
                {generating ? "Generating…" : "Generate Grounded Copy"}
              </Button>
            </CardBody>
          </Card>
        </div>

        {/* Output Editor & Saved Ads */}
        <div className="xl:col-span-3 space-y-5">
          <Card>
            <CardHeader
              title="Generated Advertisement Editor"
              subtitle="Edit, copy, and save grounded copy before publishing"
              action={
                draft && (
                  <Badge variant={draft.generationMode === "llm_generated" ? "positive" : "accent"}>
                    {draft.generationMode === "llm_generated" ? "LLM Generated" : "Template Fallback"}
                  </Badge>
                )
              }
            />
            <CardBody className="space-y-4">
              {!draft ? (
                <EmptyState
                  icon={Megaphone}
                  title="Ready to draft marketing copy"
                  description="Select a product ASIN, choose positive customer-backed aspects, pick a tone and format, then click Generate Grounded Copy."
                />
              ) : (
                <>
                  <div className="rounded-xl border bg-elevated/40 px-3.5 py-2.5 text-[11px] text-fg-muted flex items-start gap-2">
                    <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-fg">{draft.providerLabel}.</strong> {draft.disclaimer}
                    </div>
                  </div>

                  <textarea
                    rows={11}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="w-full rounded-xl border bg-bg p-4 text-sm text-fg leading-relaxed focus:outline-none focus:ring-2 focus:ring-accent"
                    aria-label="Editable advertisement text"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-fg-subtle">Grounded aspects:</span>
                      {(draft.groundedAspects || []).map((a) => (
                        <Badge key={a} variant="positive">{capitalize(a)}</Badge>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(editedText, "draft")}
                      >
                        {copiedId === "draft" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === "draft" ? "Copied" : "Copy Text"}
                      </Button>
                      <Button size="sm" onClick={handleSave} disabled={PUBLIC_DEMO || saving}>
                        <Bookmark className="h-3.5 w-3.5" />
                        {saving ? "Saving…" : "Save Ad"}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Saved Advertisements"
              subtitle={`${savedAds.length} saved drafts stored in MongoDB Atlas`}
            />
            <CardBody className="space-y-3">
              {savedAds.length === 0 ? (
                <p className="text-xs text-fg-subtle py-4 text-center">
                  No saved advertisements yet. Generate and save a draft above.
                </p>
              ) : (
                savedAds.map((ad) => (
                  <div key={ad._id} className="rounded-xl border bg-bg/60 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-accent">{ad.productId}</span>
                        <Badge>{capitalize(ad.tone)}</Badge>
                        <Badge>{ad.outputFormat.replace("_", " ")}</Badge>
                        <Badge variant={ad.generationMode === "llm_generated" ? "positive" : "default"}>
                          {ad.generationMode === "llm_generated" ? "LLM" : "Template"}
                        </Badge>
                        {ad.isEdited && <Badge variant="accent">Edited</Badge>}
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-fg-subtle mr-2">{formatDate(ad.createdAt)}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleCopy(ad.fullText, ad._id)}
                          title="Copy saved ad"
                        >
                          {copiedId === ad._id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-rose-500 hover:bg-rose-500/10"
                          disabled={PUBLIC_DEMO} onClick={() => handleDeleteAd(ad._id)}
                          title="Delete saved ad"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-xs text-fg-muted whitespace-pre-wrap leading-relaxed">{ad.fullText}</p>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
