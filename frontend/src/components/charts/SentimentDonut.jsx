import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { useTheme } from "../../context/ThemeContext";
import { getSentimentColors, formatNumber, formatPct } from "../../utils/format";

export function SentimentDonut({ positive = 0, neutral = 0, negative = 0 }) {
  const { isDark } = useTheme();
  const colors = getSentimentColors(isDark);
  const total = positive + neutral + negative;

  const data = [
    { name: "Positive", value: positive, color: colors.positive },
    { name: "Neutral", value: neutral, color: colors.neutral },
    { name: "Negative", value: negative, color: colors.negative },
  ].filter((d) => d.value > 0);

  if (!total) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-fg-subtle">
        No sentiment data for selected filter.
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-56 w-56 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={68}
              outerRadius={94}
              paddingAngle={2.5}
              dataKey="value"
              strokeWidth={0}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: colors.tooltipBg,
                borderColor: colors.tooltipBorder,
                borderRadius: "12px",
                fontSize: "12px",
                color: colors.tooltipText,
                boxShadow: "0 8px 24px rgba(0,0,0,0.16)",
              }}
              itemStyle={{ color: colors.tooltipText }}
              formatter={(value, name) => [
                `${formatNumber(value)} (${formatPct((value / total) * 100)})`,
                name,
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tracking-tight text-fg tabular-nums">
            {formatNumber(total)}
          </span>
          <span className="text-[11px] font-medium text-fg-subtle">Total Reviews</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-3">
        {[
          { label: "Positive (4–5★)", value: positive, color: colors.positive },
          { label: "Neutral (3★)", value: neutral, color: colors.neutral },
          { label: "Negative (1–2★)", value: negative, color: colors.negative },
        ].map((item) => {
          const pct = (item.value / total) * 100;
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-medium text-fg">{item.label}</span>
                </div>
                <span className="tabular-nums text-fg-muted">
                  <strong className="text-fg">{formatNumber(item.value)}</strong> · {formatPct(pct)}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-elevated overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${pct}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
