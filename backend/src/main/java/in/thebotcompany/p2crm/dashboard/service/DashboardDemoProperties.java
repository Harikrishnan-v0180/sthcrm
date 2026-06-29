package in.thebotcompany.p2crm.dashboard.service;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "dashboard.demo")
public class DashboardDemoProperties {

    /** Master gate — default false, never seeds without explicit opt-in. */
    private boolean enabled = false;

    /** SOUTH_INDIA_SEED_TARGET: LOCAL | AWS — must be explicit, no default. */
    private String target = "";

    /** SOUTH_INDIA_SEED_SIZE: SMALL | FULL */
    private String size = "FULL";

    private String profile = "SOUTH_INDIA_SHOWCASE";
    private long seed = 20260625L;

    /** Seed key — different for LOCAL and AWS; used as idempotency marker. */
    private String key = "";

    /** If true: print planned record counts but insert nothing. Default true (safe). */
    private boolean dryRun = true;

    /** Required for AWS target — must equal the confirmation token. */
    private String confirmation = "";

    /** Allow running against a production profile. Default false. */
    private boolean allowProduction = false;

    // ── getters / setters ──────────────────────────────────────────────────

    public boolean isEnabled()              { return enabled; }
    public void setEnabled(boolean v)       { this.enabled = v; }

    public String getTarget()               { return target; }
    public void setTarget(String v)         { this.target = v == null ? "" : v.trim().toUpperCase(); }

    public String getSize()                 { return size; }
    public void setSize(String v)           { this.size = v == null ? "FULL" : v.trim().toUpperCase(); }

    public String getProfile()              { return profile; }
    public void setProfile(String v)        { this.profile = v; }

    public long getSeed()                   { return seed; }
    public void setSeed(long v)             { this.seed = v; }

    public String getKey()                  { return key; }
    public void setKey(String v)            { this.key = v == null ? "" : v.trim(); }

    public boolean isDryRun()               { return dryRun; }
    public void setDryRun(boolean v)        { this.dryRun = v; }

    public String getConfirmation()         { return confirmation; }
    public void setConfirmation(String v)   { this.confirmation = v == null ? "" : v.trim(); }

    public boolean isAllowProduction()      { return allowProduction; }
    public void setAllowProduction(boolean v){ this.allowProduction = v; }
}
