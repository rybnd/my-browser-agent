# Computer-Use Automation System: Design Report

## 1. Architecture
The system is built as a local Node.js/TypeScript execution engine using Playwright for browser automation and the Groq API for LLM-driven discovery. The architecture strictly separates the discovery phase (LLM-driven) from the execution phase (deterministic). The boundary between these phases is the artifact schema, ensuring high-speed, zero-cost production replay.

## 2. Artifact schema
The artifact is a typed JSON capability contract shaped to decouple the raw LLM transcript from the reusable flow. It defines the `goal`, `url`, and an ordered list of `actions` (including exact CSS selectors). Crucially, the schema acts as a formal contract defining typed input parameters (e.g., injecting `$username` instead of hardcoded strings) and typed outputs (e.g., extracting an account balance into a `results.balance` key). This ensures the calling agent knows exactly what data it must provide and what structured data it will receive in return.

## 3. Determinism & error handling
Deterministic replay is achieved by parsing the artifact and executing Playwright commands without invoking the LLM. I distinguish between failures: expected business outcomes (e.g., login failed due to bad input) and hard failures (e.g., selector timeout due to UI drift). Hard failures are caught in a `try/catch` block, immediately triggering an error log, a state screenshot, and escalation.

## 4. Heterogeneity & multi-tenant
To scale across hundreds of tenants using the same vendor product, the artifact schema must abstract the core intent from the UI skin. I would implement a canonicalization layer that maps concrete CSS selectors to parameterized tokens. A per-tenant JSON override file would inject specific DOM IDs at runtime, preventing the need to re-record the same application per institution.

## 5. Escalation & handoff
When replay hits an unrecoverable state, the system routes an intervention request. I implemented this seam using Playwright's `page.pause()`. The automation halts, preserving the live session, and exposes the browser to the human operator. Once the operator resolves the exceptional state, they close the inspector, handing control back to the script to resume the capability loop.

## 6. Safety
To handle regulated financial data safely, I implemented a PII/Secret Scrubbing Middleware. This regex-based guardrail intercepts the LLM output and DOM extraction, automatically redacting sensitive credentials (like passwords and SSNs) into `[REDACTED]` tags before writing to the artifact or logs, ensuring no secrets are persisted.

## 7. Cuts
Given the constraints, I mocked a full real-time co-browsing operator console, utilizing local pausing as the handoff seam. I also cut the implementation of the multi-tenant parameterization engine, leaving it as a design specification. With more time, I would build an "Assisted fallback" feature using a bounded single-step LLM recovery for broken selectors.