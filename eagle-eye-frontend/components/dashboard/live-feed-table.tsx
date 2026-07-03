"use client";

import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Order } from "@/lib/api";
import { useDashboard } from "@/lib/dashboard-context";
import { cn, formatCurrency, truncateText, getRiskStatus, calculateRiskScore } from "@/lib/utils";

interface LiveFeedTableProps {
  orders: Order[];
  isLoading?: boolean;
  maxRows?: number;
  onRowClick?: (order: Order) => void;
  className?: string;
}

function StatusBadge({ order }: { order: Order }) {
  const status = getRiskStatus(order);
  
  return (
    <Badge
      className={cn(
        "font-medium text-[10px] uppercase tracking-wider",
        status.variant === "cleared" && "bg-green-500/10 text-green-500 hover:bg-green-500/20",
        status.variant === "duty" && "bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20",
        status.variant === "risk" && "bg-red-500/10 text-red-500 hover:bg-red-500/20",
        status.variant === "fraud" && "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20"
      )}
    >
      {status.label}
    </Badge>
  );
}

function RiskScoreBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-16 rounded-full bg-muted overflow-hidden">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            score < 30 && "bg-green-500",
            score >= 30 && score < 60 && "bg-yellow-500",
            score >= 60 && "bg-red-500"
          )}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground">{score}</span>
    </div>
  );
}

function ImporterHoverCard({ order }: { order: Order }) {
  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <button className="flex items-center gap-2 hover:underline text-left">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="text-[10px] bg-[#DAA520]/10 text-[#DAA520]">
              {order.importer_name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="text-sm font-medium">
            {truncateText(order.importer_name, 20)}
          </span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="w-80" align="start">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-[#DAA520]/10 text-[#DAA520]">
                {order.importer_name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-semibold">{order.importer_name}</p>
              <p className="text-xs text-muted-foreground">Importer</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t">
            <div>
              <p className="text-xs text-muted-foreground">Today&apos;s Orders</p>
              <p className="text-sm font-medium">
                {order.daily_total_aed ? Math.floor(order.daily_total_aed / 100) : 1}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Value</p>
              <p className="text-sm font-medium">
                {formatCurrency(order.daily_total_aed || order.item_value_aed || 0)}
              </p>
            </div>
            {order.is_split_shipment_risk && (
              <div className="col-span-2">
                <Badge variant="destructive" className="text-xs">
                  ⚠️ Split Shipment Risk Detected
                </Badge>
              </div>
            )}
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

export function LiveFeedTable({
  orders,
  isLoading = false,
  maxRows = 20,
  onRowClick,
  className,
}: LiveFeedTableProps) {
  const { setSelectedOrder, setIsDrawerOpen } = useDashboard();

  const handleRowClick = (order: Order) => {
    setSelectedOrder(order);
    setIsDrawerOpen(true);
    onRowClick?.(order);
  };

  if (isLoading) {
    return (
      <div className={cn("space-y-3", className)}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 p-3 rounded-lg border">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className={cn("flex flex-col items-center justify-center py-12", className)}>
        <div className="text-muted-foreground text-center">
          <p className="text-lg font-medium">No orders to display</p>
          <p className="text-sm">Start the simulation to see live data</p>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className={cn("h-[500px]", className)}>
      <Table>
        <TableHeader className="sticky top-0 bg-background z-10">
          <TableRow>
            <TableHead className="w-[100px]">Time</TableHead>
            <TableHead className="w-[120px]">Order ID</TableHead>
            <TableHead>Importer</TableHead>
            <TableHead className="hidden md:table-cell">Item</TableHead>
            <TableHead className="w-[100px]">Risk</TableHead>
            <TableHead className="w-[120px]">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.slice(0, maxRows).map((order, index) => {
            const riskScore = calculateRiskScore(order);
            const isNew = index < 5;

            return (
              <TableRow
                key={`${order.order_id}-${index}`}
                className={cn(
                  "cursor-pointer transition-all hover:bg-muted/50",
                  isNew && "animate-slide-in",
                  order.is_prohibited && "bg-red-500/5",
                  order.is_split_shipment_risk && "bg-purple-500/5"
                )}
                onClick={() => handleRowClick(order)}
              >
                <TableCell className="text-xs text-muted-foreground font-mono">
                  {new Date(order.date).toLocaleTimeString("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {order.order_id.slice(0, 12)}...
                </TableCell>
                <TableCell>
                  <ImporterHoverCard order={order} />
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <div className="max-w-[200px]">
                    <p className="text-sm truncate">{order.product_title}</p>
                    {(order.predicted_hs_code || order.hs_code) && (
                      <p className="text-xs text-muted-foreground">
                        HS: {order.predicted_hs_code || order.hs_code}
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <RiskScoreBar score={riskScore} />
                </TableCell>
                <TableCell>
                  <StatusBadge order={order} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </ScrollArea>
  );
}
