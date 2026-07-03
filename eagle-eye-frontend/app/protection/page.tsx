"use client";

import * as React from "react";
import { Shield, XCircle, AlertTriangle, Search, Loader2 } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RiskDistributionChart } from "@/components/dashboard/charts";
import { useDashboard } from "@/lib/dashboard-context";
import { formatNumber } from "@/lib/utils";

export default function ProtectionPage() {
  const { simulation, setSelectedOrder, setIsDrawerOpen, realSummary, realData, allOrders, flaggedOrders, isLoading } = useDashboard();
  const [search, setSearch] = React.useState("");

  // Get orders to display
  const displayOrders = React.useMemo(() => {
    return simulation.isRunning ? simulation.liveOrders : (allOrders || []);
  }, [simulation.isRunning, simulation.liveOrders, allOrders]);

  // Get prohibited and flagged orders - use flaggedOrders from context if available
  const prohibitedOrders = React.useMemo(() => {
    if (!simulation.isRunning && flaggedOrders && flaggedOrders.length > 0) {
      return flaggedOrders.filter((o) => o.is_prohibited);
    }
    return displayOrders.filter((o) => o.is_prohibited);
  }, [simulation.isRunning, displayOrders, flaggedOrders]);

  // Count keywords
  const keywordCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    prohibitedOrders.forEach((order) => {
      order.matched_keywords?.forEach((kw) => {
        counts[kw] = (counts[kw] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .map(([keyword, count]) => ({ keyword, count }))
      .sort((a, b) => b.count - a.count);
  }, [prohibitedOrders]);

  // Filter by search
  const filteredOrders = React.useMemo(() => {
    if (!search) return prohibitedOrders;
    const searchLower = search.toLowerCase();
    return prohibitedOrders.filter(
      (o) =>
        o.product_title.toLowerCase().includes(searchLower) ||
        o.matched_keywords?.some((k) => k.toLowerCase().includes(searchLower))
    );
  }, [prohibitedOrders, search]);

  // Get real summary data
  const protectionSummary = realSummary?.level_4_protection;

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-red-500" />
              <p className="text-muted-foreground">Loading protection data...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const prohibitedCount = realData?.overview.prohibited_flags || prohibitedOrders.length;

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Page Header */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Shield className="h-6 w-6 text-red-500" />
                  Level 4: Protection Engine
                </h1>
                <p className="text-muted-foreground">
                  Risk screening for prohibited and restricted goods
                </p>
              </div>
              {prohibitedCount > 0 && (
                <Badge variant="destructive" className="text-lg px-4 py-2">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  {formatNumber(prohibitedCount)} Threats Detected
                </Badge>
              )}
            </div>

            {/* Alert Banner */}
            {prohibitedCount > 0 && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertTitle>Security Alert</AlertTitle>
                <AlertDescription>
                  {formatNumber(prohibitedCount)} items have been flagged as potentially prohibited
                  or restricted. These require manual review before clearance.
                </AlertDescription>
              </Alert>
            )}

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="border-red-500/20 bg-red-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-red-500">
                    Prohibited Items
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-red-500">
                    {formatNumber(prohibitedCount)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Items requiring intervention
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    Risk Keywords Matched
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{keywordCounts.length}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Unique keywords triggered
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    Screening Rate
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {(
                      (prohibitedOrders.length / Math.max(simulation.liveOrders.length, 1)) *
                      100
                    ).toFixed(1)}%
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Of total orders flagged
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Flagged Items List */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <XCircle className="h-5 w-5 text-red-500" />
                    Flagged Items
                  </CardTitle>
                  <CardDescription>
                    Items matching risk keywords from intelligence database
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search flagged items..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-3">
                      {filteredOrders.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                          {search
                            ? "No matching items found"
                            : "No prohibited items detected. Start the simulation to see flagged items."}
                        </div>
                      ) : (
                        filteredOrders.map((order, i) => (
                          <div
                            key={`${order.order_id}-${i}`}
                            className="p-4 border border-red-500/20 bg-red-500/5 rounded-lg cursor-pointer hover:bg-red-500/10 transition-colors"
                            onClick={() => {
                              setSelectedOrder(order);
                              setIsDrawerOpen(true);
                            }}
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium">{order.product_title}</p>
                                <p className="text-sm text-muted-foreground">
                                  {order.importer_name}
                                </p>
                              </div>
                              <Badge variant="destructive">
                                <XCircle className="h-3 w-3 mr-1" />
                                PROHIBITED
                              </Badge>
                            </div>
                            {order.matched_keywords && order.matched_keywords.length > 0 && (
                              <div className="mt-3">
                                <p className="text-xs text-red-500 font-medium mb-1">
                                  Matched Keywords:
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {order.matched_keywords.map((kw, idx) => (
                                    <Badge
                                      key={idx}
                                      variant="outline"
                                      className="text-xs border-red-500/50"
                                    >
                                      {kw}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                            {order.risk_category && (
                              <p className="mt-2 text-xs text-muted-foreground">
                                Category: {order.risk_category}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Sidebar - Keywords & Distribution */}
              <div className="space-y-4">
                <RiskDistributionChart
                  data={
                    protectionSummary?.category_breakdown
                      ? [
                          { category: "High Value", count: protectionSummary.category_breakdown.high_value },
                          { category: "Dangerous Goods", count: protectionSummary.category_breakdown.dangerous_goods },
                          { category: "Restricted Items", count: protectionSummary.category_breakdown.restricted_items },
                        ]
                      : [
                          { category: "Prohibited Items", count: 65 },
                          { category: "Split Shipments", count: 85 },
                          { category: "High Value", count: 120 },
                          { category: "Low Confidence", count: 95 },
                        ]
                  }
                />

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Top Risk Keywords</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[200px]">
                      <div className="space-y-2">
                        {keywordCounts.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            No keywords triggered yet
                          </p>
                        ) : (
                          keywordCounts.slice(0, 15).map(({ keyword, count }) => (
                            <div
                              key={keyword}
                              className="flex items-center justify-between text-sm"
                            >
                              <span className="truncate">{keyword}</span>
                              <Badge variant="outline">{count}</Badge>
                            </div>
                          ))
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
