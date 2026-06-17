-- V23__fix_pipeline_stage_colors.sql
-- Replace semantic color names with proper hex values for chart rendering
-- Palette: blue progression -> red/brand -> green (won) / gray (lost)

UPDATE pipeline_stages SET color = '#60a5fa' WHERE name = 'fresh';
UPDATE pipeline_stages SET color = '#3b82f6' WHERE name = 'contacted';
UPDATE pipeline_stages SET color = '#6366f1' WHERE name = 'qualified';
UPDATE pipeline_stages SET color = '#8b5cf6' WHERE name = 'site_visit_scheduled';
UPDATE pipeline_stages SET color = '#a855f7' WHERE name = 'site_visited';
UPDATE pipeline_stages SET color = '#ef4444' WHERE name = 'negotiation';
UPDATE pipeline_stages SET color = '#dc2626' WHERE name = 'booking';
UPDATE pipeline_stages SET color = '#16a34a' WHERE name = 'booked';
UPDATE pipeline_stages SET color = '#a3a3a3' WHERE name = 'lost';
UPDATE pipeline_stages SET color = '#d4d4d4' WHERE name = 'junk';
