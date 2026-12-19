import { useCallback, useEffect, useState } from 'react';
import { fetchJobs, runJob, cancelJobRun, type Job } from '../shared/api.ts';

export function useJobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null); // job id being run-now'd
  const [cancelling, setCancelling] = useState<string | null>(null);

  const reload = useCallback(() => {
    fetchJobs().then(setJobs).catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Poll while any job is running so live output updates in real time
  useEffect(() => {
    const hasRunning = jobs.some((j) => j.state.running) || running !== null;
    if (!hasRunning) return;
    const interval = setInterval(() => {
      fetchJobs().then(setJobs).catch(() => {});
    }, 1500);
    return () => clearInterval(interval);
  }, [jobs, running]);

  // Trigger a job off-schedule. Returns the updated job so callers can show
  // the immediate outcome (pass / failed / remediation ran) without waiting
  // for the reload's render cycle. `force` = "Test fire": the gate is treated
  // as tripped, so the `then` chain + real alerts fire.
  const run = useCallback(async (id: string, force = false): Promise<Job | null> => {
    setRunning(id);
    try {
      const updated = await runJob(id, force);
      setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)));
      return updated;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setRunning(null);
      reload();
    }
  }, [reload]);

  const cancel = useCallback(async (id: string): Promise<Job | null> => {
    setCancelling(id);
    try {
      const updated = await cancelJobRun(id);
      setJobs((prev) => prev.map((j) => (j.id === id ? updated : j)));
      return updated;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setCancelling(null);
      reload();
    }
  }, [reload]);

  return { jobs, error, run, cancel, runningId: running, cancellingId: cancelling, reload };
}
