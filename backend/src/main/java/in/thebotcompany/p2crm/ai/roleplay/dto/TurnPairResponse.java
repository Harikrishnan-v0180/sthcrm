package in.thebotcompany.p2crm.ai.roleplay.dto;

public record TurnPairResponse(
    TurnResponse employeeTurn,
    TurnResponse customerTurn) {}
