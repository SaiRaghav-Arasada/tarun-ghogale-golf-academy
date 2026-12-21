---
name: adk-agent-development
description: Build, troubleshoot and test the application's Google ADK and Vertex AI Gemini enquiry assistant, including natural-language field extraction, multilingual dialogue, structured tools, review, and safe fallback behavior.
---

# ADK agent development

The Caddie is a conversational enquiry assistant. The visitor describes their coaching needs and contact details in their own words, reviews the populated enquiry form and explicitly submits it. Keep the agent scoped to preparing the enquiry. The existing form and submission API own validation and persistence. Read the Caddie sections of `docs/FUNCTIONAL-SPECIFICATION.md` and `docs/TECHNICAL-SPECIFICATION.md` before changing the flow.

## 1. Trace the model and tool boundaries

| File | Responsibility |
| --- | --- |
| `server/caddie-agent.mjs` | Google ADK `LlmAgent`, Vertex AI `Gemini`, `FunctionTool` with a Zod schema, and per-message `InMemoryRunner` session. |
| `server/caddie.mjs` | `POST /api/caddie` handler, input normalization, grounded contact validation, allowed preference values, usage limits and fallback. |
| `shared/enquiry.js` | Stable experience, focus, program and party codes and message length limit. |
| `client/src/Caddie.jsx` and `caddie.css` | Chat transcript, draft merge, localized replies, review action and accessible dialogue. |
| `client/src/Enquiry.jsx` and `server/api.mjs` | Editable enquiry review, explicit submission, server validation and idempotent storage. |
| `test/http.test.mjs` | In-memory database and injectable `classify` fixture for model-free API tests. |

Check the installed ADK version and local implementation before changing API calls. Consult the official Google ADK and Vertex AI documentation when updating SDK usage, model availability or AI service behavior. Use the configured `ACADEMY_CADDIE_PROJECT` and runtime service identity for Vertex AI. Keep cloud credentials out of client code and source files.

## 2. Design the conversation and tool together

- Let the LLM interpret intent, short replies in context, free-form coaching preferences and contact details. Preserve typed tool output through `update_enquiry`. Keep deterministic validation for field formats, allowlisted codes and grounding after extraction. Do not introduce regular-expression or keyword-based intent classification as a substitute for the LLM.
- Treat the message and draft as untrusted user input. Constrain the tool to allowed preference codes and contact fields provided by the visitor. Ground name, email and phone against the current message and preserve correct localized digit normalization. Reject invented details and unsupported fields.
- Use the active question to understand answers such as "Own" in context. Preserve the accumulated draft through turns and support corrections. Ask only for missing required details. Keep current-field values in the browser and send the active question, preferences, language and known-contact field names as context. Avoid resending previously supplied contact values unnecessarily.
- Use the visitor's language when supported by Gemini. Preserve the language on contact-only turns, support right-to-left text and localized review labels, and test language switching. The current English reply can be composed by the UI from validated fields, while translated replies come from the structured tool result.
- Keep user-visible claims grounded in academy information. The agent can explain how to begin golf and capture scheduling preferences as notes. It must not promise availability, confirm bookings, charge money, send messages or save enquiries through a chat turn.
- Review the populated form before submission. The visitor must trigger the existing explicit send action. Preserve entered values on network or model failures and provide a usable form fallback.

The current implementation uses the `gemini-3.1-flash-lite` model through Vertex AI. Each agent run has a maximum of one model call, a 10-second timeout, and a maximum output of 640 tokens. The browser permits eight requests per opened dialogue. The server accepts up to 500 characters per message and uses record transactions to enforce shared limits of 10 requests per minute and 1,500 per UTC calendar month. Preserve or deliberately revise those limits with corresponding documentation and tests. Close the per-message runner even when the model fails.

## 3. Test without live credentials first

Run the focused test and the full suite from the repository root.

```bash
node --test --test-name-pattern='Caddie' test/http.test.mjs
npm test
npm run build
```

Inject `classify` via the HTTP handler's Caddie options, as demonstrated in `test/http.test.mjs`. Return realistic structured outputs from that fixture. Use `now` injection for usage-limit tests and verify persisted enquiry counts with an isolated database. A fixture verifies the API and browser behavior. Actual LLM understanding requires a separate model-backed test.

Use relevant cases from this matrix when changing the conversation.

| Case | Expected result |
| --- | --- |
| Beginner asks where to start | Experience and goal captured where stated, beginner advice and an appropriate follow-up. |
| "Own" after party question | `party` becomes `solo` and the dialogue advances. |
| Contact details together | User-supplied name, email and phone collected, then an editable review if experience is known. |
| Contact details separately | Known fields stay populated and follow-up asks only for remaining details. |
| Correction or group change | Updated information replaces stale fields and inconsistent program recommendation is cleared. |
| Hindi, Marathi or another supported language | Localized reply and review label, language retained on contact-only messages. |
| Arabic or mixed-script phone | Right-to-left rendering and validated normalized digits. |
| Invalid or hallucinated tool values | Unsupported codes and values absent from the message are discarded. |
| Injection, unavailable model, timeout or exhausted quota | Tool permissions remain constrained and the visitor can continue with the enquiry form. |
| Review and send | Chat does not save anything. Review fields are editable and explicit form submission creates a single enquiry. |

## 4. Verify the live model and release when authorized

Use fictitious visitor details for model checks, avoid persistent transcripts and keep prompts, contact values and raw model responses out of diagnostic logs. For `/api/caddie`, send `Content-Type: application/json` and `X-Academy-Client: web`. A synthetic request example follows after setting `CHECK_URL` to the authorized test environment.

```bash
curl -fsS "$CHECK_URL/api/caddie" \
  -H 'Content-Type: application/json' -H 'X-Academy-Client: web' \
  --data '{"text":"I am new to golf and want to learn with a friend.","language":"en","preferences":{},"knownContact":[]}'
```

Check that the response contains validated preferences and a valid language tag, or the defined fallback when the model is unavailable. In multi-turn browser checks, verify the real model advances with both free text and short contextual answers. These requests consume shared model quota. Keep the number proportionate to the change. Leave the live enquiry unsubmitted unless a production submission is explicitly authorized.

Update the relevant specifications and change log, separating fixture results from real model behavior. Use the [webapp QA skill](../webapp-qa/SKILL.md) to verify desktop and mobile dialogue behavior, and the [Cloud Run deployment skill](../gcp-cloud-run-deploy/SKILL.md) for an authorized release.
