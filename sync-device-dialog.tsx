import { useState } from "react";
import { CalendarDays, HeartPulse, Upload, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { parseHealthCsv, parseIcs, pickDay, summarizeHealth, SAMPLE_HEALTH_CSV, SAMPLE_STUDENT_ICS, type HealthSummary } from "@/lib/device-sync";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCalendar: (events: ReturnType<typeof pickDay>, source: string) => void;
  onHealth: (summary: HealthSummary, source: string) => void;
}

export function SyncDeviceDialog({ open, onOpenChange, onCalendar, onHealth }: Props) {
  const [error, setError] = useState("");
  function handleIcs(text: string, source: string) {
    try {
      const day = pickDay(parseIcs(text));
      if (!day.events.length) throw new Error("No timed events were found in this calendar file.");
      setError("");
      onCalendar(day, source);
      onOpenChange(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read this file."); }
  }
  function handleCsv(text: string, source: string) {
    try {
      setError("");
      onHealth(summarizeHealth(parseHealthCsv(text)), source);
      onOpenChange(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read this file."); }
  }
  const readFile = (handler: (t: string, s: string) => void) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000) return setError("Please choose a file under 5 MB.");
    handler(await file.text(), file.name);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); setError(""); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Sync device data</DialogTitle>
          <DialogDescription>Files are read in your browser only and are not uploaded or saved.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="calendar" onValueChange={() => setError("")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="calendar"><CalendarDays size={14} /> Import Calendar (.ics)</TabsTrigger>
            <TabsTrigger value="health"><HeartPulse size={14} /> Health / Sleep (.csv)</TabsTrigger>
          </TabsList>
          <TabsContent value="calendar" className="grid gap-3 pt-2">
            <p className="text-xs text-muted-foreground m-0">Export a calendar from Google Calendar, Apple Calendar or Outlook as .ics. Today’s events (or the first day with events) are proposed for your daily timeline.</p>
            <p className="text-xs flex items-center gap-1.5 m-0 text-primary"><LockKeyhole size={12} /> Meals and medication stay locked as health guardrails.</p>
            <label className="sync-drop">
              <Upload size={18} /> Choose .ics file
              <input type="file" accept=".ics,text/calendar" className="sr-only" aria-label="Upload calendar file" onChange={readFile(handleIcs)} />
            </label>
            <Button variant="outline" onClick={() => handleIcs(SAMPLE_STUDENT_ICS, "sample student calendar")}>Load Sample Student .ics</Button>
          </TabsContent>
          <TabsContent value="health" className="grid gap-3 pt-2">
            <p className="text-xs text-muted-foreground m-0">Upload an Apple Health, Google Fit or smartwatch CSV with the columns Date, Sleep_Hours, Steps, Resting_HR. Under 6 hours of sleep last night sets today’s energy to Low.</p>
            <label className="sync-drop">
              <Upload size={18} /> Choose .csv file
              <input type="file" accept=".csv,text/csv" className="sr-only" aria-label="Upload health file" onChange={readFile(handleCsv)} />
            </label>
            <Button variant="outline" onClick={() => handleCsv(SAMPLE_HEALTH_CSV, "device health export")}>Load Device Health Export</Button>
          </TabsContent>
        </Tabs>
        {error && <p className="text-destructive text-xs m-0" role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

