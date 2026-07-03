"use client";

import * as React from "react";
import {
  Package,
  DollarSign,
  Shield,
  Users,
  TrendingUp,
  Activity,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MetricCard } from "@/components/dashboard/metric-card";
import { LiveFeedTable } from "@/components/dashboard/live-feed-table";
import { DutyByChapterChart, VolumeRiskChart, RiskDistributionChart, TopImportersChart } from "@/components/dashboard/charts";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { ConfigurationPanel } from "@/components/dashboard/configuration-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { useDashboard } from "@/lib/dashboard-context";
import { useSimulation } from "@/hooks/use-simulation";
import { formatNumber, formatPercentage } from "@/lib/utils";

export default function DashboardPage() {
  const { simulation, realData, realSummary, allOrders, isLoading } = useDashboard();
  const { initialize, isInitialized, progress, processedCount } = useSimulation({
    batchSize: 3,
    intervalMs: 800,
  });

  // Initialize simulation data on mount
  React.useEffect(() => {
    if (!isInitialized) {
      initialize();
    }
  }, [initialize, isInitialized]);

  // Use real data when available and not simulating, otherwise show simulation data
  const displayStats = React.useMemo(() => {
    if (simulation.isRunning) {
      // During simulation, show running totals
      return {
        totalOrders: simulation.totalProcessed || 0,
        revenueRecovered: simulation.revenueRecovered || 0,
        securityThreats: simulation.securityThreats || 0,
        splitShipmentRisks: simulation.splitShipmentRisks || 0,
      };
    }
    
    // Show real data from API
    if (realData) {
      return {
        totalOrders: realData.overview.total_orders,
        revenueRecovered: realData.overview.total_duty_aed,
        securityThreats: realData.overview.prohibited_flags,
        splitShipmentRisks: realData.overview.split_shipment_flags,
      };
    }
    
    // Fallback
    return {
      totalOrders: 0,
      revenueRecovered: 0,
      securityThreats: 0,
      splitShipmentRisks: 0,
    };
  }, [simulation, realData]);

  // Convert real data for charts
  const chartData = React.useMemo(() => {
    if (!realData) return null;
    
    // Duty by chapter - convert from top_hs_chapters array
    const dutyByChapter: Record<string, number> = {};
    if (Array.isArray(realData.top_hs_chapters)) {
      realData.top_hs_chapters.forEach((ch) => {
        dutyByChapter[ch.hs_chapter] = ch.total_duty;
      });
    }
    
    // Risk distribution from real data
    const riskDistribution = [
      { category: "Prohibited Items", count: realData.overview.prohibited_flags },
      { category: "Split Shipments", count: realData.overview.split_shipment_flags },
      { category: "Dangerous Goods", count: realData.risk_breakdown?.dangerous_goods || 0 },
      { category: "High Value", count: realData.risk_breakdown?.high_value || 0 },
    ];
    
    // Daily volume trends
    const hourlyVolume = realData.daily_trends?.map((trend) => ({
      hour: trend.date,
      count: trend.order_count,
      risks: Math.floor(trend.order_count * 0.05), // Approximate risk count
    })) || [];
    
    // Top importers - convert from array
    const topImporters = Array.isArray(realData.top_importers) 
      ? realData.top_importers.map((imp) => ({
          name: imp.importer_id,
          orders: imp.order_count,
          total_value: imp.total_value,
        }))
      : [];
    
    return { dutyByChapter, riskDistribution, hourlyVolume, topImporters };
  }, [realData]);

  // Get display orders - show real orders when not simulating
  const displayOrders = simulation.isRunning ? simulation.liveOrders : (allOrders?.slice(0, 20) || []);

  // Loading state
  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-[#DAA520]" />
              <p className="text-muted-foreground">Loading dashboard data...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <Header />

        {/* Dashboard Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Simulation Progress Bar - only show when running */}
            {simulation.isRunning && (
              <Card className="border-[#DAA520]/20 bg-[#DAA520]/5">
                <CardContent className="py-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-[#DAA520] animate-pulse" />
                      <span className="text-sm font-medium">Simulation Running</span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {formatNumber(processedCount)} orders processed
                    </span>
                  </div>
                  <Progress value={progress} className="h-2 [&>div]:bg-[#DAA520]" />
                </CardContent>
              </Card>
            )}

            {/* Top Metric Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Total Orders Processed"
                value={displayStats.totalOrders}
                subtitle="All shipments analyzed"
                icon={<Package className="h-4 w-4" />}
                animate={simulation.isRunning}
              />
              <MetricCard
                title="Revenue Recovered (L3)"
                value={displayStats.revenueRecovered}
                subtitle="Duty collected from valuation"
                icon={<DollarSign className="h-4 w-4" />}
                variant="success"
                format="currency"
                animate={simulation.isRunning}
              />
              <MetricCard
                title="Security Threats (L4)"
                value={displayStats.securityThreats}
                subtitle={`${formatNumber(displayStats.securityThreats)} flagged — ${formatPercentage(
                  displayStats.totalOrders ? displayStats.securityThreats / displayStats.totalOrders : 0,
                  1
                )} of orders`}
                icon={<Shield className="h-4 w-4" />}
                variant="danger"
                animate={simulation.isRunning}
              />
              <MetricCard
                title="Split Shipment Rings (L1)"
                value={displayStats.splitShipmentRisks}
                subtitle="Importers caught evading limits"
                icon={<Users className="h-4 w-4" />}
                variant="purple"
                animate={simulation.isRunning}
              />
            </div>

            {/* Main Content Tabs */}
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList className="bg-muted">
                <TabsTrigger value="overview" className="data-[state=active]:bg-[#DAA520] data-[state=active]:text-white">
                  Overview
                </TabsTrigger>
                <TabsTrigger value="live-feed" className="data-[state=active]:bg-[#DAA520] data-[state=active]:text-white">
                  Live Feed
                </TabsTrigger>
                <TabsTrigger value="analytics" className="data-[state=active]:bg-[#DAA520] data-[state=active]:text-white">
                  Analytics
                </TabsTrigger>
                <TabsTrigger value="settings" className="data-[state=active]:bg-[#DAA520] data-[state=active]:text-white">
                  Settings
                </TabsTrigger>
              </TabsList>

              {/* Overview Tab */}
              <TabsContent value="overview" className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-3">
                  {/* Live Feed */}
                  <Card className="lg:col-span-2">
                    <CardHeader className="flex flex-row items-center justify-between">
                      <CardTitle className="text-base font-semibold flex items-center gap-2">
                        <Activity className="h-4 w-4 text-[#DAA520]" />
                        {simulation.isRunning ? "Live Order Feed" : "Recent Orders"}
                      </CardTitle>
                      {simulation.isRunning && (
                        <span className="flex items-center gap-1 text-xs text-red-500">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                          </span>
                          SIMULATING
                        </span>
                      )}
                    </CardHeader>
                    <CardContent>
                      <LiveFeedTable orders={displayOrders} maxRows={10} />
                    </CardContent>
                  </Card>

                  {/* Quick Stats */}
                  <div className="space-y-4">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-[#DAA520]" />
                          Quick Stats
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Avg Confidence</span>
                          <span className="text-sm font-medium">
                            {formatPercentage(realSummary?.level_2_classification?.average_confidence || 0.87, 1)}
                          </span>
                        </div>
                        <Progress 
                          value={(realSummary?.level_2_classification?.average_confidence || 0.87) * 100} 
                          className="h-2 [&>div]:bg-green-500" 
                        />
                        
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Exempt Orders</span>
                          <span className="text-sm font-medium">
                            {formatNumber(realSummary?.level_3_valuation?.exempt_orders || 0)}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Prohibited Items</span>
                          <span className="text-sm font-medium text-red-500">
                            {formatNumber(realData?.overview.prohibited_flags || 0)}
                          </span>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base font-semibold flex items-center gap-2">
                          <CheckCircle className="h-4 w-4 text-green-500" />
                          System Status
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {[
                          { name: "L1: Identity Engine", status: "active" },
                          { name: "L2: Classification", status: "active" },
                          { name: "L3: Valuation", status: "active" },
                          { name: "L4: Protection", status: "active" },
                        ].map((engine) => (
                          <div key={engine.name} className="flex items-center justify-between">
                            <span className="text-sm">{engine.name}</span>
                            <span className="flex items-center gap-1 text-xs text-green-500">
                              <span className="h-2 w-2 rounded-full bg-green-500" />
                              Active
                            </span>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  </div>
                </div>

                {/* Charts Row */}
                <div className="grid gap-4 lg:grid-cols-2">
                  <DutyByChapterChart data={chartData?.dutyByChapter || { "61": 45000, "62": 65000, "64": 28000, "85": 52000, "95": 18000 }} />
                  <VolumeRiskChart data={chartData?.hourlyVolume || [
                    { hour: "Day 1", count: 350, risks: 15 },
                    { hour: "Day 2", count: 420, risks: 22 },
                    { hour: "Day 3", count: 380, risks: 18 },
                    { hour: "Day 4", count: 510, risks: 28 },
                    { hour: "Day 5", count: 450, risks: 20 },
                    { hour: "Day 6", count: 320, risks: 12 },
                    { hour: "Day 7", count: 280, risks: 10 },
                  ]} />
                </div>
              </TabsContent>

              {/* Live Feed Tab */}
              <TabsContent value="live-feed">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-5 w-5 text-[#DAA520]" />
                      {simulation.isRunning ? "Real-Time Order Monitor" : "All Orders"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <LiveFeedTable orders={simulation.isRunning ? simulation.liveOrders : (allOrders || [])} maxRows={50} />
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Analytics Tab */}
              <TabsContent value="analytics" className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-2">
                  <DutyByChapterChart data={chartData?.dutyByChapter || { "61": 45000, "62": 65000, "64": 28000, "85": 52000, "95": 18000 }} />
                  <RiskDistributionChart data={chartData?.riskDistribution || [
                    { category: "Prohibited Items", count: 65 },
                    { category: "Split Shipments", count: 85 },
                    { category: "High Risk", count: 120 },
                    { category: "Medium Risk", count: 95 },
                  ]} />
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <VolumeRiskChart data={chartData?.hourlyVolume || [
                    { hour: "Day 1", count: 350, risks: 15 },
                    { hour: "Day 2", count: 420, risks: 22 },
                    { hour: "Day 3", count: 380, risks: 18 },
                    { hour: "Day 4", count: 510, risks: 28 },
                    { hour: "Day 5", count: 450, risks: 20 },
                    { hour: "Day 6", count: 320, risks: 12 },
                    { hour: "Day 7", count: 280, risks: 10 },
                  ]} />
                  <TopImportersChart data={chartData?.topImporters || [
                    { name: "Ahmed Trading LLC", orders: 150, total_value: 250000 },
                    { name: "Dubai Imports Co", orders: 120, total_value: 180000 },
                    { name: "Global Commerce FZE", orders: 95, total_value: 150000 },
                    { name: "Emirates Retail Group", orders: 80, total_value: 120000 },
                    { name: "Al Maktoum Enterprises", orders: 65, total_value: 95000 },
                  ]} />
                </div>
              </TabsContent>

              {/* Settings Tab */}
              <TabsContent value="settings">
                <ConfigurationPanel />
              </TabsContent>
            </Tabs>
          </div>
        </main>
      </div>

      {/* Investigator Drawer */}
      <InvestigatorDrawer />
    </div>
  );
}
