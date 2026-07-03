"use client";

import * as React from "react";
import { Order } from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Extended dashboard stats from real API
export interface RealDashboardData {
  overview: {
    total_orders: number;
    total_value_aed: number;
    total_duty_aed: number;
    split_shipment_flags: number;
    prohibited_flags: number;
  };
  daily_trends: Array<{
    date: string;
    order_count: number;
    total_value: number;
    total_duty: number;
  }>;
  risk_breakdown: {
    dangerous_goods: number;
    high_value: number;
    restricted_items: number;
  };
  top_importers: Record<string, number>;
  top_hs_chapters: Record<string, number>;
}

export interface RealSummaryData {
  total_orders: number;
  level_1_identity: {
    total_orders: number;
    flagged_orders: number;
    flagged_percentage: number;
    unique_flagged_importers: number;
    split_shipment_cases: number;
    total_value_at_risk_aed: number;
  };
  level_2_classification: {
    total_classified: number;
    average_confidence: number;
    high_confidence_count: number;
    low_confidence_count: number;
    top_10_chapters: Record<string, number>;
  };
  level_3_valuation: {
    total_orders: number;
    exempt_orders: number;
    taxable_orders: number;
    total_value_aed: number;
    exempt_value_aed: number;
    taxable_value_aed: number;
    total_duty_aed: number;
    effective_rate_percent: number;
    duty_by_top_chapters: Record<string, number>;
  };
  level_4_protection: {
    total_screened: number;
    flagged_orders: number;
    flagged_percentage: number;
    flagged_value_aed: number;
    category_breakdown: {
      high_value: number;
      dangerous_goods: number;
      restricted_items: number;
    };
    top_matched_keywords: Record<string, number>;
  };
}

interface SimulationState {
  isRunning: boolean;
  currentPage: number;
  liveOrders: Order[];
  revenueRecovered: number;
  securityThreats: number;
  splitShipmentRisks: number;
  totalProcessed: number;
}

interface DashboardContextType {
  // Real data state
  realData: RealDashboardData | null;
  realSummary: RealSummaryData | null;
  allOrders: Order[];
  flaggedOrders: Order[];
  isLoading: boolean;
  error: string | null;
  
  // Simulation state
  simulation: SimulationState;
  startSimulation: () => void;
  stopSimulation: () => void;
  resetToRealData: () => Promise<void>;
  addLiveOrder: (order: Order) => void;
  
  // UI state
  selectedOrder: Order | null;
  setSelectedOrder: (order: Order | null) => void;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  deMinimisThreshold: number;
  setDeMinimisThreshold: (value: number) => void;
  
  // Data refresh
  refreshData: () => Promise<void>;
}

const DashboardContext = React.createContext<DashboardContextType | undefined>(undefined);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  // Real data state
  const [realData, setRealData] = React.useState<RealDashboardData | null>(null);
  const [realSummary, setRealSummary] = React.useState<RealSummaryData | null>(null);
  const [allOrders, setAllOrders] = React.useState<Order[]>([]);
  const [flaggedOrders, setFlaggedOrders] = React.useState<Order[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Simulation state
  const [simulation, setSimulation] = React.useState<SimulationState>({
    isRunning: false,
    currentPage: 1,
    liveOrders: [],
    revenueRecovered: 0,
    securityThreats: 0,
    splitShipmentRisks: 0,
    totalProcessed: 0,
  });

  // UI state
  const [selectedOrder, setSelectedOrder] = React.useState<Order | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [deMinimisThreshold, setDeMinimisThreshold] = React.useState(1000);

  // Fetch real data from API
  const fetchRealData = React.useCallback(async (retryCount = 0) => {
    setIsLoading(true);
    setError(null);
    
    const fetchOk = async (url: string) => {
      const r = await fetch(url);
      const data = await r.json();
      if (!r.ok) throw new Error(typeof data?.detail === "string" ? data.detail : `Request failed: ${r.status}`);
      return data;
    };

    try {
      const [dashboardRes, summaryRes, ordersRes, flaggedRes] = await Promise.all([
        fetchOk(`${API_BASE}/dashboard`),
        fetchOk(`${API_BASE}/summary`),
        fetchOk(`${API_BASE}/orders?page=1&page_size=100`),
        fetch(`${API_BASE}/orders/flagged/all`).then(async (r) => {
          const data = await r.json();
          if (!r.ok) return [];
          return data;
        }),
      ]);

      // Only set data if we got valid dashboard/summary (have overview / level_1_identity)
      if (dashboardRes?.overview && summaryRes?.level_1_identity) {
        setRealData(dashboardRes);
        setRealSummary(summaryRes);
        setAllOrders(ordersRes?.orders || []);
        setFlaggedOrders(Array.isArray(flaggedRes) ? flaggedRes.slice(0, 200) : []);
        setSimulation(prev => ({
          ...prev,
          liveOrders: ordersRes?.orders?.slice(0, 50) || [],
        }));
      } else {
        throw new Error("Invalid API response");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load data";
      console.error("Failed to fetch real data:", message);
      setError(message);
      // If backend is still processing, retry after 5s (up to 24 times ≈ 2 min)
      if (message.toLowerCase().includes("no data processed") && retryCount < 24) {
        setTimeout(() => fetchRealData(retryCount + 1), 5000);
        setError("Backend is still processing data. Retrying in 5 seconds…");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initialize on mount
  React.useEffect(() => {
    fetchRealData();
  }, [fetchRealData]);

  const startSimulation = React.useCallback(() => {
    // Clear live orders to start fresh simulation
    setSimulation(prev => ({
      ...prev,
      isRunning: true,
      liveOrders: [],
      revenueRecovered: 0,
      securityThreats: 0,
      splitShipmentRisks: 0,
      totalProcessed: 0,
      currentPage: 1,
    }));
  }, []);

  const stopSimulation = React.useCallback(() => {
    setSimulation(prev => ({ ...prev, isRunning: false }));
  }, []);

  const resetToRealData = React.useCallback(async () => {
    // Stop simulation and reload all real data
    setSimulation({
      isRunning: false,
      currentPage: 1,
      liveOrders: [],
      revenueRecovered: 0,
      securityThreats: 0,
      splitShipmentRisks: 0,
      totalProcessed: 0,
    });
    
    await fetchRealData();
  }, [fetchRealData]);

  const addLiveOrder = React.useCallback((order: Order) => {
    setSimulation(prev => {
      const newLiveOrders = [order, ...prev.liveOrders].slice(0, 100);
      const newRevenueRecovered = prev.revenueRecovered + (order.duty_aed || 0);
      const newSecurityThreats = prev.securityThreats + (order.is_prohibited ? 1 : 0);
      const newSplitShipmentRisks = prev.splitShipmentRisks + (order.is_split_shipment_risk ? 1 : 0);
      
      return {
        ...prev,
        liveOrders: newLiveOrders,
        revenueRecovered: newRevenueRecovered,
        securityThreats: newSecurityThreats,
        splitShipmentRisks: newSplitShipmentRisks,
        totalProcessed: prev.totalProcessed + 1,
      };
    });
  }, []);

  const refreshData = React.useCallback(async () => {
    await fetchRealData();
  }, [fetchRealData]);

  const value = React.useMemo(
    () => ({
      realData,
      realSummary,
      allOrders,
      flaggedOrders,
      isLoading,
      error,
      simulation,
      startSimulation,
      stopSimulation,
      resetToRealData,
      addLiveOrder,
      selectedOrder,
      setSelectedOrder,
      isDrawerOpen,
      setIsDrawerOpen,
      deMinimisThreshold,
      setDeMinimisThreshold,
      refreshData,
    }),
    [
      realData,
      realSummary,
      allOrders,
      flaggedOrders,
      isLoading,
      error,
      simulation,
      startSimulation,
      stopSimulation,
      resetToRealData,
      addLiveOrder,
      selectedOrder,
      isDrawerOpen,
      deMinimisThreshold,
      refreshData,
    ]
  );

  return (
    <DashboardContext.Provider value={value}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = React.useContext(DashboardContext);
  if (context === undefined) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return context;
}
