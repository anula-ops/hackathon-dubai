"use client";

import * as React from "react";
import { Bell, Search, User, Play, Pause, RotateCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/lib/dashboard-context";
import { cn } from "@/lib/utils";

interface HeaderProps {
  className?: string;
}

export function Header({ className }: HeaderProps) {
  const { simulation, startSimulation, stopSimulation, resetToRealData, realData, isLoading } = useDashboard();
  const [isResetting, setIsResetting] = React.useState(false);

  const handleReset = async () => {
    setIsResetting(true);
    try {
      await resetToRealData();
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-50 flex h-16 items-center justify-between border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-6",
        className
      )}
    >
      {/* Left side - Title and status */}
      <div className="flex items-center gap-4">
        <div>
          <h1 className="text-lg font-semibold text-foreground">
            MIJASS Command Center
          </h1>
          <p className="text-xs text-muted-foreground">
            {realData ? `${realData.overview.total_orders.toLocaleString()} orders • Real-time Customs Intelligence` : "Real-time Customs Intelligence Platform"}
          </p>
        </div>

        {/* Live indicator */}
        {simulation.isRunning && (
          <div className="flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-1">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
            </span>
            <span className="text-xs font-medium text-red-500">SIMULATING</span>
          </div>
        )}
        
        {/* Data loaded indicator */}
        {!simulation.isRunning && realData && (
          <div className="flex items-center gap-2 rounded-full bg-green-500/10 px-3 py-1">
            <span className="relative flex h-2 w-2">
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500"></span>
            </span>
            <span className="text-xs font-medium text-green-600">LIVE DATA</span>
          </div>
        )}
      </div>

      {/* Center - Simulation Controls */}
      <div className="flex items-center gap-2">
        {!simulation.isRunning ? (
          <Button
            onClick={startSimulation}
            className="gap-2 bg-[#DAA520] hover:bg-[#B8860B] text-white"
            disabled={isLoading}
          >
            <Play className="h-4 w-4" />
            Start Simulation
          </Button>
        ) : (
          <Button
            onClick={stopSimulation}
            variant="destructive"
            className="gap-2"
          >
            <Pause className="h-4 w-4" />
            Stop Simulation
          </Button>
        )}
        <Button
          onClick={handleReset}
          variant="outline"
          className="gap-2"
          disabled={isResetting || isLoading}
        >
          {isResetting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RotateCcw className="h-4 w-4" />
          )}
          Reset
        </Button>
      </div>

      {/* Right side - Search and actions */}
      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search orders..."
            className="h-9 w-64 rounded-lg border border-input bg-background pl-9 pr-4 text-sm outline-none focus:border-[#DAA520] focus:ring-1 focus:ring-[#DAA520]"
          />
        </div>

        {/* Notifications */}
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9"
        >
          <Bell className="h-4 w-4" />
          {(realData?.overview.prohibited_flags || 0) > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-medium text-white">
              {(realData?.overview.prohibited_flags || 0) > 99 ? "99+" : realData?.overview.prohibited_flags}
            </span>
          )}
        </Button>

        {/* User */}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-full"
        >
          <User className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
