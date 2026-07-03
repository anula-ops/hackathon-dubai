"use client";

import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn, formatCurrency, formatNumber, formatPercentage } from "@/lib/utils";

const CHART_COLORS = {
  golden: "#DAA520",
  goldenLight: "#F4D03F",
  green: "#22C55E",
  red: "#EF4444",
  purple: "#8B5CF6",
  blue: "#3B82F6",
  yellow: "#F59E0B",
  gray: "#6B7280",
};

const COLORS_ARRAY = [
  CHART_COLORS.golden,
  CHART_COLORS.green,
  CHART_COLORS.blue,
  CHART_COLORS.purple,
  CHART_COLORS.red,
  CHART_COLORS.yellow,
];

interface ChartCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

function ChartCard({ title, description, children, className }: ChartCardProps) {
  return (
    <Card className={cn("", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
        {description && (
          <CardDescription className="text-xs">{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="pt-0">{children}</CardContent>
    </Card>
  );
}

// Custom tooltip component
function CustomTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color: string }>;
  label?: string;
  formatter?: (value: number) => string;
}) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-popover border rounded-lg shadow-lg p-3 text-sm">
      {label && <p className="font-medium mb-1">{label}</p>}
      {payload.map((entry, index) => (
        <div key={index} className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: entry.color }}
          />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-medium">
            {formatter ? formatter(entry.value) : formatNumber(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

// Duty by HS Chapter Bar Chart
interface DutyByChapterChartProps {
  data: Record<string, number>;
  className?: string;
}

export function DutyByChapterChart({ data, className }: DutyByChapterChartProps) {
  const chartData = React.useMemo(() => {
    if (!data || typeof data !== 'object') return [];
    return Object.entries(data)
      .map(([chapter, value]) => ({
        chapter: `Ch.${chapter}`,
        duty: value,
      }))
      .sort((a, b) => b.duty - a.duty)
      .slice(0, 10);
  }, [data]);

  return (
    <ChartCard
      title="Duty Collected by HS Chapter"
      description="Top 10 chapters by duty collected (AED)"
      className={className}
    >
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} />
            <XAxis
              type="number"
              tickFormatter={(value) => `${formatNumber(Math.round(value / 1000))}K`}
              fontSize={12}
            />
            <YAxis
              type="category"
              dataKey="chapter"
              width={60}
              fontSize={12}
            />
            <Tooltip
              content={
                <CustomTooltip formatter={(value) => formatCurrency(value)} />
              }
            />
            <Bar
              dataKey="duty"
              name="Duty"
              fill={CHART_COLORS.golden}
              radius={[0, 4, 4, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// Volume vs Risk Line Chart
interface VolumeRiskChartProps {
  data: Array<{ hour: string; count: number; risks: number }>;
  className?: string;
}

export function VolumeRiskChart({ data, className }: VolumeRiskChartProps) {
  const safeData = Array.isArray(data) ? data : [];
  return (
    <ChartCard
      title="Order Volume vs Risk Spikes"
      description="Incoming orders and flagged risks over the last 24 hours"
      className={className}
    >
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={safeData}>
            <defs>
              <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_COLORS.golden} stopOpacity={0.3} />
                <stop offset="95%" stopColor={CHART_COLORS.golden} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={CHART_COLORS.red} stopOpacity={0.3} />
                <stop offset="95%" stopColor={CHART_COLORS.red} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="hour" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Area
              type="monotone"
              dataKey="count"
              name="Orders"
              stroke={CHART_COLORS.golden}
              fill="url(#colorVolume)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="risks"
              name="Risks"
              stroke={CHART_COLORS.red}
              fill="url(#colorRisk)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// Risk Distribution Pie Chart
interface RiskDistributionChartProps {
  data: Array<{ category: string; count: number }>;
  className?: string;
}

export function RiskDistributionChart({ data, className }: RiskDistributionChartProps) {
  const safeData = Array.isArray(data) ? data : [];
  return (
    <ChartCard
      title="Risk Distribution"
      description="Breakdown of risk categories"
      className={className}
    >
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={safeData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={2}
              dataKey="count"
              nameKey="category"
            >
              {data.map((_, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={COLORS_ARRAY[index % COLORS_ARRAY.length]}
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const data = payload[0].payload;
                return (
                  <div className="bg-popover border rounded-lg shadow-lg p-3 text-sm">
                    <p className="font-medium">{data.category}</p>
                    <p className="text-muted-foreground">
                      Count: <span className="font-medium">{data.count}</span>
                    </p>
                  </div>
                );
              }}
            />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// Classification Confidence Chart
interface ConfidenceChartProps {
  averageConfidence: number;
  lowConfidenceCount: number;
  totalClassified: number;
  className?: string;
}

export function ConfidenceChart({
  averageConfidence,
  lowConfidenceCount,
  totalClassified,
  className,
}: ConfidenceChartProps) {
  const data = [
    {
      name: "High Confidence (>70%)",
      value: totalClassified - lowConfidenceCount,
    },
    {
      name: "Low Confidence (<70%)",
      value: lowConfidenceCount,
    },
  ];

  return (
    <ChartCard
      title="Classification Confidence"
      description={`Average confidence: ${formatPercentage(averageConfidence, 1)}`}
      className={className}
    >
      <div className="h-[200px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={40}
              outerRadius={70}
              dataKey="value"
            >
              <Cell fill={CHART_COLORS.green} />
              <Cell fill={CHART_COLORS.yellow} />
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// Real-time metrics line chart
interface RealTimeMetricChartProps {
  data: Array<{ time: string; value: number }>;
  title: string;
  color?: string;
  className?: string;
}

export function RealTimeMetricChart({
  data,
  title,
  color = CHART_COLORS.golden,
  className,
}: RealTimeMetricChartProps) {
  const safeData = Array.isArray(data) ? data : [];
  return (
    <ChartCard title={title} className={className}>
      <div className="h-[150px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={safeData}>
            <Line
              type="monotone"
              dataKey="value"
              stroke={color}
              strokeWidth={2}
              dot={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="bg-popover border rounded-lg shadow-lg p-2 text-sm">
                    <p className="font-medium">{formatNumber(payload[0].value as number)}</p>
                  </div>
                );
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

// Top Importers Chart
interface TopImportersChartProps {
  data: Array<{ name: string; orders: number; total_value: number }>;
  className?: string;
}

export function TopImportersChart({ data, className }: TopImportersChartProps) {
  const chartData = (Array.isArray(data) ? data : []).slice(0, 5).map((item) => ({
    name: item.name.length > 15 ? item.name.slice(0, 15) + "..." : item.name,
    orders: item.orders,
    value: item.total_value,
  }));

  return (
    <ChartCard
      title="Top Importers"
      description="By order volume and value"
      className={className}
    >
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" fontSize={10} angle={-45} textAnchor="end" height={80} />
            <YAxis yAxisId="left" orientation="left" fontSize={12} />
            <YAxis yAxisId="right" orientation="right" fontSize={12} />
            <Tooltip
              content={
                <CustomTooltip
                  formatter={(value) =>
                    value > 100 ? formatCurrency(value) : formatNumber(value)
                  }
                />
              }
            />
            <Legend />
            <Bar
              yAxisId="left"
              dataKey="orders"
              name="Orders"
              fill={CHART_COLORS.golden}
              radius={[4, 4, 0, 0]}
            />
            <Bar
              yAxisId="right"
              dataKey="value"
              name="Value (AED)"
              fill={CHART_COLORS.blue}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
