-- V46__inventory_layout.sql
-- Adds the per-project grid hint the BookMyShow-style inventory map needs.
-- layout_cols is a presentation-only column: it tells the UI how many unit
-- tiles to render per row. Defaults to 10, which works well for a layout
-- of 60–200 plots; admins can change it any time without touching units.

ALTER TABLE projects
    ADD COLUMN layout_cols INT NOT NULL DEFAULT 10
    CHECK (layout_cols BETWEEN 1 AND 50);

-- Unique constraint on (tenant_id, project_id, unit_number) so the bulk-
-- create endpoint can stay idempotent — re-running with the same prefix +
-- start number won't insert duplicates.
ALTER TABLE units
    ADD CONSTRAINT uq_units_tenant_project_number
    UNIQUE (tenant_id, project_id, unit_number);
