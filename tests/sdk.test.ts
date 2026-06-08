import { describe, expect, it } from "vitest";
import {
  evaluateEvidence,
  monitorFeed,
  planQuery,
  verifyClaim,
} from "../src/index.js";

describe("planQuery", () => {
  it("routes player trend questions with mandatory controls", () => {
    const plan = planQuery("Is Aaron Judge striking out more over his last 10 away games?");
    expect(plan.primaryTool).toBe("player-trend-search");
    expect(plan.controls).toContain("claim-citation-checker");
    expect(plan.controls).toContain("tip-evidence-gate");
  });

  it("routes unknown questions to human review", () => {
    expect(planQuery("What will happen tonight?")).toMatchObject({
      primaryTool: "human-review",
      confidence: 0,
    });
  });
});

describe("monitorFeed", () => {
  it("blocks stale or schema-invalid data", () => {
    const report = monitorFeed({
      feedName: "mlb-games",
      recordsReceived: 90,
      recordsExpected: 100,
      duplicateRecords: 0,
      maxAgeMinutes: 30,
      anomalyRate: 0.01,
      fields: ["gameId"],
    }, ["gameId", "playerId", "timestamp"]);
    expect(report.decision).toBe("block");
    expect(report.findings).toContain("stale-feed");
  });
});

describe("verifyClaim", () => {
  it("verifies an authoritative matching source", () => {
    const result = verifyClaim(
      { subject: "Judge", metric: "homeRuns", value: 20, window: "season" },
      [{ id: "mlb", subject: "Judge", metric: "homeRuns", value: 20, window: "season", authoritative: true }],
    );
    expect(result.decision).toBe("verified");
  });
});

describe("evaluateEvidence", () => {
  it("blocks small-sample trend claims", () => {
    const result = evaluateEvidence({
      sampleSize: 3,
      baselineSize: 30,
      dataAgeDays: 1,
      citations: 3,
      volatility: 0.2,
    });
    expect(result.decision).toBe("block");
    expect(result.reasons).toContain("small-recent-sample");
  });
});
