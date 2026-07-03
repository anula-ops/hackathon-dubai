"use client";

import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  Package,
  Calculator,
  Shield,
  Users,
  FileText,
  ExternalLink,
  Copy,
} from "lucide-react";
import { Order } from "@/lib/api";
import { useDashboard } from "@/lib/dashboard-context";
import { cn, formatCurrency, getRiskStatus, calculateRiskScore } from "@/lib/utils";
import { toast } from "sonner";

interface InvestigatorDrawerProps {
  className?: string;
}

function Section({
  title,
  icon: Icon,
  children,
  variant = "default",
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger";
}) {
  const iconColors = {
    default: "text-[#DAA520]",
    success: "text-green-500",
    warning: "text-yellow-500",
    danger: "text-red-500",
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Icon className={cn("h-4 w-4", iconColors[variant])} />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

function InfoRow({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex justify-between items-center py-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-medium", mono && "font-mono text-xs")}>{value}</span>
    </div>
  );
}

export function InvestigatorDrawer({ className }: InvestigatorDrawerProps) {
  const { selectedOrder, isDrawerOpen, setIsDrawerOpen, setSelectedOrder } = useDashboard();

  const handleClose = () => {
    setIsDrawerOpen(false);
    setTimeout(() => setSelectedOrder(null), 300);
  };

  const copyOrderId = () => {
    if (selectedOrder) {
      navigator.clipboard.writeText(selectedOrder.order_id);
      toast.success("Order ID copied to clipboard");
    }
  };

  if (!selectedOrder) return null;

  const status = getRiskStatus(selectedOrder);
  const riskScore = calculateRiskScore(selectedOrder);

  return (
    <Sheet open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
      <SheetContent className={cn("w-full sm:max-w-xl px-2", className)}>
        <SheetHeader className="pb-4">
          <div className="flex items-start justify-between">
            <div>
              <SheetTitle className="flex items-center gap-2">
                Order Investigation
                <Badge
                  className={cn(
                    "ml-2",
                    status.variant === "cleared" && "bg-green-500",
                    status.variant === "duty" && "bg-yellow-500 text-black",
                    status.variant === "risk" && "bg-red-500",
                    status.variant === "fraud" && "bg-purple-500"
                  )}
                >
                  {status.label}
                </Badge>
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <span className="font-mono text-xs">{selectedOrder.order_id}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-5 w-5"
                  onClick={copyOrderId}
                >
                  <Copy className="h-3 w-3" />
                </Button>
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="h-[calc(100vh-120px)] pr-4">
          <div className="space-y-4 pb-8">
            {/* Risk Score Overview */}
            <Card className={cn(
              "border-2",
              riskScore < 30 && "border-green-500/20 bg-green-500/5",
              riskScore >= 30 && riskScore < 60 && "border-yellow-500/20 bg-yellow-500/5",
              riskScore >= 60 && "border-red-500/20 bg-red-500/5"
            )}>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Overall Risk Score</span>
                  <span className={cn(
                    "text-2xl font-bold",
                    riskScore < 30 && "text-green-500",
                    riskScore >= 30 && riskScore < 60 && "text-yellow-500",
                    riskScore >= 60 && "text-red-500"
                  )}>
                    {riskScore}/100
                  </span>
                </div>
                <Progress
                  value={riskScore}
                  className={cn(
                    "h-3",
                    riskScore < 30 && "[&>div]:bg-green-500",
                    riskScore >= 30 && riskScore < 60 && "[&>div]:bg-yellow-500",
                    riskScore >= 60 && "[&>div]:bg-red-500"
                  )}
                />
              </CardContent>
            </Card>

            {/* Order Details */}
            <Section title="Order Details" icon={Package}>
              <div className="space-y-1">
                <InfoRow label="Importer" value={selectedOrder.importer_name} />
                <InfoRow label="Date" value={new Date(selectedOrder.date).toLocaleDateString()} />
                <InfoRow label="Product" value={selectedOrder.product_title} />
                <InfoRow label="Category" value={selectedOrder.product_category} />
                <InfoRow label="Quantity" value={selectedOrder.number_of_items} />
                {selectedOrder.description && (
                  <div className="pt-2">
                    <span className="text-xs text-muted-foreground">Description</span>
                    <p className="text-sm mt-1 p-2 bg-muted rounded-md">
                      {selectedOrder.description}
                    </p>
                  </div>
                )}
              </div>
            </Section>

            {/* AI Classification - Level 2 */}
            <Section
              title="AI Classification (Level 2)"
              icon={FileText}
              variant={selectedOrder.hs_confidence && selectedOrder.hs_confidence >= 0.7 ? "success" : "warning"}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Predicted HS Code</span>
                  <Badge variant="outline" className="font-mono text-sm">
                    {selectedOrder.predicted_hs_code || "N/A"}
                  </Badge>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-muted-foreground">Confidence Score</span>
                    <span className="text-sm font-medium">
                      {((selectedOrder.hs_confidence || 0) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <Progress
                    value={(selectedOrder.hs_confidence || 0) * 100}
                    className={cn(
                      "h-2",
                      (selectedOrder.hs_confidence || 0) >= 0.7
                        ? "[&>div]:bg-green-500"
                        : "[&>div]:bg-yellow-500"
                    )}
                  />
                </div>
                <div className="p-3 bg-muted rounded-md">
                  <p className="text-xs text-muted-foreground">
                    <strong>AI Explanation:</strong> Based on the product title and description,
                    we are {((selectedOrder.hs_confidence || 0) * 100).toFixed(0)}% confident
                    this item belongs to HS Chapter {
                      selectedOrder.hs_chapter || 
                      (selectedOrder.predicted_hs_code || selectedOrder.hs_code)?.split('.')[0] || 
                      "N/A"
                    }.
                  </p>
                </div>
              </div>
            </Section>

            {/* Valuation - Level 3 */}
            <Section
              title="Duty Calculation (Level 3)"
              icon={Calculator}
              variant={selectedOrder.is_exempt ? "success" : "default"}
            >
              <div className="space-y-2">
                <InfoRow
                  label="Item Value"
                  value={formatCurrency(selectedOrder.item_value_aed || 0)}
                />
                <InfoRow
                  label="Duty Rate"
                  value={`${((selectedOrder.duty_rate || 0) * 100).toFixed(1)}%`}
                />
                <InfoRow
                  label="De Minimis Status"
                  value={
                    selectedOrder.is_exempt ? (
                      <Badge className="bg-green-500">Exempt</Badge>
                    ) : (
                      <Badge variant="secondary">Taxable</Badge>
                    )
                  }
                />
                <Separator className="my-2" />
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium">Final Duty Owed</span>
                  <span className="text-lg font-bold text-[#DAA520]">
                    {formatCurrency(selectedOrder.duty_aed || 0)}
                  </span>
                </div>
                {!selectedOrder.is_exempt && (
                  <div className="p-3 bg-muted rounded-md mt-2">
                    <p className="text-xs text-muted-foreground font-mono">
                      Calculation: {formatCurrency(selectedOrder.item_value_aed || 0)} × {((selectedOrder.duty_rate || 0) * 100).toFixed(1)}% = {formatCurrency(selectedOrder.duty_aed || 0)}
                    </p>
                  </div>
                )}
              </div>
            </Section>

            {/* Risk Screening - Level 4 */}
            <Section
              title="Risk Screening (Level 4)"
              icon={Shield}
              variant={selectedOrder.is_prohibited ? "danger" : "success"}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  {selectedOrder.is_prohibited ? (
                    <>
                      <XCircle className="h-5 w-5 text-red-500" />
                      <span className="text-red-500 font-medium">Item Flagged as Prohibited/Restricted</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      <span className="text-green-500 font-medium">No Prohibited Items Detected</span>
                    </>
                  )}
                </div>

                {selectedOrder.matched_keywords && selectedOrder.matched_keywords.length > 0 && (
                  <div className="p-3 bg-red-500/10 rounded-md border border-red-500/20">
                    <p className="text-xs font-medium text-red-500 mb-2">
                      Matched Risk Keywords:
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {selectedOrder.matched_keywords.map((keyword, i) => (
                        <Badge key={i} variant="destructive" className="text-xs">
                          {keyword}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      These keywords were found in the product description and match entries
                      in the Risk Intelligence database.
                    </p>
                  </div>
                )}

                {selectedOrder.risk_category && (
                  <InfoRow
                    label="Risk Category"
                    value={
                      <Badge variant="outline">{selectedOrder.risk_category}</Badge>
                    }
                  />
                )}
              </div>
            </Section>

            {/* Split Shipment - Level 1 */}
            <Section
              title="Identity Analysis (Level 1)"
              icon={Users}
              variant={selectedOrder.is_split_shipment_risk ? "danger" : "success"}
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  {selectedOrder.is_split_shipment_risk ? (
                    <>
                      <AlertTriangle className="h-5 w-5 text-purple-500" />
                      <span className="text-purple-500 font-medium">Split Shipment Risk Detected</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      <span className="text-green-500 font-medium">No Split Shipment Risk</span>
                    </>
                  )}
                </div>

                <InfoRow
                  label="Daily Total (This Importer)"
                  value={formatCurrency(selectedOrder.daily_total_aed || 0)}
                />

                {selectedOrder.is_split_shipment_risk && (
                  <div className="p-3 bg-purple-500/10 rounded-md border border-purple-500/20">
                    <p className="text-xs text-purple-700 dark:text-purple-300">
                      <strong>⚠️ Alert:</strong> This importer has exceeded the daily threshold
                      for individual shipments. Multiple orders detected from the same importer
                      on the same day, potentially attempting to evade de minimis limits.
                    </p>
                  </div>
                )}
              </div>
            </Section>

            {/* Actions */}
            <div className="flex gap-2 pt-4">
              <Button className="flex-1 bg-[#DAA520] hover:bg-[#B8860B]">
                <FileText className="h-4 w-4 mr-2" />
                Generate Report
              </Button>
              <Button variant="outline" className="flex-1">
                <ExternalLink className="h-4 w-4 mr-2" />
                View Full Details
              </Button>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
