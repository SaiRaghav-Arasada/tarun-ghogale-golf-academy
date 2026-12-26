# Academy documentation

Start with the functional specification for visitor and staff workflows. Use the technical reference to trace the code and data, and the runbook to build, release, or diagnose the application.

| Document | Contents |
| --- | --- |
| [Functional specification](FUNCTIONAL-SPECIFICATION.md) | Screens, visitor flows, validation, and expected outcomes |
| [Technical specification](TECHNICAL-SPECIFICATION.md) | Architecture, source layout, HTTP contracts, persistence, and email delivery |
| [Website and phone UX review](UX-REVIEW.md) | Measured targets, form sizes, layout findings and recommended changes |
| [Operations and QA](OPERATIONS-AND-QA.md) | Local setup, configuration, Google Cloud rollout, smoke checks, and troubleshooting |
| [Cloud Run deployment skill](../.agents/skills/gcp-cloud-run-deploy/SKILL.md) | Reusable, redacted step-by-step provisioning, staged deployment, verification, and rollback |
| [Production readiness skill](../.agents/skills/production-readiness/SKILL.md) | Code cleanup, dependency and security review, reliability, and release evidence |
| [Web app QA skill](../.agents/skills/webapp-qa/SKILL.md) | Responsive, accessible, functional, and installable web app verification |
| [ADK agent development skill](../.agents/skills/adk-agent-development/SKILL.md) | Natural-language enquiry extraction, multilingual chat, model fixtures, and live model checks |
| [Staff and booking specification](STAFF-AND-BOOKING.md) | Discussion booking, verified account applications, assignments, and permissions |
| [Change log](CHANGELOG.md) | What changed and which environments have been verified |
| [Photo sources](PHOTO-SOURCES.md) | Image provenance and placements |

The site serves the academy at Oxford Golf Resort in Bavdhan, Pune. [Production website](https://golf-academy-865049396527.asia-south1.run.app/)

## Keeping these documents up to date

1. Identify which behavior, data, API, permissions, deployment, or support workflow changed.
2. Update its specification and example, along with the corresponding QA check.
3. Add the change to the change log. Mark the production rollout after checking the live service.
4. Move a planned feature into the functional and technical specifications when its user flow and backend are implemented.
