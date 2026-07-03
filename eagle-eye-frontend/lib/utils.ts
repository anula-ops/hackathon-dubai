import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Rounding utility functions
export function roundToDecimals(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

export function formatCurrency(value: number, currency: string = "AED"): string {
  const roundedValue = roundToDecimals(value, 2);
  return new Intl.NumberFormat("en-AE", {
    style: "currency",
    currency: currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundedValue);
}

export function formatNumber(value: number): string {
  const roundedValue = roundToDecimals(value, 0);
  return new Intl.NumberFormat("en-AE").format(roundedValue);
}

export function formatPercentage(value: number, decimals: number = 1): string {
  const percentage = value * 100;
  const rounded = roundToDecimals(percentage, decimals);
  return `${rounded.toFixed(decimals)}%`;
}

export function getRiskBadgeVariant(order: {
  is_prohibited?: boolean;
  is_split_shipment_risk?: boolean;
  duty_aed?: number;
  risk_score?: number;
}): "default" | "secondary" | "destructive" | "outline" {
  if (order.is_prohibited) return "destructive";
  if (order.is_split_shipment_risk) return "outline";
  if (order.duty_aed && order.duty_aed > 0) return "secondary";
  return "default";
}

export function getRiskStatus(order: {
  is_prohibited?: boolean;
  is_split_shipment_risk?: boolean;
  duty_aed?: number;
  is_exempt?: boolean;
}): {
  label: string;
  variant: "cleared" | "duty" | "risk" | "fraud";
  color: string;
} {
  if (order.is_prohibited) {
    return { label: "RISK ALERT", variant: "risk", color: "bg-red-500" };
  }
  if (order.is_split_shipment_risk) {
    return { label: "FRAUD DETECTED", variant: "fraud", color: "bg-purple-500" };
  }
  if (order.duty_aed && order.duty_aed > 0) {
    return { label: "DUTY OWED", variant: "duty", color: "bg-yellow-500" };
  }
  return { label: "CLEARED", variant: "cleared", color: "bg-green-500" };
}

export function calculateRiskScore(order: {
  is_prohibited?: boolean;
  is_split_shipment_risk?: boolean;
  hs_confidence?: number;
  matched_keywords?: string[];
}): number {
  let score = 0;
  
  if (order.is_prohibited) score += 40;
  if (order.is_split_shipment_risk) score += 30;
  if (order.matched_keywords && order.matched_keywords.length > 0) {
    score += order.matched_keywords.length * 10;
  }
  if (order.hs_confidence && order.hs_confidence < 0.7) {
    score += (1 - order.hs_confidence) * 20;
  }
  
  return Math.min(100, score);
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

export function getTimeAgo(date: string | Date): string {
  const now = new Date();
  const past = new Date(date);
  const diffMs = now.getTime() - past.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  return `${diffDay}d ago`;
}

export function generateChartData(data: Record<string, number>): Array<{ name: string; value: number }> {
  return Object.entries(data).map(([name, value]) => ({ name, value }));
}

// Convert INR to AED (approximate rate)
export const INR_TO_AED_RATE = 0.044;

export function inrToAed(inr: number): number {
  return inr * INR_TO_AED_RATE;
}
