# Nexora AI — Embeddable Chat Widget

A single dependency-free JavaScript file (`widget.js`) that any law firm can
drop into their own website to get the same AI receptionist chat experience
shown in the platform demo — no iframe, no build step, renders in a closed
Shadow DOM so it can never clash with the host site's CSS.

## Embedding on a firm's website

```html
<script
  src="https://cdn.yourdomain.com/widget.js"
  data-tenant-id="REPLACE_WITH_FIRM_TENANT_ID"
  data-api-base="https://api.yourdomain.com/api/v1"
  data-primary-color="#4f46e5"
  data-greeting-label="Chat with us"
  async
></script>
```

| Attribute | Required | Default | Description |
|---|---|---|---|
| `data-tenant-id` | Yes | — | The firm's tenant UUID (found on their Settings page) |
| `data-api-base` | No | `http://localhost:3000/api/v1` | Backend API base URL |
| `data-primary-color` | No | `#111827` | Bubble/header color, matches firm branding |
| `data-greeting-label` | No | `Chat with us` | Header text / bubble aria-label |

## Hosting it

In production, build/minify `widget.js` and serve it from a CDN (Cloudflare,
S3+CloudFront, or a static Vercel/Netlify deployment) with long cache headers
and a versioned path (e.g. `/v1/widget.js`) so firms can embed it once and
never need to update the `<script>` tag.

## Local testing

Open `demo.html` in this folder (or serve the folder with
`npx serve apps/widget`) — it embeds the widget against a local API instance
exactly the way a real firm's site would.

## Design notes

- **Shadow DOM isolation:** all widget styles live inside a closed shadow
  root, so the host site's global CSS can't break the widget's layout and
  the widget's styles can't leak onto the host page.
- **Graceful degradation:** if the API is unreachable, the widget shows a
  fallback message instead of a broken/hanging chat window.
- **No framework dependency:** works on any site regardless of what the firm
  built their site with (WordPress, Squarespace, custom HTML, etc).
- **Visitor identity:** a random visitor ID is generated and stored in
  `localStorage` so a returning visitor's chat history can (in a future
  iteration) be resumed rather than starting fresh every page load.
