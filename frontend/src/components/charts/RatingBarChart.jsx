import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { getSentimentColors, formatNumber, formatPct } from "../../utils/format";

export function RatingBarChart({ data = [] }) {
  const { isDark } = useTheme();
  const colors = getSentimentColors(isDark);

  const colorForRating = (r) => {
    if (r >= 4) return colors.positive;
    if (r === 3) return colors.neutral;
    return colors.negative;
  };

  if (!data.length) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-fg-subtle">
        No rating data available.
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={colors.grid} />
          <XAxis
            dataKey="label"
            tick={{ fill: colors.axis, fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: colors.axis, fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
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
            itemStyle={{ color: colors.tooltipText }}
            formatter={(value, _name, props) => [
              `${formatNumber(value)} reviews (${formatPct(props.payload.percentage)})`,
              "Count",
            ]}
          />
          <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={48}>
            {data.map((entry) => (
              <Cell key={entry.rating} fill={colorForRating(entry.rating)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
