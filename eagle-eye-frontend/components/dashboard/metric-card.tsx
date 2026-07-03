"use client";

import * as React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatCurrency, formatNumber, formatPercentage } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: {
    value: number;
    direction: "up" | "down" | "neutral";
  };
  variant?: "default" | "success" | "danger" | "warning" | "purple";
  format?: "number" | "currency" | "percentage" | "string";
  animate?: boolean;
  className?: string;
}

const variantStyles = {
  default: {
    iconBg: "bg-[#DAA520]/10",
    iconColor: "text-[#DAA520]",
    valueColor: "text-foreground",
  },
  success: {
    iconBg: "bg-green-500/10",
    iconColor: "text-green-500",
    valueColor: "text-green-500",
  },
  danger: {
    iconBg: "bg-red-500/10",
    iconColor: "text-red-500",
    valueColor: "text-red-500",
  },
  warning: {
    iconBg: "bg-yellow-500/10",
    iconColor: "text-yellow-500",
    valueColor: "text-yellow-500",
  },
  purple: {
    iconBg: "bg-purple-500/10",
    iconColor: "text-purple-500",
    valueColor: "text-purple-500",
  },
};

export function MetricCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  variant = "default",
  format = "number",
  animate = false,
  className,
}: MetricCardProps) {
  const styles = variantStyles[variant];
  const [displayValue, setDisplayValue] = React.useState(animate ? 0 : value);

  // Animate number counting up
  React.useEffect(() => {
    if (!animate || typeof value !== "number") {
      setDisplayValue(value);
      return;
    }

    const duration = 1000;
    const steps = 30;
    const increment = value / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= value) {
        setDisplayValue(value);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(current));
      }
    }, duration / steps);

    return () => clearInterval(timer);
  }, [value, animate]);

  const formattedValue = React.useMemo(() => {
    if (typeof displayValue === "string") return displayValue;
    switch (format) {
      case "currency":
        return formatCurrency(displayValue as number);
      case "percentage":
        return formatPercentage(displayValue as number, 1);
      default:
        return formatNumber(displayValue as number);
    }
  }, [displayValue, format]);

  return (
    <Card className={cn("relative overflow-hidden", className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {icon && (
          <div
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg",
              styles.iconBg
            )}
          >
            <div className={styles.iconColor}>{icon}</div>
          </div>
        )}
      </CardHeader>
      <CardContent>
        <div
          className={cn(
            "text-2xl font-bold tracking-tight",
            styles.valueColor,
            animate && "animate-count-up"
          )}
        >
          {formattedValue}
        </div>
        <div className="flex items-center justify-between mt-1">
          {subtitle && (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          )}
          {trend && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs font-medium",
                trend.direction === "up" && "text-green-500",
                trend.direction === "down" && "text-red-500",
                trend.direction === "neutral" && "text-muted-foreground"
              )}
            >
              {trend.direction === "up" && <TrendingUp className="h-3 w-3" />}
              {trend.direction === "down" && (
                <TrendingDown className="h-3 w-3" />
              )}
              {trend.direction === "neutral" && <Minus className="h-3 w-3" />}
              {trend.value > 0 ? "+" : ""}
              {trend.value}%
            </div>
          )}
        </div>
      </CardContent>

      {/* Decorative gradient line */}
      <div
        className={cn(
          "absolute bottom-0 left-0 right-0 h-1",
          variant === "default" && "bg-gradient-to-r from-[#DAA520] to-[#F4D03F]",
          variant === "success" && "bg-gradient-to-r from-green-500 to-green-400",
          variant === "danger" && "bg-gradient-to-r from-red-500 to-red-400",
          variant === "warning" && "bg-gradient-to-r from-yellow-500 to-yellow-400",
          variant === "purple" && "bg-gradient-to-r from-purple-500 to-purple-400"
        )}
      />
    </Card>
  );
}
