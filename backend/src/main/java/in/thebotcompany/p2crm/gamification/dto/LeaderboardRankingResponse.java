package in.thebotcompany.p2crm.gamification.dto;

public record LeaderboardRankingResponse(
    int rank,
    String userId,
    String userName,
    double score,
    Integer previousRank,
    String achievementTier) {}
