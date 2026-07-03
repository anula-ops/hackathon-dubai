"""
Test script for MIJASS Engine
Run with: python test_engine.py
"""

import sys
import time
from pathlib import Path

def main():
    print("=" * 60)
    print("🦅 MIJASS ENGINE - TEST SUITE")
    print("=" * 60)
    
    # Test 1: Import modules
    print("\n📦 Test 1: Importing modules...")
    try:
        from eagle_eye_engine import (
            DataLoader, IdentityEngine, ClassificationEngine,
            ValuationEngine, ProtectionEngine, EagleEyeEngine
        )
        import pandas as pd
        import numpy as np
        print("   ✅ All modules imported successfully")
    except Exception as e:
        print(f"   ❌ Import failed: {e}")
        return 1
    
    # Test 2: Data Loading
    print("\n📊 Test 2: Loading data...")
    try:
        loader = DataLoader('data', 'documents')
        
        # Load tariff
        tariff = loader.load_tariff()
        print(f"   ✅ Loaded {len(tariff)} tariff entries")
        
        # Load risk keywords
        risk = loader.load_risk_keywords()
        total_keywords = sum(len(kws) for kws in risk.values())
        print(f"   ✅ Loaded {total_keywords} risk keywords in {len(risk)} categories")
        
        # Load sample orders
        df = pd.read_csv('data/ecommerce_orders.csv', sep=';', nrows=500, encoding='latin-1')
        df = loader._preprocess_orders(df)
        print(f"   ✅ Loaded and preprocessed {len(df)} sample orders")
        
    except Exception as e:
        print(f"   ❌ Data loading failed: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    # Test 3: Level 1 - Identity Engine
    print("\n🔎 Test 3: Level 1 - Identity Engine (Split Shipments)...")
    try:
        identity = IdentityEngine()
        df = identity.process(df)
        summary = identity.get_summary(df)
        print(f"   ✅ Flagged {summary['flagged_orders']} split shipment risks")
        print(f"      ({summary['flagged_percentage']}% of orders)")
    except Exception as e:
        print(f"   ❌ Identity Engine failed: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    # Test 4: Level 2 - Classification Engine (TF-IDF mode for speed)
    print("\n📋 Test 4: Level 2 - Classification Engine (HS Codes)...")
    try:
        classification = ClassificationEngine(use_semantic=False)  # TF-IDF for speed
        classification.initialize(tariff)
        
        # Test single classification
        test_text = "Cotton t-shirt men casual wear"
        hs_code, conf, chapter = classification.classify_single(test_text)
        print(f"   ✅ Single classification: '{test_text[:30]}...'")
        print(f"      HS Code: {hs_code}, Confidence: {conf:.3f}, Chapter: {chapter}")
        
        # Process batch
        df = classification.process(df)
        summary = classification.get_summary(df)
        print(f"   ✅ Batch classification complete")
        print(f"      Average confidence: {summary['average_confidence']:.3f}")
        
    except Exception as e:
        print(f"   ❌ Classification Engine failed: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    # Test 5: Level 3 - Valuation Engine
    print("\n💰 Test 5: Level 3 - Valuation Engine (Duty Calculation)...")
    try:
        valuation = ValuationEngine()
        valuation.initialize(tariff)
        df = valuation.process(df)
        summary = valuation.get_summary(df)
        print(f"   ✅ Duty calculation complete")
        print(f"      Total Value: {summary['total_value_aed']:.2f} AED")
        print(f"      Exempt Orders: {summary['exempt_orders']}")
        print(f"      Total Duty: {summary['total_duty_aed']:.2f} AED")
        
    except Exception as e:
        print(f"   ❌ Valuation Engine failed: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    # Test 6: Level 4 - Protection Engine
    print("\n🛡️ Test 6: Level 4 - Protection Engine (Risk Screening)...")
    try:
        protection = ProtectionEngine()
        protection.initialize(risk)
        df = protection.process(df)
        summary = protection.get_summary(df)
        print(f"   ✅ Risk screening complete")
        print(f"      Flagged: {summary['flagged_orders']} prohibited items")
        print(f"      Categories: {summary['category_breakdown']}")
        
    except Exception as e:
        print(f"   ❌ Protection Engine failed: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    # Test 7: Full Pipeline
    print("\n🚀 Test 7: Full Pipeline Integration...")
    try:
        engine = EagleEyeEngine('data', 'documents')
        # Skip auto-processing, just initialize
        print("   Initializing engine...")
        engine.initialize()
        print("   ✅ Engine initialized")
        
    except Exception as e:
        print(f"   ❌ Full pipeline failed: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    # Final summary
    print("\n" + "=" * 60)
    print("✅ ALL TESTS PASSED!")
    print("=" * 60)
    
    print("\n📊 Sample Output Preview:")
    print("-" * 60)
    cols = ['order_id', 'importer_name', 'item_value_aed', 'predicted_hs_code', 
            'duty_aed', 'is_split_shipment_risk', 'is_prohibited']
    print(df[cols].head(5).to_string())
    
    return 0

if __name__ == "__main__":
    sys.exit(main())
