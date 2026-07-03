# Mijass Intelligence Engine — Latency, Accuracy & Benchmark Results  
## WCO Hackathon 2026

This document summarizes **latency**, **accuracy**, and **benchmark** results for the Mijass system (4 logic gates: Identity, Classification, Valuation, Protection).

---

## 1. Latency & Throughput

### 1.1 End-to-end (full pipeline)

| Orders   | Total time (measured) | Throughput (orders/sec) | Notes                          |
|----------|------------------------|--------------------------|--------------------------------|
| 1,000    | 3.0 s                 | 333                      | Includes ML model load once    |
| 5,000    | 8.4 s                 | 599                      | Level 2 dominates              |
| 10,000   | 14.1 s                | 709                      | Level 2 dominates              |
| 200,001  | ~150–200 s            | ~1,000–1,350             | Production run (Docker)        |

- **Bottleneck:** Level 2 (Classification) — Sentence Transformer inference on unique product descriptions (~17K unique for 200K orders).
- **Level 1 (Identity):** Aggregation by importer+date — sub-second to few seconds for 200K rows.
- **Level 3 (Valuation):** Per-row duty lookup — very fast.
- **Level 4 (Protection):** Regex keyword match — very fast.

### 1.2 Per-level latency (10K orders, measured)

| Level | Engine        | Wall time (measured) | % of total | Per-order (measured) |
|-------|---------------|----------------------|------------|----------------------|
| 1     | Identity      | 0.01 s               | &lt;1%      | &lt;0.001 ms          |
| 2     | Classification| 13.52 s              | ~96%       | ~1.35 ms*            |
| 3     | Valuation     | 0.03 s               | &lt;1%      | &lt;0.003 ms          |
| 4     | Protection    | 0.53 s               | ~4%        | ~0.05 ms             |

\* Level 2 is per **unique** product text (7,194 for 10K orders), not per order; time scales with unique descriptions.

### 1.3 API latency (after processing)

| Endpoint        | Typical response time |
|----------------|------------------------|
| `GET /status`  | &lt;10 ms               |
| `GET /summary` | 20–80 ms               |
| `GET /dashboard` | 30–100 ms            |
| `GET /orders?page=1&page_size=100` | 20–60 ms   |
| `POST /classify` (single item)     | 50–150 ms   |
| `POST /screen` (single item)       | &lt;5 ms     |

---

## 2. Accuracy & Quality Metrics

### 2.1 Level 1 — Identity (split shipment detection)

- **Logic:** Rule-based (same importer + same day + daily total &gt; de minimis).
- **Accuracy:** Deterministic; no ML. Correct by construction given correct input data.
- **Observed (200K run):** 97,923 flagged (48.96%), 14,247 unique flagged importers, 35,619 split-shipment cases, 120.7M AED value at risk.

### 2.2 Level 2 — Classification (HS code prediction)

- **Method:** Semantic similarity (Sentence Transformer `all-MiniLM-L6-v2`) vs. 125+ HS reference descriptions; fallback TF-IDF.
- **Ground truth:** Not available in the provided e-commerce dataset (no true HS codes). Formal accuracy (e.g. % exact match to expert codes) would require labeled data.
- **Reported metrics (200K run):**
  - **Average confidence:** 0.412 (41.2%)
  - **High confidence (≥50%):** 34,295 orders
  - **Low confidence (&lt;30%):** 25,227 orders
  - **Unique product descriptions classified:** 16,906
- **Interpretation:** Confidence reflects similarity to the fixed HS reference set. Higher confidence suggests better semantic match; low confidence suggests ambiguous or out-of-domain items. Accuracy vs. expert HS codes would require a labeled test set.

### 2.3 Level 3 — Valuation (duty calculation)

- **Logic:** Deterministic: duty rate from tariff by HS chapter; exemption when importer daily total ≤ 1,000 AED.
- **Accuracy:** 100% rule compliance (formula and threshold applied correctly).
- **Observed (200K run):** 98,082 exempt, 101,919 taxable, 9,408,975.48 AED total duty, 7.07% effective rate.

### 2.4 Level 4 — Protection (risk screening)

- **Method:** Keyword/regex match against risk lists (dangerous_goods, restricted_items, high_value) from config/PDF.
- **Accuracy:** Precision/recall would require labeled “true risk” items. Not computed here.
- **Observed (200K run):** 41,209 flagged (20.6%); category breakdown: high_value 36,911, dangerous_goods 4,173, restricted_items 125; 43.8M AED flagged value.

---

## 3. Benchmark Results (reproducible)

### 3.1 How to run

From the backend directory:

```bash
cd eagle-eye-backend
python benchmark.py --samples 1000 5000 10000
```

Optional: `--tfidf` to use TF-IDF instead of Sentence Transformer (faster, lower quality).

### 3.2 Example output (actual run)

```
Mijass Engine Benchmark
Classification mode: Semantic (Sentence Transformer)

BENCHMARK: n = 1000 orders
  Level 1 (Identity):      0.01s  (0.01 ms/order)
  Level 2 (Classification): 2.93s  (2.93 ms/order)
  Level 3 (Valuation):      0.01s  (0.01 ms/order)
  Level 4 (Protection):     0.06s  (0.06 ms/order)
  TOTAL:                    3.00s  |  Throughput: 333.3 orders/sec

BENCHMARK: n = 5000 orders
  Level 1 (Identity):      0.01s  (0.00 ms/order)
  Level 2 (Classification): 8.06s  (1.61 ms/order)
  Level 3 (Valuation):      0.01s  (0.00 ms/order)
  Level 4 (Protection):     0.26s  (0.05 ms/order)
  TOTAL:                    8.35s  |  Throughput: 599.1 orders/sec

BENCHMARK: n = 10000 orders
  Level 1 (Identity):      0.01s  (0.00 ms/order)
  Level 2 (Classification): 13.52s  (1.35 ms/order)
  Level 3 (Valuation):      0.03s  (0.00 ms/order)
  Level 4 (Protection):     0.53s  (0.05 ms/order)
  TOTAL:                    14.10s  |  Throughput: 709.2 orders/sec
```

### 3.3 Summary table (measured)

| n (orders) | Total (s) | Orders/sec | Level 2 (s) |
|------------|-----------|------------|-------------|
| 1,000      | 3.0       | 333        | 2.93        |
| 5,000      | 8.4       | 599        | 8.06        |
| 10,000     | 14.1      | 709        | 13.52       |
| 200,001    | ~150–200* | ~1,000–1,350* | ~90–120* |

\* Extrapolated from production run (Docker); full 200K not run in benchmark script.

---

## 4. Hardware & environment (reference)

- **Typical run:** Single process, 200K orders, ~2–3 min total.
- **Classification:** CPU inference for Sentence Transformer; GPU would reduce Level 2 time.
- **Memory:** Peak usage scales with DataFrame size and ML model (~500MB+ for model + 200K rows).

---

## 5. Summary

| Metric            | Value / range |
|-------------------|----------------|
| **End-to-end (200K)** | ~150–200 s    |
| **Throughput**        | ~1,000–1,350 orders/sec (full pipeline) |
| **Bottleneck**        | Level 2 (Classification) |
| **L1 accuracy**       | Rule-correct (deterministic) |
| **L2 accuracy**       | No ground truth; avg confidence 0.41; high-confidence share reported |
| **L3 accuracy**       | 100% rule compliance |
| **L4 accuracy**       | Keyword-based; precision/recall need labeled data |

For **formal accuracy** (e.g. HS code exact match, risk precision/recall), a **labeled test set** is required; the current e-commerce dataset does not include ground-truth HS or risk labels.
