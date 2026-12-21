import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { getSentimentColors, formatMonth, formatNumber } from "../../utils/format";

export function ReviewTrendChart({ data = [] }) {
  const { isDark } = useTheme();
  const colors = getSentimentColors(isDark);

  if (!data.length) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-fg-subtle">
        No trend data for selected range.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="posGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={colors.positive} stopOpacity={0.28} />
              <stop offset="95%" stopColor={colors.positive} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="negGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={colors.negative} stopOpacity={0.22} />
              <stop offset="95%" stopColor={colors.negative} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="neuGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={colors.neutral} stopOpacity={0.20} />
              <stop offset="95%" stopColor={colors.neutral} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={colors.grid} />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonth}
            tick={{ fill: colors.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={28}
          />
          <YAxis
            tick={{ fill: colors.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            labelFormatter={formatMonth}
            contentStyle={{
              backgroundColor: colors.tooltipBg,
              borderColor: colors.tooltipBorder,
              borderRadius: "12px",
              fontSize: "12px",
              color: colors.tooltipText,
            }}
            formatter={(val, name) => [formatNumber(val), name]}
          />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Area
            type="monotone"
            dataKey="positive"
            name="Positive"
            stroke={colors.positive}
            strokeWidth={2}
            fill="url(#posGrad)"
          />
          <Area
            type="monotone"
            dataKey="neutral"
            name="Neutral"
            stroke={colors.neutral}
            strokeWidth={1.75}
            fill="url(#neuGrad)"
          />
          <Area
            type="monotone"
            dataKey="negative"
            name="Negative"
            stroke={colors.negative}
            strokeWidth={1.75}
            fill="url(#negGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
