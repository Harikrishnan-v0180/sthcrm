package in.thebotcompany.p2crm.dashboard.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * South India Showcase demo seeder.
 *
 * ONLY runs when BOTH conditions are true:
 *   1. SOUTH_INDIA_SEED_ENABLED=true
 *   2. --seed=south-india passed as application argument
 *
 * This guarantees it NEVER runs during ordinary application startup.
 *
 * Safety guards:
 *   - SOUTH_INDIA_SEED_TARGET must be LOCAL or AWS (explicit, no default)
 *   - LOCAL target is rejected if datasource points to AWS RDS
 *   - AWS target is rejected if datasource points to localhost/Docker
 *   - Production profiles are blocked unless SOUTH_INDIA_SEED_ALLOW_PRODUCTION=true
 *   - AWS requires SOUTH_INDIA_SEED_CONFIRMATION=P2-SEED-CONFIRMED
 *   - Dry-run (SOUTH_INDIA_SEED_DRY_RUN=true) prints counts only, inserts nothing
 *   - Idempotent: skips if demo tenant already exists
 *   - Never sends real notifications (all providers must be 'mock')
 *   - Passwords are BCrypt-hashed, never plain text
 */
@Component
public class SouthIndiaDashboardSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SouthIndiaDashboardSeeder.class);
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final String TENANT_CODE_LOCAL = "DEMO_SOUTH_INDIA_L";
    private static final String TENANT_CODE_AWS   = "DEMO_SOUTH_INDIA_A";
    private static final String AWS_CONFIRMATION  = "P2-SEED-CONFIRMED";

    // ── Static data ───────────────────────────────────────────────────────────
    // {name, code, locality, city, state, minPriceSqft, maxPriceSqft}
    private static final Object[][] PROJECTS = {
        {"Aadhya Skyline",              "AS",  "Kokapet",          "Hyderabad", "Telangana",  9500L, 12000L},
        {"Deccan Heights",              "DH",  "Financial District","Hyderabad","Telangana",  8000L, 11000L},
        {"Veda Green County",           "VGC", "Tellapur",         "Hyderabad", "Telangana",  6500L,  8500L},
        {"Narsingi Urban Nest",         "NUN", "Narsingi",         "Hyderabad", "Telangana",  5500L,  7000L},
        {"Kakatiya Villas",             "KV",  "Kollur",           "Hyderabad", "Telangana", 12000L, 18000L},
        {"Whitefield Tech Gardens",     "WTG", "Whitefield",       "Bengaluru", "Karnataka",  8500L, 12000L},
        {"Sarjapur Lakeview Residences","SLR", "Sarjapur Road",    "Bengaluru", "Karnataka",  7500L, 10000L},
        {"Devanahalli Palm Villas",     "DPV", "Devanahalli",      "Bengaluru", "Karnataka", 10000L, 16000L},
    };

    private static final String[] TEAMS = {
        "Hyderabad West", "Hyderabad Financial District", "Tellapur and Kollur", "Hyderabad North",
        "Bengaluru East", "Bengaluru South", "NRI and Investor Desk", "Channel Partner Desk"
    };

    private static final String[][] MANAGERS = {
        {"Karthik Varma",   "karthik.varma"},   {"Ananya Krishnan", "ananya.krishnan"},
        {"Rajiv Nair",      "rajiv.nair"},       {"Divya Reddy",    "divya.reddy"},
        {"Venkatesh Iyer",  "venkatesh.iyer"},   {"Sridevi Menon",  "sridevi.menon"},
        {"Arjun Naidu",     "arjun.naidu"},      {"Preethi Sharma", "preethi.sharma"},
    };

    private static final String[][] EXECUTIVES = {
        {"Ravi Shankar",    "ravi.shankar"},     {"Pooja Rao",      "pooja.rao"},
        {"Suresh Babu",     "suresh.babu"},      {"Meena Kumari",   "meena.kumari"},
        {"Vikram Singh",    "vikram.singh"},      {"Kavitha Nair",   "kavitha.nair"},
        {"Arun Kumar",      "arun.kumar"},        {"Lakshmi Devi",   "lakshmi.devi"},
        {"Rohit Patel",     "rohit.patel"},       {"Priya Iyer",     "priya.iyer"},
        {"Mahesh Goud",     "mahesh.goud"},       {"Sunita Reddy",   "sunita.reddy"},
        {"Naveen Chandra",  "naveen.chandra"},    {"Geeta Pillai",   "geeta.pillai"},
        {"Rahul Mehta",     "rahul.mehta"},       {"Swathi Rao",     "swathi.rao"},
        {"Sanjay Gupta",    "sanjay.gupta"},      {"Deepika Chetty", "deepika.chetty"},
        {"Prakash Yadav",   "prakash.yadav"},     {"Nandini Bhat",   "nandini.bhat"},
        {"Ashok Hegde",     "ashok.hegde"},
    };

    private static final String[] LEAD_FIRST = {
        "Ravi","Priya","Suresh","Anita","Kiran","Deepika","Arjun","Sweta","Venkat","Pooja",
        "Arun","Kavitha","Mahesh","Lakshmi","Rajesh","Sunita","Sanjay","Divya","Prakash","Meena",
        "Srinivas","Kamakshi","Padma","Raghunath","Sarada","Venkateswara","Bhavana","Nagarjuna",
        "Srikanth","Rekha","Bhaskar","Usha","Harish","Savitha","Prasad","Hema","Sunil","Jyothi"
    };
    private static final String[] LEAD_LAST = {
        "Sharma","Reddy","Kumar","Nair","Rao","Pillai","Iyer","Naidu","Verma","Chetty",
        "Gupta","Mehta","Singh","Yadav","Patel","Shah","Joshi","Bhat","Hegde","Shetty",
        "Krishnan","Swamy","Goud","Varma","Babu","Desai","Murthy","Kamat","Patil","Dubey"
    };

    private static final String[] CP_COMPANIES = {
        "Sri Venkateswara Realty","Deccan Properties","Hyderabad Homes","Skyline Brokers",
        "Kaveri Estate Agents","Godavari Property Hub","Krishna Valley Realty","Tirumala Associates",
        "South India Investments","Bengaluru Property Link","Cauvery Homes","Majestic Realty",
        "Nandi Hills Properties","Brigade Associates","Prestige Partners","Golden Gate Realty",
        "Andhra Pradesh Properties","Telangana Lands","Karnataka Homes","City Square Brokers",
        "Pearl Realty","Diamond Estates","Sun Rise Properties","Milestone Brokers","Prime Zone Realty",
        "Alpha Property Solutions","Horizon Real Estate","Green Valley Properties","Blue Sky Homes",
        "Urban Vista Realty","Metro Property Consultants","Fortune Estates","Royal Homes",
        "Pioneer Properties","Heritage Realty","Landmark Brokers","Gateway Homes","Pinnacle Estates",
        "Emerald Realty","Sterling Properties","Classic Homes","Modern Estates","Future Properties",
        "Sunrise Realty","Galaxy Homes","Cosmos Properties","Orbit Realty","Stellar Homes",
        "Phoenix Properties","Eagle Eye Realty","Falcon Homes","Swift Properties","Rapid Realty",
        "Excel Homes","Summit Properties","Peak Realty","Top Line Homes","First Choice Realty",
        "Best Deal Properties","Value Homes","Smart Realty","Smart Properties","Smart Homes",
        "Ideal Homes","Perfect Properties","Supreme Realty","Excellent Homes","Top Notch Realty",
        "Super Homes","Mega Properties","Giant Realty","Titan Homes","Zeus Properties",
        "Apollo Realty","Hermes Homes","Atlas Properties","Olympus Realty","Neptune Homes",
    };

    private static final String[] SOURCES = {
        "99acres","MagicBricks","Housing.com","Facebook Ads","Google Ads","Walk-in","Referral","Channel Partner"
    };
    private static final String[] SOURCE_TYPES = {
        "portal","portal","portal","social_media","paid_ads","offline","referral","channel_partner"
    };
    private static final String[] STAGES = {
        "fresh","contacted","qualified","site_visit_scheduled","site_visited","negotiation","booking","booked","lost","junk"
    };
    private static final int[] STAGE_WEIGHTS = {15, 20, 15, 10, 12, 8, 7, 8, 3, 2};
    private static final String[] VISIT_STATUSES = {"done","done","done","done","no_show","rescheduled","cancelled"};
    private static final String[] TASK_TYPES    = {"followup_call","followup_whatsapp","followup_meeting","site_visit","custom"};
    private static final String[] TASK_STATUSES = {"done","done","pending","pending","overdue","skipped"};
    private static final String[] BOOKING_STATUSES = {"token_received","booking_form_signed","agreement_signed","agreement_signed","registered"};
    private static final String[] PAYMENT_PLANS    = {"construction_linked","construction_linked","down_payment","flexi","time_linked"};
    private static final String[] PAYMENT_MODES    = {"NEFT","RTGS","UPI","IMPS","CHEQUE"};
    private static final String[] LANGUAGES = {"en-IN","en-IN","te-IN","te-IN","hi-IN","ta-IN","kn-IN"};
    private static final String[] DIFFICULTIES = {"BEGINNER","INTERMEDIATE","INTERMEDIATE","ADVANCED"};
    private static final String[] PERF_BANDS = {"POOR","AVERAGE","GOOD","GOOD","EXCELLENT"};
    private static final String[] RP_CATEGORIES = {"GREETING","PRODUCT_KNOWLEDGE","OBJECTION_HANDLING","CLOSING","COMMUNICATION"};

    private static final String[][] RP_SCENARIOS = {
        {"Initial Enquiry Handling",      "Handle a first-time enquiry from a prospect."},
        {"Site Visit Follow-up",          "Follow up after a prospect visited the site."},
        {"Budget Objection Handling",     "Handle objections about price and budget."},
        {"Competitor Comparison",         "Respond when a prospect compares with competitors."},
        {"EMI and Loan Discussion",       "Explain home loan options and EMI calculations."},
        {"Documentation Walkthrough",     "Guide through the registration and documentation process."},
        {"Possession Timeline Concern",   "Address concerns about delayed possession dates."},
        {"NRI Investment Pitch",          "Present the project as an investment opportunity to NRI."},
        {"Resale Value Enquiry",          "Discuss resale potential and capital appreciation."},
        {"Booking Closing Conversation",  "Guide the prospect to confirm and complete the booking."},
    };

    private static final String[][] RP_PERSONAS = {
        {"Sceptical Buyer",       "Price-sensitive, questions every claim.",                   "sceptical, analytical, cost-conscious"},
        {"Eager First-Timer",     "Excited first-time home buyer with many questions.",        "curious, enthusiastic, needs reassurance"},
        {"NRI Investor",          "Overseas Indian looking for investment opportunity.",        "ROI-focused, time-pressed, expects premium service"},
        {"Retired Couple",        "Senior couple looking for a comfortable 2BHK.",             "cautious, value-seeking, concerned about amenities"},
        {"Young IT Professional", "Software engineer buying first home, EMI-focused.",         "practical, data-driven, price-sensitive"},
        {"Joint Family Buyer",    "Large family needing spacious 4BHK or duplex.",             "detail-oriented, needs space, family-centric"},
        {"Demanding Executive",   "High-net-worth individual with high expectations.",         "impatient, quality-focused, expects exclusivity"},
        {"Cautious Decision Maker","Takes time, needs lots of data before deciding.",          "methodical, risk-averse, thorough"},
    };

    // ── Dependencies ─────────────────────────────────────────────────────────
    private final DashboardDemoProperties props;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final Environment env;

    public SouthIndiaDashboardSeeder(DashboardDemoProperties props, JdbcTemplate jdbc,
                                     PasswordEncoder passwordEncoder, Environment env) {
        this.props           = props;
        this.jdbc            = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.env             = env;
    }

    // ── Inner records ─────────────────────────────────────────────────────────
    private record Proj(UUID id, String name, String code, String city, String state,
                        long minP, long maxP) {}
    private record Lead(UUID id, UUID projId, UUID execId, UUID teamId,
                        String stage, String phone, Instant createdAt) {}

    // ── ApplicationRunner entry point ─────────────────────────────────────────
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean seedMode    = args.containsOption("seed")         && "south-india".equals(opt(args,"seed"));
        boolean cleanupMode = args.containsOption("cleanup-seed") && "south-india".equals(opt(args,"cleanup-seed"));

        if (!seedMode && !cleanupMode) {
            if (props.isEnabled()) {
                log.warn("SOUTH_INDIA_SEED_ENABLED=true but --seed=south-india not provided. " +
                         "Pass the argument explicitly to activate the seeder.");
            }
            return;
        }

        if (!props.isEnabled()) {
            log.warn("--seed=south-india was passed but SOUTH_INDIA_SEED_ENABLED=false. " +
                     "Set SOUTH_INDIA_SEED_ENABLED=true to proceed.");
            return;
        }

        // ── Validate target ───────────────────────────────────────────────────
        String target = props.getTarget();
        if (!"LOCAL".equals(target) && !"AWS".equals(target)) {
            fail("SOUTH_INDIA_SEED_TARGET must be 'LOCAL' or 'AWS'. Got: '" + target + "'");
        }
        log.info("══════════════════════════════════════════");
        log.info("Seed target : {}", target);
        log.info("Seed size   : {}", props.getSize());
        log.info("Dry-run     : {}", props.isDryRun());
        log.info("══════════════════════════════════════════");

        // ── Validate size ─────────────────────────────────────────────────────
        String size = props.getSize();
        if (!"SMALL".equals(size) && !"FULL".equals(size)) {
            fail("SOUTH_INDIA_SEED_SIZE must be 'SMALL' or 'FULL'. Got: '" + size + "'");
        }
        boolean full = "FULL".equals(size);

        // ── Production guard ──────────────────────────────────────────────────
        boolean isProd = Arrays.stream(env.getActiveProfiles())
                .anyMatch(p -> p.toLowerCase().contains("prod"));
        if (isProd && !props.isAllowProduction()) {
            fail("Production profile active. Set SOUTH_INDIA_SEED_ALLOW_PRODUCTION=true to override.");
        }

        // ── Environment mismatch check ────────────────────────────────────────
        String dsUrl     = env.getProperty("spring.datasource.url", "");
        boolean dsIsAws  = dsUrl.contains("amazonaws.com") || dsUrl.contains("rds.");
        boolean dsIsLocal = dsUrl.contains("localhost") || dsUrl.contains("127.0.0.1")
                         || dsUrl.contains("//db:") || dsUrl.contains("//db/");

        if ("LOCAL".equals(target) && dsIsAws) {
            fail("Mismatch: target=LOCAL but datasource points to AWS RDS (" + maskUrl(dsUrl) + ")");
        }
        if ("AWS".equals(target) && dsIsLocal) {
            fail("Mismatch: target=AWS but datasource points to local host (" + maskUrl(dsUrl) + ")");
        }

        // ── AWS confirmation ──────────────────────────────────────────────────
        if ("AWS".equals(target) && !AWS_CONFIRMATION.equals(props.getConfirmation())) {
            fail("AWS seeding requires SOUTH_INDIA_SEED_CONFIRMATION=" + AWS_CONFIRMATION);
        }

        String tenantCode = "LOCAL".equals(target) ? TENANT_CODE_LOCAL : TENANT_CODE_AWS;

        // ── Cleanup mode ──────────────────────────────────────────────────────
        if (cleanupMode) {
            if (props.isDryRun()) {
                previewCleanup(tenantCode);
            } else {
                cleanup(tenantCode);
            }
            return;
        }

        // ── Idempotency ───────────────────────────────────────────────────────
        Integer existing = jdbc.queryForObject(
                "SELECT COUNT(*) FROM tenants WHERE code = ?", Integer.class, tenantCode);
        if (existing != null && existing > 0) {
            log.info("Demo tenant '{}' already exists — skipping seed", tenantCode);
            return;
        }

        // ── Dry-run ───────────────────────────────────────────────────────────
        if (props.isDryRun()) {
            printDryRunPlan(target, size, full);
            return;
        }

        log.info("Starting South India demo seed ...");
        try {
            doSeed(new Random(props.getSeed()), tenantCode, full);
            log.info("South India demo seed complete ✓");
        } catch (Exception e) {
            log.error("Demo seeder failed — transaction will rollback", e);
            throw new RuntimeException("Demo seeder failed", e);
        }
    }

    // ── Main seed orchestrator ────────────────────────────────────────────────
    private void doSeed(Random rng, String tenantCode, boolean full) {
        String pwHash = passwordEncoder.encode("password123");

        int nProjects = full ? 8 : 4;
        int nTeams    = full ? 8 : 4;
        int nManagers = full ? 8 : 4;
        int nExecs    = full ? 21 : 7;
        int nLeads    = full ? 1800 : 300;
        int nCalls    = full ? 850 : 160;
        int nWa       = full ? 420 : 80;
        int nSv       = full ? 540 : 100;
        int nTasks    = full ? 1300 : 240;
        int nCp       = full ? 75 : 20;
        int nCampaigns= full ? 16 : 8;
        int nRoleplay = full ? 220 : 50;
        int nHistDays = full ? 120 : 45;
        int nBookings = full ? 110 : 25;
        int nPayments = full ? 340 : 75;
        int nCustomers= full ? 1050 : 180;

        UUID tid = uuidRng(rng);
        jdbc.update("INSERT INTO tenants (id, name, code, status, created_at, updated_at) " +
                    "VALUES (?, 'South India Showcase', ?, 'active', now(), now())",
                    tid, tenantCode);
        log.info("Tenant created: {} ({})", tenantCode, tid);

        List<UUID> sources   = seedLeadSources(tid, rng);
        List<Proj> projects  = seedProjects(tid, rng, nProjects);
        List<UUID> unitPool  = seedUnits(tid, rng, projects, nBookings);
        List<UUID> teams     = seedTeams(tid, rng, nTeams);
        UUID headId          = seedSalesHead(tid, rng, pwHash, tenantCode);
        List<UUID> managers  = seedManagers(tid, rng, pwHash, teams, headId, nManagers, tenantCode);
        for (int i = 0; i < nTeams; i++)
            jdbc.update("UPDATE teams SET manager_user_id = ? WHERE id = ?", managers.get(i), teams.get(i));
        List<UUID> execs     = seedExecutives(tid, rng, pwHash, teams, managers, nExecs, tenantCode);
        List<UUID> allUsers  = new ArrayList<>(managers);
        allUsers.addAll(execs);

        seedChannelPartners(tid, rng, nCp);
        seedCampaigns(tid, rng, sources, projects, nCampaigns);
        List<Lead> leads     = seedLeads(tid, rng, projects, execs, teams, leadCount(nLeads));
        seedLeadDisplaySeq(tid, nLeads);
        seedLeadResponseFacts(tid, rng, leads, projects, teams, execs);
        seedCallLogs(tid, rng, leads, allUsers, nCalls);
        seedWhatsApp(tid, rng, leads, allUsers, nWa);
        seedSiteVisits(tid, rng, leads, projects, execs, nSv);
        seedTasks(tid, rng, leads, execs, nTasks);
        seedCustomersAndBookings(tid, rng, leads, projects, execs, unitPool,
                                 nCustomers, nBookings, nPayments);

        List<UUID> scenarios = seedRoleplayScenarios(tid);
        List<UUID> personas  = seedRoleplayPersonas(tid);
        seedRoleplaySessions(tid, rng, scenarios, personas, projects, allUsers, nRoleplay);
        seedPipelineOhlc(tid, rng, leads, projects, nHistDays);

        log.info("Seeded: {} projects, {} teams, {} users, {} leads, {} bookings",
                nProjects, nTeams, nManagers + nExecs + 1, nLeads, nBookings);
    }

    // ── Lead sources ──────────────────────────────────────────────────────────
    private List<UUID> seedLeadSources(UUID tid, Random rng) {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < SOURCES.length; i++) {
            UUID id = uuidRng(rng);
            ids.add(id);
            jdbc.update("INSERT INTO lead_sources (id, tenant_id, name, type, is_active, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, true, now(), now())",
                        id, tid, SOURCES[i], SOURCE_TYPES[i]);
        }
        return ids;
    }

    // ── Projects ──────────────────────────────────────────────────────────────
    private List<Proj> seedProjects(UUID tid, Random rng, int count) {
        List<Proj> list = new ArrayList<>();
        LocalDate today = LocalDate.now(IST);
        for (int i = 0; i < count; i++) {
            Object[] d = PROJECTS[i];
            UUID id = uuidRng(rng);
            list.add(new Proj(id, (String)d[0], (String)d[1], (String)d[3], (String)d[4], (long)d[5], (long)d[6]));
            jdbc.update("INSERT INTO projects " +
                        "(id, tenant_id, name, code, address, city, state, status, " +
                        " launch_date, possession_date, price_per_sqft_min, price_per_sqft_max, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, 'launched', ?, ?, ?, ?, now() - interval '180 days', now())",
                        id, tid, d[0], d[1],
                        d[2] + ", " + d[3],
                        d[3], d[4],
                        today.minusDays(365).toString(),
                        today.plusMonths(18 + i * 3).toString(),
                        d[5], d[6]);
        }
        return list;
    }

    // ── Units (returns pool for bookings) ─────────────────────────────────────
    private List<UUID> seedUnits(UUID tid, Random rng, List<Proj> projects, int bookingCount) {
        List<UUID> pool = new ArrayList<>();
        String[] bhks   = {"2BHK","2BHK","3BHK","3BHK","4BHK","VILLA"};
        String[] faces  = {"EAST","WEST","NORTH","SOUTH"};

        for (Proj p : projects) {
            UUID towerId = uuidRng(rng);
            jdbc.update("INSERT INTO towers (id, project_id, tenant_id, name, total_floors, total_units, status, created_at, updated_at) " +
                        "VALUES (?, ?, ?, 'Tower A', 15, 100, 'construction', now(), now())",
                        towerId, p.id(), tid);
            for (int u = 1; u <= 100; u++) {
                UUID uid = uuidRng(rng);
                String bhk    = bhks[rng.nextInt(bhks.length)];
                long sqft     = 900 + rng.nextInt(1200);
                long price    = sqft * (p.minP() + rng.nextInt((int)(p.maxP() - p.minP() + 1)));
                boolean book  = pool.size() < bookingCount;
                pool.add(uid);
                jdbc.update("INSERT INTO units " +
                            "(id, project_id, tower_id, tenant_id, unit_number, floor, type, " +
                            " carpet_area_sqft, super_built_up_sqft, facing, base_price, current_price, " +
                            " status, version, created_at, updated_at) " +
                            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, now(), now())",
                            uid, p.id(), towerId, tid,
                            p.code() + "-A-" + String.format("%03d", u),
                            (u - 1) / 5 + 1, bhk,
                            (double)sqft, (double)(sqft + sqft / 5),
                            faces[rng.nextInt(faces.length)],
                            price, price, book ? "booked" : "available");
            }
        }
        return pool;
    }

    // ── Teams ─────────────────────────────────────────────────────────────────
    private List<UUID> seedTeams(UUID tid, Random rng, int count) {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            UUID id = uuidRng(rng);
            ids.add(id);
            jdbc.update("INSERT INTO teams (id, tenant_id, name, created_at, updated_at) " +
                        "VALUES (?, ?, ?, now() - interval '150 days', now())",
                        id, tid, TEAMS[i]);
        }
        return ids;
    }

    // ── Sales head ────────────────────────────────────────────────────────────
    private UUID seedSalesHead(UUID tid, Random rng, String pwHash, String tenantCode) {
        UUID id = uuidRng(rng);
        jdbc.update("INSERT INTO users (id, tenant_id, email, phone, password_hash, full_name, " +
                    "role, status, must_change_password, created_at, updated_at) " +
                    "VALUES (?, ?, ?, ?, ?, 'Sandeep Rao', 'SALES_HEAD', 'active', false, now(), now())",
                    id, tid,
                    "sandeep.rao@" + tenantCode.toLowerCase() + ".example.invalid",
                    "+919000000001", pwHash);
        return id;
    }

    // ── Managers ──────────────────────────────────────────────────────────────
    private List<UUID> seedManagers(UUID tid, Random rng, String pwHash,
                                     List<UUID> teams, UUID headId, int count, String tenantCode) {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            UUID id   = uuidRng(rng);
            ids.add(id);
            String[] m = MANAGERS[i];
            jdbc.update("INSERT INTO users (id, tenant_id, email, phone, password_hash, full_name, " +
                        "role, team_id, reporting_manager_id, status, must_change_password, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, 'SALES_MANAGER', ?, ?, 'active', false, now(), now())",
                        id, tid,
                        m[1] + "@" + tenantCode.toLowerCase() + ".example.invalid",
                        "+9190000" + String.format("%05d", i + 10),
                        pwHash, m[0], teams.get(i), headId);
        }
        return ids;
    }

    // ── Executives ────────────────────────────────────────────────────────────
    private List<UUID> seedExecutives(UUID tid, Random rng, String pwHash,
                                       List<UUID> teams, List<UUID> managers, int count, String tenantCode) {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            UUID id = uuidRng(rng);
            ids.add(id);
            String[] e = EXECUTIVES[i % EXECUTIVES.length];
            int teamIdx = i % teams.size();
            jdbc.update("INSERT INTO users (id, tenant_id, email, phone, password_hash, full_name, " +
                        "role, team_id, reporting_manager_id, status, must_change_password, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, 'SALES_EXECUTIVE', ?, ?, 'active', false, now(), now())",
                        id, tid,
                        e[1] + "." + i + "@" + tenantCode.toLowerCase() + ".example.invalid",
                        "+9190001" + String.format("%05d", i + 10),
                        pwHash, e[0], teams.get(teamIdx), managers.get(teamIdx));
        }
        return ids;
    }

    // ── Channel partners ──────────────────────────────────────────────────────
    private void seedChannelPartners(UUID tid, Random rng, int count) {
        String[] cities = {"Hyderabad","Bengaluru","Chennai","Visakhapatnam","Warangal"};
        for (int i = 0; i < count; i++) {
            String co = CP_COMPANIES[i % CP_COMPANIES.length];
            jdbc.update("INSERT INTO channel_partners " +
                        "(id, tenant_id, name, company_name, contact_person, phone, email, " +
                        " status, city, state, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, now() - interval '90 days', now())",
                        uuidRng(rng), tid, co, co,
                        LEAD_FIRST[rng.nextInt(LEAD_FIRST.length)] + " " + LEAD_LAST[rng.nextInt(LEAD_LAST.length)],
                        "+918" + String.format("%09d", 800_000_000 + i),
                        "cp" + i + "@" + co.replaceAll("[^a-zA-Z]","").toLowerCase() + ".example.invalid",
                        cities[rng.nextInt(cities.length)],
                        i < count * 0.7 ? "Telangana" : "Karnataka");
        }
    }

    // ── Campaigns ────────────────────────────────────────────────────────────
    private void seedCampaigns(UUID tid, Random rng, List<UUID> sources, List<Proj> projects, int count) {
        String[] names = {
            "Hyderabad Grand Launch Q1","Bangalore Digital Sprint","Festival Season Blitz",
            "NRI Investment Drive","Year-End Booking Push","Summer Site Visit Campaign",
            "99acres Premium Listing","MagicBricks Featured Ad","Google Search TOFU",
            "Facebook Retargeting","WhatsApp Broadcast — Booked Units","Referral Bonanza",
            "Channel Partner Incentive Drive","Walk-in Weekend Event","Monsoon Offer Campaign",
            "New Year Early Bird"
        };
        LocalDate today = LocalDate.now(IST);
        for (int i = 0; i < count; i++) {
            UUID srcId = sources.get(rng.nextInt(sources.size()));
            jdbc.update("INSERT INTO campaigns " +
                        "(id, tenant_id, source_id, name, start_date, end_date, budget, " +
                        " cost_per_lead_estimated, target_lead_count, status, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now() - interval '60 days', now())",
                        uuidRng(rng), tid, srcId,
                        names[i % names.length],
                        today.minusDays(90 + rng.nextInt(60)).toString(),
                        today.plusDays(30 + rng.nextInt(60)).toString(),
                        (100_000L + rng.nextInt(900_000)) * 100L,
                        (500L + rng.nextInt(2000)) * 100L,
                        50 + rng.nextInt(200),
                        i < count * 0.7 ? "active" : "completed");
        }
    }

    // ── Leads ─────────────────────────────────────────────────────────────────
    private List<Lead> seedLeads(UUID tid, Random rng, List<Proj> projects,
                                  List<UUID> execs, List<UUID> teams, int count) {
        List<Lead> list = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            UUID  id     = uuidRng(rng);
            Proj  p      = projects.get(rng.nextInt(projects.size()));
            UUID  exec   = execs.get(rng.nextInt(execs.size()));
            UUID  team   = teams.get(rng.nextInt(teams.size()));
            String stage = weightedPick(STAGES, STAGE_WEIGHTS, rng);
            int   days   = 5 + rng.nextInt(175);
            String phone = "+918" + String.format("%09d", 100_000_000 + i);
            String dId   = "SI-" + String.format("%06d", i + 1);
            Instant created = istInstant(LocalDate.now(IST).minusDays(days), 8 + rng.nextInt(10), rng.nextInt(60));

            list.add(new Lead(id, p.id(), exec, team, stage, phone, created));
            jdbc.update("INSERT INTO leads " +
                        "(id, tenant_id, display_id, project_id, full_name, phone, phone_hash, source, " +
                        " current_stage, assigned_to_user_id, assigned_at, owner_team_id, " +
                        " created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now())",
                        id, tid, dId, p.id(),
                        LEAD_FIRST[rng.nextInt(LEAD_FIRST.length)] + " " + LEAD_LAST[rng.nextInt(LEAD_LAST.length)],
                        phone, sha256(phone),
                        SOURCES[rng.nextInt(SOURCES.length)],
                        stage, exec, created, team, created);
        }
        return list;
    }

    private void seedLeadDisplaySeq(UUID tid, int nextVal) {
        jdbc.update("INSERT INTO lead_display_id_sequences (tenant_id, year, next_val) " +
                    "VALUES (?, 2026, ?) ON CONFLICT (tenant_id, year) DO UPDATE SET next_val = EXCLUDED.next_val",
                    tid, nextVal + 1);
    }

    // ── Lead response facts ───────────────────────────────────────────────────
    private void seedLeadResponseFacts(UUID tid, Random rng, List<Lead> leads,
                                        List<Proj> projects, List<UUID> teams, List<UUID> execs) {
        for (Lead l : leads) {
            int respSec = 60 + rng.nextInt(7200);
            boolean missedSla = respSec > 3600;
            Instant respAt = l.createdAt().plusSeconds(respSec);
            jdbc.update("INSERT INTO lead_response_fact " +
                        "(id, tenant_id, lead_id, project_id, team_id, employee_id, lead_source, city, " +
                        " lead_created_at, assigned_at, first_response_at, first_response_seconds, " +
                        " first_response_channel, contacted, qualified, site_visit_created, booked, " +
                        " missed_sla, created_day_of_week, created_hour, fact_date, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now())",
                        uuidRng(rng), tid, l.id(), l.projId(),
                        teams.get(rng.nextInt(teams.size())),
                        execs.get(rng.nextInt(execs.size())),
                        SOURCES[rng.nextInt(SOURCES.length)],
                        projects.stream().filter(p -> p.id().equals(l.projId()))
                                .findFirst().map(Proj::city).orElse("Hyderabad"),
                        l.createdAt(), l.createdAt(), respAt, respSec,
                        new String[]{"CALL","WHATSAPP","CALL","WHATSAPP"}[rng.nextInt(4)],
                        !l.stage().equals("fresh"),
                        List.of("qualified","site_visit_scheduled","site_visited","negotiation","booking","booked").contains(l.stage()),
                        List.of("site_visit_scheduled","site_visited","negotiation","booking","booked").contains(l.stage()),
                        l.stage().equals("booked"),
                        missedSla,
                        (l.createdAt().atZone(IST).getDayOfWeek().getValue() % 7),
                        l.createdAt().atZone(IST).getHour(),
                        l.createdAt().atZone(IST).toLocalDate().toString());
        }
    }

    // ── Call logs ─────────────────────────────────────────────────────────────
    private void seedCallLogs(UUID tid, Random rng, List<Lead> leads, List<UUID> users, int count) {
        for (int i = 0; i < count; i++) {
            Lead l = leads.get(rng.nextInt(leads.size()));
            boolean conn = rng.nextDouble() < 0.68;
            Instant init = istInstant(LocalDate.now(IST).minusDays(rng.nextInt(120)), 9 + rng.nextInt(9), rng.nextInt(60));
            Instant connAt = conn ? init.plusSeconds(5 + rng.nextInt(25)) : null;
            Instant ended  = conn ? connAt.plusSeconds(30 + rng.nextInt(300)) : init.plusSeconds(20);
            jdbc.update("INSERT INTO call_logs " +
                        "(id, tenant_id, lead_id, executive_user_id, direction, status, " +
                        " initiated_at, connected_at, ended_at, duration_seconds, customer_phone, " +
                        " provider, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, 'outbound', ?, ?, ?, ?, ?, ?, 'mock', now(), now())",
                        uuidRng(rng), tid, l.id(), users.get(rng.nextInt(users.size())),
                        conn ? "completed" : "no_answer", init, connAt, ended,
                        conn ? (int)(ended.getEpochSecond() - connAt.getEpochSecond()) : null,
                        l.phone());
        }
    }

    // ── WhatsApp ──────────────────────────────────────────────────────────────
    private void seedWhatsApp(UUID tid, Random rng, List<Lead> leads, List<UUID> users, int count) {
        String[] contents = {
            "Thank you for your enquiry about our project. Would you like to schedule a site visit?",
            "Here are the pricing details and floor plans you requested.",
            "We have an exclusive offer valid this weekend. Please confirm your availability.",
            "Your site visit is confirmed for tomorrow. Our executive will call you an hour before.",
            "We are glad you visited our site. Please share your feedback so we can serve you better.",
        };
        for (int i = 0; i < count; i++) {
            Lead l = leads.get(rng.nextInt(leads.size()));
            Instant sent = istInstant(LocalDate.now(IST).minusDays(rng.nextInt(90)), 9 + rng.nextInt(10), rng.nextInt(60));
            jdbc.update("INSERT INTO whatsapp_messages " +
                        "(id, tenant_id, lead_id, executive_user_id, direction, message_type, content, " +
                        " customer_phone, status, sent_at, provider, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, 'outbound', 'text', ?, ?, 'delivered', ?, 'mock', now(), now())",
                        uuidRng(rng), tid, l.id(), users.get(rng.nextInt(users.size())),
                        contents[rng.nextInt(contents.length)], l.phone(), sent);
        }
    }

    // ── Site visits ───────────────────────────────────────────────────────────
    private void seedSiteVisits(UUID tid, Random rng, List<Lead> leads,
                                  List<Proj> projects, List<UUID> execs, int count) {
        for (int i = 0; i < count; i++) {
            Lead l = leads.get(rng.nextInt(leads.size()));
            Proj p = projects.get(rng.nextInt(projects.size()));
            String vs   = VISIT_STATUSES[rng.nextInt(VISIT_STATUSES.length)];
            Instant sch = istInstant(LocalDate.now(IST).minusDays(rng.nextInt(150)), 10 + rng.nextInt(6), 0);
            Instant done = "done".equals(vs) ? sch.plusSeconds(3600) : null;
            jdbc.update("INSERT INTO site_visits " +
                        "(id, tenant_id, lead_id, project_id, scheduled_at, duration_minutes, " +
                        " assigned_executive_user_id, transport_required, status, completed_at, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, 60, ?, false, ?, ?, now(), now())",
                        uuidRng(rng), tid, l.id(), p.id(), sch,
                        execs.get(rng.nextInt(execs.size())), vs, done);
        }
    }

    // ── Tasks ─────────────────────────────────────────────────────────────────
    private void seedTasks(UUID tid, Random rng, List<Lead> leads, List<UUID> execs, int count) {
        String[] titles = {
            "Follow up on site visit inquiry","Send project brochure","Schedule site visit",
            "Discuss payment plan options","Follow up on booking form","Collect KYC documents",
            "Check loan status","Remind about registration","Follow up on token amount","Custom task"
        };
        for (int i = 0; i < count; i++) {
            Lead l = leads.get(rng.nextInt(leads.size()));
            UUID exec = execs.get(rng.nextInt(execs.size()));
            String type    = TASK_TYPES[rng.nextInt(TASK_TYPES.length)];
            String status  = TASK_STATUSES[rng.nextInt(TASK_STATUSES.length)];
            Instant due    = istInstant(LocalDate.now(IST).plusDays(-10 + rng.nextInt(20)), 10, 0);
            Instant done   = "done".equals(status) ? due.minusSeconds(3600) : null;
            jdbc.update("INSERT INTO tasks " +
                        "(id, tenant_id, lead_id, assigned_user_id, created_by_user_id, type, status, " +
                        " title, scheduled_for, due_by, completed_at, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now(), now())",
                        uuidRng(rng), tid, l.id(), exec, exec,
                        type, status, titles[rng.nextInt(titles.length)],
                        due.minusSeconds(1800), due, done);
        }
    }

    // ── Customers, bookings, payments ─────────────────────────────────────────
    private void seedCustomersAndBookings(UUID tid, Random rng, List<Lead> leads,
                                           List<Proj> projects, List<UUID> execs,
                                           List<UUID> unitPool, int nCustomers,
                                           int nBookings, int nPayments) {
        String[] advStages = {"qualified","site_visit_scheduled","site_visited","negotiation","booking","booked"};
        List<Lead> advLeads = leads.stream()
                .filter(l -> List.of(advStages).contains(l.stage()))
                .collect(Collectors.toList());

        int custCount = 0;
        List<UUID> custIds  = new ArrayList<>();
        List<UUID> bookingLeadIds = new ArrayList<>();

        for (Lead l : advLeads) {
            if (custCount >= nCustomers) break;
            UUID custId = uuidRng(rng);
            custIds.add(custId);
            String dId  = "CUS-" + String.format("%06d", custCount + 1);
            String phone = "+9197" + String.format("%09d", 100_000_000 + custCount);
            jdbc.update("INSERT INTO customers " +
                        "(id, tenant_id, lead_id, display_id, salutation, full_name, phone, phone_hash, " +
                        " gender, nationality, employment_type, annual_income, created_by, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Indian', ?, ?, ?, now(), now())",
                        custId, tid, l.id(), dId,
                        rng.nextBoolean() ? "Mr." : "Ms.",
                        LEAD_FIRST[rng.nextInt(LEAD_FIRST.length)] + " " + LEAD_LAST[rng.nextInt(LEAD_LAST.length)],
                        phone, sha256(phone),
                        rng.nextBoolean() ? "M" : "F",
                        new String[]{"salaried","self_employed","business_owner","professional"}[rng.nextInt(4)],
                        (12L + rng.nextInt(60)) * 100_000L,
                        execs.get(rng.nextInt(execs.size())));

            if ("booked".equals(l.stage()) && bookingLeadIds.size() < nBookings) {
                bookingLeadIds.add(l.id());
                // create booking for this customer
                int bIdx = bookingLeadIds.size() - 1;
                if (bIdx < unitPool.size()) {
                    UUID bkId   = uuidRng(rng);
                    UUID unitId = unitPool.get(bIdx);
                    String bDId = "BK-" + String.format("%06d", bIdx + 1);
                    Proj p = projects.stream().filter(pr -> pr.id().equals(l.projId()))
                                     .findFirst().orElse(projects.get(0));
                    long saleVal = (2000L + rng.nextInt(8000)) * 100_000L;
                    long token   = saleVal / 10;
                    String bStatus  = BOOKING_STATUSES[rng.nextInt(BOOKING_STATUSES.length)];
                    String planType = PAYMENT_PLANS[rng.nextInt(PAYMENT_PLANS.length)];
                    LocalDate bkDate = LocalDate.now(IST).minusDays(10 + rng.nextInt(120));
                    UUID exec = execs.get(rng.nextInt(execs.size()));

                    jdbc.update("INSERT INTO bookings " +
                                "(id, tenant_id, display_id, unit_id, project_id, customer_id, lead_id, " +
                                " assigned_executive_id, total_sale_value, token_amount, token_received_at, " +
                                " status, payment_plan_type, booking_date, created_by, created_at, updated_at) " +
                                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now() - interval '2 days', " +
                                "        ?::booking_status, ?::payment_plan_type, ?, ?, now(), now())",
                                bkId, tid, bDId, unitId, p.id(), custId, l.id(),
                                exec, saleVal, token,
                                bStatus, planType, bkDate.toString(), exec);

                    // Payments for this booking
                    int pPerBooking = Math.max(1, nPayments / Math.max(1, nBookings));
                    for (int k = 0; k < pPerBooking; k++) {
                        long pAmt = saleVal / (pPerBooking + 1);
                        LocalDate pDate = bkDate.plusDays(k * 30);
                        String rcpNum = "RCP-" + String.format("%08d", bIdx * 10 + k + 1);
                        jdbc.update("INSERT INTO payment_receipts " +
                                    "(id, tenant_id, booking_id, receipt_number, amount, gst_amount, " +
                                    " payment_date, payment_mode, is_reversed, created_by, created_at) " +
                                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, false, ?, now())",
                                    uuidRng(rng), tid, bkId, rcpNum,
                                    pAmt, (long)(pAmt * 0.12),
                                    pDate.toString(),
                                    PAYMENT_MODES[rng.nextInt(PAYMENT_MODES.length)],
                                    exec);
                    }
                }
            }
            custCount++;
        }
    }

    // ── Roleplay scenarios ────────────────────────────────────────────────────
    private List<UUID> seedRoleplayScenarios(UUID tid) {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < RP_SCENARIOS.length; i++) {
            UUID id = UUID.nameUUIDFromBytes(("scenario-" + tid + "-" + i).getBytes(StandardCharsets.UTF_8));
            ids.add(id);
            jdbc.update("INSERT INTO roleplay_scenarios (id, tenant_id, name, description, sort_order, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, now(), now()) ON CONFLICT (id) DO NOTHING",
                        id, tid, RP_SCENARIOS[i][0], RP_SCENARIOS[i][1], i);
        }
        return ids;
    }

    // ── Roleplay personas ─────────────────────────────────────────────────────
    private List<UUID> seedRoleplayPersonas(UUID tid) {
        List<UUID> ids = new ArrayList<>();
        for (int i = 0; i < RP_PERSONAS.length; i++) {
            UUID id = UUID.nameUUIDFromBytes(("persona-" + tid + "-" + i).getBytes(StandardCharsets.UTF_8));
            ids.add(id);
            jdbc.update("INSERT INTO roleplay_personas (id, tenant_id, name, description, traits, sort_order, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, now(), now()) ON CONFLICT (id) DO NOTHING",
                        id, tid, RP_PERSONAS[i][0], RP_PERSONAS[i][1], RP_PERSONAS[i][2], i);
        }
        return ids;
    }

    // ── Roleplay sessions ─────────────────────────────────────────────────────
    private void seedRoleplaySessions(UUID tid, Random rng,
                                       List<UUID> scenarios, List<UUID> personas,
                                       List<Proj> projects, List<UUID> users, int count) {
        for (int i = 0; i < count; i++) {
            UUID sesId    = uuidRng(rng);
            UUID scen     = scenarios.get(rng.nextInt(scenarios.size()));
            UUID pers     = personas.get(rng.nextInt(personas.size()));
            Proj p        = projects.get(rng.nextInt(projects.size()));
            UUID user     = users.get(rng.nextInt(users.size()));
            String lang   = LANGUAGES[rng.nextInt(LANGUAGES.length)];
            String diff   = DIFFICULTIES[rng.nextInt(DIFFICULTIES.length)];
            Instant start = istInstant(LocalDate.now(IST).minusDays(rng.nextInt(90)), 9 + rng.nextInt(9), rng.nextInt(60));
            Instant comp  = start.plusSeconds(600 + rng.nextInt(1200));

            jdbc.update("INSERT INTO roleplay_sessions " +
                        "(id, tenant_id, employee_id, project_id, scenario_id, persona_id, difficulty, " +
                        " language_code, avatar_gender, status, started_at, completed_at, " +
                        " evaluation_status, created_at, updated_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?, ?, 'COMPLETED', now(), now())",
                        sesId, tid, user, p.id(), scen, pers, diff,
                        lang, rng.nextBoolean() ? "MALE" : "FEMALE", start, comp);

            int score = 40 + rng.nextInt(55);
            String band = PERF_BANDS[Math.min(4, score / 20)];
            UUID evalId = uuidRng(rng);
            jdbc.update("INSERT INTO roleplay_evaluations " +
                        "(id, tenant_id, session_id, overall_score, performance_band, summary, " +
                        " primary_strength, primary_improvement, compliance_status, created_at) " +
                        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PASS', now())",
                        evalId, tid, sesId, score, band,
                        "Session evaluation for " + diff + " level " + lang + " role-play.",
                        "Good rapport building and product knowledge.",
                        "Needs to handle price objections more confidently.");

            for (String cat : RP_CATEGORIES) {
                int catScore = Math.max(0, Math.min(100, score + rng.nextInt(20) - 10));
                jdbc.update("INSERT INTO roleplay_category_scores " +
                            "(id, tenant_id, evaluation_id, session_id, category, score, label, created_at) " +
                            "VALUES (?, ?, ?, ?, ?, ?, ?, now())",
                            uuidRng(rng), tid, evalId, sesId, cat, catScore,
                            catScore >= 70 ? "Strong" : catScore >= 50 ? "Average" : "Weak");
            }
        }
    }

    // ── Pipeline OHLC (historical) ────────────────────────────────────────────
    private void seedPipelineOhlc(UUID tid, Random rng, List<Lead> leads,
                                   List<Proj> projects, int histDays) {
        LocalDate today = LocalDate.now(IST);
        for (int d = histDays; d >= 0; d--) {
            LocalDate date = today.minusDays(d);
            final LocalDate fd = date;
            long activePrev = leads.stream().filter(l ->
                    !List.of("lost","junk").contains(l.stage()) &&
                    l.createdAt().isBefore(fd.plusDays(1).atStartOfDay(IST).toInstant()))
                    .count();
            int open  = (int) activePrev;
            int vol   = 2 + rng.nextInt(12);
            int close = Math.max(0, open + rng.nextInt(7) - 3);

            jdbc.update("INSERT INTO pipeline_daily_ohlc " +
                        "(id, tenant_id, project_id, date, open_count, high_count, low_count, close_count, " +
                        " volume, new_leads, lost_leads, booked_leads, computed_at) " +
                        "VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, now()) " +
                        "ON CONFLICT (tenant_id, project_id, date) DO NOTHING",
                        uuidRng(rng), tid, date.toString(),
                        open, open + rng.nextInt(5), Math.max(0, open - rng.nextInt(5)), close,
                        vol, rng.nextInt(8), rng.nextInt(3), rng.nextInt(2));

            for (Proj p : projects) {
                int po = (int)(open / projects.size()) + rng.nextInt(3);
                jdbc.update("INSERT INTO pipeline_daily_ohlc " +
                            "(id, tenant_id, project_id, date, open_count, high_count, low_count, close_count, " +
                            " volume, new_leads, lost_leads, booked_leads, computed_at) " +
                            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, now()) " +
                            "ON CONFLICT (tenant_id, project_id, date) DO NOTHING",
                            uuidRng(rng), tid, p.id(), date.toString(),
                            po, po + rng.nextInt(3), Math.max(0, po - rng.nextInt(2)), po + rng.nextInt(3) - 1,
                            rng.nextInt(5), rng.nextInt(4), rng.nextInt(2), rng.nextInt(2));
            }
        }
    }

    // ── Dry-run plan ──────────────────────────────────────────────────────────
    private void printDryRunPlan(String target, String size, boolean full) {
        log.info("════ DRY-RUN — no records will be inserted ════");
        log.info("Target   : {}", target);
        log.info("Size     : {}", size);
        log.info("────────────────────────────────────────────────");
        log.info("Projects         : {}", full ? 8 : 4);
        log.info("Towers           : {}", full ? 8 : 4);
        log.info("Units            : {}", full ? 800 : 400);
        log.info("Teams            : {}", full ? 8 : 4);
        log.info("Users            : {}", full ? 30 : 12);
        log.info("Lead sources     : 8");
        log.info("Campaigns        : {}", full ? 16 : 8);
        log.info("Channel partners : {}", full ? 75 : 20);
        log.info("Leads            : {}", full ? 1800 : 300);
        log.info("Lead resp. facts : {}", full ? 1800 : 300);
        log.info("Call logs        : {}", full ? 850 : 160);
        log.info("WhatsApp msgs    : {}", full ? 420 : 80);
        log.info("Site visits      : {}", full ? 540 : 100);
        log.info("Tasks            : {}", full ? 1300 : 240);
        log.info("Customers        : {}", full ? 1050 : 180);
        log.info("Bookings         : {}", full ? 110 : 25);
        log.info("Payments         : {}", full ? 340 : 75);
        log.info("Roleplay sessions: {}", full ? 220 : 50);
        log.info("Pipeline OHLC    : {} days", full ? 120 : 45);
        log.info("════ DRY-RUN complete — run with SOUTH_INDIA_SEED_DRY_RUN=false to insert ════");
    }

    // ── Cleanup ───────────────────────────────────────────────────────────────
    private void previewCleanup(String tenantCode) {
        Integer n = jdbc.queryForObject(
                "SELECT COUNT(*) FROM tenants WHERE code = ?", Integer.class, tenantCode);
        if (n == null || n == 0) {
            log.info("Cleanup: tenant '{}' does not exist — nothing to clean", tenantCode);
            return;
        }
        UUID tid = jdbc.queryForObject(
                "SELECT id FROM tenants WHERE code = ?", UUID.class, tenantCode);
        log.info("════ CLEANUP DRY-RUN — no records will be deleted ════");
        log.info("Tenant  : {} ({})", tenantCode, tid);
        log.info("Leads   : {}", count("leads", tid));
        log.info("Users   : {}", count("users", tid));
        log.info("Bookings: {}", count("bookings", tid));
        log.info("════ Run with SOUTH_INDIA_SEED_DRY_RUN=false to delete ════");
    }

    private void cleanup(String tenantCode) {
        UUID tid = jdbc.queryForObject(
                "SELECT id FROM tenants WHERE code = ?", UUID.class, tenantCode);
        if (tid == null) {
            log.info("Cleanup: tenant '{}' not found — nothing to do", tenantCode);
            return;
        }
        log.info("Cleaning up demo tenant {} ({})", tenantCode, tid);
        String[] tables = {
            "roleplay_category_scores","roleplay_evaluations","roleplay_sessions",
            "roleplay_personas","roleplay_scenarios",
            "pipeline_daily_ohlc","lead_response_fact",
            "payment_receipts","bookings","customers",
            "tasks","site_visits","whatsapp_messages","call_logs",
            "lead_stage_history","leads","lead_display_id_sequences",
            "channel_partners","campaigns","lead_sources",
            "units","towers","projects","users","teams","tenants"
        };
        for (String t : tables) {
            if ("tenants".equals(t)) {
                jdbc.update("DELETE FROM tenants WHERE id = ?", tid);
            } else if ("lead_display_id_sequences".equals(t)) {
                jdbc.update("DELETE FROM lead_display_id_sequences WHERE tenant_id = ?", tid);
            } else {
                jdbc.update("DELETE FROM " + t + " WHERE tenant_id = ?", tid);
            }
        }
        log.info("Cleanup complete for tenant '{}'", tenantCode);
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    private UUID uuidRng(Random rng) {
        return new UUID(rng.nextLong(), rng.nextLong());
    }

    private Instant istInstant(LocalDate date, int hour, int minute) {
        return date.atTime(hour, minute).atZone(IST).toInstant();
    }

    private String weightedPick(String[] items, int[] weights, Random rng) {
        int total = 0; for (int w : weights) total += w;
        int pick = rng.nextInt(total); int cum = 0;
        for (int i = 0; i < items.length; i++) { cum += weights[i]; if (pick < cum) return items[i]; }
        return items[items.length - 1];
    }

    private String sha256(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(64);
            for (byte b : hash) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) { return input; }
    }

    private String maskUrl(String url) {
        if (url == null || url.isBlank()) return "(empty)";
        return url.replaceAll(":[^@/]+@", ":***@").replaceAll("password=[^&]+", "password=***");
    }

    private int count(String table, UUID tid) {
        Integer n = jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE tenant_id = ?", Integer.class, tid);
        return n == null ? 0 : n;
    }

    private String opt(ApplicationArguments args, String key) {
        List<String> vals = args.getOptionValues(key);
        return vals == null || vals.isEmpty() ? null : vals.get(0);
    }

    private int leadCount(int n) { return n; }

    private static void fail(String msg) {
        log.error("Seeder rejected: {}", msg);
        throw new IllegalStateException(msg);
    }
}
