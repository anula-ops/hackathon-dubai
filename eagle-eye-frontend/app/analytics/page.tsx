"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { MetricCard } from "@/components/dashboard/metric-card";
import {
  DutyByChapterChart,
  VolumeRiskChart,
  RiskDistributionChart,
  TopImportersChart,
  ConfidenceChart,
} from "@/components/dashboard/charts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboard } from "@/lib/dashboard-context";
import {
  Package,
  DollarSign,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { formatPercentage, formatNumber, roundToDecimals } from "@/lib/utils";

export default function AnalyticsPage() {
  const { realData, realSummary, isLoading } = useDashboard();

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
                <TrendingUp className="h-6 w-6 text-[#DAA520]" />
                Analytics Dashboard
              </h1>
              <p className="text-muted-foreground">
                Comprehensive insights across all four intelligence engines
              </p>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                title="Total Processed"
                value={realData?.overview.total_orders || 0}
                icon={<Package className="h-4 w-4" />}
              />
              <MetricCard
                title="Total Duty Collected"
                value={realData?.overview.total_duty_aed || 0}
                format="currency"
                icon={<DollarSign className="h-4 w-4" />}
                variant="success"
              />
              <MetricCard
                title="Orders Exempt"
                value={realSummary?.level_3_valuation.exempt_orders || 0}
                icon={<CheckCircle className="h-4 w-4" />}
              />
              <MetricCard
                title="Items Flagged"
                value={(realData?.overview.prohibited_flags || 0) + (realData?.overview.split_shipment_flags || 0)}
                icon={<XCircle className="h-4 w-4" />}
                variant="danger"
              />
            </div>

            {/* Charts Grid */}
            <div className="grid gap-4 lg:grid-cols-2">
              <DutyByChapterChart
                data={
                  realSummary?.level_3_valuation.duty_by_top_chapters || {}
                }
              />
              <RiskDistributionChart
                data={
                  realSummary?.level_4_protection.category_breakdown 
                    ? [
                        { category: "High Value", count: realSummary.level_4_protection.category_breakdown.high_value },
                        { category: "Dangerous Goods", count: realSummary.level_4_protection.category_breakdown.dangerous_goods },
                        { category: "Restricted Items", count: realSummary.level_4_protection.category_breakdown.restricted_items },
                      ]
                    : []
                }
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <VolumeRiskChart
                data={
                  realData?.daily_trends?.map(trend => ({
                    hour: trend.date,
                    count: trend.order_count,
                    risks: 0,
                  })) || []
                }
              />
              <TopImportersChart
                data={
                  Object.entries(realData?.top_importers || {})
                    .map(([name, total_value]) => ({
                      name,
                      orders: 0,
                      total_value,
                    }))
                    .slice(0, 5) || []
                }
              />
            </div>

            {/* Level Summaries */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-purple-500">
                    L1: Identity Engine
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    {realSummary?.level_1_identity.split_shipment_cases || 0}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Split shipments detected
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-blue-500">
                    L2: Classification
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    {formatPercentage(realSummary?.level_2_classification.average_confidence || 0, 1)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Average HS confidence
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-green-500">
                    L3: Valuation
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    AED {formatNumber(roundToDecimals((realData?.overview.total_duty_aed || 0) / 1000, 0))}K
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Revenue recovered
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-red-500">
                    L4: Protection
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">
                    {realData?.overview.prohibited_flags || 0}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Prohibited items blocked
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Confidence Distribution */}
            <div className="grid gap-4 lg:grid-cols-3">
              <ConfidenceChart
                averageConfidence={realSummary?.level_2_classification.average_confidence || 0}
                lowConfidenceCount={realSummary?.level_2_classification.low_confidence_count || 0}
                totalClassified={realSummary?.level_2_classification.total_classified || 0}
              />
            </div>
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
