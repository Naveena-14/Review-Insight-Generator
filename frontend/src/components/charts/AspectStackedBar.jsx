import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { getSentimentColors, capitalize, formatNumber } from "../../utils/format";

export function AspectStackedBar({ data = [], height = 280 }) {
  const { isDark } = useTheme();
  const colors = getSentimentColors(isDark);

  const chartData = data.map((a) => ({
    ...a,
    label: capitalize(a.aspect),
  }));

  if (!chartData.length) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-fg-subtle">
        No aspect mentions detected yet.
      </div>
    );
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={colors.grid} />
          <XAxis
            type="number"
            tick={{ fill: colors.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={78}
            tick={{ fill: colors.axis, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(15,23,42,0.04)" }}
            contentStyle={{
              backgroundColor: colors.tooltipBg,
              borderColor: colors.tooltipBorder,
              borderRadius: "12px",
              fontSize: "12px",
              color: colors.tooltipText,
            }}
            formatter={(value, name) => [formatNumber(value), name]}
          />
          <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
          <Bar dataKey="positive" stackId="a" name="Positive" fill={colors.positive} radius={[0, 0, 0, 0]} />
          <Bar dataKey="mixed" stackId="a" name="Mixed" fill={colors.mixed} />
          <Bar dataKey="neutral" stackId="a" name="Neutral" fill={colors.neutral} />
          <Bar dataKey="negative" stackId="a" name="Negative" fill={colors.negative} radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
