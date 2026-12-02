import { Activity, Clock3, Utensils, Zap } from "lucide-react";
import { Input } from "@/components/ui/input";
import { calculateBurnoutRisk, type Energy, type PlannerEvent } from "@/lib/planner";

interface EnergyMeterProps {
  events: PlannerEvent[];
  energy: Energy;
  skippedMeals: number;
  onSkippedMealsChange: (count: number) => void;
}

export function EnergyMeter({ events, energy, skippedMeals, onSkippedMealsChange }: EnergyMeterProps) {
  const risk = calculateBurnoutRisk(events, energy, skippedMeals);
  const tone = risk.level === "High" ? "text-destructive" : risk.level === "Moderate" ? "text-health" : "text-primary";
  return (
    <section className="energy-meter" aria-labelledby="energy-meter-title">
      <div className="energy-meter-heading">
        <Activity className="text-primary shrink-0" size={20} />
        <div>
          <h2 id="energy-meter-title">Personal Energy &amp; Burnout Meter</h2>
          <p>Planning estimate · Not a clinical prediction</p>
        </div>
      </div>
      <div className="energy-meter-score">
        <div className="flex justify-between items-baseline gap-3" aria-live="polite" aria-atomic="true">
          <span className="text-xs text-muted-foreground">Burnout Risk · {risk.level}</span>
          <strong className={tone} data-testid="burnout-risk">{risk.percentage}%</strong>
        </div>
        <meter className={`burnout-gauge ${tone}`} min={0} max={100} value={risk.percentage} aria-label="Burnout Risk" />
      </div>
      <div className="energy-meter-factors">
        <div className="energy-meter-factor">
          <Clock3 size={15} className="text-work" />
          <div><span>Longest work stretch</span><strong>{(risk.longestWorkMinutes / 60).toFixed(1)} hrs</strong></div>
        </div>
        <label className="energy-meter-factor" htmlFor="skipped-meals">
          <Utensils size={15} className="text-meal" />
          <span>Skipped meals</span>
          <Input id="skipped-meals" type="number" min={0} max={3} step={1} value={skippedMeals}
            className="skipped-meals-input"
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              onSkippedMealsChange(Number.isFinite(value) ? Math.min(3, Math.max(0, Math.floor(value))) : 0);
            }} />
        </label>
        <div className="energy-meter-factor">
          <Zap size={15} className="text-health" />
          <div><span>Reported energy</span><strong>{energy}</strong></div>
        </div>
      </div>
    </section>
  );
}