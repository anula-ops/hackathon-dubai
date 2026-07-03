"use client";

import * as React from "react";
import { Users, AlertTriangle, Loader2 } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useDashboard } from "@/lib/dashboard-context";
import { formatCurrency, formatNumber } from "@/lib/utils";

export default function IdentityPage() {
  const { simulation, setSelectedOrder, setIsDrawerOpen, realSummary, realData, allOrders, isLoading } = useDashboard();

  // Get orders to display - simulation orders if running, otherwise real orders
  const displayOrders = React.useMemo(() => {
    return simulation.isRunning ? simulation.liveOrders : (allOrders || []);
  }, [simulation.isRunning, simulation.liveOrders, allOrders]);

  // Group orders by importer to find split shipment risks
  const importerGroups = React.useMemo(() => {
    const groups: Record<
      string,
      { orders: typeof displayOrders; totalValue: number; isRisk: boolean }
    > = {};

    displayOrders.forEach((order) => {
      if (!groups[order.importer_name]) {
        groups[order.importer_name] = { orders: [], totalValue: 0, isRisk: false };
      }
      groups[order.importer_name].orders.push(order);
      groups[order.importer_name].totalValue += order.item_value_aed || 0;
      if (order.is_split_shipment_risk) {
        groups[order.importer_name].isRisk = true;
      }
    });

    return Object.entries(groups)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => {
        // Prioritize risks, then by order count
        if (a.isRisk && !b.isRisk) return -1;
        if (!a.isRisk && b.isRisk) return 1;
        return b.orders.length - a.orders.length;
      });
  }, [displayOrders]);

  const riskImporters = importerGroups.filter((g) => g.isRisk);

  // Get summary data from real API
  const identitySummary = realSummary?.level_1_identity;

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
              <p className="text-muted-foreground">Loading identity data...</p>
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
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Users className="h-6 w-6 text-purple-500" />
                  Level 1: Identity Engine
                </h1>
                <p className="text-muted-foreground">
                  Detect split shipment fraud and importer clustering
                </p>
              </div>
              <Badge variant="outline" className="text-lg px-4 py-2 border-purple-500 text-purple-500">
                {riskImporters.length} Flagged Importers
              </Badge>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    Total Importers
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">
                    {formatNumber(identitySummary?.unique_flagged_importers ?? importerGroups.length)}
                  </p>
                </CardContent>
              </Card>

              <Card className="border-purple-500/20 bg-purple-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-purple-500">
                    Split Shipment Risks
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-purple-500">
                    {formatNumber(realData?.overview.split_shipment_flags || riskImporters.length || 0)}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">
                    De Minimis Threshold
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{formatCurrency(1000)}</p>
                </CardContent>
              </Card>
            </div>

            {/* Importer List */}
            <Card>
              <CardHeader>
                <CardTitle>Importer Activity</CardTitle>
                <CardDescription>
                  Click on an importer to view their orders and detect patterns
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-3">
                    {importerGroups.map((group) => (
                      <div
                        key={group.name}
                        className={`p-4 border rounded-lg transition-colors ${
                          group.isRisk
                            ? "border-purple-500/50 bg-purple-500/5"
                            : "hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10">
                              <AvatarFallback
                                className={
                                  group.isRisk
                                    ? "bg-purple-500/20 text-purple-500"
                                    : "bg-[#DAA520]/10 text-[#DAA520]"
                                }
                              >
                                {group.name.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium flex items-center gap-2">
                                {group.name}
                                {group.isRisk && (
                                  <Badge variant="destructive" className="text-xs bg-purple-500">
                                    <AlertTriangle className="h-3 w-3 mr-1" />
                                    SPLIT SHIPMENT
                                  </Badge>
                                )}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {group.orders.length} orders today
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">{formatCurrency(group.totalValue)}</p>
                            <p className="text-xs text-muted-foreground">Daily Total</p>
                          </div>
                        </div>

                        {group.isRisk && (
                          <div className="mt-3 p-3 bg-purple-500/10 rounded-md">
                            <p className="text-xs text-purple-700 dark:text-purple-300">
                              ⚠️ This importer has exceeded the de minimis threshold across
                              multiple shipments. Potential split shipment fraud detected.
                            </p>
                          </div>
                        )}

                        {/* Mini order list */}
                        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                          {group.orders.slice(0, 4).map((order, i) => (
                            <div
                              key={`${order.order_id}-${i}`}
                              className="text-xs p-2 bg-muted rounded cursor-pointer hover:bg-muted/80"
                              onClick={() => {
                                setSelectedOrder(order);
                                setIsDrawerOpen(true);
                              }}
                            >
                              <p className="truncate font-medium">{order.product_title}</p>
                              <p className="text-muted-foreground">
                                {formatCurrency(order.item_value_aed || 0)}
                              </p>
                            </div>
                          ))}
                          {group.orders.length > 4 && (
                            <div className="text-xs p-2 bg-muted rounded flex items-center justify-center text-muted-foreground">
                              +{group.orders.length - 4} more
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
