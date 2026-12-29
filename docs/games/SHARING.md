# Sharing and link previews

One component, `components/share/share-options.tsx`, does all visitor sharing: stories, today's
games and results. One list, `lib/share/targets.ts`, knows how each app accepts a link.
Staff publishing (Link in Bio, notifications) is separate and never runs from a visitor's click.

## What each app accepts

"Prefilled" means our link opens the app's composer with something already in it. A person still
has to press post, and we cannot see whether they did, so nothing on the site says "posted".

| Destination | Our link carries | Picture | How sure we are |
| --- | --- | --- | --- |
| Phone share menu | Text, link and file, if `navigator.canShare({ files })` says yes for the actual file | Attached | Checked with the real file each time |
| WhatsApp | Text with the link in it | From the link | [Documented by WhatsApp](https://faq.whatsapp.com/5913398998672934) |
| X | Text with the link in it | From the link | Existing flow, kept |
| Bluesky | Text with the link in it | From the link | Documented by Bluesky |
| Threads | Text and link | From the link | Documented by Meta |
| Facebook | Link only | From the link | `sharer.php` works but is no longer in Meta's documentation; no official way to prefill words |
| Reddit | Title and link | From the link | Known only from community documentation |
| LinkedIn | Link only | From the link | From secondary sources that cite LinkedIn's documentation |
| Email | Subject and body | Add by hand | `mailto:` standard |
| Discord, Messages, Instagram | Phone share menu, or copy and paste | Attached where the phone allows | They offer no web address for this |

None of the outgoing composers was opened against a live account during testing.

## Behaviour that is tested

- A browser that takes files gets picture, text and link together, because some apps drop a
  separate link when a picture is attached.
- A browser that takes only links gets title, text and link.
- Closing the share menu says nothing. A blocked share or blocked clipboard says so, and what to do.
- A browser with no share menu shows copy and save only.

## Previews

- `lib/social/metadata.ts` writes every preview field for every page. A blank field would silently
  inherit the homepage's, so none is left blank. `tests/link-previews.test.ts` fails if a new public
  page forgets.
- Words for fixed pages are in `lib/social/pages.ts`. Pictures are at `/social/card/<version>/<shape>/<kind>/<key>`,
  `/social/story/<slug>/image` and `/social/games/<version>/<shape>/…`.
- Pictures read the same public lookup as the page. Unpublished story, removed tip, withdrawn result:
  the picture is a 404 too. Our own cache can hold an old picture for up to about ten minutes.
- Discord, X, WhatsApp and others keep their own copies. We cannot clear those. A changed page gets a
  new picture address, which helps the next time they look.
- NJC+ says the same general thing everywhere while it is closed to the public.
- Editors can set headline, summary, picture, description and the point to keep in view under
  "When it's shared" in the story editor.

## Check a preview yourself

Studio, then Link previews. Type any public address. It reads the page as Discord's crawler would,
without cookies or scripts, lists problems, and draws simulated cards. On a local site:

    curl -s -A "Discordbot/2.0" http://localhost:3000/games | grep -o '<meta property="og[^>]*>'
