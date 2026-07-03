"""
Mijass Engine - Latency & Throughput Benchmark
WCO Hackathon 2026
Run with: python benchmark.py [--samples 1000 5000 10000] [--semantic]
"""

import argparse
import sys
import time
from pathlib import Path

def run_benchmark(sample_sizes=None, use_semantic=True):
    if sample_sizes is None:
        sample_sizes = [1000, 5000, 10000, 50000]
    
    from eagle_eye_engine import (
        DataLoader, IdentityEngine, ClassificationEngine,
        ValuationEngine, ProtectionEngine, EagleEyeEngine
    )
    
    base_dir = Path(__file__).parent
    data_dir = base_dir / "data"
    documents_dir = base_dir / "documents"
    
    if not (data_dir / "ecommerce_orders.csv").exists() and not (data_dir / "ecommerce_orders.zip").exists():
        print("No ecommerce_orders.csv or .zip in data/ - skipping benchmark")
        return {}
    
    results = []
    
    for n in sample_sizes:
        print(f"\n{'='*60}")
        print(f"BENCHMARK: n = {n} orders")
        print('='*60)
        
        engine = EagleEyeEngine(str(data_dir), str(documents_dir))
        engine.initialize()
        
        # Load limited orders
        import pandas as pd
        csv_path = data_dir / "ecommerce_orders.csv"
        df_raw = pd.read_csv(csv_path, sep=';', nrows=n, encoding='latin-1', low_memory=False)
        df = engine.data_loader._preprocess_orders(df_raw)
        
        timings = {}
        
        # Level 1
        t0 = time.perf_counter()
        df = engine.identity_engine.process(df)
        timings['level1_identity_s'] = time.perf_counter() - t0
        timings['level1_per_order_ms'] = timings['level1_identity_s'] * 1000 / len(df)
        
        # Level 2 (classification - bottleneck)
        engine.classification_engine.use_semantic = use_semantic
        t0 = time.perf_counter()
        df = engine.classification_engine.process(df)
        timings['level2_classification_s'] = time.perf_counter() - t0
        timings['level2_per_order_ms'] = timings['level2_classification_s'] * 1000 / len(df)
        
        # Level 3
        t0 = time.perf_counter()
        df = engine.valuation_engine.process(df)
        timings['level3_valuation_s'] = time.perf_counter() - t0
        timings['level3_per_order_ms'] = timings['level3_valuation_s'] * 1000 / len(df)
        
        # Level 4
        t0 = time.perf_counter()
        df = engine.protection_engine.process(df)
        timings['level4_protection_s'] = time.perf_counter() - t0
        timings['level4_per_order_ms'] = timings['level4_protection_s'] * 1000 / len(df)
        
        total_s = timings['level1_identity_s'] + timings['level2_classification_s'] + timings['level3_valuation_s'] + timings['level4_protection_s']
        timings['total_s'] = total_s
        timings['orders_per_sec'] = len(df) / total_s if total_s > 0 else 0
        timings['n_orders'] = len(df)
        
        results.append({'n': len(df), 'timings': timings})
        
        print(f"  Level 1 (Identity):     {timings['level1_identity_s']:.2f}s  ({timings['level1_per_order_ms']:.2f} ms/order)")
        print(f"  Level 2 (Classification): {timings['level2_classification_s']:.2f}s  ({timings['level2_per_order_ms']:.2f} ms/order)")
        print(f"  Level 3 (Valuation):    {timings['level3_valuation_s']:.2f}s  ({timings['level3_per_order_ms']:.2f} ms/order)")
        print(f"  Level 4 (Protection):   {timings['level4_protection_s']:.2f}s  ({timings['level4_per_order_ms']:.2f} ms/order)")
        print(f"  TOTAL:                  {total_s:.2f}s  |  Throughput: {timings['orders_per_sec']:.1f} orders/sec")
    
    return results


def main():
    parser = argparse.ArgumentParser(description='Mijass Engine Benchmark')
    parser.add_argument('--samples', type=int, nargs='+', default=[1000, 5000, 10000],
                        help='Sample sizes (number of orders)')
    parser.add_argument('--semantic', action='store_true', default=True,
                        help='Use Sentence Transformer (default: True)')
    parser.add_argument('--tfidf', action='store_true', help='Use TF-IDF instead of semantic')
    args = parser.parse_args()
    
    use_semantic = not args.tfidf
    print("Mijass Engine Benchmark")
    print("Classification mode:", "Semantic (Sentence Transformer)" if use_semantic else "TF-IDF")
    
    results = run_benchmark(sample_sizes=args.samples, use_semantic=use_semantic)
    
    if results:
        print("\n" + "="*60)
        print("SUMMARY")
        print("="*60)
        for r in results:
            t = r['timings']
            print(f"  n={r['n']}: {t['total_s']:.1f}s total, {t['orders_per_sec']:.1f} orders/sec")
    
    return 0


if __name__ == "__main__":
    sys.exit(main())
