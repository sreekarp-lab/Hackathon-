import React, { useState } from "react";

export function DiabeticGuardrailCard({ onTriggerGuardrail }: { onTriggerGuardrail?: (result: { summary: string }) => void } = {}) {
  const [diabeticMode, setDiabeticMode] = useState(false);
  const [glucose, setGlucose] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [alertText, setAlertText] = useState("");

  const triggerRecovery = (source: string, val: number | null) => {
    setDiabeticMode(true);
    if (val !== null) setGlucose(val);
    const summary = `Triggered via ${source}: Inserted locked 15-Min Glucose Recovery & Snack, coupled Medication with Meals, set Energy to Low, and softened Deep Work into light tasks.`;
    setAlertText(summary);
    onTriggerGuardrail?.({ summary });
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rows = String(ev.target?.result || "").trim().split(/\r?\n/);
      if (rows.length < 2) return;
      const headers = (rows[0] ?? "").split(",").map((h) => h.trim().toLowerCase());
      const idx = headers.indexOf("glucose_mg_dl");
      if (idx === -1) return;
      const val = parseFloat((rows[rows.length - 1] ?? "").split(",")[idx] ?? "");
      if (!isNaN(val)) {
        setGlucose(val);
        if (val < 75) triggerRecovery(`CSV (${val} mg/dL)`, val);
      }
    };
    reader.readAsText(file);
  };

  const handleSymptomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = note.toLowerCase();
    if (text.includes("sugar feels low") || text.includes("feel shaky") || text.includes("low sugar")) {
      triggerRecovery(`Check-In ("${note}")`, glucose);
    }
    setNote("");
  };

  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-left">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold text-slate-800">Diabetic Guardrail Mode</h4>
          <p className="text-xs text-slate-600">Triggers recovery if Glucose_mg_dL &lt; 75 or shaky symptoms</p>
        </div>
        <input
          type="checkbox"
          checked={diabeticMode}
          onChange={(e) => setDiabeticMode(e.target.checked)}
          className="h-5 w-5 accent-emerald-600 cursor-pointer"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => triggerRecovery("Simulated CSV (68 mg/dL)", 68)}
          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700"
        >
          Simulate Low Glucose CSV (68 mg/dL)
        </button>

        <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
          Import Glucose CSV
          <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
        </label>

        {glucose !== null && (
          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
            Glucose: {glucose} mg/dL
          </span>
        )}
      </div>

      <form onSubmit={handleSymptomSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder='Type "My sugar feels low" or "I feel shaky"'
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
        />
        <button type="submit" className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white">
          Check
        </button>
      </form>

      {alertText && (
        <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <p className="font-semibold">Why Your Schedule Changed:</p>
          <p className="mt-1">{alertText}</p>
        </div>
      )}

      <p className="mt-2 text-[11px] text-slate-500">
        Wellness &amp; scheduling support only — not a substitute for professional medical advice.
      </p>
    </div>
  );
}