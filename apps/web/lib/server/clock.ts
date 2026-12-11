/** Business clock. The synthetic demo tenant runs on a reproducible clock anchored at its demo start
 *  (11 Dec 2026 08:00 Asia/Riyadh) and advancing in real time since the last demo reset. */
export function businessNow(t: { demoNow: Date | null; createdAt: Date }, real = new Date()): Date {
  if (!t.demoNow) return real;
  return new Date(t.demoNow.getTime() + Math.max(0, real.getTime() - t.createdAt.getTime()));
}
