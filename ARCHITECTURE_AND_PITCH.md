# Mijass Intelligence Engine  
## WCO Hackathon 2026 — Architecture, System Design & Pitch Document

**Event:** WCO Hackathon 2026 — Abu Dhabi, UAE  
**Theme:** Customs Agility in a Complex World  
**Tagline:** The "Brain" of Customs — Real-time E-Commerce Intelligence at the Border

---

## 1. Executive Summary & Pitch

### The Problem
Cross-border e-commerce is exploding. Customs authorities cannot physically inspect every parcel. They need to:
- **Detect fraud** (e.g. split shipments evading de minimis)
- **Classify millions of items** to HS codes for duty
- **Calculate revenue** (duty/tax) accurately and fairly
- **Protect society** by flagging prohibited or high-risk goods

Manual or legacy systems do not scale. Data arrives in real time; decisions must be fast, consistent, and auditable.

### Our Solution: Mijass
**Mijass** is an end-to-end **Customs Intelligence Platform** that operationalizes the **WCO Framework of Standards on Cross-Border E-Commerce**. It runs every order through **4 logic gates** (Identity → Classification → Valuation → Protection) in a single pipeline, with a **modern API** and **real-time dashboard** for officers and analysts.

### One-Liner Pitch
> **"Mijass is the brain of customs: one pipeline, four logic gates, full visibility — from split-shipment detection to HS classification, duty calculation, and risk screening, with a live dashboard and API ready for integration."**

### Why It Matters for the Hackathon
- **Aligns with WCO Framework:** Implements identity, classification, valuation, and protection in one system.
- **Production-ready design:** REST API, Docker deployment, health checks, pagination, export.
- **Scalable:** Handles 200K+ orders; classification uses semantic ML (Sentence Transformers) with fallback to TF-IDF.
- **Operator-friendly:** Dashboard shows overview, alerts, live feed, and per-gate analytics so customs can act on flags and revenue.

---

## 2. Unique Selling Points (USPs)

| USP | Description |
|-----|-------------|
| **Single pipeline, four gates** | One ingestion → Identity → Classification → Valuation → Protection. No silos; every order gets the same treatment. |
| **ML-powered HS classification** | Sentence Transformers (all-MiniLM-L6-v2) for semantic similarity to 125+ HS reference descriptions; confidence scores per item; TF-IDF fallback if ML unavailable. |
| **De minimis–aware valuation** | Correct application of daily importer total vs. threshold (e.g. 1,000 AED); exempt vs. taxable; chapter-based duty from tariff data. |
| **Risk intelligence from documents** | Risk keywords loaded from config/PDF (e.g. Risk intelligence.pdf); categories: dangerous_goods, restricted_items, high_value; regex-based screening with category tagging. |
| **Real-time API + dashboard** | FastAPI backend with OpenAPI docs; Next.js dashboard with overview, live feed, alerts, and per-gate pages; ready for integration with existing customs systems. |
| **Batch + single-item APIs** | Process full dataset (CSV/ZIP upload or auto on startup) or single order/item via `/process-single`, `/classify`, `/screen`, `/calculate-duty`, `/check-split-shipment`. |
| **Export & audit** | Export full processed CSV, flagged-only CSV, and summary JSON for reporting and audit. |
| **Docker-first deployment** | Backend and frontend containerized; one `docker compose up` for local or demo; volumes for data and documents. |

---

## 3. System Architecture — High Level

```
                    ┌─────────────────────────────────────────────────────────┐
                    │                    EAGLE EYE SYSTEM                       │
                    └─────────────────────────────────────────────────────────┘
                                              │
          ┌──────────────────────────────────┼──────────────────────────────────┐
          │                                  │                                  │
          ▼                                  ▼                                  ▼
┌─────────────────────┐          ┌─────────────────────┐          ┌─────────────────────┐
│   DATA SOURCES      │          │   BACKEND (API)     │          │   FRONTEND (UI)     │
│ • CSV / ZIP orders  │ ──────► │ • FastAPI           │ ◄──────► │ • Next.js 16         │
│ • tariff.csv        │          │ • 4 Logic Gates     │   REST   │ • Dashboard          │
│ • Risk PDF/docs     │          │ • Uvicorn :8000     │          │ • Port 3001         │
└─────────────────────┘          └─────────────────────┘          └─────────────────────┘
                                              │
                                              │ Docker network: mijass-network
                                              │ Volumes: data, documents
```

- **Data:** Orders (e.g. `ecommerce_orders.csv` / `.zip`), `tariff.csv`, risk documents (e.g. `Risk intelligence.pdf`).
- **Backend:** Single FastAPI app; on startup loads data, runs the 4 engines, then serves REST API.
- **Frontend:** Next.js app; calls backend for status, summary, dashboard, orders, and exports; shows real-time stats and retries if backend is still processing.

---

## 4. Backend Architecture

### 4.1 Overview
- **Stack:** Python 3.11, FastAPI, Uvicorn, Pandas, NumPy, scikit-learn, Sentence Transformers, PyPDF2.
- **Entry:** `main.py` (FastAPI app) and `mijass_engine.py` (core engines and data loading).
- **Runtime:** One global `EagleEyeEngine` instance; startup loads config, then runs `process_orders()` if order data exists; API uses in-memory processed DataFrame and engines.

### 4.2 Core Modules

| Module / Class | Responsibility |
|----------------|----------------|
| **DataLoader** | Load orders (CSV/ZIP, encodings), tariff (`tariff.csv`), risk keywords (PDF + defaults); preprocess timestamps, dates, INR→AED, `combined_text` for classification. |
| **IdentityEngine** | **Level 1.** Group by importer + date; compute daily total and count; flag `is_split_shipment_risk` when daily total > de minimis (e.g. 1,000 AED) and multiple orders. |
| **ClassificationEngine** | **Level 2.** HS code prediction: 125+ reference HS descriptions; Sentence Transformer embeddings + cosine similarity (or TF-IDF); output `predicted_hs_code`, `hs_confidence`, `hs_chapter`. |
| **ValuationEngine** | **Level 3.** Duty: map `hs_chapter` → duty rate from tariff; apply de minimis (exempt if `importer_daily_total` ≤ threshold); compute `duty_aed`, `is_exempt`. |
| **ProtectionEngine** | **Level 4.** Risk screening: keyword regex from risk config/PDF (dangerous_goods, restricted_items, high_value); set `is_prohibited`, `risk_keywords`, `risk_category`. |
| **EagleEyeEngine** | Orchestrator: holds DataLoader + all 4 engines; `initialize()` loads tariff and risk, initializes engines; `process_orders(path?)` runs load → L1 → L2 → L3 → L4; `get_full_summary()`, `get_flagged_orders()`, export. |

### 4.3 Data Flow (Backend)
1. **Startup:** Load tariff, risk keywords; init Classification (ML model), Valuation (duty rates), Protection (keyword pattern).
2. **Process:** Load orders → preprocess → Identity → Classification → Valuation → Protection → store result in `engine.df`.
3. **Serving:** All read endpoints use `engine.df` and engine `get_summary()` methods; write endpoints (`/process`, `/upload`, `/process-single`) update `engine.df` and status.

### 4.4 API Surface (Summary)

| Category | Endpoints | Purpose |
|----------|-----------|---------|
| **Status** | `GET /`, `/status`, `/health` | Service and processing status, health for Docker/load balancer. |
| **Processing** | `POST /process`, `POST /upload`, `POST /process-single` | Run full pipeline, upload CSV/ZIP and process, process one order. |
| **Analytics** | `GET /summary`, `/summary/level1..4`, `/dashboard` | Full summary, per-gate summary, dashboard aggregates (overview, daily_trends, risk_breakdown, top importers/chapters). |
| **Data** | `GET /orders`, `/orders/{id}`, `/orders/flagged/all` | Paginated orders, single order, all flagged (split or prohibited). |
| **Real-time** | `POST /classify`, `/screen`, `/calculate-duty`, `/check-split-shipment` | Single-item classification, risk screen, duty calc, split-shipment check. |
| **Reference** | `GET /tariff`, `/risk-keywords`, `/hs-database` | Tariff rates, risk keyword lists, HS reference. |
| **Export** | `GET /export/csv`, `/export/flagged-csv`, `/export/summary-json` | Full CSV, flagged CSV, summary JSON. |

### 4.5 Key Constants (Backend)
- **INR_TO_AED_RATE:** 0.044  
- **DE_MINIMIS_THRESHOLD:** 1,000 AED  
- **DEFAULT_DUTY_RATE:** 5% (fallback when chapter not in tariff)  
- **Classification:** 125+ HS codes across textiles, electronics, jewelry, toys, etc.; Sentence Transformer model: `all-MiniLM-L6-v2`.

### 4.6 Deployment (Backend)
- **Dockerfile:** Python 3.11-slim, curl (healthcheck), install deps, run `uvicorn main:app --host 0.0.0.0 --port 8000`.
- **Compose:** Build from `./mijass-backend`; port 8000; volumes for `./mijass-backend/data` and `./mijass-backend/documents`; healthcheck on `/health`; restart unless-stopped.

---

## 5. Frontend Architecture

### 5.1 Overview
- **Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Radix UI, Recharts, pnpm.
- **Role:** Dashboard and operator UI for Mijass: overview, live feed, alerts, and one page per logic gate (Identity, Classification, Valuation, Protection), plus settings and investigation views.

### 5.2 App Structure (Next.js App Router)

| Route | Purpose |
|-------|---------|
| `/` | Main dashboard: KPIs (orders, duty, flags), charts (risk distribution, duty by chapter, daily trends), top importers. |
| `/live-feed` | Paginated table of processed orders (from `/orders`). |
| `/alerts` | Focus on flagged orders (split shipment + prohibited). |
| `/identity` | Level 1 view: split shipment stats, importer groups, de minimis context. |
| `/classification` | Level 2 view: HS classification stats, confidence, chapter distribution, search. |
| `/valuation` | Level 3 view: duty totals, exempt vs taxable, duty by chapter. |
| `/protection` | Level 4 view: risk screening stats, category breakdown, top keywords. |
| `/analytics` | Deeper analytics and metrics. |
| `/investigation` | Drill-down / investigation support. |
| `/settings` | Configuration (e.g. thresholds, preferences). |

### 5.3 Data Flow (Frontend)
- **API base:** `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`); used by all fetch calls.
- **Dashboard context (`lib/dashboard-context.tsx`):** On mount, fetches in parallel: `/dashboard`, `/summary`, `/orders?page=1&page_size=100`, `/orders/flagged/all`. Validates response shape; on "No data processed yet" shows message and retries every 5s. Provides `realData`, `realSummary`, `allOrders`, `flaggedOrders`, `refreshData`, and simulation state to the tree.
- **API client (`lib/api.ts`):** Typed functions for status, process, upload, summary, dashboard, orders, classify, screen, duty, split-shipment check, exports; used by pages and context.

### 5.4 Key Frontend Features
- **Real-time stats:** Header and cards show total orders, duty, prohibited count from `realData` / `realSummary`.
- **Charts:** Recharts for risk distribution, duty by chapter, daily trends (from dashboard API).
- **Tables:** Live feed and alerts use paginated/filtered orders and flagged list.
- **Error handling:** If backend is still starting, user sees “Backend is still processing data…” with auto-retry.
- **Export:** Links to backend export endpoints (CSV, flagged CSV, summary JSON) in a new tab.

### 5.5 Deployment (Frontend)
- **Dockerfile:** Node 20 Alpine, pnpm; copy package files → install → copy app → `pnpm build` → `pnpm start`; port 3000.
- **Compose:** Build from `./mijass-frontend`; map 3001:3000; `NEXT_PUBLIC_API_URL=http://localhost:8000`; depends_on backend; restart unless-stopped.

---

## 6. Technology Stack Summary

| Layer | Technologies |
|-------|--------------|
| **Backend** | Python 3.11, FastAPI, Uvicorn, Pandas, NumPy, scikit-learn, Sentence Transformers, PyPDF2 |
| **Frontend** | Next.js 16, React 19, TypeScript, Tailwind CSS, Radix UI, Recharts, pnpm |
| **Data** | CSV (semicolon-separated), ZIP, PDF (risk keywords) |
| **Deployment** | Docker, Docker Compose; backend :8000, frontend :3001 |
| **API** | REST, JSON; CORS enabled for frontend; OpenAPI at `/docs` |

---

## 7. Key Workflows

### 7.1 Batch Processing (Default)
1. Backend starts → loads tariff and risk keywords → initializes 4 engines.  
2. If `data/ecommerce_orders.csv` or `.zip` exists → runs `process_orders()`.  
3. Orders loaded → Level 1 (Identity) → Level 2 (Classification) → Level 3 (Valuation) → Level 4 (Protection).  
4. Status set to `completed`; `/summary`, `/dashboard`, `/orders` return data.  
5. Frontend fetches dashboard/summary/orders; if backend still processing, shows retry message until data is ready.

### 7.2 Upload & Process
1. User uploads CSV/ZIP via frontend or API `POST /upload`.  
2. Backend saves file under `data/uploads/`, calls `engine.process_orders(path)`.  
3. Status and summary returned; frontend can refresh or redirect to dashboard.

### 7.3 Single-Order / Single-Item (Real-Time)
- **Single order:** `POST /process-single` with order fields → runs through all 4 gates → returns enriched order.  
- **Classify only:** `POST /classify` with product_title, description → HS code + confidence.  
- **Screen only:** `POST /screen` with title, description, value → is_flagged, matched_keywords, risk_category.  
- **Duty only:** `POST /calculate-duty` with value INR, hs_chapter, daily_total_aed → duty_aed, is_exempt.  
- **Split check:** `POST /check-split-shipment` with importer, date, new value INR → is_risk, totals.

### 7.4 Export & Audit
- **Full CSV:** `GET /export/csv` → download processed orders.  
- **Flagged CSV:** `GET /export/flagged-csv` → only split-shipment or prohibited.  
- **Summary JSON:** `GET /export/summary-json` → full summary for reports.

---

## 8. Hackathon Alignment & Keywords

- **WCO Framework:** Identity (who), Classification (what), Valuation (how much), Protection (risk).  
- **Abu Dhabi / UAE:** Currency AED, de minimis 1,000 AED, INR→AED conversion.  
- **E-Commerce:** Order-level data (order_id, importer, product_title, description, category, value).  
- **Split shipments:** Same importer, same day, combined value above threshold.  
- **HS codes:** 6-digit; semantic ML + tariff-based duty.  
- **Risk:** Keyword-based screening from official-style risk document (dangerous goods, restricted, high value).  
- **Real-time:** Single-item APIs for classification, screening, duty, split-shipment check.  
- **Scalable:** 200K+ orders in one run; batch + single-item; Docker for portability.

---

## 9. Quick Reference

### Run Everything
```bash
cd /path/to/hack
docker compose up -d --build
```
- Backend: http://localhost:8000 (API + docs at `/docs`)  
- Frontend: http://localhost:3001  

### Backend Only
```bash
docker compose up -d backend
# Wait ~2–3 min for auto-processing of 200K orders
curl http://localhost:8000/status
curl http://localhost:8000/summary
```

### Trigger Re-Process
- Restart backend: `docker compose restart backend`  
- Or call `POST /process` (uses existing data path) or `POST /upload` with new file.

---

## 10. Latency, Accuracy & Benchmarks

**Full details:** See **[BENCHMARKS.md](./BENCHMARKS.md)** in the repo.

### Latency & throughput (measured)
| Sample | Total time | Throughput |
|--------|------------|------------|
| 1,000 orders | 3.0 s | 333 orders/sec |
| 5,000 orders | 8.4 s | 599 orders/sec |
| 10,000 orders | 14.1 s | 709 orders/sec |
| 200K (production) | ~150–200 s | ~1,000–1,350 orders/sec |

| Metric | Value |
|--------|--------|
| **Bottleneck** | Level 2 (Classification) — ML inference on unique product texts |
| **Level 1 (Identity)** | &lt;0.01 s (10K run) |
| **Level 2 (Classification)** | 13.5 s (10K run); ~96% of total |
| **Level 3 (Valuation)** | &lt;0.03 s |
| **Level 4 (Protection)** | ~0.5 s (10K run) |

### Accuracy & quality
| Level | Metric | Result |
|-------|--------|--------|
| **L1 Identity** | Rule compliance | Deterministic (correct by construction) |
| **L2 Classification** | Average confidence | 0.41 (41.2%); high-confidence (≥50%): 34K orders; no ground-truth HS in dataset for exact accuracy |
| **L3 Valuation** | Rule compliance | 100% (duty and de minimis applied correctly) |
| **L4 Protection** | Flag rate | 20.6% flagged; category breakdown in BENCHMARKS.md |

### Reproducible benchmark
```bash
cd eagle-eye-backend && python benchmark.py --samples 1000 5000 10000
```

---

## 11. Document Info
- **Version:** 1.0  
- **Last updated:** January 2026  
- **Project:** Mijass Intelligence Engine (mijass-backend, mijass-frontend)  
- **For:** WCO Hackathon 2026 — pitch, architecture, and system documentation.
