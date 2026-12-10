"use client";

type AllocationPoint = {
  slot_start: string | null;
  slot_end: string | null;
  power_kw: number | string;
};

type LoadInterval = {
  start: number;
  end: number;
  power: number;
};

function parseTimestamp(value: string | null): number | null {
  if (!value) return null;
  const hasTimezone = value.includes("T") && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const parsed = Date.parse(hasTimezone ? value : `${value}Z`);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatTime(value: number): string {
  return new Date(value).toLocaleTimeString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPower(value: number): string {
  return value.toLocaleString(undefined, {
    maximumFractionDigits: 2,
  });
}

function buildLoadIntervals(allocations: AllocationPoint[]): LoadInterval[] {
  const valid = allocations
    .map((allocation) => ({
      start: parseTimestamp(allocation.slot_start),
      end: parseTimestamp(allocation.slot_end),
      power: Number(allocation.power_kw),
    }))
    .filter(
      (allocation): allocation is { start: number; end: number; power: number } =>
        allocation.start !== null &&
        allocation.end !== null &&
        allocation.end > allocation.start &&
        Number.isFinite(allocation.power) &&
        allocation.power > 0,
    );

  if (!valid.length) return [];

  const events = new Map<number, number>();
  for (const allocation of valid) {
    events.set(allocation.start, (events.get(allocation.start) ?? 0) + allocation.power);
    events.set(allocation.end, (events.get(allocation.end) ?? 0) - allocation.power);
  }

  const boundaries = Array.from(events.keys()).sort((a, b) => a - b);
  const intervals: LoadInterval[] = [];
  let activePower = 0;

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const start = boundaries[index];
    const end = boundaries[index + 1];
    activePower += events.get(start) ?? 0;
    if (end <= start) continue;
    intervals.push({ start, end, power: Math.max(0, activePower) });
  }

  return intervals;
}

export default function AggregateLoadChart({
  allocations,
  sitePowerLimit,
  strategyLabel = "Optimized",
}: {
  allocations: AllocationPoint[];
  sitePowerLimit?: number | string | null;
  strategyLabel?: string;
}) {
  const intervals = buildLoadIntervals(allocations);
  const capacity =
    sitePowerLimit === null || sitePowerLimit === undefined || sitePowerLimit === ""
      ? null
      : Number(sitePowerLimit);
  const validCapacity = capacity !== null && Number.isFinite(capacity) && capacity > 0
    ? capacity
    : null;

  if (!intervals.length) {
    return (
      <div className="rounded-2xl border border-[#245C43]/10 bg-[#EDE4CE] p-5 sm:p-6">
        <div>
          <h2 className="text-base font-semibold text-[#183B2D]">Aggregate Load Profile</h2>
          <p className="mt-1 text-xs text-[#52685A]">
            Total scheduled charging power across all vehicles by time interval.
          </p>
        </div>
        <div className="mt-5 flex min-h-[220px] items-center justify-center rounded-xl border border-dashed border-[#245C43]/15 bg-[#F7F0DC] px-6 text-center text-sm text-[#52685A]">
          No {strategyLabel.toLowerCase()} allocation data is available to build the load profile.
        </div>
      </div>
    );
  }

  const peak = Math.max(...intervals.map((interval) => interval.power));
  const utilization = validCapacity ? (peak / validCapacity) * 100 : null;
  const exceedsCapacity = validCapacity !== null && peak > validCapacity + 0.01;
  const maxValue = Math.max(peak, validCapacity ?? 0, 1) * 1.12;

  const width = 900;
  const height = 300;
  const left = 58;
  const right = 22;
  const top = 24;
  const bottom = 48;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const minTime = intervals[0].start;
  const maxTime = intervals[intervals.length - 1].end;
  const timeRange = Math.max(1, maxTime - minTime);
  const x = (time: number) => left + ((time - minTime) / timeRange) * chartWidth;
  const y = (power: number) => top + ((maxValue - power) / maxValue) * chartHeight;

  let path = "";
  intervals.forEach((interval, index) => {
    const startX = x(interval.start);
    const endX = x(interval.end);
    const levelY = y(interval.power);

    if (index === 0) {
      path += `M ${startX} ${levelY}`;
    } else {
      const previousY = y(intervals[index - 1].power);
      path += ` L ${startX} ${previousY} L ${startX} ${levelY}`;
    }
    path += ` L ${endX} ${levelY}`;
  });

  const tickTimes = [minTime, minTime + timeRange / 2, maxTime];
  const tickValues = [0, maxValue / 2, maxValue];
  const firstPoint = intervals[0];
  const lastPoint = intervals[intervals.length - 1];

  return (
    <section className="rounded-2xl border border-[#245C43]/10 bg-[#EDE4CE] p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#183B2D]">Aggregate Load Profile</h2>
          <p className="mt-1 text-xs text-[#52685A]">
            {strategyLabel} strategy · Combined charging power across all active sessions
          </p>
        </div>
        <span className="rounded-lg border border-[#245C43]/20 bg-[#174B35]/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-[#245C43]">
          Power · kW
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#245C43]/10 bg-[#F7F0DC] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#52685A]">Peak scheduled load</p>
          <p className="mt-2 text-xl font-bold text-[#183B2D]">{formatPower(peak)} <span className="text-xs font-medium text-[#52685A]">kW</span></p>
        </div>
        <div className="rounded-xl border border-[#245C43]/10 bg-[#F7F0DC] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#52685A]">Configured site limit</p>
          <p className="mt-2 text-xl font-bold text-[#183B2D]">{validCapacity === null ? "—" : `${formatPower(validCapacity)} kW`}</p>
        </div>
        <div className="rounded-xl border border-[#245C43]/10 bg-[#F7F0DC] p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#52685A]">Capacity utilization</p>
          <p className="mt-2 text-xl font-bold text-[#183B2D]">{utilization === null ? "—" : `${formatPower(utilization)}%`}</p>
        </div>
      </div>

      {exceedsCapacity ? (
        <p role="alert" className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          The displayed allocation peak is above the site limit recorded for this run. Review the saved run and its configuration.
        </p>
      ) : null}

      <div className="mt-5 rounded-xl border border-[#245C43]/10 bg-[#F7F0DC] p-3 sm:p-4">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${strategyLabel} aggregate charging load profile with site capacity reference`}
          className="h-auto w-full"
        >
          {tickValues.map((value, index) => {
            const tickY = y(value);
            return (
              <g key={index}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={tickY}
                  y2={tickY}
                  stroke="#D5DDCF"
                  strokeDasharray="4 5"
                />
                <text x={left - 9} y={tickY + 4} textAnchor="end" fill="#718477" fontSize="11">
                  {formatPower(value)}
                </text>
              </g>
            );
          })}

          {validCapacity !== null ? (
            <g>
              <line
                x1={left}
                x2={width - right}
                y1={y(validCapacity)}
                y2={y(validCapacity)}
                stroke="#FBBF24"
                strokeWidth="2"
                strokeDasharray="7 5"
              />
              <text
                x={width - right - 2}
                y={Math.max(top + 12, y(validCapacity) - 8)}
                textAnchor="end"
                fill="#FBBF24"
                fontSize="11"
              >
                Site limit · {formatPower(validCapacity)} kW
              </text>
            </g>
          ) : null}

          <path
            d={path}
            fill="none"
            stroke="#A9472F"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {tickTimes.map((time, index) => (
            <text
              key={index}
              x={x(time)}
              y={height - 13}
              textAnchor={index === 0 ? "start" : index === 2 ? "end" : "middle"}
              fill="#718477"
              fontSize="10"
            >
              {formatTime(time)}
            </text>
          ))}
        </svg>
        <div className="mt-2 flex flex-wrap gap-4 text-[11px] text-[#3F5A49]">
          <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 bg-[#A9472F]" /> Aggregate load</span>
          {validCapacity !== null ? (
            <span className="inline-flex items-center gap-2"><span className="h-0.5 w-5 border-t-2 border-dashed border-amber-400" /> Site power limit</span>
          ) : null}
          <span>{formatTime(firstPoint.start)} – {formatTime(lastPoint.end)}</span>
        </div>
      </div>
    </section>
  );
}
