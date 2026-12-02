import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from "recharts";
import { TrendingUp, Sparkles, Utensils, Pill, Zap, CalendarCheck, Moon, Footprints, HeartPulse } from "lucide-react";
import type { HealthSummary } from "@/lib/device-sync";
const data = [
  { day: "Mon", meals: 85, medication: 100, energy: 65 },
  { day: "Tue", meals: 100, medication: 100, energy: 75 },
  { day: "Wed", meals: 85, medication: 100, energy: 50 },
  { day: "Thu", meals: 100, medication: 100, energy: 70 },
  { day: "Fri", meals: 100, medication: 100, energy: 85 },
  { day: "Sat", meals: 85, medication: 100, energy: 80 },
  { day: "Sun", meals: 100, medication: 100, energy: 75 },
];
export function WeeklyInsights({ health }: { health?: HealthSummary | null }) {
  return (
    <div className="fade-in">
      {health && (
        <section className="panel panel-padded mb-4" aria-label="Device health data">
          <h2 className="panel-heading">
            <HeartPulse /> From your device export
          </h2>
          <p className="panel-subtitle">
            Calculated from {health.rows.length} days · {health.rows[0]?.date} to {health.latest.date} · Not a medical assessment
          </p>
          <div className="overview">
            {[
              { icon: Moon, value: `${health.avgSleep.toFixed(1)} hrs`, label: "Average sleep", tone: "category-medication" },
              { icon: Footprints, value: Math.round(health.avgSteps).toLocaleString("en-US"), label: "Average daily steps", tone: "category-workout" },
              { icon: HeartPulse, value: `${Math.round(health.avgRestingHr)} bpm`, label: "Average resting heart rate", tone: "category-meal" },
              { icon: Zap, value: health.energy, label: `Today’s energy (${health.latest.sleepHours} hrs sleep)`, tone: "category-meeting" },
            ].map((s) => (
              <div className="stat-card" key={s.label}>
                <div className={`stat-icon ${s.tone}`}><s.icon size={19} /></div>
                <div><strong>{s.value}</strong><small>{s.label}</small></div>
              </div>
            ))}
          </div>
          <div className="weekly-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={health.rows.map((r) => ({ day: r.date.slice(5), sleep: r.sleepHours }))}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `${v}h`} tick={{ fill: "var(--muted-foreground)", fontSize: 10 }} />
                <Tooltip formatter={(v) => [`${v} hrs`, "Sleep"]} contentStyle={{ background: "var(--card)", borderColor: "var(--border)", borderRadius: 6 }} />
                <Bar dataKey="sleep" name="Sleep" fill="var(--health)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      <div className="overview">
        {[
          { icon: Utensils, value: "94%", label: "Meals on time", tone: "category-meal" },
          { icon: Pill, value: "100%", label: "Medication adherence", tone: "category-medication" },
          { icon: Zap, value: "71 / 100", label: "Average energy", tone: "category-workout" },
          {
            icon: CalendarCheck,
            value: "6 hrs",
            label: "Time reclaimed",
            tone: "category-meeting",
          },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <div className={`stat-icon ${s.tone}`}>
              <s.icon size={19} />
            </div>
            <div>
              <strong>{s.value}</strong>
              <small>{s.label}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="weekly-grid">
        <section className="panel panel-padded">
          <h2 className="panel-heading">
            <CalendarCheck /> A little consistency goes a long way
          </h2>
          <p className="panel-subtitle">
            Meals on time and medication adherence · Nov 23–29 · Example data
          </p>
          <div className="legend">
            <span>
              <i className="meal" />
              Meals on time
            </span>
            <span>
              <i className="health" />
              Medication adherence
            </span>
          </div>
          <div className="weekly-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barGap={5}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                />
                <Tooltip
                  formatter={(v, name) => [`${v}%`, name]}
                  contentStyle={{
                    background: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: 6,
                  }}
                />
                <Bar
                  dataKey="meals"
                  name="Meals on time"
                  fill="var(--meal)"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  dataKey="medication"
                  name="Medication adherence"
                  fill="var(--health)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel panel-padded">
          <h2 className="panel-heading">
            <TrendingUp /> Your energy, throughout the week
          </h2>
          <p className="panel-subtitle">Daily check-in score · Example data</p>
          <div className="weekly-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: 6,
                  }}
                />
                <Line
                  dataKey="energy"
                  name="Energy"
                  type="monotone"
                  stroke="var(--movement)"
                  strokeWidth={3}
                  dot={{ fill: "var(--movement)", r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
      <section className="panel comparison">
        <h2 className="panel-heading">
          <TrendingUp /> A better week, not a busier one
        </h2>
        <p className="panel-subtitle">Example schedule comparison · Previous week → This week</p>
        <div className="comparison-grid">
          {[
            {
              title: "More regular meals",
              value: "76% → 94%",
              copy: "Protected lunch breaks left fewer meals squeezed between meetings.",
            },
            {
              title: "More space to recover",
              value: "2 → 5 breaks",
              copy: "Shorter focus sessions and lighter movement made room for rest.",
            },
            {
              title: "Medication stayed consistent",
              value: "86% → 100%",
              copy: "Protected reminders kept medication visible in the daily plan.",
            },
          ].map((i) => (
            <div className="comparison-item" key={i.title}>
              <span className="small-heading">{i.title}</span>
              <strong>{i.value}</strong>
              <p>{i.copy}</p>
            </div>
          ))}
        </div>
        <p className="panel-subtitle mb-0">
          These are illustrative scheduling trends, not measured health improvements or medical
          conclusions.
        </p>
      </section>
      <section className="panel comparison">
        <h2 className="panel-heading">
          <Sparkles /> Three small habits for next week
        </h2>
        <div className="insight-tips">
          {[
            {
              title: "Give lunch its own space",
              copy: "Keep a 15-minute buffer before your meal break on meeting-heavy days.",
            },
            {
              title: "Work with your energy",
              copy: "Try your most demanding focus session in the morning, and check in before afternoon work.",
            },
            {
              title: "Make movement flexible",
              copy: "On lower-energy days, consider gentle movement rather than a demanding workout, if appropriate for you.",
            },
          ].map((t, i) => (
            <div className="insight-tip" key={t.title}>
              <span className="tip-number">{i + 1}</span>
              <div>
                <strong>{t.title}</strong>
                <p>{t.copy}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
