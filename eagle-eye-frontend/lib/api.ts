// MIJASS API Client
// Connects to FastAPI backend at http://localhost:8000

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface ProcessingStatus {
  status: string;
  total_orders: number;
  processed_time: string | null;
  message: string;
}

export interface Order {
  order_id: string;
  date: string;
  timestamp?: string;
  importer_name: string;
  product_title: string;
  description?: string;
  product_category?: string;
  item_price_inr?: number;
  number_of_items?: number;
  // Processed fields
  predicted_hs_code?: string;
  hs_code?: string; // Keep for backwards compatibility
  hs_confidence?: number;
  hs_chapter?: number;
  item_value_aed?: number;
  duty_rate?: number;
  is_exempt?: boolean;
  duty_aed?: number;
  daily_total_aed?: number;
  is_split_shipment_risk?: boolean;
  is_prohibited?: boolean;
  matched_keywords?: string[];
  risk_category?: string;
  risk_score?: number;
}

export interface DashboardStats {
  total_orders: number;
  total_revenue_aed: number;
  total_duty_collected: number;
  security_threats: number;
  split_shipment_risks: number;
  prohibited_items: number;
  exempt_orders: number;
  average_confidence: number;
  orders_by_chapter: Record<string, number>;
  duty_by_chapter: Record<string, number>;
  hourly_volume: { hour: string; count: number; risks: number }[];
  top_importers: { name: string; orders: number; total_value: number }[];
  risk_distribution: { category: string; count: number }[];
}

export interface Level1Summary {
  total_flagged: number;
  flagged_importers: {
    importer_name: string;
    order_count: number;
    total_value_aed: number;
    orders: Order[];
  }[];
}

export interface Level2Summary {
  total_classified: number;
  classification_distribution: Record<string, number>;
  average_confidence: number;
  low_confidence_count: number;
}

export interface Level3Summary {
  total_duty_collected: number;
  exempt_orders: number;
  taxable_orders: number;
  duty_by_chapter: Record<string, number>;
}

export interface Level4Summary {
  total_flagged: number;
  prohibited_count: number;
  risk_categories: Record<string, number>;
  matched_keywords: Record<string, number>;
}

export interface FullSummary {
  level1: Level1Summary;
  level2: Level2Summary;
  level3: Level3Summary;
  level4: Level4Summary;
  processing_time: string;
  total_orders: number;
}

export interface ItemClassifyResponse {
  hs_code: string;
  confidence: number;
  chapter: number;
}

export interface ItemScreenResponse {
  is_flagged: boolean;
  matched_keywords: string[];
  risk_category: string;
}

export interface DutyCalculateResponse {
  item_value_aed: number;
  duty_rate: number;
  is_exempt: boolean;
  duty_aed: number;
}

export interface PaginatedOrders {
  orders: Order[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

// API Functions
async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  
  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

// Status endpoints
export const getStatus = () => fetchApi<ProcessingStatus>('/status');
export const healthCheck = () => fetchApi<{ status: string }>('/health');

// Processing endpoints
export const processOrders = () => fetchApi<{ message: string }>('/process', { method: 'POST' });

export const uploadAndProcess = async (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    body: formData,
  });
  
  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status}`);
  }
  
  return response.json();
};

// Analytics endpoints
export const getSummary = () => fetchApi<FullSummary>('/summary');
export const getLevel1Summary = () => fetchApi<Level1Summary>('/summary/level1');
export const getLevel2Summary = () => fetchApi<Level2Summary>('/summary/level2');
export const getLevel3Summary = () => fetchApi<Level3Summary>('/summary/level3');
export const getLevel4Summary = () => fetchApi<Level4Summary>('/summary/level4');
export const getDashboardStats = () => fetchApi<DashboardStats>('/dashboard');

// Data endpoints
export const getOrders = (params?: {
  page?: number;
  page_size?: number;
  importer?: string;
  flagged_only?: boolean;
  prohibited_only?: boolean;
}) => {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', params.page.toString());
  if (params?.page_size) searchParams.set('page_size', params.page_size.toString());
  if (params?.importer) searchParams.set('importer', params.importer);
  if (params?.flagged_only) searchParams.set('flagged_only', 'true');
  if (params?.prohibited_only) searchParams.set('prohibited_only', 'true');
  
  const query = searchParams.toString();
  return fetchApi<PaginatedOrders>(`/orders${query ? `?${query}` : ''}`);
};

export const getOrder = (orderId: string) => fetchApi<Order>(`/orders/${orderId}`);
export const getFlaggedOrders = () => fetchApi<Order[]>('/orders/flagged/all');

// Real-time endpoints
export const classifyItem = (data: { product_title: string; description?: string }) =>
  fetchApi<ItemClassifyResponse>('/classify', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const screenItem = (data: {
  product_title: string;
  description?: string;
  product_category?: string;
  value_aed?: number;
}) =>
  fetchApi<ItemScreenResponse>('/screen', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const calculateDuty = (data: {
  item_value_inr: number;
  hs_chapter: number;
  daily_total_aed?: number;
}) =>
  fetchApi<DutyCalculateResponse>('/calculate-duty', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const checkSplitShipment = (data: {
  importer_name: string;
  date: string;
  new_item_value_inr: number;
}) =>
  fetchApi<{
    is_risk: boolean;
    existing_orders_count: number;
    existing_total_aed: number;
    new_total_aed: number;
    threshold_aed: number;
  }>('/check-split-shipment', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const processSingleOrder = (params: {
  order_id: string;
  importer_name: string;
  product_title: string;
  description: string;
  product_category: string;
  item_price_inr: number;
  number_of_items?: number;
  date?: string;
}) => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) {
      searchParams.set(key, value.toString());
    }
  });
  
  return fetchApi<Order>(`/process-single?${searchParams.toString()}`, {
    method: 'POST',
  });
};

// Reference endpoints
export const getTariffRates = () => fetchApi<Record<string, number>>('/tariff');
export const getRiskKeywords = () => fetchApi<Record<string, string[]>>('/risk-keywords');
export const getHsDatabase = () => fetchApi<Record<string, string>>('/hs-database');

// Export endpoints
export const exportCsv = () => {
  window.open(`${API_BASE}/export/csv`, '_blank');
};

export const exportFlaggedCsv = () => {
  window.open(`${API_BASE}/export/flagged-csv`, '_blank');
};

export const exportSummaryJson = () => {
  window.open(`${API_BASE}/export/summary-json`, '_blank');
};
