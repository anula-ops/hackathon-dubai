"use client";

import * as React from "react";
import { Package, Search, Loader2 } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { useDashboard } from "@/lib/dashboard-context";
import { ConfidenceChart } from "@/components/dashboard/charts";
import { formatNumber } from "@/lib/utils";

export default function ClassificationPage() {
  const { simulation, setSelectedOrder, setIsDrawerOpen, realSummary, realData, allOrders, isLoading } = useDashboard();
  const [search, setSearch] = React.useState("");

  // Get orders to display - simulation orders if running, otherwise real orders
  const displayOrders = React.useMemo(() => {
    return simulation.isRunning ? simulation.liveOrders : (allOrders || []);
  }, [simulation.isRunning, simulation.liveOrders, allOrders]);

  // Group by HS chapter
  const chapterGroups = React.useMemo(() => {
    const groups: Record<string, typeof displayOrders> = {};

    displayOrders.forEach((order) => {
      // Extract chapter from predicted_hs_code (first 2 digits) or use hs_chapter
      const hsCode = order.predicted_hs_code || order.hs_code;
      const chapter = order.hs_chapter?.toString() || 
                      (hsCode ? hsCode.split('.')[0] : "Unknown");
      if (!groups[chapter]) {
        groups[chapter] = [];
      }
      groups[chapter].push(order);
    });

    return Object.entries(groups)
      .map(([chapter, orders]) => ({
        chapter,
        orders,
        avgConfidence:
          orders.reduce((sum, o) => sum + (o.hs_confidence || 0), 0) / orders.length,
      }))
      .sort((a, b) => b.orders.length - a.orders.length);
  }, [displayOrders]);

  const filteredOrders = React.useMemo(() => {
    if (!search) return displayOrders;
    const searchLower = search.toLowerCase();
    return displayOrders.filter(
      (o) =>
        o.product_title.toLowerCase().includes(searchLower) ||
        (o.predicted_hs_code || o.hs_code)?.toLowerCase().includes(searchLower)
    );
  }, [displayOrders, search]);

  const lowConfidenceOrders = displayOrders.filter(
    (o) => (o.hs_confidence || 0) < 0.7
  );

  // Get real summary data
  const classificationSummary = realSummary?.level_2_classification;

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
              <p className="text-muted-foreground">Loading classification data...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Page Header */}
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Package className="h-6 w-6 text-blue-500" />
                Level 2: Classification Engine
              </h1>
              <p className="text-muted-foreground">
                AI-powered HS Code prediction using NLP
              </p>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    Items Classified
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {formatNumber(classificationSummary?.total_classified || realData?.overview.total_orders || displayOrders.length)}
                  </p>
                </CardContent>
              </Card>

              <Card className="border-green-500/20 bg-green-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-green-500">
                    Average Confidence
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-green-500">
                    {((classificationSummary?.average_confidence || 0.87) * 100).toFixed(1)}%
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    HS Chapters Covered
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{classificationSummary?.top_10_chapters ? Object.keys(classificationSummary.top_10_chapters).length : chapterGroups.length}</p>
                </CardContent>
              </Card>

              <Card className="border-yellow-500/20 bg-yellow-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-yellow-600">
                    Low Confidence (&lt;70%)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-yellow-600">
                    {formatNumber(classificationSummary?.low_confidence_count || lowConfidenceOrders.length)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Classification Search */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Item Classifications</CardTitle>
                  <CardDescription>
                    Search and review AI-predicted HS codes
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by product or HS code..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-2">
                      {filteredOrders.slice(0, 50).map((order, i) => (
                        <div
                          key={`${order.order_id}-${i}`}
                          className="p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => {
                            setSelectedOrder(order);
                            setIsDrawerOpen(true);
                          }}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium text-sm">{order.product_title}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {order.description || order.product_category}
                              </p>
                            </div>
                            <Badge
                              variant="outline"
                              className="font-mono ml-2 shrink-0"
                            >
                              {order.predicted_hs_code || order.hs_code || "N/A"}
                            </Badge>
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Confidence:</span>
                            <Progress
                              value={(order.hs_confidence || 0) * 100}
                              className={`h-1.5 flex-1 ${
                                (order.hs_confidence || 0) >= 0.7
                                  ? "[&>div]:bg-green-500"
                                  : "[&>div]:bg-yellow-500"
                              }`}
                            />
                            <span className="text-xs font-medium">
                              {((order.hs_confidence || 0) * 100).toFixed(0)}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Chapter Distribution */}
              <div className="space-y-4">
                <ConfidenceChart
                  averageConfidence={classificationSummary?.average_confidence || 0.87}
                  lowConfidenceCount={lowConfidenceOrders.length || classificationSummary?.low_confidence_count || 95}
                  totalClassified={displayOrders.length || classificationSummary?.total_classified || 10000}
                />

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">HS Chapters</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[200px]">
                      <div className="space-y-2">
                        {chapterGroups.slice(0, 10).map((group) => (
                          <div
                            key={group.chapter}
                            className="flex items-center justify-between text-sm"
                          >
                            <span>Chapter {group.chapter}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground">
                                {group.orders.length} items
                              </span>
                              <Badge
                                variant="outline"
                                className={
                                  group.avgConfidence >= 0.7
                                    ? "text-green-500 border-green-500"
                                    : "text-yellow-500 border-yellow-500"
                                }
                              >
                                {(group.avgConfidence * 100).toFixed(0)}%
                              </Badge>
                            </div>
                          </div>
                        ))}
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
