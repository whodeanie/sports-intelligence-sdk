export type PrimaryTool =
  | "player-trend-search"
  | "pitch-mix-shift-detector"
  | "lineup-impact-engine"
  | "schedule-fatigue-index"
  | "human-review";

export type Control =
  | "feed-reliability-monitor"
  | "claim-citation-checker"
  | "tip-evidence-gate";

export interface QueryPlan {
  primaryTool: PrimaryTool;
  controls: Control[];
  confidence: number;
  reasons: string[];
}

const routes: ReadonlyArray<{
  tool: PrimaryTool;
  signals: readonly string[];
  controls: readonly Control[];
}> = [
  {
    tool: "pitch-mix-shift-detector",
    signals: ["pitch mix", "arsenal", "pitch usage"],
    controls: ["feed-reliability-monitor", "claim-citation-checker"],
  },
  {
    tool: "lineup-impact-engine",
    signals: ["lineup", "expected runs", "batting order"],
    controls: ["feed-reliability-monitor", "claim-citation-checker"],
  },
  {
    tool: "schedule-fatigue-index",
    signals: ["travel", "fatigue", "bullpen workload", "rest days", "schedule"],
    controls: ["feed-reliability-monitor"],
  },
  {
    tool: "player-trend-search",
    signals: ["last ", "trend", "striking out", "strikeouts", "hits", "home runs"],
    controls: ["feed-reliability-monitor", "claim-citation-checker", "tip-evidence-gate"],
  },
];

export function planQuery(query: string): QueryPlan {
  const normalized = query.toLowerCase();
  for (const route of routes) {
    const matches = route.signals.filter((signal) => normalized.includes(signal));
    if (matches.length > 0) {
      return {
        primaryTool: route.tool,
        controls: [...route.controls],
        confidence: Math.min(0.65 + matches.length * 0.1, 0.95),
        reasons: matches.map((match) => `matched:${match.trim()}`),
      };
    }
  }
  return {
    primaryTool: "human-review",
    controls: [],
    confidence: 0,
    reasons: ["no-supported-question-family"],
  };
}

export interface FeedBatch {
  feedName: string;
  recordsReceived: number;
  recordsExpected: number;
  duplicateRecords: number;
  maxAgeMinutes: number;
  anomalyRate: number;
  fields: string[];
}

export type FeedDecision = "healthy" | "review" | "block";

export interface FeedReport {
  decision: FeedDecision;
  completeness: number;
  findings: string[];
}

export function monitorFeed(batch: FeedBatch, requiredFields: string[]): FeedReport {
  const findings: string[] = [];
  const completeness = batch.recordsExpected === 0
    ? 0
    : batch.recordsReceived / batch.recordsExpected;
  if (completeness < 0.95) findings.push("low-completeness");
  if (batch.maxAgeMinutes > 15) findings.push("stale-feed");
  const missing = requiredFields.filter((field) => !batch.fields.includes(field));
  if (missing.length > 0) findings.push(`missing-fields:${missing.join(",")}`);
  if (batch.duplicateRecords > 0) findings.push("duplicate-records");
  if (batch.anomalyRate >= 0.1) findings.push("anomaly-rate-high");

  const blocked = findings.some((finding) =>
    finding === "low-completeness"
    || finding === "stale-feed"
    || finding.startsWith("missing-fields:"),
  );
  return {
    decision: blocked ? "block" : findings.length > 0 ? "review" : "healthy",
    completeness,
    findings: findings.length > 0 ? findings : ["feed-within-policy"],
  };
}

export interface Claim {
  subject: string;
  metric: string;
  value: number;
  window: string;
}

export interface SourceRecord extends Claim {
  id: string;
  authoritative: boolean;
}

export type ClaimDecision = "verified" | "review" | "reject";

export function verifyClaim(
  claim: Claim,
  sources: SourceRecord[],
  tolerance = 0.001,
): { decision: ClaimDecision; sourceIds: string[]; reasons: string[] } {
  const matches = sources.filter((source) =>
    source.subject === claim.subject
    && source.metric === claim.metric
    && source.window === claim.window
    && Math.abs(source.value - claim.value) <= tolerance,
  );
  const authoritative = matches.filter((source) => source.authoritative);
  if (authoritative.length > 0) {
    return {
      decision: "verified",
      sourceIds: authoritative.map((source) => source.id),
      reasons: ["authoritative-source-matches"],
    };
  }
  if (matches.length > 0) {
    return {
      decision: "review",
      sourceIds: matches.map((source) => source.id),
      reasons: ["only-non-authoritative-sources-match"],
    };
  }
  return { decision: "reject", sourceIds: [], reasons: ["no-source-matches-claim"] };
}

export interface Evidence {
  sampleSize: number;
  baselineSize: number;
  dataAgeDays: number;
  citations: number;
  volatility: number;
}

export type EvidenceDecision = "publish-with-caution" | "review" | "block";

export function evaluateEvidence(evidence: Evidence): {
  decision: EvidenceDecision;
  confidence: "low" | "moderate";
  reasons: string[];
} {
  const blockers: string[] = [];
  const review: string[] = [];
  if (evidence.sampleSize < 5) blockers.push("small-recent-sample");
  if (evidence.baselineSize < 10) blockers.push("small-baseline");
  if (evidence.dataAgeDays > 7) blockers.push("stale-data");
  if (evidence.citations < evidence.sampleSize) blockers.push("missing-citations");
  if (evidence.volatility > 0.65) review.push("high-volatility");

  return {
    decision: blockers.length > 0 ? "block" : review.length > 0 ? "review" : "publish-with-caution",
    confidence: blockers.length > 0 || evidence.volatility > 0.65 ? "low" : "moderate",
    reasons: [...blockers, ...review].length > 0
      ? [...blockers, ...review]
      : ["supported-descriptive-trend"],
  };
}
