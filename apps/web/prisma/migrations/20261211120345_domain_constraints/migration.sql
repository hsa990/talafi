-- Domain invariants enforced in the database (defence in depth beyond app validation).
ALTER TABLE "PhysicalCount" ADD CONSTRAINT "PhysicalCount_observed_nonneg" CHECK ("observedQty" >= 0);
ALTER TABLE "OrderLine" ADD CONSTRAINT "OrderLine_qty_pos" CHECK ("quantity" > 0);
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_qty_pos" CHECK ("quantity" > 0);
ALTER TABLE "DispatchOutcome" ADD CONSTRAINT "DispatchOutcome_nonneg" CHECK ("shippedQty" >= 0 AND "shortQty" >= 0);
ALTER TABLE "CountTask" ADD CONSTRAINT "CountTask_duration_pos" CHECK ("durationMins" > 0);
ALTER TABLE "FieldReport" ADD CONSTRAINT "FieldReport_qty_pos" CHECK ("quantity" > 0);
ALTER TABLE "Sku" ADD CONSTRAINT "Sku_cost_nonneg" CHECK ("unitCostHalalas" IS NULL OR "unitCostHalalas" >= 0);
ALTER TABLE "CorrectionProposal" ADD CONSTRAINT "CorrectionProposal_delta_nonzero" CHECK ("deltaQty" <> 0);
-- Segregation of duties: the approver of a correction cannot be its proposer.
ALTER TABLE "CorrectionProposal" ADD CONSTRAINT "CorrectionProposal_no_self_approval" CHECK ("approvedById" IS NULL OR "approvedById" <> "proposedById");

-- Audit log is append-only at the database level (not tamper-proof against a DB superuser).
CREATE OR REPLACE FUNCTION talafi_audit_append_only() RETURNS trigger AS $$
BEGIN
  IF current_setting('talafi.allow_audit_purge', true) = 'on' AND TG_OP = 'DELETE' THEN
    RETURN OLD; -- only the isolated demo-tenant reset sets this flag inside its transaction
  END IF;
  RAISE EXCEPTION 'AuditEvent is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "AuditEvent_append_only" BEFORE UPDATE OR DELETE ON "AuditEvent"
  FOR EACH ROW EXECUTE FUNCTION talafi_audit_append_only();
