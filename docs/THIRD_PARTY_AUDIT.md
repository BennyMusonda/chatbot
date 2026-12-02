# Third-party service and SDK audit

Last reviewed: December 2, 2026. This is a repository-level review; confirm the deployed host, configuration, and any external checkout before launch.

| Component | Where used | Data/exposure | Decision/status |
| --- | --- | --- | --- |
| `@google/genai` (server SDK) | `server.js` calls the Gemini API | If enabled: submitted message plus up to six prior messages (each capped at 1,200 characters); API may log request/network metadata | Disabled by default with `GEMINI_API_ENABLED`. Google’s current API terms restrict API clients serving under-18s and describe use as for professional/business purposes, not consumer use. This consumer chatbot needs a compatible provider or written confirmation before enabling. Provider data handling also differs for unpaid vs paid Gemini API usage; confirm project billing before use. |
| Express | Local Node server | Receives chat JSON and forwards it; no transcript database is implemented | Required server framework. Keep request-size limits and avoid logging message bodies. |
| `express-rate-limit` | `/api/chat` route | Temporary per-IP counters in server memory (one-minute window) | No external processor call. Confirm hosting proxy/IP configuration and retention on deploy. |
| `dotenv` | Server startup | Reads environment variables locally | No end-user data transfer. Keep `.env` out of source control. |
| Google Fonts | Stylesheet request in `index.html` | Browser makes a third-party request that can expose network/device metadata | Not an SDK or tracker. Kept for typography; can be self-hosted or removed to avoid the third-party request. |
| Font Awesome CSS via Cloudflare CDN | Stylesheet request in `index.html` | Browser makes a third-party request that can expose network/device metadata | Not an SDK or tracker. Kept for icons; verify that only appropriately licensed Free icons are used. |
| Browser speech recognition/synthesis | Voice mode in `chatbot.js` | Microphone audio is processed by the browser implementation; recognized text is then handled like typed chat | No separate speech SDK is bundled. Provider and audio handling vary by browser; microphone permission is requested only when voice is started. |
| Payment provider | Not present in this repository | Unknown; operator says a paid subscription exists elsewhere | Identify the processor, checkout, recurring-payment controls, privacy terms, and cancellation API before publishing policies or charging users. |

No analytics, advertising, social login, email marketing, or review SDK is present in the repository. No checkout or subscription-history feature is present in the code. The app should not claim those features are implemented.

## Gemini terms review

Google’s current [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms) (effective March 23, 2026) state that users must be at least 18 and that API clients must not be directed toward or likely accessed by under-18s. They also describe Gemini API use as for developers building for professional or business purposes, not consumer use. The terms distinguish unpaid usage (where prompts/responses may be used to improve Google products and human reviewers may process them) from paid usage (where prompts/responses are not used to improve products but may be logged for a limited time for safety/security and may be cached internationally). Confirm the exact project billing and permitted product context before enabling this integration.

## Launch follow-up

- Keep Gemini API disabled until Francify Technologies confirms a compliant provider and use case.
- Replace or self-host third-party font/icon assets if reducing external requests is required.
- Confirm all current assets’ authorship and licenses in [`ASSET_LICENSES.md`](./ASSET_LICENSES.md).
- Review hosting, payment, and email providers separately; they are not fully represented in this repository.
