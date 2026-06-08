# Sports Intelligence SDK PRD

## Product

A typed SDK that packages sports intelligence orchestration and governance
controls for TypeScript applications.

## Problem

Sports analytics products repeatedly rebuild routing, data quality, factuality,
and evidence policy inside application code. The result is inconsistent
behavior and controls that are difficult to audit.

## Goals

- Provide strict TypeScript contracts for query plans and policy decisions.
- Compose analysis tools with mandatory reliability and factuality controls.
- Make human-review fallback explicit.
- Keep control decisions deterministic and independently testable.

## Architecture

```mermaid
flowchart LR
  A[TypeScript product] --> B[Sports Intelligence SDK]
  B --> C[Query planner]
  B --> D[Feed reliability]
  B --> E[Claim verification]
  B --> F[Evidence gate]
  C --> G[Tool or human review]
  D --> G
  E --> G
  F --> G
```

## Success Criteria

- Strict compilation succeeds with generated declaration files.
- Known question families route to the correct typed plan.
- Unsafe feeds and unsupported claims are blocked.
- Every decision returns inspectable reasons.
