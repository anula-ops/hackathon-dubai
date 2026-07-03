"""
MIJASS Engine - Core Intelligence Module
WCO Hackathon 2026: The "Brain" of Customs
============================================

This module implements the 4 Logic Gates:
- Level 1: Identity Engine (Split Shipment Detection)
- Level 2: Classification Engine (HS Code Prediction)
- Level 3: Valuation Engine (Duty Calculation)
- Level 4: Protection Engine (Risk Screening)
"""

import os
import re
import zipfile
from datetime import datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Try to import sentence transformers (optional, falls back to TF-IDF)
try:
    from sentence_transformers import SentenceTransformer
    SENTENCE_TRANSFORMERS_AVAILABLE = True
except ImportError:
    SENTENCE_TRANSFORMERS_AVAILABLE = False

# Try to import PyPDF2 for PDF parsing
try:
    import PyPDF2
    PYPDF2_AVAILABLE = True
except ImportError:
    PYPDF2_AVAILABLE = False


# ============================================================================
# CONSTANTS
# ============================================================================
INR_TO_AED_RATE = 0.044
DE_MINIMIS_THRESHOLD = 1000.0  # AED
DEFAULT_DUTY_RATE = 5.0  # 5% fallback


# ============================================================================
# DATA LOADER
# ============================================================================
class DataLoader:
    """Handles data loading and preprocessing."""
    
    def __init__(self, data_dir: str = "data", documents_dir: str = "documents"):
        self.data_dir = Path(data_dir)
        self.documents_dir = Path(documents_dir)
        self.tariff_df: Optional[pd.DataFrame] = None
        self.orders_df: Optional[pd.DataFrame] = None
        self.risk_keywords: Dict[str, List[str]] = {}
    
    def load_orders(self, file_path: Optional[str] = None) -> pd.DataFrame:
        """Load and preprocess e-commerce orders."""
        if file_path is None:
            # Try to find the orders file
            csv_path = self.data_dir / "ecommerce_orders.csv"
            zip_path = self.data_dir / "ecommerce_orders.zip"
            
            if csv_path.exists():
                file_path = str(csv_path)
            elif zip_path.exists():
                # Extract from zip
                with zipfile.ZipFile(zip_path, 'r') as z:
                    z.extractall(self.data_dir)
                file_path = str(csv_path)
            else:
                raise FileNotFoundError("Could not find ecommerce_orders.csv or .zip")
        
        # Load CSV (semicolon separated based on inspection)
        # Try different encodings to handle special characters
        encodings_to_try = ['utf-8', 'latin-1', 'cp1252', 'iso-8859-1']
        df = None
        for encoding in encodings_to_try:
            try:
                df = pd.read_csv(file_path, sep=';', low_memory=False, encoding=encoding)
                break
            except UnicodeDecodeError:
                continue
        
        if df is None:
            # Fallback: read with errors='replace'
            df = pd.read_csv(file_path, sep=';', low_memory=False, encoding='utf-8', encoding_errors='replace')
        
        # Preprocess
        df = self._preprocess_orders(df)
        self.orders_df = df
        return df
    
    def _preprocess_orders(self, df: pd.DataFrame) -> pd.DataFrame:
        """Preprocess orders dataframe."""
        # Parse timestamp
        df['timestamp'] = pd.to_datetime(df['timestamp'], format='%d/%m/%Y %H:%M', errors='coerce')
        
        # Create date column for grouping
        df['date'] = df['timestamp'].dt.date
        
        # Convert price to AED
        df['item_price_inr'] = pd.to_numeric(df['item_price_inr'], errors='coerce').fillna(0)
        df['number_of_items'] = pd.to_numeric(df['number_of_items'], errors='coerce').fillna(1).astype(int)
        
        # Calculate total item value (price * quantity)
        df['item_total_inr'] = df['item_price_inr'] * df['number_of_items']
        df['item_value_aed'] = df['item_total_inr'] * INR_TO_AED_RATE
        
        # Clean text fields
        df['product_title'] = df['product_title'].fillna('').astype(str)
        df['description'] = df['description'].fillna('').astype(str)
        df['product_category'] = df['product_category'].fillna('').astype(str)
        df['importer_name'] = df['importer_name'].fillna('Unknown').astype(str)
        
        # Create combined text for classification
        df['combined_text'] = df['product_title'] + ' ' + df['description']
        
        return df
    
    def load_tariff(self, file_path: Optional[str] = None) -> pd.DataFrame:
        """Load tariff data."""
        if file_path is None:
            file_path = str(self.data_dir / "tariff.csv")
        
        df = pd.read_csv(file_path)
        self.tariff_df = df
        return df
    
    def load_risk_keywords(self, pdf_path: Optional[str] = None) -> Dict[str, List[str]]:
        """Extract risk keywords from PDF or use defaults."""
        if pdf_path is None:
            pdf_path = str(self.documents_dir / "Risk intelligence.pdf")
        
        # Default keywords based on the PDF content
        default_keywords = {
            'dangerous_goods': [
                'power bank', 'lithium', 'li-ion', 'battery', 'portable charger',
                'knife', 'dagger', 'blade', 'sword', 'cutter', 'machete', 'weapon'
            ],
            'restricted_items': [
                'drone', 'quadcopter', 'spy camera', 'hidden camera', 'uav',
                'surveillance'
            ],
            'high_value': [
                'gold', 'diamond', 'silver', 'jewellery', 'jewelry', 'precious'
            ]
        }
        
        # Try to parse PDF if available
        if PYPDF2_AVAILABLE and os.path.exists(pdf_path):
            try:
                keywords = self._extract_keywords_from_pdf(pdf_path)
                if keywords:
                    # Merge with defaults
                    for category, words in keywords.items():
                        if category in default_keywords:
                            default_keywords[category].extend(words)
                        else:
                            default_keywords[category] = words
            except Exception as e:
                print(f"Warning: Could not parse PDF: {e}")
        
        # Normalize all keywords
        self.risk_keywords = {
            cat: list(set(word.lower().strip() for word in words))
            for cat, words in default_keywords.items()
        }
        
        return self.risk_keywords
    
    def _extract_keywords_from_pdf(self, pdf_path: str) -> Dict[str, List[str]]:
        """Extract keywords from Risk Intelligence PDF."""
        keywords = {'extracted': []}
        
        with open(pdf_path, 'rb') as f:
            reader = PyPDF2.PdfReader(f)
            text = ""
            for page in reader.pages:
                text += page.extract_text() or ""
        
        # Extract keywords after "Targeting Keywords:" patterns
        pattern = r'Targeting Keywords:\s*([^.]+)'
        matches = re.findall(pattern, text, re.IGNORECASE)
        
        for match in matches:
            # Split by comma and clean
            words = [w.strip() for w in match.split(',')]
            keywords['extracted'].extend(words)
        
        return keywords


# ============================================================================
# LEVEL 1: IDENTITY ENGINE (Split Shipment Detection)
# ============================================================================
class IdentityEngine:
    """Detects split shipment attempts to evade customs limits."""
    
    def __init__(self, threshold_aed: float = DE_MINIMIS_THRESHOLD):
        self.threshold = threshold_aed
    
    def process(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Detect split shipments by same importer on same day.
        
        Args:
            df: Orders dataframe with 'importer_name', 'date', 'item_value_aed'
            
        Returns:
            DataFrame with added columns:
            - importer_daily_total: Total value for importer on that day
            - importer_daily_count: Number of orders by importer on that day
            - is_split_shipment_risk: Boolean flag if daily total > threshold
        """
        # Group by importer and date
        daily_stats = df.groupby(['importer_name', 'date']).agg(
            daily_total=('item_value_aed', 'sum'),
            daily_count=('order_id', 'count')
        ).reset_index()
        
        # Merge back to original dataframe
        df = df.merge(
            daily_stats,
            on=['importer_name', 'date'],
            how='left'
        )
        
        # Rename for clarity
        df = df.rename(columns={
            'daily_total': 'importer_daily_total',
            'daily_count': 'importer_daily_count'
        })
        
        # Flag split shipment risk
        # Multiple orders AND exceeds threshold
        df['is_split_shipment_risk'] = (
            (df['importer_daily_count'] > 1) & 
            (df['importer_daily_total'] > self.threshold)
        )
        
        return df
    
    def get_summary(self, df: pd.DataFrame) -> Dict:
        """Get summary statistics for split shipment detection."""
        flagged = df[df['is_split_shipment_risk']]
        unique_importers = flagged['importer_name'].nunique()
        unique_dates = flagged.groupby(['importer_name', 'date']).ngroups
        
        return {
            'total_orders': len(df),
            'flagged_orders': len(flagged),
            'flagged_percentage': round(len(flagged) / len(df) * 100, 2) if len(df) > 0 else 0,
            'unique_flagged_importers': unique_importers,
            'split_shipment_cases': unique_dates,
            'total_value_at_risk_aed': round(flagged['item_value_aed'].sum(), 2)
        }


# ============================================================================
# LEVEL 2: CLASSIFICATION ENGINE (HS Code Prediction)
# ============================================================================
class ClassificationEngine:
    """Assigns HS codes using NLP/ML techniques."""
    
    def __init__(self, use_semantic: bool = True):
        self.use_semantic = use_semantic and SENTENCE_TRANSFORMERS_AVAILABLE
        self.model = None
        self.tfidf = None
        self.hs_codes: List[Dict] = []
        self.hs_embeddings = None
        self.tariff_df: Optional[pd.DataFrame] = None
        
        # Extended HS code database with 6-digit codes
        self.hs_database = self._build_hs_database()
    
    def _build_hs_database(self) -> List[Dict]:
        """Build a comprehensive HS code database for classification."""
        # This is a curated list covering common e-commerce categories
        # In production, this would be loaded from the official WCO database
        return [
            # Textiles & Clothing (Chapters 50-63)
            {'hs_code': '6109.10', 'chapter': 61, 'description': 'T-shirts singlets tank tops cotton knitted'},
            {'hs_code': '6109.90', 'chapter': 61, 'description': 'T-shirts singlets tank tops synthetic knitted'},
            {'hs_code': '6110.20', 'chapter': 61, 'description': 'Sweaters pullovers cardigans cotton knitted'},
            {'hs_code': '6110.30', 'chapter': 61, 'description': 'Sweaters pullovers cardigans synthetic knitted'},
            {'hs_code': '6203.42', 'chapter': 62, 'description': 'Trousers pants shorts cotton men woven'},
            {'hs_code': '6203.43', 'chapter': 62, 'description': 'Trousers pants shorts synthetic men woven'},
            {'hs_code': '6204.62', 'chapter': 62, 'description': 'Trousers pants shorts cotton women woven'},
            {'hs_code': '6205.20', 'chapter': 62, 'description': 'Shirts cotton men woven formal casual'},
            {'hs_code': '6205.30', 'chapter': 62, 'description': 'Shirts synthetic men woven formal casual'},
            {'hs_code': '6206.30', 'chapter': 62, 'description': 'Blouses shirts cotton women woven'},
            {'hs_code': '6206.40', 'chapter': 62, 'description': 'Blouses shirts synthetic women woven'},
            {'hs_code': '6211.42', 'chapter': 62, 'description': 'Dresses garments cotton women'},
            {'hs_code': '6211.43', 'chapter': 62, 'description': 'Dresses garments synthetic women'},
            {'hs_code': '6104.63', 'chapter': 61, 'description': 'Trousers pants shorts synthetic women knitted'},
            {'hs_code': '6104.43', 'chapter': 61, 'description': 'Dresses synthetic women knitted'},
            {'hs_code': '6108.21', 'chapter': 61, 'description': 'Briefs panties underwear cotton women'},
            {'hs_code': '6108.91', 'chapter': 61, 'description': 'Robes dressing gowns cotton women'},
            {'hs_code': '6107.11', 'chapter': 61, 'description': 'Underpants briefs cotton men knitted'},
            {'hs_code': '6212.10', 'chapter': 62, 'description': 'Brassiere bra lingerie'},
            {'hs_code': '6112.41', 'chapter': 61, 'description': 'Swimwear bathing suits synthetic women'},
            {'hs_code': '6117.80', 'chapter': 61, 'description': 'Accessories ties scarves mufflers knitted'},
            {'hs_code': '6214.20', 'chapter': 62, 'description': 'Shawls scarves mufflers wool'},
            {'hs_code': '6214.90', 'chapter': 62, 'description': 'Shawls scarves mufflers other'},
            
            # Footwear (Chapter 64)
            {'hs_code': '6403.99', 'chapter': 64, 'description': 'Footwear shoes leather upper rubber sole'},
            {'hs_code': '6404.11', 'chapter': 64, 'description': 'Sports footwear tennis shoes sneakers'},
            {'hs_code': '6404.19', 'chapter': 64, 'description': 'Footwear textile upper rubber sole'},
            {'hs_code': '6402.99', 'chapter': 64, 'description': 'Footwear shoes rubber plastic'},
            {'hs_code': '6405.10', 'chapter': 64, 'description': 'Footwear leather upper'},
            {'hs_code': '6406.90', 'chapter': 64, 'description': 'Parts of footwear insoles'},
            
            # Electronics (Chapter 85)
            {'hs_code': '8517.12', 'chapter': 85, 'description': 'Mobile phones cellular smartphones'},
            {'hs_code': '8517.62', 'chapter': 85, 'description': 'Routers modems network equipment'},
            {'hs_code': '8471.30', 'chapter': 84, 'description': 'Laptops notebooks portable computers'},
            {'hs_code': '8471.41', 'chapter': 84, 'description': 'Desktop computers'},
            {'hs_code': '8471.60', 'chapter': 84, 'description': 'Keyboards mouse computer peripherals input'},
            {'hs_code': '8471.70', 'chapter': 84, 'description': 'Storage devices hard drives SSDs'},
            {'hs_code': '8528.72', 'chapter': 85, 'description': 'Television monitors LED LCD'},
            {'hs_code': '8518.30', 'chapter': 85, 'description': 'Headphones earphones audio'},
            {'hs_code': '8518.40', 'chapter': 85, 'description': 'Amplifiers audio electronic'},
            {'hs_code': '8518.21', 'chapter': 85, 'description': 'Speakers single loudspeakers'},
            {'hs_code': '8519.81', 'chapter': 85, 'description': 'Sound recording reproducing apparatus'},
            {'hs_code': '8523.51', 'chapter': 85, 'description': 'Memory cards SD cards storage'},
            {'hs_code': '8504.40', 'chapter': 85, 'description': 'Power adapters chargers converters'},
            {'hs_code': '8507.60', 'chapter': 85, 'description': 'Lithium batteries power banks'},
            {'hs_code': '8525.80', 'chapter': 85, 'description': 'Cameras video digital'},
            {'hs_code': '8529.90', 'chapter': 85, 'description': 'Parts accessories TV monitors'},
            {'hs_code': '8544.42', 'chapter': 85, 'description': 'Electric cables wires USB data'},
            
            # Jewelry (Chapter 71)
            {'hs_code': '7113.19', 'chapter': 71, 'description': 'Jewelry precious metal gold silver'},
            {'hs_code': '7113.20', 'chapter': 71, 'description': 'Jewelry base metal'},
            {'hs_code': '7117.19', 'chapter': 71, 'description': 'Imitation jewelry costume jewelry'},
            {'hs_code': '7117.90', 'chapter': 71, 'description': 'Imitation jewelry parts'},
            {'hs_code': '7116.20', 'chapter': 71, 'description': 'Articles precious stones'},
            {'hs_code': '7114.20', 'chapter': 71, 'description': 'Articles precious metal silverware'},
            
            # Watches (Chapter 91)
            {'hs_code': '9102.11', 'chapter': 91, 'description': 'Wrist watches digital electronic'},
            {'hs_code': '9102.12', 'chapter': 91, 'description': 'Wrist watches analog mechanical'},
            {'hs_code': '9102.21', 'chapter': 91, 'description': 'Wrist watches automatic'},
            {'hs_code': '9111.20', 'chapter': 91, 'description': 'Watch cases parts'},
            {'hs_code': '9113.90', 'chapter': 91, 'description': 'Watch straps bands'},
            
            # Bags & Luggage (Chapter 42)
            {'hs_code': '4202.21', 'chapter': 42, 'description': 'Handbags leather bags purses'},
            {'hs_code': '4202.22', 'chapter': 42, 'description': 'Handbags plastic bags'},
            {'hs_code': '4202.29', 'chapter': 42, 'description': 'Handbags other materials'},
            {'hs_code': '4202.91', 'chapter': 42, 'description': 'Cases containers leather'},
            {'hs_code': '4202.92', 'chapter': 42, 'description': 'Cases containers plastic textile'},
            {'hs_code': '4202.11', 'chapter': 42, 'description': 'Trunks suitcases travel bags leather'},
            {'hs_code': '4202.12', 'chapter': 42, 'description': 'Trunks suitcases travel bags plastic textile'},
            {'hs_code': '4202.31', 'chapter': 42, 'description': 'Wallets purses leather'},
            {'hs_code': '4202.32', 'chapter': 42, 'description': 'Wallets purses plastic textile'},
            
            # Cosmetics & Personal Care (Chapter 33)
            {'hs_code': '3304.10', 'chapter': 33, 'description': 'Lip makeup lipstick'},
            {'hs_code': '3304.20', 'chapter': 33, 'description': 'Eye makeup eyeshadow mascara'},
            {'hs_code': '3304.91', 'chapter': 33, 'description': 'Beauty powder face makeup foundation'},
            {'hs_code': '3304.99', 'chapter': 33, 'description': 'Beauty skincare preparations cream lotion'},
            {'hs_code': '3305.10', 'chapter': 33, 'description': 'Shampoo hair wash'},
            {'hs_code': '3305.90', 'chapter': 33, 'description': 'Hair preparations conditioner'},
            {'hs_code': '3307.10', 'chapter': 33, 'description': 'Shaving preparations'},
            {'hs_code': '3307.20', 'chapter': 33, 'description': 'Deodorants antiperspirants'},
            {'hs_code': '3303.00', 'chapter': 33, 'description': 'Perfumes fragrances eau de toilette'},
            
            # Toys & Games (Chapter 95)
            {'hs_code': '9503.00', 'chapter': 95, 'description': 'Toys dolls action figures games'},
            {'hs_code': '9504.50', 'chapter': 95, 'description': 'Video game consoles controllers'},
            {'hs_code': '9504.90', 'chapter': 95, 'description': 'Games articles amusement'},
            {'hs_code': '9506.91', 'chapter': 95, 'description': 'Fitness equipment exercise gym'},
            {'hs_code': '9506.99', 'chapter': 95, 'description': 'Sports equipment articles'},
            
            # Home & Kitchen (Chapters 39, 69, 70, 73, 94)
            {'hs_code': '3924.10', 'chapter': 39, 'description': 'Tableware kitchenware plastic'},
            {'hs_code': '3924.90', 'chapter': 39, 'description': 'Household articles plastic containers'},
            {'hs_code': '6911.10', 'chapter': 69, 'description': 'Tableware kitchenware porcelain ceramic'},
            {'hs_code': '7013.49', 'chapter': 70, 'description': 'Glassware drinking glasses tableware'},
            {'hs_code': '7323.93', 'chapter': 73, 'description': 'Tableware kitchenware stainless steel'},
            {'hs_code': '8211.10', 'chapter': 82, 'description': 'Knives kitchen knife set cutlery'},
            {'hs_code': '9401.80', 'chapter': 94, 'description': 'Seats chairs furniture'},
            {'hs_code': '9403.60', 'chapter': 94, 'description': 'Furniture wooden'},
            {'hs_code': '9404.90', 'chapter': 94, 'description': 'Bedding pillows mattresses'},
            {'hs_code': '9405.40', 'chapter': 94, 'description': 'Lamps lighting electric'},
            
            # Automotive (Chapter 87)
            {'hs_code': '8708.29', 'chapter': 87, 'description': 'Car parts accessories body'},
            {'hs_code': '8708.99', 'chapter': 87, 'description': 'Car parts accessories other'},
            {'hs_code': '4016.99', 'chapter': 40, 'description': 'Car mats rubber floor mats'},
            {'hs_code': '5703.30', 'chapter': 57, 'description': 'Car mats textile floor mats carpets'},
            {'hs_code': '8512.20', 'chapter': 85, 'description': 'Car lighting equipment lamps'},
            
            # Baby Products
            {'hs_code': '9503.00', 'chapter': 95, 'description': 'Baby toys children toys'},
            {'hs_code': '6111.20', 'chapter': 61, 'description': 'Baby garments clothing cotton'},
            {'hs_code': '6111.30', 'chapter': 61, 'description': 'Baby garments clothing synthetic'},
            {'hs_code': '9401.71', 'chapter': 94, 'description': 'Baby seats child seats'},
            
            # Books & Stationery (Chapters 48, 49)
            {'hs_code': '4901.99', 'chapter': 49, 'description': 'Books printed publications'},
            {'hs_code': '4820.10', 'chapter': 48, 'description': 'Notebooks registers stationery'},
            {'hs_code': '9608.10', 'chapter': 96, 'description': 'Pens ball point'},
            {'hs_code': '9608.20', 'chapter': 96, 'description': 'Felt tip pens markers'},
            
            # Health & Medical
            {'hs_code': '9018.90', 'chapter': 90, 'description': 'Medical instruments devices'},
            {'hs_code': '9021.40', 'chapter': 90, 'description': 'Hearing aids medical'},
            {'hs_code': '9004.10', 'chapter': 90, 'description': 'Sunglasses eyeglasses spectacles'},
            {'hs_code': '9004.90', 'chapter': 90, 'description': 'Spectacles goggles protective'},
            
            # Musical Instruments (Chapter 92)
            {'hs_code': '9207.10', 'chapter': 92, 'description': 'Electric musical instruments keyboards'},
            {'hs_code': '9202.90', 'chapter': 92, 'description': 'String musical instruments guitar'},
            
            # Photography (Chapter 90)
            {'hs_code': '9006.59', 'chapter': 90, 'description': 'Camera photographic digital'},
            {'hs_code': '9006.91', 'chapter': 90, 'description': 'Camera parts accessories'},
            
            # Drones & UAV (Chapter 88)
            {'hs_code': '8806.10', 'chapter': 88, 'description': 'Unmanned aircraft drones UAV quadcopter'},
            {'hs_code': '8806.91', 'chapter': 88, 'description': 'Drone parts accessories'},
            
            # Garden & Plants (Chapter 06, 39)
            {'hs_code': '0602.90', 'chapter': 6, 'description': 'Live plants flowers'},
            {'hs_code': '3926.90', 'chapter': 39, 'description': 'Plant containers pots plastic garden'},
            
            # Bath & Home Textiles (Chapters 63)
            {'hs_code': '6302.60', 'chapter': 63, 'description': 'Towels terry cotton bath towel'},
            {'hs_code': '6302.91', 'chapter': 63, 'description': 'Towels cotton kitchen textile'},
            {'hs_code': '6302.10', 'chapter': 63, 'description': 'Bed linen cotton'},
            {'hs_code': '6302.22', 'chapter': 63, 'description': 'Bed linen printed'},
            {'hs_code': '6303.12', 'chapter': 63, 'description': 'Curtains drapes synthetic'},
            {'hs_code': '6304.19', 'chapter': 63, 'description': 'Bedspreads covers'},
            
            # Umbrella & Accessories (Chapter 66)
            {'hs_code': '6601.99', 'chapter': 66, 'description': 'Umbrellas rain sun'},
            {'hs_code': '6602.00', 'chapter': 66, 'description': 'Walking sticks canes'},
            
            # Pet Supplies
            {'hs_code': '4201.00', 'chapter': 42, 'description': 'Pet accessories collars leashes leather'},
            {'hs_code': '2309.10', 'chapter': 23, 'description': 'Pet food dog cat food'},
        ]
    
    def initialize(self, tariff_df: Optional[pd.DataFrame] = None):
        """Initialize the classification engine with models and data."""
        self.tariff_df = tariff_df
        self.hs_codes = self.hs_database
        
        if self.use_semantic:
            print("Loading semantic model (all-MiniLM-L6-v2)...")
            self.model = SentenceTransformer('all-MiniLM-L6-v2')
            
            # Pre-compute embeddings for HS code descriptions
            descriptions = [hs['description'] for hs in self.hs_codes]
            self.hs_embeddings = self.model.encode(descriptions, convert_to_numpy=True)
            print(f"Initialized with {len(self.hs_codes)} HS code reference entries")
        else:
            print("Using TF-IDF for classification (fallback mode)")
            self.tfidf = TfidfVectorizer(
                max_features=5000,
                ngram_range=(1, 2),
                stop_words='english'
            )
            descriptions = [hs['description'] for hs in self.hs_codes]
            self.hs_embeddings = self.tfidf.fit_transform(descriptions)
    
    def classify_single(self, text: str) -> Tuple[str, float, int]:
        """
        Classify a single product text.
        
        Returns:
            Tuple of (hs_code, confidence_score, chapter)
        """
        if not text or len(text.strip()) < 3:
            return ('9999.99', 0.0, 99)  # Unknown
        
        if self.use_semantic and self.model is not None:
            # Semantic similarity
            embedding = self.model.encode([text], convert_to_numpy=True)
            similarities = cosine_similarity(embedding, self.hs_embeddings)[0]
        else:
            # TF-IDF similarity
            embedding = self.tfidf.transform([text])
            similarities = cosine_similarity(embedding, self.hs_embeddings)[0]
        
        best_idx = np.argmax(similarities)
        best_score = similarities[best_idx]
        best_match = self.hs_codes[best_idx]
        
        return (best_match['hs_code'], float(best_score), best_match['chapter'])
    
    def process(self, df: pd.DataFrame, batch_size: int = 1000) -> pd.DataFrame:
        """
        Classify all products in the dataframe.
        
        Args:
            df: Orders dataframe with 'combined_text' column
            batch_size: Number of items to process at once
            
        Returns:
            DataFrame with added columns:
            - predicted_hs_code: 6-digit HS code
            - hs_confidence: Classification confidence (0-1)
            - hs_chapter: 2-digit chapter number
        """
        if self.hs_embeddings is None:
            self.initialize()
        
        # Get unique texts to classify (optimization)
        unique_texts = df['combined_text'].unique()
        print(f"Classifying {len(unique_texts)} unique product descriptions...")
        
        # Classify in batches
        results = {}
        for i in range(0, len(unique_texts), batch_size):
            batch = unique_texts[i:i+batch_size]
            
            if self.use_semantic and self.model is not None:
                embeddings = self.model.encode(batch.tolist(), convert_to_numpy=True, show_progress_bar=False)
                similarities = cosine_similarity(embeddings, self.hs_embeddings)
            else:
                embeddings = self.tfidf.transform(batch.tolist())
                similarities = cosine_similarity(embeddings, self.hs_embeddings)
            
            for j, text in enumerate(batch):
                best_idx = np.argmax(similarities[j])
                best_score = similarities[j][best_idx]
                best_match = self.hs_codes[best_idx]
                results[text] = (best_match['hs_code'], float(best_score), best_match['chapter'])
            
            if (i + batch_size) % 5000 == 0:
                print(f"  Processed {min(i + batch_size, len(unique_texts))}/{len(unique_texts)}")
        
        # Map results back to dataframe
        df['predicted_hs_code'] = df['combined_text'].map(lambda x: results.get(x, ('9999.99', 0.0, 99))[0])
        df['hs_confidence'] = df['combined_text'].map(lambda x: results.get(x, ('9999.99', 0.0, 99))[1])
        df['hs_chapter'] = df['combined_text'].map(lambda x: results.get(x, ('9999.99', 0.0, 99))[2])
        
        return df
    
    def get_summary(self, df: pd.DataFrame) -> Dict:
        """Get classification summary statistics."""
        avg_confidence = df['hs_confidence'].mean()
        chapter_dist = df['hs_chapter'].value_counts().head(10).to_dict()
        
        return {
            'total_classified': len(df),
            'average_confidence': round(avg_confidence, 3),
            'high_confidence_count': int((df['hs_confidence'] >= 0.5).sum()),
            'low_confidence_count': int((df['hs_confidence'] < 0.3).sum()),
            'top_10_chapters': {int(k): int(v) for k, v in chapter_dist.items()}
        }


# ============================================================================
# LEVEL 3: VALUATION ENGINE (Duty Calculation)
# ============================================================================
class ValuationEngine:
    """Calculates duties based on HS codes and daily totals."""
    
    def __init__(self, tariff_df: Optional[pd.DataFrame] = None):
        self.tariff_df = tariff_df
        self.duty_rates: Dict[int, float] = {}
        self.de_minimis = DE_MINIMIS_THRESHOLD
    
    def initialize(self, tariff_df: pd.DataFrame):
        """Initialize with tariff data."""
        self.tariff_df = tariff_df
        
        # Build chapter to duty rate lookup
        for _, row in tariff_df.iterrows():
            chapter_start = int(row['Chapter_Start'])
            chapter_end = int(row['Chapter_End'])
            rate = float(row['Simplified_Duty_Rate'])
            
            for chapter in range(chapter_start, chapter_end + 1):
                self.duty_rates[chapter] = rate
        
        print(f"Loaded duty rates for {len(self.duty_rates)} chapters")
    
    def get_duty_rate(self, chapter: int) -> float:
        """Get duty rate for a chapter."""
        return self.duty_rates.get(chapter, DEFAULT_DUTY_RATE)
    
    def process(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Calculate duty for all orders.
        
        Requires columns from Level 1 and Level 2:
        - importer_daily_total: From Identity Engine
        - hs_chapter: From Classification Engine
        - item_value_aed: From preprocessing
        
        Returns:
            DataFrame with added columns:
            - duty_rate: Applicable duty rate (%)
            - is_exempt: Whether exempt due to de minimis
            - duty_aed: Calculated duty amount
        """
        if self.tariff_df is None or len(self.duty_rates) == 0:
            raise ValueError("Tariff data not loaded. Call initialize() first.")
        
        # Get duty rate based on HS chapter
        df['duty_rate'] = df['hs_chapter'].apply(self.get_duty_rate)
        
        # Check exemption (de minimis threshold applies to daily total)
        df['is_exempt'] = df['importer_daily_total'] <= self.de_minimis
        
        # Calculate duty
        df['duty_aed'] = df.apply(
            lambda row: 0.0 if row['is_exempt'] else row['item_value_aed'] * (row['duty_rate'] / 100),
            axis=1
        )
        
        return df
    
    def get_summary(self, df: pd.DataFrame) -> Dict:
        """Get duty calculation summary."""
        total_duty = df['duty_aed'].sum()
        exempt_value = df[df['is_exempt']]['item_value_aed'].sum()
        taxable_value = df[~df['is_exempt']]['item_value_aed'].sum()
        
        # Duty by chapter
        duty_by_chapter = df.groupby('hs_chapter')['duty_aed'].sum().sort_values(ascending=False).head(10)
        
        return {
            'total_orders': len(df),
            'exempt_orders': int(df['is_exempt'].sum()),
            'taxable_orders': int((~df['is_exempt']).sum()),
            'total_value_aed': round(df['item_value_aed'].sum(), 2),
            'exempt_value_aed': round(exempt_value, 2),
            'taxable_value_aed': round(taxable_value, 2),
            'total_duty_aed': round(total_duty, 2),
            'effective_rate_percent': round(total_duty / taxable_value * 100, 2) if taxable_value > 0 else 0,
            'duty_by_top_chapters': {int(k): round(v, 2) for k, v in duty_by_chapter.items()}
        }


# ============================================================================
# LEVEL 4: PROTECTION ENGINE (Risk Screening)
# ============================================================================
class ProtectionEngine:
    """Screens for prohibited and high-risk items."""
    
    def __init__(self, risk_keywords: Optional[Dict[str, List[str]]] = None):
        self.risk_keywords = risk_keywords or {}
        self.all_keywords: List[str] = []
        self.keyword_pattern: Optional[re.Pattern] = None
    
    def initialize(self, risk_keywords: Dict[str, List[str]]):
        """Initialize with risk keywords."""
        self.risk_keywords = risk_keywords
        
        # Flatten all keywords
        self.all_keywords = []
        for category, keywords in risk_keywords.items():
            self.all_keywords.extend(keywords)
        
        # Build regex pattern for efficient matching
        if self.all_keywords:
            escaped = [re.escape(kw) for kw in self.all_keywords]
            self.keyword_pattern = re.compile(
                r'\b(' + '|'.join(escaped) + r')\b',
                re.IGNORECASE
            )
        
        print(f"Loaded {len(self.all_keywords)} risk keywords across {len(risk_keywords)} categories")
    
    def screen_item(self, text: str, value_aed: float = 0) -> Tuple[bool, List[str], str]:
        """
        Screen a single item for risk.
        
        Args:
            text: Combined product text
            value_aed: Item value for high-value checks
            
        Returns:
            Tuple of (is_flagged, matched_keywords, risk_category)
        """
        if not text or self.keyword_pattern is None:
            return (False, [], '')
        
        text_lower = text.lower()
        matches = self.keyword_pattern.findall(text_lower)
        
        if not matches:
            # Check for high-value jewelry
            if value_aed > 5000:
                for kw in self.risk_keywords.get('high_value', []):
                    if kw in text_lower:
                        return (True, [kw], 'high_value')
            return (False, [], '')
        
        # Determine category
        matched_keywords = list(set(m.lower() for m in matches))
        category = 'unknown'
        
        for cat, keywords in self.risk_keywords.items():
            if any(kw in matched_keywords for kw in keywords):
                category = cat
                break
        
        return (True, matched_keywords, category)
    
    def process(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Screen all orders for risk.
        
        Returns:
            DataFrame with added columns:
            - is_prohibited: Boolean flag
            - risk_keywords: List of matched keywords
            - risk_category: Category of risk
        """
        if not self.risk_keywords:
            raise ValueError("Risk keywords not loaded. Call initialize() first.")
        
        # Screen each item
        results = df.apply(
            lambda row: self.screen_item(
                row['combined_text'] + ' ' + row['product_category'],
                row.get('item_value_aed', 0)
            ),
            axis=1
        )
        
        df['is_prohibited'] = results.apply(lambda x: x[0])
        df['risk_keywords'] = results.apply(lambda x: x[1])
        df['risk_category'] = results.apply(lambda x: x[2])
        
        return df
    
    def get_summary(self, df: pd.DataFrame) -> Dict:
        """Get risk screening summary."""
        flagged = df[df['is_prohibited']]
        
        # Count by category
        category_counts = flagged['risk_category'].value_counts().to_dict()
        
        # Most common keywords
        all_matches = []
        for kw_list in flagged['risk_keywords']:
            all_matches.extend(kw_list)
        keyword_counts = pd.Series(all_matches).value_counts().head(10).to_dict() if all_matches else {}
        
        return {
            'total_screened': len(df),
            'flagged_orders': len(flagged),
            'flagged_percentage': round(len(flagged) / len(df) * 100, 2) if len(df) > 0 else 0,
            'flagged_value_aed': round(flagged['item_value_aed'].sum(), 2),
            'category_breakdown': category_counts,
            'top_matched_keywords': keyword_counts
        }


# ============================================================================
# MAIN ENGINE ORCHESTRATOR
# ============================================================================
class EagleEyeEngine:
    """
    Main orchestrator for the MIJASS Intelligence Engine.
    Coordinates all 4 levels of processing.
    """
    
    def __init__(self, data_dir: str = "data", documents_dir: str = "documents"):
        self.data_loader = DataLoader(data_dir, documents_dir)
        self.identity_engine = IdentityEngine()
        self.classification_engine = ClassificationEngine()
        self.valuation_engine = ValuationEngine()
        self.protection_engine = ProtectionEngine()
        
        self.df: Optional[pd.DataFrame] = None
        self.is_initialized = False
    
    def initialize(self):
        """Initialize all engines with data."""
        print("=" * 60)
        print("🦅 MIJASS ENGINE - Initializing...")
        print("=" * 60)
        
        # Load tariff data
        print("\n📊 Loading tariff data...")
        tariff_df = self.data_loader.load_tariff()
        
        # Load risk keywords
        print("\n🔍 Loading risk intelligence...")
        risk_keywords = self.data_loader.load_risk_keywords()
        
        # Initialize engines
        print("\n🧠 Initializing Classification Engine...")
        self.classification_engine.initialize(tariff_df)
        
        print("\n💰 Initializing Valuation Engine...")
        self.valuation_engine.initialize(tariff_df)
        
        print("\n🛡️ Initializing Protection Engine...")
        self.protection_engine.initialize(risk_keywords)
        
        self.is_initialized = True
        print("\n✅ Engine initialization complete!")
    
    def process_orders(self, file_path: Optional[str] = None) -> pd.DataFrame:
        """
        Process all orders through the 4 logic gates.
        
        Args:
            file_path: Optional path to orders CSV/ZIP
            
        Returns:
            Fully processed DataFrame
        """
        if not self.is_initialized:
            self.initialize()
        
        print("\n" + "=" * 60)
        print("🚀 PROCESSING ORDERS")
        print("=" * 60)
        
        # Load orders
        print("\n📥 Loading orders...")
        self.df = self.data_loader.load_orders(file_path)
        print(f"   Loaded {len(self.df)} orders")
        
        # Level 1: Identity Engine
        print("\n🔎 LEVEL 1: Identity Engine (Split Shipment Detection)...")
        self.df = self.identity_engine.process(self.df)
        summary1 = self.identity_engine.get_summary(self.df)
        print(f"   Flagged: {summary1['flagged_orders']} orders ({summary1['flagged_percentage']}%)")
        
        # Level 2: Classification Engine
        print("\n📋 LEVEL 2: Classification Engine (HS Code Prediction)...")
        self.df = self.classification_engine.process(self.df)
        summary2 = self.classification_engine.get_summary(self.df)
        print(f"   Average confidence: {summary2['average_confidence']}")
        
        # Level 3: Valuation Engine
        print("\n💵 LEVEL 3: Valuation Engine (Duty Calculation)...")
        self.df = self.valuation_engine.process(self.df)
        summary3 = self.valuation_engine.get_summary(self.df)
        print(f"   Total duty: {summary3['total_duty_aed']} AED")
        
        # Level 4: Protection Engine
        print("\n🛡️ LEVEL 4: Protection Engine (Risk Screening)...")
        self.df = self.protection_engine.process(self.df)
        summary4 = self.protection_engine.get_summary(self.df)
        print(f"   Flagged: {summary4['flagged_orders']} orders ({summary4['flagged_percentage']}%)")
        
        print("\n" + "=" * 60)
        print("✅ PROCESSING COMPLETE!")
        print("=" * 60)
        
        return self.df
    
    def get_full_summary(self) -> Dict:
        """Get comprehensive summary of all engines."""
        if self.df is None:
            return {'error': 'No data processed yet'}
        
        return {
            'total_orders': len(self.df),
            'level_1_identity': self.identity_engine.get_summary(self.df),
            'level_2_classification': self.classification_engine.get_summary(self.df),
            'level_3_valuation': self.valuation_engine.get_summary(self.df),
            'level_4_protection': self.protection_engine.get_summary(self.df)
        }
    
    def get_flagged_orders(self) -> pd.DataFrame:
        """Get all orders flagged by any engine."""
        if self.df is None:
            return pd.DataFrame()
        
        return self.df[
            (self.df['is_split_shipment_risk']) | 
            (self.df['is_prohibited'])
        ].copy()
    
    def export_results(self, output_path: str = "data/processed_orders.csv"):
        """Export processed results to CSV."""
        if self.df is None:
            raise ValueError("No data to export. Run process_orders() first.")
        
        # Select key columns for export
        export_cols = [
            'order_id', 'timestamp', 'importer_name', 'date',
            'product_title', 'description', 'product_category',
            'item_price_inr', 'item_value_aed', 'number_of_items',
            'importer_daily_total', 'importer_daily_count', 'is_split_shipment_risk',
            'predicted_hs_code', 'hs_confidence', 'hs_chapter',
            'duty_rate', 'is_exempt', 'duty_aed',
            'is_prohibited', 'risk_keywords', 'risk_category'
        ]
        
        # Only include columns that exist
        export_cols = [c for c in export_cols if c in self.df.columns]
        
        self.df[export_cols].to_csv(output_path, index=False)
        print(f"Results exported to {output_path}")
        return output_path


# ============================================================================
# CLI ENTRY POINT
# ============================================================================
if __name__ == "__main__":
    import sys
    
    # Create engine
    engine = EagleEyeEngine()
    
    # Process
    df = engine.process_orders()
    
    # Print summary
    print("\n" + "=" * 60)
    print("📊 FULL SUMMARY")
    print("=" * 60)
    
    import json
    summary = engine.get_full_summary()
    print(json.dumps(summary, indent=2))
    
    # Export
    engine.export_results()
