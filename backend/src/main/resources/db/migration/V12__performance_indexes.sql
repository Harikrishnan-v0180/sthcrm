-- Performance indexes for common query patterns

-- Site visits: executive dashboard queries filter by assigned executive + status + scheduled time
CREATE INDEX idx_site_visits_executive_status_scheduled
    ON site_visits(assigned_executive_user_id, status, scheduled_at);

-- Tasks: user task list queries filter by tenant + assigned user + status + scheduled time
CREATE INDEX idx_tasks_tenant_assigned_status_scheduled
    ON tasks(tenant_id, assigned_user_id, status, scheduled_for);

-- User-project access: JOIN lookups on project_id
CREATE INDEX idx_user_project_access_project
    ON user_project_access(project_id);
