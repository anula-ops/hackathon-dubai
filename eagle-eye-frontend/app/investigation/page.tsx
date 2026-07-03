"use client";

import * as React from "react";
import { FileSearch, Search } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { InvestigatorDrawer } from "@/components/dashboard/investigator-drawer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useDashboard } from "@/lib/dashboard-context";
import { useSimulation } from "@/hooks/use-simulation";
import { formatCurrency, getRiskStatus } from "@/lib/utils";

export default function InvestigationPage() {
  const { simulation, setSelectedOrder, setIsDrawerOpen } = useDashboard();
  const { initialize, isInitialized } = useSimulation();
  const [search, setSearch] = React.useState("");
  const [searchResults, setSearchResults] = React.useState<typeof simulation.liveOrders>([]);

  React.useEffect(() => {
    if (!isInitialized) {
      initialize();
    }
  }, [initialize, isInitialized]);

  const handleSearch = () => {
    if (!search.trim()) {
      setSearchResults([]);
      return;
    }

    const searchLower = search.toLowerCase();
    const results = simulation.liveOrders.filter(
      (o) =>
        o.order_id.toLowerCase().includes(searchLower) ||
        o.importer_name.toLowerCase().includes(searchLower) ||
        o.product_title.toLowerCase().includes(searchLower) ||
        o.hs_code?.toLowerCase().includes(searchLower)
    );
    setSearchResults(results);
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />

      <div className="flex flex-1 flex-col overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-4xl space-y-6">
            {/* Page Header */}
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <FileSearch className="h-6 w-6 text-[#DAA520]" />
                Investigation Tool
              </h1>
              <p className="text-muted-foreground">
                Search and analyze specific orders, importers, or products
              </p>
            </div>

            {/* Search Box */}
            <Card>
              <CardHeader>
                <CardTitle>Search Orders</CardTitle>
                <CardDescription>
                  Search by Order ID, Importer Name, Product, or HS Code
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Enter search query..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                      className="pl-9"
                    />
                  </div>
                  <Button onClick={handleSearch} className="bg-[#DAA520] hover:bg-[#B8860B]">
                    Search
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    Results ({searchResults.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[500px]">
                    <div className="space-y-3">
                      {searchResults.map((order, i) => {
                        const status = getRiskStatus(order);
                        return (
                          <div
                            key={`${order.order_id}-${i}`}
                            className="p-4 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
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
                                <p className="text-xs text-muted-foreground font-mono mt-1">
                                  {order.order_id}
                                </p>
                              </div>
                              <Badge
                                className={
                                  status.variant === "cleared"
                                    ? "bg-green-500"
                                    : status.variant === "duty"
                                    ? "bg-yellow-500 text-black"
                                    : status.variant === "risk"
                                    ? "bg-red-500"
                                    : "bg-purple-500"
                                }
                              >
                                {status.label}
                              </Badge>
                            </div>
                            <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
                              <div>
                                <span className="text-muted-foreground">Value:</span>
                                <span className="ml-1 font-medium">
                                  {formatCurrency(order.item_value_aed || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Duty:</span>
                                <span className="ml-1 font-medium">
                                  {formatCurrency(order.duty_aed || 0)}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">HS:</span>
                                <span className="ml-1 font-mono">{order.predicted_hs_code || order.hs_code || "N/A"}</span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Date:</span>
                                <span className="ml-1">
                                  {new Date(order.date).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            )}

            {search && searchResults.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">No results found for &ldquo;{search}&rdquo;</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Try a different search term or start the simulation to load data
                  </p>
                </CardContent>
              </Card>
            )}

            {!search && (
              <Card>
                <CardContent className="py-12 text-center">
                  <FileSearch className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">Enter a search query to find orders</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    You can search by Order ID, Importer Name, Product Title, or HS Code
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>

      <InvestigatorDrawer />
    </div>
  );
}
