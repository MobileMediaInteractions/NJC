# URL map

Visitor-facing sections live under `www.thejerseycourier.com`. No subdomain, DNS
record or certificate was added or removed. Rules are in `apps/web/next.config.ts`
and tested in `apps/web/tests/subdomain-routing.test.ts`.

## Moved

| Old address | New address |
| --- | --- |
| `plus.` | `/plus` |
| `plus./<page>` | `/plus/<page>` |
| `plus./sign-in`, `/sign-up`, `/login`, `/auth`, `/profile` | the same path on `www` |
| `cut.` | `/courier-cut` |
| `cut./<title>` | `/plus/<title>` |
| `press.` | `/press/request` |
| `www/press-portal` | `/press/request` |

`www/plus` and `www/courier-cut` used to forward to the subdomains. They are now the pages.

## Unchanged

| Address | Why it stays |
| --- | --- |
| `studio.` | Staff boundary, required by the brief |
| `api.` | Public API and developer portal used by integrations |
| `distribution.` | Partner portal with its own access rules |
| `links.` | Short addresses already printed and shared |
| `cdn.`, `status.` | Separate deployments that must survive a site outage |
| `/api`, `/_next`, `/assets` on every old hostname | Installed apps and open pages still call them |

## Why the redirects are temporary (307) and carry `moved=1`

Earlier releases sent `www/plus` to `plus.` with a permanent redirect, which browsers
remember. If `plus.` simply answered with `www/plus`, a returning visitor would loop.
The marker makes the address different from the remembered one. Keeping the redirects
temporary means an earlier release can be restored without creating the opposite loop.
Make them permanent only once a rollback past this release is no longer wanted.

## The Courier Cut setting

Release controls used to choose whether screenings also played on `cut.`. That address
now forwards to the main domain, so the choice is gone from Studio. The stored value is
kept and still accepted by the API. Access rules did not change: an invitation opens
only the title it names.

`PRESS_SUBDOMAIN_ENABLED` and `NEXT_PUBLIC_PRESS_URL` are no longer read.
