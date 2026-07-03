"use client";

import * as React from "react";
import { useDashboard } from "@/lib/dashboard-context";
import { Order } from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

interface UseSimulationOptions {
  batchSize?: number;
  intervalMs?: number;
  maxOrders?: number;
}

export function useSimulation(options: UseSimulationOptions = {}) {
  const {
    batchSize = 5,
    intervalMs = 1000,
    maxOrders = 10000,
  } = options;

  const { simulation, allOrders, addLiveOrder, stopSimulation } = useDashboard();
  const intervalRef = React.useRef<NodeJS.Timeout | null>(null);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [simulationOrders, setSimulationOrders] = React.useState<Order[]>([]);
  const [isInitialized, setIsInitialized] = React.useState(false);

  // Initialize simulation orders (fetch more if needed)
  const initialize = React.useCallback(async () => {
    try {
      // Fetch a larger batch of orders for simulation
      const response = await fetch(`${API_BASE}/orders?page=1&page_size=500`);
      const data = await response.json();
      setSimulationOrders(data.orders || []);
      setIsInitialized(true);
    } catch (error) {
      console.error("Failed to initialize simulation:", error);
      // Use allOrders from context as fallback
      setSimulationOrders(allOrders);
      setIsInitialized(true);
    }
  }, [allOrders]);

  // Initialize when component mounts
  React.useEffect(() => {
    if (!isInitialized && allOrders.length > 0) {
      setSimulationOrders(allOrders);
      setIsInitialized(true);
    }
  }, [allOrders, isInitialized]);

  // Reset index when simulation starts
  React.useEffect(() => {
    if (simulation.isRunning) {
      setCurrentIndex(0);
    }
  }, [simulation.isRunning]);

  // Start simulation loop
  React.useEffect(() => {
    if (!simulation.isRunning || simulationOrders.length === 0) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = setInterval(() => {
      const endIndex = Math.min(currentIndex + batchSize, simulationOrders.length, maxOrders);
      
      if (currentIndex >= simulationOrders.length || currentIndex >= maxOrders) {
        stopSimulation();
        return;
      }

      const batch = simulationOrders.slice(currentIndex, endIndex);
      batch.forEach((order, i) => {
        // Add slight delay between each order for animation effect
        setTimeout(() => {
          addLiveOrder(order);
        }, i * 100);
      });

      setCurrentIndex(endIndex);
    }, intervalMs);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [simulation.isRunning, currentIndex, simulationOrders, batchSize, intervalMs, maxOrders, addLiveOrder, stopSimulation]);

  // Reset simulation
  const reset = React.useCallback(() => {
    setCurrentIndex(0);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  return {
    initialize,
    reset,
    isInitialized,
    progress: simulationOrders.length > 0 ? (currentIndex / Math.min(simulationOrders.length, maxOrders)) * 100 : 0,
    totalOrders: simulationOrders.length,
    processedCount: currentIndex,
  };
}
