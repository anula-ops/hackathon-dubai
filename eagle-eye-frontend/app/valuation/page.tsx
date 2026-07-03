"use client";

import * as React from "react";
import { DollarSign, TrendingUp, Loader2 } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { DutyByChapterChart } from "@/components/dashboard/charts";
import { useDashboard } from "@/lib/dashboard-context";
import { formatCurrency, formatNumber } from "@/lib/utils";

export default function ValuationPage() {
  const { simulation, setSelectedOrder, setIsDrawerOpen, deMinimisThreshold, realSummary, realData, allOrders, isLoading } = useDashboard();

  // Get orders to display - memoized to prevent dependency issues
  const displayOrders = React.useMemo(() => {
    return simulation.isRunning ? simulation.liveOrders : (allOrders || []);
  }, [simulation.isRunning, simulation.liveOrders, allOrders]);

  // Calculate totals from display orders
  const totals = React.useMemo(() => {
    const totalDuty = displayOrders.reduce(
      (sum, o) => sum + (o.duty_aed || 0),
      0
    );
    const totalValue = displayOrders.reduce(
      (sum, o) => sum + (o.item_value_aed || 0),
      0
    );
    const exemptOrders = displayOrders.filter((o) => o.is_exempt);
    const taxableOrders = displayOrders.filter(
      (o) => o.duty_aed && o.duty_aed > 0
    );

    return { totalDuty, totalValue, exemptOrders, taxableOrders };
  }, [displayOrders]);

  // Duty by chapter
  const dutyByChapter = React.useMemo(() => {
    const chapters: Record<string, number> = {};
    displayOrders.forEach((order) => {
      // Extract chapter from predicted_hs_code (first 2 digits) or use hs_chapter
      const hsCode = order.predicted_hs_code || order.hs_code;
      const chapter = order.hs_chapter?.toString() || 
                      (hsCode ? hsCode.split('.')[0] : "Other");
      if (!chapters[chapter]) chapters[chapter] = 0;
      chapters[chapter] += order.duty_aed || 0;
    });
    return chapters;
  }, [displayOrders]);

  // Get real summary data
  const valuationSummary = realSummary?.level_3_valuation;

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-green-500" />
              <p className="text-muted-foreground">Loading valuation data...</p>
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
                <DollarSign className="h-6 w-6 text-green-500" />
                Level 3: Valuation Engine
              </h1>
              <p className="text-muted-foreground">
                Duty calculation and de minimis processing
              </p>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-4">
              <Card className="border-green-500/20 bg-green-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-green-500">
                    Total Duty Collected
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-green-500">
                    {formatCurrency(valuationSummary?.total_duty_aed || realData?.overview.total_duty_aed || totals.totalDuty)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Revenue recovered from taxable orders
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    Total Value Processed
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {formatCurrency(valuationSummary?.total_value_aed || totals.totalValue)}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    Exempt Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {formatNumber(valuationSummary?.exempt_orders || totals.exemptOrders.length)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Below de minimis threshold
                  </p>
                </CardContent>
              </Card>

              <Card className="border-[#DAA520]/20 bg-[#DAA520]/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-[#DAA520]">
                    De Minimis Threshold
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-[#DAA520]">
                    {formatCurrency(deMinimisThreshold)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Configurable in Settings
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {/* Duty by Chapter Chart */}
              <DutyByChapterChart
                data={
                  Object.keys(dutyByChapter).length > 0
                    ? dutyByChapter
                    : valuationSummary?.duty_by_top_chapters || {
                        "61": 45000,
                        "62": 65000,
                        "64": 28000,
                        "85": 52000,
                        "95": 18000,
                      }
                }
              />

              {/* Recent Taxable Orders */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-500" />
                    Recent Taxable Orders
                  </CardTitle>
                  <CardDescription>
                    Orders where duty was calculated and applied
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2">
                      {totals.taxableOrders.slice(0, 20).map((order, i) => (
                        <div
                          key={`${order.order_id}-${i}`}
                          className="p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() => {
                            setSelectedOrder(order);
                            setIsDrawerOpen(true);
                          }}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-medium text-sm">{order.product_title}</p>
                              <p className="text-xs text-muted-foreground">
                                {order.importer_name}
                              </p>
                            </div>
                            <Badge className="bg-green-500 text-white">
                              +{formatCurrency(order.duty_aed || 0)}
                            </Badge>
                          </div>
                          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <span className="text-muted-foreground">Value:</span>
                              <span className="ml-1">
                                {formatCurrency(order.item_value_aed || 0)}
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">Rate:</span>
                              <span className="ml-1">
                                {((order.duty_rate || 0) * 100).toFixed(0)}%
                              </span>
                            </div>
                            <div>
                              <span className="text-muted-foreground">HS:</span>
                              <span className="ml-1 font-mono">{order.predicted_hs_code || order.hs_code}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                      {totals.taxableOrders.length === 0 && (
                        <p className="text-center text-muted-foreground py-8">
                          Start the simulation to see taxable orders
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>

            {/* Calculation Method */}
            <Card>
              <CardHeader>
                <CardTitle>Duty Calculation Method</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="p-4 bg-muted rounded-lg">
                    <h4 className="font-medium mb-2">1. Currency Conversion</h4>
                    <p className="text-sm text-muted-foreground">
                      Item price converted from INR to AED using current exchange rate (1 INR = 0.044 AED)
                    </p>
                  </div>
                  <div className="p-4 bg-muted rounded-lg">
                    <h4 className="font-medium mb-2">2. De Minimis Check</h4>
                    <p className="text-sm text-muted-foreground">
                      If daily total for importer is below {formatCurrency(deMinimisThreshold)}, order is marked exempt
                    </p>
                  </div>
                  <div className="p-4 bg-muted rounded-lg">
                    <h4 className="font-medium mb-2">3. Duty Application</h4>
                    <p className="text-sm text-muted-foreground">
                      Duty rate from tariff schedule applied based on HS chapter (typically 5%)
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
