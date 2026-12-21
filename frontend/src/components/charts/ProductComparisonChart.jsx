import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { getSentimentColors, formatNumber } from "../../utils/format";

export function ProductComparisonChart({ data = [] }) {
  const { isDark } = useTheme();
  const colors = getSentimentColors(isDark);

  if (!data.length) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-fg-subtle">
        No product comparison data available.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 12 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={colors.grid} />
          <XAxis
            dataKey="productId"
            tick={{ fill: colors.axis, fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            angle={-25}
            textAnchor="end"
            height={48}
          />
          <YAxis
            yAxisId="left"
            tick={{ fill: colors.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[1, 5]}
            tick={{ fill: colors.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: colors.tooltipBg,
              borderColor: colors.tooltipBorder,
              borderRadius: "12px",
              fontSize: "12px",
              color: colors.tooltipText,
            }}
            formatter={(val, name) => [
              name === "Avg Rating" ? `${Number(val).toFixed(2)} / 5` : formatNumber(val),
              name,
            ]}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            yAxisId="left"
            dataKey="reviewCount"
            name="Reviews"
            fill={colors.accent}
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
            fillOpacity={0.85}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="averageRating"
            name="Avg Rating"
            stroke={colors.positive}
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: colors.positive }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
