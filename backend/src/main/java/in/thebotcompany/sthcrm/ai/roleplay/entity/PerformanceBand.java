package in.thebotcompany.sthcrm.ai.roleplay.entity;

public enum PerformanceBand {
  // Current spec values (score ranges)
  CRITICAL_COACHING_REQUIRED, //  0–39
  NEEDS_IMPROVEMENT,          // 40–59
  DEVELOPING,                 // 60–69
  GOOD,                       // 70–79
  VERY_GOOD,                  // 80–89
  EXCELLENT,                  // 90–100
  // Legacy values retained for backward compatibility
  POOR,
  AVERAGE
}
