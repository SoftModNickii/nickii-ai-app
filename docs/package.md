# The Nickii package: how app, website, stream, archive and social media connect

The App Store app is the front door. Everything else sits behind it on schamborski.com, so the work
stays reachable even if the store app disappears one day.

## Addresses

| Address | What | Needed by |
| --- | --- | --- |
| `app.schamborski.com` (or `nickii.schamborski.com`) | The home-screen web app (performance; later the web fallback of the store app) | Participants |
| `app.schamborski.com/legal/privacy.html` | Privacy policy | App Store Connect (required URL), participants |
| `app.schamborski.com/legal/support.html` | Support | App Store Connect (required URL) |
| `app.schamborski.com/legal/terms.html` | Rules | Guideline 1.2 |
| `schamborski.com/nickii-ai` | Work page: concept, credits, documentation, press, "Get the app" | App Store Connect marketing URL, social media |
| `schamborski.com/nickii-ai/archive` | Archive of the 7 days: curated excerpts, quotes (only from participants who ticked the box), statistics | Public |
| `schamborski.com/support` | Donations (Ko-fi / PayPal / Stripe) and donor wall for web donors | Public; never linked from inside the iOS app as a way to pay |

Today the app is published on GitHub Pages (`/nickii-ai-app/`) and Netlify. The subdomain is a DNS
CNAME to either; no cost. The legal pages are served from the app's own `public/legal/` folder, so the
URLs exist as soon as the app is deployed.

## Links between the parts

- **Smart App Banner** on the work page and the web app: one meta tag
  `<meta name="apple-itunes-app" content="app-id=XXXXXXXXX">`; Safari shows "Open in the App Store".
  https://developer.apple.com/documentation/webkit/promoting-apps-with-smart-app-banners
- **Universal Links**: `https://schamborski.com/.well-known/apple-app-site-association` lists the app;
  an invitation link `app.schamborski.com/i/CODE` opens the store app when installed, otherwise the web
  app. https://developer.apple.com/documentation/xcode/supporting-associated-domains
- **QR invitations**: each QR carries `app.schamborski.com/i/CODE`. The code is the invitation and the
  participant's handle for blocking; no login.
- **App → website**: an "About the work" entry under Info opens `schamborski.com/nickii-ai` in an
  in-app browser (SFSafariViewController). Allowed; the app is not "primarily links" (4.2.2).
- **Social media** always links to the work page, never straight to the store, so every path keeps
  working.
- **Live stream**: inside the app for invited participants (one-to-one, WebRTC). Public only as
  excerpts afterwards, because of the consents.

## Website page content (work page)

1. One paragraph: what Nickii AI is, dates of the performance.
2. "Get the app": App Store badge (later), "Open as web app" link, QR.
3. Documentation: stills, a 60-second clip, the holding-line head.
4. Credits and press.
5. Footer: privacy, rules, support, Impressum (docs/legal.md §3.2).

Nickii updates the website herself in VS Code (areas/website); the copy for the work page is hers.
