"""
MIJASS Engine - FastAPI REST API
WCO Hackathon 2026: The "Brain" of Customs
==========================================

REST API for the MIJASS Intelligence Engine.
Provides endpoints for:
- Processing orders through all 4 logic gates
- Individual engine queries
- Real-time item screening
- Dashboard statistics
"""

import json
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, Field

from eagle_eye_engine import (
    EagleEyeEngine,
    ClassificationEngine,
    ProtectionEngine,
    INR_TO_AED_RATE,
    DE_MINIMIS_THRESHOLD
)

# ============================================================================
# PYDANTIC MODELS
# ============================================================================

class ItemClassifyRequest(BaseModel):
    """Request model for single item classification."""
    product_title: str = Field(..., description="Product title")
    description: str = Field("", description="Product description")
    
class ItemClassifyResponse(BaseModel):
    """Response model for classification."""
    hs_code: str
    confidence: float
    chapter: int

class ItemScreenRequest(BaseModel):
    """Request model for risk screening."""
    product_title: str
    description: str = ""
    product_category: str = ""
    value_aed: float = 0

class ItemScreenResponse(BaseModel):
    """Response model for risk screening."""
    is_flagged: bool
    matched_keywords: List[str]
    risk_category: str

class DutyCalculateRequest(BaseModel):
    """Request for duty calculation."""
    item_value_inr: float
    hs_chapter: int
    daily_total_aed: float = 0  # If part of multi-shipment

class DutyCalculateResponse(BaseModel):
    """Response for duty calculation."""
    item_value_aed: float
    duty_rate: float
    is_exempt: bool
    duty_aed: float

class SplitShipmentCheckRequest(BaseModel):
    """Request to check split shipment risk."""
    importer_name: str
    date: str  # YYYY-MM-DD
    new_item_value_inr: float

class SplitShipmentCheckResponse(BaseModel):
    """Response for split shipment check."""
    is_risk: bool
    existing_orders_count: int
    existing_total_aed: float
    new_total_aed: float
    threshold_aed: float

class ProcessingStatus(BaseModel):
    """Processing status model."""
    status: str
    total_orders: int
    processed_time: Optional[str]
    message: str

class OrderSummary(BaseModel):
    """Order summary model."""
    order_id: str
    importer_name: str
    product_title: str
    item_value_aed: float
    predicted_hs_code: str
    duty_aed: float
    is_split_shipment_risk: bool
    is_prohibited: bool
    risk_keywords: List[str]

# ============================================================================
# FASTAPI APPLICATION
# ============================================================================

app = FastAPI(
    title="🦅 MIJASS Intelligence Engine",
    description="""
    ## WCO Hackathon 2026 - The "Brain" of Customs
    
    This API provides intelligent customs processing through 4 Logic Gates:
    
    - **Level 1 - Identity Engine**: Split shipment detection
    - **Level 2 - Classification Engine**: HS Code prediction using NLP
    - **Level 3 - Valuation Engine**: Duty calculation
    - **Level 4 - Protection Engine**: Risk screening
    
    ### Key Features:
    - Process entire datasets or individual items
    - Real-time classification and screening
    - Comprehensive analytics and reporting
    """,
    version="1.0.0",
    contact={
        "name": "WCO Hackathon 2026 Team",
        "url": "https://wcoomd.org"
    }
)

# CORS middleware for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global engine instance
engine: Optional[EagleEyeEngine] = None
processing_status = {
    "status": "not_started",
    "total_orders": 0,
    "processed_time": None,
    "message": "Engine not initialized"
}

# ============================================================================
# STARTUP & LIFECYCLE
# ============================================================================

@app.on_event("startup")
async def startup_event():
    """Initialize the engine on startup."""
    global engine, processing_status
    
    try:
        # Determine paths based on environment
        base_dir = Path(__file__).parent
        data_dir = base_dir / "data"
        documents_dir = base_dir / "documents"
        
        engine = EagleEyeEngine(str(data_dir), str(documents_dir))
        engine.initialize()
        
        processing_status["status"] = "initialized"
        processing_status["message"] = "Engine initialized, ready to process"
        
        # Auto-process if data exists
        if (data_dir / "ecommerce_orders.csv").exists() or (data_dir / "ecommerce_orders.zip").exists():
            print("📊 Auto-processing orders...")
            engine.process_orders()
            processing_status["status"] = "completed"
            processing_status["total_orders"] = len(engine.df)
            processing_status["processed_time"] = datetime.now().isoformat()
            processing_status["message"] = f"Processed {len(engine.df)} orders successfully"
            
    except Exception as e:
        processing_status["status"] = "error"
        processing_status["message"] = f"Initialization failed: {str(e)}"
        print(f"❌ Startup error: {e}")

# ============================================================================
# ROOT & STATUS ENDPOINTS
# ============================================================================

@app.get("/", tags=["Status"])
async def root():
    """API root - returns welcome message and status."""
    return {
        "name": "🦅 MIJASS Intelligence Engine",
        "version": "1.0.0",
        "status": processing_status["status"],
        "hackathon": "WCO Hackathon 2026 - Abu Dhabi",
        "endpoints": {
            "docs": "/docs",
            "status": "/status",
            "summary": "/summary",
            "process": "/process"
        }
    }

@app.get("/status", response_model=ProcessingStatus, tags=["Status"])
async def get_status():
    """Get current processing status."""
    return processing_status

@app.get("/health", tags=["Status"])
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy" if engine is not None else "unhealthy",
        "engine_initialized": engine is not None and engine.is_initialized,
        "data_loaded": engine is not None and engine.df is not None
    }

# ============================================================================
# PROCESSING ENDPOINTS
# ============================================================================

@app.post("/process", tags=["Processing"])
async def process_orders():
    """Process all orders through the 4 logic gates."""
    global processing_status
    
    if engine is None:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    try:
        processing_status["status"] = "processing"
        processing_status["message"] = "Processing orders..."
        
        engine.process_orders()
        
        processing_status["status"] = "completed"
        processing_status["total_orders"] = len(engine.df)
        processing_status["processed_time"] = datetime.now().isoformat()
        processing_status["message"] = f"Processed {len(engine.df)} orders successfully"
        
        return {
            "status": "success",
            "total_orders": len(engine.df),
            "summary": engine.get_full_summary()
        }
    except Exception as e:
        processing_status["status"] = "error"
        processing_status["message"] = str(e)
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/upload", tags=["Processing"])
async def upload_and_process(file: UploadFile = File(...)):
    """Upload a CSV/ZIP file and process it."""
    global processing_status
    
    if engine is None:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    # Save uploaded file
    upload_dir = Path("data/uploads")
    upload_dir.mkdir(parents=True, exist_ok=True)
    
    file_path = upload_dir / file.filename
    
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)
    
    try:
        processing_status["status"] = "processing"
        engine.process_orders(str(file_path))
        
        processing_status["status"] = "completed"
        processing_status["total_orders"] = len(engine.df)
        processing_status["processed_time"] = datetime.now().isoformat()
        
        return {
            "status": "success",
            "filename": file.filename,
            "total_orders": len(engine.df),
            "summary": engine.get_full_summary()
        }
    except Exception as e:
        processing_status["status"] = "error"
        raise HTTPException(status_code=400, detail=str(e))

# ============================================================================
# SUMMARY & ANALYTICS ENDPOINTS
# ============================================================================

@app.get("/summary", tags=["Analytics"])
async def get_summary():
    """Get full summary of all 4 logic gates."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    return engine.get_full_summary()

@app.get("/summary/level1", tags=["Analytics"])
async def get_level1_summary():
    """Get Level 1 (Split Shipment) summary."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    return {
        "level": 1,
        "name": "Identity Engine",
        "description": "Split Shipment Detection",
        **engine.identity_engine.get_summary(engine.df)
    }

@app.get("/summary/level2", tags=["Analytics"])
async def get_level2_summary():
    """Get Level 2 (HS Code Classification) summary."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    return {
        "level": 2,
        "name": "Classification Engine",
        "description": "HS Code Prediction",
        **engine.classification_engine.get_summary(engine.df)
    }

@app.get("/summary/level3", tags=["Analytics"])
async def get_level3_summary():
    """Get Level 3 (Duty Calculation) summary."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    return {
        "level": 3,
        "name": "Valuation Engine",
        "description": "Duty Calculation",
        **engine.valuation_engine.get_summary(engine.df)
    }

@app.get("/summary/level4", tags=["Analytics"])
async def get_level4_summary():
    """Get Level 4 (Risk Screening) summary."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    return {
        "level": 4,
        "name": "Protection Engine",
        "description": "Risk Screening",
        **engine.protection_engine.get_summary(engine.df)
    }

@app.get("/dashboard", tags=["Analytics"])
async def get_dashboard_stats():
    """Get comprehensive dashboard statistics."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    df = engine.df
    
    # Time-based stats
    daily_orders = df.groupby('date').agg({
        'order_id': 'count',
        'item_value_aed': 'sum',
        'duty_aed': 'sum'
    }).reset_index()
    daily_orders.columns = ['date', 'order_count', 'total_value', 'total_duty']
    
    # Risk breakdown
    risk_orders = df[df['is_prohibited']].groupby('risk_category').size().to_dict()
    
    return {
        "overview": {
            "total_orders": len(df),
            "total_value_aed": round(df['item_value_aed'].sum(), 2),
            "total_duty_aed": round(df['duty_aed'].sum(), 2),
            "split_shipment_flags": int(df['is_split_shipment_risk'].sum()),
            "prohibited_flags": int(df['is_prohibited'].sum())
        },
        "daily_trends": daily_orders.to_dict('records'),
        "risk_breakdown": risk_orders,
        "top_importers": df.groupby('importer_name')['item_value_aed'].sum().sort_values(ascending=False).head(10).to_dict(),
        "top_hs_chapters": df.groupby('hs_chapter')['duty_aed'].sum().sort_values(ascending=False).head(10).to_dict()
    }

# ============================================================================
# DATA QUERY ENDPOINTS
# ============================================================================

@app.get("/orders", tags=["Data"])
async def get_orders(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    importer: Optional[str] = None,
    flagged_only: bool = False,
    prohibited_only: bool = False
):
    """Get paginated list of orders with optional filters."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    df = engine.df.copy()
    
    # Apply filters
    if importer:
        df = df[df['importer_name'].str.contains(importer, case=False, na=False)]
    if flagged_only:
        df = df[df['is_split_shipment_risk']]
    if prohibited_only:
        df = df[df['is_prohibited']]
    
    total = len(df)
    
    # Pagination
    start = (page - 1) * page_size
    end = start + page_size
    
    # Select columns for response
    columns = [
        'order_id', 'timestamp', 'importer_name', 'date',
        'product_title', 'item_value_aed',
        'predicted_hs_code', 'hs_confidence',
        'duty_rate', 'duty_aed', 'is_exempt',
        'is_split_shipment_risk', 'is_prohibited', 'risk_category'
    ]
    
    # Convert to records
    df_page = df.iloc[start:end][columns].copy()
    df_page['timestamp'] = df_page['timestamp'].astype(str)
    df_page['date'] = df_page['date'].astype(str)
    
    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size,
        "orders": df_page.to_dict('records')
    }

@app.get("/orders/{order_id}", tags=["Data"])
async def get_order(order_id: str):
    """Get detailed information for a specific order."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    order = engine.df[engine.df['order_id'] == order_id]
    
    if order.empty:
        raise HTTPException(status_code=404, detail="Order not found")
    
    row = order.iloc[0].to_dict()
    
    # Convert non-serializable types
    row['timestamp'] = str(row['timestamp'])
    row['date'] = str(row['date'])
    row['risk_keywords'] = list(row.get('risk_keywords', []))
    
    return row

@app.get("/orders/flagged/all", tags=["Data"])
async def get_flagged_orders():
    """Get all flagged orders (split shipment or prohibited)."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    flagged = engine.get_flagged_orders()
    
    columns = [
        'order_id', 'importer_name', 'date',
        'product_title', 'item_value_aed',
        'predicted_hs_code', 'duty_aed',
        'is_split_shipment_risk', 'importer_daily_total',
        'is_prohibited', 'risk_category', 'risk_keywords'
    ]
    
    flagged_export = flagged[columns].copy()
    flagged_export['date'] = flagged_export['date'].astype(str)
    flagged_export['risk_keywords'] = flagged_export['risk_keywords'].apply(list)
    
    return {
        "total_flagged": len(flagged),
        "orders": flagged_export.to_dict('records')
    }

# ============================================================================
# REAL-TIME SCREENING ENDPOINTS
# ============================================================================

@app.post("/classify", response_model=ItemClassifyResponse, tags=["Real-time"])
async def classify_item(request: ItemClassifyRequest):
    """Classify a single item and get HS code prediction."""
    if engine is None or not engine.is_initialized:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    text = f"{request.product_title} {request.description}"
    hs_code, confidence, chapter = engine.classification_engine.classify_single(text)
    
    return ItemClassifyResponse(
        hs_code=hs_code,
        confidence=round(confidence, 4),
        chapter=chapter
    )

@app.post("/screen", response_model=ItemScreenResponse, tags=["Real-time"])
async def screen_item(request: ItemScreenRequest):
    """Screen a single item for prohibited/risky goods."""
    if engine is None or not engine.is_initialized:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    text = f"{request.product_title} {request.description} {request.product_category}"
    is_flagged, keywords, category = engine.protection_engine.screen_item(text, request.value_aed)
    
    return ItemScreenResponse(
        is_flagged=is_flagged,
        matched_keywords=keywords,
        risk_category=category
    )

@app.post("/calculate-duty", response_model=DutyCalculateResponse, tags=["Real-time"])
async def calculate_duty(request: DutyCalculateRequest):
    """Calculate duty for a single item."""
    if engine is None or not engine.is_initialized:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    # Convert to AED
    value_aed = request.item_value_inr * INR_TO_AED_RATE
    
    # Get duty rate
    duty_rate = engine.valuation_engine.get_duty_rate(request.hs_chapter)
    
    # Check exemption
    daily_total = request.daily_total_aed + value_aed
    is_exempt = daily_total <= DE_MINIMIS_THRESHOLD
    
    # Calculate duty
    duty_aed = 0.0 if is_exempt else value_aed * (duty_rate / 100)
    
    return DutyCalculateResponse(
        item_value_aed=round(value_aed, 2),
        duty_rate=duty_rate,
        is_exempt=is_exempt,
        duty_aed=round(duty_aed, 2)
    )

@app.post("/check-split-shipment", response_model=SplitShipmentCheckResponse, tags=["Real-time"])
async def check_split_shipment(request: SplitShipmentCheckRequest):
    """Check if a new shipment would trigger split shipment detection."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    # Find existing orders for this importer on this date
    existing = engine.df[
        (engine.df['importer_name'] == request.importer_name) & 
        (engine.df['date'].astype(str) == request.date)
    ]
    
    existing_count = len(existing)
    existing_total = existing['item_value_aed'].sum() if existing_count > 0 else 0
    
    new_value_aed = request.new_item_value_inr * INR_TO_AED_RATE
    new_total = existing_total + new_value_aed
    
    is_risk = (existing_count > 0) and (new_total > DE_MINIMIS_THRESHOLD)
    
    return SplitShipmentCheckResponse(
        is_risk=is_risk,
        existing_orders_count=existing_count,
        existing_total_aed=round(existing_total, 2),
        new_total_aed=round(new_total, 2),
        threshold_aed=DE_MINIMIS_THRESHOLD
    )

@app.post("/process-single", tags=["Real-time"])
async def process_single_order(
    order_id: str,
    importer_name: str,
    product_title: str,
    description: str,
    product_category: str,
    item_price_inr: float,
    number_of_items: int = 1,
    date: Optional[str] = None  # YYYY-MM-DD
):
    """Process a single order through all 4 engines."""
    if engine is None or not engine.is_initialized:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    # Use current date if not provided
    if date is None:
        date = datetime.now().strftime("%Y-%m-%d")
    
    # Calculate values
    item_total_inr = item_price_inr * number_of_items
    item_value_aed = item_total_inr * INR_TO_AED_RATE
    combined_text = f"{product_title} {description}"
    
    # Level 2: Classification
    hs_code, confidence, chapter = engine.classification_engine.classify_single(combined_text)
    
    # Level 4: Risk Screening
    is_prohibited, risk_keywords, risk_category = engine.protection_engine.screen_item(
        f"{combined_text} {product_category}",
        item_value_aed
    )
    
    # Level 3: Duty calculation (need daily total for split shipment check)
    existing_total = 0.0
    existing_count = 0
    
    if engine.df is not None:
        existing = engine.df[
            (engine.df['importer_name'] == importer_name) & 
            (engine.df['date'].astype(str) == date)
        ]
        existing_count = len(existing)
        existing_total = existing['item_value_aed'].sum() if existing_count > 0 else 0
    
    daily_total = existing_total + item_value_aed
    
    # Level 1: Split shipment detection
    is_split_shipment_risk = (existing_count > 0) and (daily_total > DE_MINIMIS_THRESHOLD)
    
    # Level 3: Duty
    duty_rate = engine.valuation_engine.get_duty_rate(chapter)
    is_exempt = daily_total <= DE_MINIMIS_THRESHOLD
    duty_aed = 0.0 if is_exempt else item_value_aed * (duty_rate / 100)
    
    return {
        "order_id": order_id,
        "importer_name": importer_name,
        "date": date,
        "item_value_aed": round(item_value_aed, 2),
        "level_1_identity": {
            "is_split_shipment_risk": is_split_shipment_risk,
            "existing_orders_today": existing_count,
            "daily_total_aed": round(daily_total, 2)
        },
        "level_2_classification": {
            "predicted_hs_code": hs_code,
            "confidence": round(confidence, 4),
            "chapter": chapter
        },
        "level_3_valuation": {
            "duty_rate": duty_rate,
            "is_exempt": is_exempt,
            "duty_aed": round(duty_aed, 2)
        },
        "level_4_protection": {
            "is_prohibited": is_prohibited,
            "risk_keywords": risk_keywords,
            "risk_category": risk_category
        }
    }

# ============================================================================
# EXPORT ENDPOINTS
# ============================================================================

@app.get("/export/csv", tags=["Export"])
async def export_csv():
    """Export processed data to CSV and download."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    output_path = "data/processed_orders.csv"
    engine.export_results(output_path)
    
    return FileResponse(
        output_path,
        media_type="text/csv",
        filename="eagle_eye_processed_orders.csv"
    )

@app.get("/export/flagged-csv", tags=["Export"])
async def export_flagged_csv():
    """Export only flagged orders to CSV."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    flagged = engine.get_flagged_orders()
    output_path = "data/flagged_orders.csv"
    
    columns = [
        'order_id', 'importer_name', 'date',
        'product_title', 'description', 'product_category',
        'item_value_aed', 'predicted_hs_code', 'duty_aed',
        'is_split_shipment_risk', 'importer_daily_total',
        'is_prohibited', 'risk_category'
    ]
    
    flagged_export = flagged[[c for c in columns if c in flagged.columns]].copy()
    flagged_export['date'] = flagged_export['date'].astype(str)
    flagged_export.to_csv(output_path, index=False)
    
    return FileResponse(
        output_path,
        media_type="text/csv",
        filename="eagle_eye_flagged_orders.csv"
    )

@app.get("/export/summary-json", tags=["Export"])
async def export_summary_json():
    """Export full summary as JSON."""
    if engine is None or engine.df is None:
        raise HTTPException(status_code=400, detail="No data processed yet")
    
    summary = engine.get_full_summary()
    
    return JSONResponse(
        content=summary,
        headers={
            "Content-Disposition": "attachment; filename=eagle_eye_summary.json"
        }
    )

# ============================================================================
# TARIFF & REFERENCE DATA ENDPOINTS
# ============================================================================

@app.get("/tariff", tags=["Reference"])
async def get_tariff_rates():
    """Get all tariff rates by chapter."""
    if engine is None:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    return {
        "rates": engine.valuation_engine.duty_rates,
        "de_minimis_threshold_aed": DE_MINIMIS_THRESHOLD,
        "inr_to_aed_rate": INR_TO_AED_RATE
    }

@app.get("/risk-keywords", tags=["Reference"])
async def get_risk_keywords():
    """Get all risk screening keywords."""
    if engine is None:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    return engine.protection_engine.risk_keywords

@app.get("/hs-database", tags=["Reference"])
async def get_hs_database():
    """Get the HS code reference database."""
    if engine is None:
        raise HTTPException(status_code=500, detail="Engine not initialized")
    
    return {
        "total_codes": len(engine.classification_engine.hs_codes),
        "codes": engine.classification_engine.hs_codes
    }

# ============================================================================
# MAIN ENTRY POINT
# ============================================================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
