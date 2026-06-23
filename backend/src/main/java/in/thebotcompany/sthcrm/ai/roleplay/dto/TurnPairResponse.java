package in.thebotcompany.sthcrm.ai.roleplay.dto;

public record TurnPairResponse(
    TurnResponse employeeTurn,
    TurnResponse customerTurn) {}
