"use client";

import * as React from "react";
import { AlertTriangle, Shield, XCircle, AlertCircle, Loader2 } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useDashboard } from "@/lib/dashboard-context";
import { formatCurrency, formatNumber } from "@/lib/utils";

export default function AlertsPage() {
  const { simulation, setSelectedOrder, setIsDrawerOpen, realData, flaggedOrders: contextFlaggedOrders, allOrders, isLoading } = useDashboard();

  // Get orders to display
  const displayOrders = React.useMemo(() => {
    return simulation.isRunning ? simulation.liveOrders : (allOrders || []);
  }, [simulation.isRunning, simulation.liveOrders, allOrders]);

  // Use flaggedOrders from context if available, otherwise filter from display orders
  const flaggedOrders = React.useMemo(() => {
    if (!simulation.isRunning && contextFlaggedOrders && contextFlaggedOrders.length > 0) {
      return contextFlaggedOrders;
    }
    return displayOrders.filter(
      (o) => o.is_prohibited || o.is_split_shipment_risk
    );
  }, [simulation.isRunning, displayOrders, contextFlaggedOrders]);

  const prohibitedOrders = flaggedOrders.filter((o) => o.is_prohibited);
  const splitShipmentOrders = flaggedOrders.filter((o) => o.is_split_shipment_risk);

  const handleOrderClick = (order: typeof flaggedOrders[0]) => {
    setSelectedOrder(order);
    setIsDrawerOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-red-500" />
              <p className="text-muted-foreground">Loading alerts...</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // Use real data counts when available
  const prohibitedCount = realData?.overview.prohibited_flags || prohibitedOrders.length;
  const splitShipmentCount = realData?.overview.split_shipment_flags || splitShipmentOrders.length;
  const totalAlerts = prohibitedCount + splitShipmentCount;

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
                  <AlertTriangle className="h-6 w-6 text-red-500" />
                  Risk Alerts
                </h1>
                <p className="text-muted-foreground">
                  Security threats and flagged shipments requiring attention
                </p>
              </div>
              <Badge variant="destructive" className="text-lg px-4 py-2">
                {formatNumber(totalAlerts)} Active Alerts
              </Badge>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="border-red-500/20 bg-red-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm text-red-500">
                    <XCircle className="h-4 w-4" />
                    Prohibited Items
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-red-500">
                    {formatNumber(prohibitedCount)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Items flagged by Level 4 Protection Engine
                  </p>
                </CardContent>
              </Card>

              <Card className="border-purple-500/20 bg-purple-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm text-purple-500">
                    <AlertCircle className="h-4 w-4" />
                    Split Shipment Fraud
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-purple-500">
                    {formatNumber(splitShipmentCount)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Importers evading de minimis limits
                  </p>
                </CardContent>
              </Card>

              <Card className="border-[#DAA520]/20 bg-[#DAA520]/5">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm text-[#DAA520]">
                    <Shield className="h-4 w-4" />
                    Total Value at Risk
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold text-[#DAA520]">
                    {formatCurrency(
                      flaggedOrders.reduce((sum, o) => sum + (o.item_value_aed || 0), 0)
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Combined value of flagged shipments
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Alerts List */}
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Prohibited Items */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-red-500">
                    <XCircle className="h-5 w-5" />
                    Prohibited / Restricted Items
                  </CardTitle>
                  <CardDescription>
                    Items flagged by the risk screening engine
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-3">
                      {prohibitedOrders.length === 0 ? (
                        <Alert>
                          <Shield className="h-4 w-4" />
                          <AlertTitle>No Prohibited Items</AlertTitle>
                          <AlertDescription>
                            Start the simulation to see flagged items appear here.
                          </AlertDescription>
                        </Alert>
                      ) : (
                        prohibitedOrders.map((order, i) => (
                          <div
                            key={`${order.order_id}-${i}`}
                            className="p-4 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => handleOrderClick(order)}
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium text-sm">{order.product_title}</p>
                                <p className="text-xs text-muted-foreground">
                                  {order.importer_name}
                                </p>
                              </div>
                              <Badge variant="destructive">PROHIBITED</Badge>
                            </div>
                            {order.matched_keywords && order.matched_keywords.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {order.matched_keywords.map((kw, idx) => (
                                  <Badge key={idx} variant="outline" className="text-xs">
                                    {kw}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            <div className="mt-2 text-xs text-muted-foreground">
                              Value: {formatCurrency(order.item_value_aed || 0)}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Split Shipments */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-purple-500">
                    <AlertCircle className="h-5 w-5" />
                    Split Shipment Fraud
                  </CardTitle>
                  <CardDescription>
                    Importers detected splitting orders to evade duties
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-3">
                      {splitShipmentOrders.length === 0 ? (
                        <Alert>
                          <Shield className="h-4 w-4" />
                          <AlertTitle>No Split Shipment Fraud</AlertTitle>
                          <AlertDescription>
                            Start the simulation to see flagged importers appear here.
                          </AlertDescription>
                        </Alert>
                      ) : (
                        splitShipmentOrders.map((order, i) => (
                          <div
                            key={`${order.order_id}-${i}`}
                            className="p-4 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => handleOrderClick(order)}
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium text-sm">{order.importer_name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {order.product_title}
                                </p>
                              </div>
                              <Badge className="bg-purple-500">FRAUD</Badge>
                            </div>
                            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <span className="text-muted-foreground">Daily Total:</span>
                                <span className="ml-1 font-medium">
                                  {formatCurrency(order.daily_total_aed || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">This Order:</span>
                                <span className="ml-1 font-medium">
                                  {formatCurrency(order.item_value_aed || 0)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
