"use client";

import * as React from "react";
import { Activity, Search, Filter, Download, Loader2 } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { LiveFeedTable } from "@/components/dashboard/live-feed-table";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDashboard } from "@/lib/dashboard-context";

export default function LiveFeedPage() {
  const { simulation, allOrders, isLoading } = useDashboard();
  const [filter, setFilter] = React.useState<string>("all");
  const [search, setSearch] = React.useState<string>("");

  // Get orders to display - simulation orders if running, otherwise real orders
  const displayOrders = React.useMemo(() => {
    return simulation.isRunning ? simulation.liveOrders : (allOrders || []);
  }, [simulation.isRunning, simulation.liveOrders, allOrders]);

  const filteredOrders = React.useMemo(() => {
    let orders = displayOrders;

    // Apply status filter
    if (filter === "flagged") {
      orders = orders.filter((o) => o.is_prohibited || o.is_split_shipment_risk);
    } else if (filter === "duty") {
      orders = orders.filter((o) => o.duty_aed && o.duty_aed > 0);
    } else if (filter === "exempt") {
      orders = orders.filter((o) => o.is_exempt);
    }

    // Apply search
    if (search) {
      const searchLower = search.toLowerCase();
      orders = orders.filter(
        (o) =>
          o.order_id.toLowerCase().includes(searchLower) ||
          o.importer_name.toLowerCase().includes(searchLower) ||
          o.product_title.toLowerCase().includes(searchLower)
      );
    }

    return orders;
  }, [displayOrders, filter, search]);

  if (isLoading) {
    return (
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header />
          <main className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="h-8 w-8 animate-spin text-[#DAA520]" />
              <p className="text-muted-foreground">Loading orders...</p>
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
                  <Activity className="h-6 w-6 text-[#DAA520]" />
                  Live Order Feed
                </h1>
                <p className="text-muted-foreground">
                  Real-time monitoring of all incoming shipments
                </p>
              </div>
              <div className="flex items-center gap-2">
                {simulation.isRunning && (
                  <span className="flex items-center gap-2 rounded-full bg-red-500/10 px-4 py-2">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500"></span>
                    </span>
                    <span className="text-sm font-medium text-red-500">LIVE</span>
                  </span>
                )}
              </div>
            </div>

            {/* Filters */}
            <Card>
              <CardContent className="py-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search orders, importers..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="max-w-sm"
                    />
                  </div>
                  <Select value={filter} onValueChange={setFilter}>
                    <SelectTrigger className="w-[180px]">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Orders</SelectItem>
                      <SelectItem value="flagged">Flagged Only</SelectItem>
                      <SelectItem value="duty">Duty Owed</SelectItem>
                      <SelectItem value="exempt">Exempt</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" className="gap-2">
                    <Download className="h-4 w-4" />
                    Export
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Orders Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Orders ({filteredOrders.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <LiveFeedTable orders={filteredOrders} maxRows={100} />
              </CardContent>
            </Card>
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
