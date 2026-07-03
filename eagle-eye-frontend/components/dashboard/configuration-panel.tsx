"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Upload,
  Settings,
  RefreshCw,
  Database,
  FileText,
  AlertTriangle,
  CheckCircle,
  Download,
  Loader2,
} from "lucide-react";
import { useDashboard } from "@/lib/dashboard-context";
import { uploadAndProcess, processOrders, exportCsv, exportFlaggedCsv, exportSummaryJson } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

interface ConfigurationPanelProps {
  className?: string;
}

export function ConfigurationPanel({ className }: ConfigurationPanelProps) {
  const { deMinimisThreshold, setDeMinimisThreshold, refreshData } = useDashboard();
  const [isUploading, setIsUploading] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [autoRefresh, setAutoRefresh] = React.useState(true);
  const [lastUpload, setLastUpload] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      await uploadAndProcess(file);
      setLastUpload(file.name);
      toast.success("File uploaded successfully", {
        description: `${file.name} has been processed.`,
      });
      // Refresh dashboard data after upload
      await refreshData();
    } catch (error) {
      toast.error("Upload failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleProcessOrders = async () => {
    setIsProcessing(true);
    try {
      await processOrders();
      toast.success("Processing complete", {
        description: "All orders have been processed through the 4 engines.",
      });
      // Refresh dashboard data after processing
      await refreshData();
    } catch (error) {
      toast.error("Processing failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExport = (type: "csv" | "flagged" | "json") => {
    try {
      switch (type) {
        case "csv":
          exportCsv();
          toast.success("Export started", { description: "Downloading all orders as CSV..." });
          break;
        case "flagged":
          exportFlaggedCsv();
          toast.success("Export started", { description: "Downloading flagged orders as CSV..." });
          break;
        case "json":
          exportSummaryJson();
          toast.success("Export started", { description: "Downloading summary as JSON..." });
          break;
      }
    } catch (error) {
      toast.error("Export failed");
    }
  };

  return (
    <div className={className}>
      <div className="space-y-6">
        {/* Data Upload Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Upload className="h-4 w-4 text-[#DAA520]" />
              Data Upload
            </CardTitle>
            <CardDescription>
              Upload new order data or risk intelligence files
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-[#DAA520] transition-colors">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".csv,.zip,.pdf"
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                {isUploading ? (
                  <Loader2 className="h-8 w-8 text-[#DAA520] animate-spin" />
                ) : (
                  <Upload className="h-8 w-8 text-muted-foreground" />
                )}
                <span className="text-sm font-medium">
                  {isUploading ? "Uploading..." : "Click to upload"}
                </span>
                <span className="text-xs text-muted-foreground">
                  CSV, ZIP, or PDF files accepted
                </span>
              </label>
            </div>

            {lastUpload && (
              <Alert className="bg-green-500/10 border-green-500/20">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <AlertTitle className="text-green-500">File Uploaded</AlertTitle>
                <AlertDescription className="text-sm">
                  {lastUpload} has been processed and ingested.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2">
              <Button
                onClick={handleProcessOrders}
                disabled={isProcessing}
                className="flex-1 bg-[#DAA520] hover:bg-[#B8860B]"
              >
                {isProcessing ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Process All Orders
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Threshold Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings className="h-4 w-4 text-[#DAA520]" />
              Threshold Configuration
            </CardTitle>
            <CardDescription>
              Adjust detection thresholds and limits
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">De Minimis Threshold</p>
                  <p className="text-xs text-muted-foreground">
                    Orders below this value are exempt from duty
                  </p>
                </div>
                <Badge variant="outline" className="font-mono">
                  {formatCurrency(deMinimisThreshold)}
                </Badge>
              </div>
              <Slider
                value={[deMinimisThreshold]}
                onValueChange={([value]) => setDeMinimisThreshold(value)}
                min={100}
                max={2000}
                step={50}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>AED 100</span>
                <span>AED 2,000</span>
              </div>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Auto-Refresh Dashboard</p>
                <p className="text-xs text-muted-foreground">
                  Automatically update data every 5 seconds
                </p>
              </div>
              <Switch
                checked={autoRefresh}
                onCheckedChange={setAutoRefresh}
              />
            </div>
          </CardContent>
        </Card>

        {/* Risk Intelligence */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-[#DAA520]" />
              Risk Intelligence
            </CardTitle>
            <CardDescription>
              Manage risk screening keywords and rules
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <Database className="h-4 w-4" />
              <AlertTitle>Intelligence Database</AlertTitle>
              <AlertDescription className="text-sm">
                The risk screening engine uses keywords from the Risk Intelligence PDF.
                Upload a new PDF to update the screening rules.
              </AlertDescription>
            </Alert>

            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold text-[#DAA520]">156</p>
                <p className="text-xs text-muted-foreground">Risk Keywords</p>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-2xl font-bold text-red-500">12</p>
                <p className="text-xs text-muted-foreground">Risk Categories</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Export Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Download className="h-4 w-4 text-[#DAA520]" />
              Export Data
            </CardTitle>
            <CardDescription>
              Download processed data and reports
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => handleExport("csv")}
            >
              <FileText className="h-4 w-4 mr-2" />
              Export All Orders (CSV)
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => handleExport("flagged")}
            >
              <AlertTriangle className="h-4 w-4 mr-2 text-red-500" />
              Export Flagged Orders (CSV)
            </Button>
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => handleExport("json")}
            >
              <Database className="h-4 w-4 mr-2" />
              Export Summary (JSON)
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
