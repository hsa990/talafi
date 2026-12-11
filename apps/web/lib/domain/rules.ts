/**
 * Transparent deterministic uncertainty score (no ML). Mirrors services/intelligence/app/features.py
 * rule_score(): 0.4 if ERP and WMS disagree for the SKU, up to 0.3 for staleness (60 days since the
 * last count at the position; never counted = full 0.3), 0.2 if the last count was discrepant,
 * 0.1 if postable events are still unposted. Used by the DETERMINISTIC planner policy.
 */
export interface RuleInputs {
  erpWmsGap: number | null; // null = not comparable (treated as disagreement-level uncertainty)
  daysSinceLastCount: number | null; // null = never counted
  lastCountDiscrepant: boolean;
  unpostedEvents: number;
}
export function ruleScore(i: RuleInputs): number {
  let s = 0;
  s += i.erpWmsGap === null || i.erpWmsGap !== 0 ? 0.4 : 0;
  s += 0.3 * Math.min(1, (i.daysSinceLastCount ?? 120) / 60);
  s += i.lastCountDiscrepant ? 0.2 : 0;
  s += i.unpostedEvents > 0 ? 0.1 : 0;
  return Math.min(1, Math.round(s * 1000) / 1000);
}
export function ruleReasons(i: RuleInputs): string[] {
  const r: string[] = [];
  if (i.erpWmsGap === null) r.push('RULE_NOT_COMPARABLE');
  else if (i.erpWmsGap !== 0) r.push('RULE_ERP_WMS_GAP');
  if (i.daysSinceLastCount === null) r.push('RULE_NEVER_COUNTED');
  else if (i.daysSinceLastCount >= 30) r.push('RULE_STALE_COUNT');
  if (i.lastCountDiscrepant) r.push('RULE_LAST_COUNT_DISCREPANT');
  if (i.unpostedEvents > 0) r.push('RULE_UNPOSTED_EVENTS');
  return r;
}
