import { Star } from "lucide-react";

export function StarRating({ rating, size = 14, showValue = false }) {
  const num = Number(rating) || 0;
  return (
    <div className="inline-flex items-center gap-1" aria-label={`${num} out of 5 stars`}>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            style={{ width: size, height: size }}
            className={
              star <= Math.round(num)
                ? "fill-amber-400 text-amber-400"
                : "text-border fill-transparent"
            }
          />
        ))}
      </div>
      {showValue && (
        <span className="text-xs font-medium text-fg tabular-nums ml-0.5">
          {num.toFixed(1)}
        </span>
      )}
    </div>
  );
}
