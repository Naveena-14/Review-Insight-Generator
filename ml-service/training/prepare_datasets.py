#!/usr/bin/env python3
"""Build reproducible Review Insight Generator datasets from the real Amazon JSONL.GZ.
Python 3.10+, standard library only. Run: python prepare_datasets.py INPUT.json.gz OUTPUT_DIR
"""
import argparse
import collections
import csv
import datetime as dt
import gzip
import hashlib
import html
import json
import random
import re
import unicodedata
from pathlib import Path

SEED = 42
CLASSES = ("negative", "neutral", "positive")
LABELS = {name: i for i, name in enumerate(CLASSES)}
FIELDS = ["review_id", "product_id", "review", "summary", "rating", "rating_sentiment",
          "label", "review_date", "helpful_votes", "total_votes"]

def clean(value):
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", html.unescape(value))).strip()

def key(text):
    # Ignore punctuation, case and spacing ONLY for duplicate detection, never model input.
    # Keep tokens (including numbers and negations).
    return " ".join(re.findall(r"\w+", text.casefold(), flags=re.UNICODE))

def digest(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()

def distribution(rows):
    c = collections.Counter(r["rating_sentiment"] for r in rows)
    return {label: c[label] for label in CLASSES}

def write_csv(path, rows, compressed=False):
    opener = gzip.open if compressed else open
    with opener(path, "wt" if compressed else "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)

def sample_stratified(rows, size, proportion_counts, rng):
    total = sum(proportion_counts.values())
    raw = {c: size * proportion_counts[c] / total for c in CLASSES}
    quota = {c: int(raw[c]) for c in CLASSES}
    for c in sorted(CLASSES, key=lambda c: raw[c] - quota[c], reverse=True)[:size-sum(quota.values())]:
        quota[c] += 1
    by = collections.defaultdict(list)
    for r in rows:
        by[r["rating_sentiment"]].append(r)
    picked = []
    for c in CLASSES:
        if len(by[c]) < quota[c]:
            raise ValueError(f"Insufficient {c} in product-disjoint pool")
        picked.extend(rng.sample(by[c], quota[c]))
    rng.shuffle(picked)
    return picked

def source_sha256(source):
    h = hashlib.sha256()
    with open(source, "rb") as f:
        for block in iter(lambda:f.read(1024*1024), b""):
            h.update(block)
    return h.hexdigest()

def main(source, output):
    output.mkdir(parents=True, exist_ok=True)
    rng = random.Random(SEED)
    stats = collections.Counter()
    full = []
    seen = set()
    raw_dist = collections.Counter()
    with gzip.open(source, "rt", encoding="utf-8") as f:
        for line in f:
            stats["source_rows"] += 1
            try:
                src = json.loads(line)
            except json.JSONDecodeError:
                stats["invalid_json"] += 1
                continue
            rating = src.get("overall")
            if rating not in (1, 2, 3, 4, 5):
                stats["invalid_rating"] += 1
                continue
            rating = int(rating)
            sentiment = "negative" if rating <= 2 else "neutral" if rating == 3 else "positive"
            raw_dist[sentiment] += 1
            product = clean(src.get("asin"))
            review = clean(src.get("reviewText"))
            if not product or not review:
                stats["missing_product_or_review"] += 1
                continue
            summary = clean(src.get("summary"))
            reviewer = str(src.get("reviewerID", ""))
            timestamp = src.get("unixReviewTime")
            try:
                date = dt.datetime.fromtimestamp(timestamp, tz=dt.timezone.utc).date().isoformat()
            except (ValueError, OverflowError, OSError, TypeError):
                date = ""
                stats["missing_or_invalid_date_retained"] += 1
            vote = src.get("helpful", [])
            helpful, total = ("", "")
            if isinstance(vote, list) and len(vote) == 2 and all(isinstance(v, int) and v >= 0 for v in vote) and vote[0] <= vote[1]:
                helpful, total = vote
            # Reviewer identity is used only internally to identify duplicate records.
            identity = digest(json.dumps([reviewer, product, timestamp, rating, review, summary], ensure_ascii=False))
            if identity in seen:
                stats["duplicate_records"] += 1
                continue
            seen.add(identity)
            full.append(dict(review_id=identity[:32], product_id=product, review=review, summary=summary,
                             rating=rating, rating_sentiment=sentiment, label=LABELS[sentiment],
                             review_date=date, helpful_votes=helpful, total_votes=total))
    stats["cleaned_rows"] = len(full)
    assert len({r["review_id"] for r in full}) == len(full)
    # ML text-only labels are weak labels derived from stars. Exclude identical normalized
    # text with conflicting star-derived labels; retain one real record per remaining key.
    by_text = {}
    conflict = set()
    for r in full:
        normalized = key(r["review"])
        if not normalized:
            stats["empty_ml_token_key"] += 1
            continue
        if normalized in by_text:
            if by_text[normalized]["label"] != r["label"]:
                conflict.add(normalized)
            stats["duplicate_normalized_text_entries"] += 1
        else:
            by_text[normalized] = r
    stats["conflicting_normalized_text_keys"] = len(conflict)
    eligible = [r for k,r in by_text.items() if k not in conflict]
    stats["ml_eligible_unique_rows"] = len(eligible)
    eligible_counts = distribution(eligible)
    # Product-disjoint splits prevent same-ASIN train/evaluation overlap.
    product_ids = sorted({r["product_id"] for r in full})
    rng.shuffle(product_ids)
    groups = {"train": set(product_ids[:int(.70*len(product_ids))]),
              "validation": set(product_ids[int(.70*len(product_ids)):int(.80*len(product_ids))]),
              "test": set(product_ids[int(.80*len(product_ids)):int(.90*len(product_ids))]),
              "demo": set(product_ids[int(.90*len(product_ids)):])}
    assignment = {product: split for split, ids in groups.items() for product in ids}
    pools = collections.defaultdict(list)
    for r in eligible:
        pools[assignment[r["product_id"]]].append(r)
    # Demo uses complete product groups from a separate demo product pool, not a random
    # 10k-row sample that loses product context. Choose products with at least 15 reviews.
    products = collections.defaultdict(list)
    for r in full:
        if r["product_id"] in groups["demo"]:
            products[r["product_id"]].append(r)
    candidates = [p for p in sorted(products) if len(products[p]) >= 15]
    rng.shuffle(candidates)
    demo = []
    selected = []
    for p in candidates:
        if len(demo) + len(products[p]) <= 10000:
            demo.extend(products[p])
            selected.append(p)
    demo.sort(key=lambda r: (r["product_id"], r["review_date"], r["review_id"]))
    demo_keys = {key(r["review"]) for r in demo}
    for s in ("train", "validation", "test"):
        pools[s] = [r for r in pools[s] if key(r["review"]) not in demo_keys]
    splits = {s: sample_stratified(pools[s], size, eligible_counts, rng)
              for s,size in (("train", 30000), ("validation", 5000), ("test", 5000))}
    train_counts = distribution(splits["train"])
    weights = {c: len(splits["train"])/(len(CLASSES)*train_counts[c]) for c in CLASSES}
    # Integrity checks.
    review_ids = {s: {r["review_id"] for r in v} for s,v in splits.items()}
    texts = {s: {key(r["review"]) for r in v} for s,v in splits.items()}
    used_products = {s: {r["product_id"] for r in v} for s,v in splits.items()}
    for s,v in splits.items():
        assert len(v)==len(review_ids[s])==len(texts[s])
        assert all(r["product_id"] in groups[s] for r in v)
    for a,b in (("train","validation"),("train","test"),("validation","test")):
        assert not (review_ids[a] & review_ids[b])
        assert not (texts[a] & texts[b])
        assert not (used_products[a] & used_products[b])
    assert set(r["review_id"] for r in demo).isdisjoint(set.union(*review_ids.values()))
    assert set(selected).isdisjoint(set.union(*used_products.values()))
    assert demo_keys.isdisjoint(set.union(*texts.values()))
    assert len(demo) == sum(len(products[p]) for p in selected)
    assert 9500 <= len(demo) <= 10000
    write_csv(output/"reviews_cleaned.csv.gz", full, compressed=True)
    for s,v in splits.items():
        write_csv(output/({"train":"training_data.csv","validation":"validation_data.csv","test":"testing_data.csv"}[s]), v)
    with open(output/"demo_reviews.json","w",encoding="utf-8") as f:
        json.dump(demo,f,ensure_ascii=False,separators=(",",":"))
    metadata = {
        "source_filename": source.name, "source_sha256": source_sha256(source),
        "seed": SEED, "cleaning_counts": dict(stats), "original_rating_sentiment_counts": dict(raw_dist),
        "full_cleaned": {"rows":len(full),"products":len(product_ids),"class_counts":distribution(full)},
        "ml_eligible_counts": eligible_counts, "label_map": LABELS,
        "splits": {s:{"rows":len(v),"products":len(used_products[s]),"class_counts":distribution(v)} for s,v in splits.items()},
        "training_class_weights": weights, "training_weights_in_label_order": [weights[c] for c in CLASSES],
        "demo": {"rows":len(demo),"products":len(selected),"class_counts":distribution(demo),
                 "selection":"complete product groups with >=15 valid reviews in separate demo product pool",
                 "ml_split_review_id_overlap":len({r["review_id"] for r in demo}&set.union(*review_ids.values()))},
        "checks":{"split_review_id_overlap":0,"split_normalized_text_overlap":0,"split_product_overlap":0,
                  "demo_ml_split_product_overlap":0,"demo_ml_split_normalized_text_overlap":0,"all_sample_rows_real":True}
    }
    with open(output/"dataset_report.json","w",encoding="utf-8") as f:
        json.dump(metadata,f,indent=2)
    print(json.dumps(metadata,indent=2))

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    main(args.source,args.output)
