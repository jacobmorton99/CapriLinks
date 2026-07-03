"use client";

import { useMemo, useState } from "react";

function InputField({
  label,
  value,
  onChange,
  prefix,
  suffix,
  min = 0,
  max
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7d7469]">{label}</span>
      <div className="flex items-center border border-[#c7a15d]/20 bg-[#0b0a08]">
        {prefix && (
          <span className="border-r border-[#c7a15d]/20 px-4 py-3.5 text-sm text-[#7d7469]">{prefix}</span>
        )}
        <input
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (!isNaN(n)) {
              onChange(max !== undefined ? Math.min(max, Math.max(min, n)) : Math.max(min, n));
            }
          }}
          className="w-full bg-transparent px-4 py-3.5 text-sm text-[#f4efe7] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {suffix && (
          <span className="border-l border-[#c7a15d]/20 px-4 py-3.5 text-sm text-[#7d7469]">{suffix}</span>
        )}
      </div>
    </div>
  );
}

export function ROICalculator() {
  const [jobValue, setJobValue] = useState(2500);
  const [callsPerWeek, setCallsPerWeek] = useState(25);
  const [missedPct, setMissedPct] = useState(20);
  const [closeRate, setCloseRate] = useState(35);

  const { monthlyRisk, recoveredJobs } = useMemo(() => {
    const missedPerMonth = callsPerWeek * (missedPct / 100) * 4.33;
    const jobs = missedPerMonth * (closeRate / 100);
    return {
      monthlyRisk: Math.round(jobs * jobValue),
      recoveredJobs: Math.round(jobs * 10) / 10
    };
  }, [jobValue, callsPerWeek, missedPct, closeRate]);

  const fmt = (n: number) =>
    n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  return (
    <section className="bg-[#080806] px-5 py-20 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[#c7a15d]">
            Revenue Estimate
          </p>
          <h2 className="mt-5 font-serif text-4xl font-semibold leading-tight tracking-[-0.02em] text-[#f7f1e7] sm:text-5xl">
            Estimate what slow follow-up may be costing you.
          </h2>
          <p className="mt-5 text-sm leading-7 text-[#b8afa2]">
            Adjust the numbers to reflect your business. The result is a rough estimate based on your inputs — not a guarantee.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <div className="grid gap-5 sm:grid-cols-2">
            <InputField
              label="Average job value"
              value={jobValue}
              onChange={setJobValue}
              prefix="$"
            />
            <InputField
              label="Customer calls per week"
              value={callsPerWeek}
              onChange={setCallsPerWeek}
            />
            <InputField
              label="Estimated missed call rate"
              value={missedPct}
              onChange={setMissedPct}
              suffix="%"
              max={100}
            />
            <InputField
              label="Estimated close rate on answered calls"
              value={closeRate}
              onChange={setCloseRate}
              suffix="%"
              max={100}
            />
          </div>

          <div className="border border-[#c7a15d]/20 bg-[#0b0a08] p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7d7469]">
              Estimated monthly revenue at risk
            </p>
            <p className="mt-4 font-serif text-5xl font-semibold text-[#d8b46f]">
              {fmt(monthlyRisk)}
            </p>
            <div className="mt-6 space-y-3 border-t border-[#c7a15d]/12 pt-5">
              <p className="text-sm leading-6 text-[#b8afa2]">
                Based on your inputs, approximately{" "}
                <span className="font-semibold text-[#f4efe7]">{recoveredJobs} jobs per month</span>{" "}
                may not be getting captured or followed up on.
              </p>
              {jobValue > 0 && monthlyRisk > 0 && (
                <p className="text-sm leading-6 text-[#b8afa2]">
                  One recovered job at {fmt(jobValue)} often covers several months of the system.
                </p>
              )}
            </div>
          </div>
        </div>

        <p className="mt-6 text-xs text-[#4a4238]">
          This estimate is for illustrative purposes only. Actual results will vary by business, industry, and team.
        </p>
      </div>
    </section>
  );
}
