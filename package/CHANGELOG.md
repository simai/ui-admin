# Changelog of the set `admin` (@simai-studio/admin)

## 1.4.0 (2026-12-14)

Built against ui-56abd2750024 (SIMAI Framework pair of group build 34,
npm `@simai-studio/ui@5.20261214.139`, ui-source `a8449c5d87a5`, core.runtime
1.91.0). Requires Core runtime `>=1.67.0` and no other set. `sf-admin-shell`
1.2.0 (a minor: the scroll rule a host sees, so the set is a minor too); `sf-admin-menu` 1.18.1,
`sf-admin-notifications` 1.0.0 and `sf-admin-activity` 1.0.0 unchanged
(`sf-admin-menu`'s built js differs only by the Framework code it bundles from
the new pair; its source is 1.3.1's). The
top row of 1.3.1 holds under the new scroll rule: a head with crumbs gives up
the head's top margin, which is now the work area's top inset.

The admin frame no longer scrolls the document (owner decision
q-e7f8dcdc10, 2026-12-12, which replaces C420's «the document scrolls»;
reference: the LiteLLM admin).

- `sf-admin-shell`: the shell that holds the window marks the root
  `data-sf-admin-shell`; the root is `overflow: hidden` and
  `overscroll-behavior: none`, the frame is the window's height (100dvh).
  The bar, the phone top line and the menu's column are fixed rows and
  columns of the frame, no longer `position: sticky`; the work area (`main`)
  is the one scroll box, `overflow-y: auto` with
  `overscroll-behavior-y: contain`, so only it bounces at its edge and the
  menu and the bar never move on scroll or overscroll.
- What the document did, the shell now does for the work area: a scroll key
  (PageDown, Space, arrows, Home, End) pressed while nothing has the focus
  focuses `main` first, without a jump, so the browser's own scroll lands in
  it; the work area's scroll is kept per address in `sessionStorage` on
  `pagehide` and put back on reload and Back/Forward (Chromium and WebKit do
  not restore a box's scroll) unless the page set
  `history.scrollRestoration = "manual"`; anchors and focused fields scroll
  it natively (`scroll-padding-block-start` on `main`, no longer written on
  the root); print lets the frame and the work area grow to the content.
- `--sf-admin-shell-stick` keeps its name and is 0 (nothing stands over the
  work area inside its box); the shell no longer measures the bar and the
  top line. `open-menu` no longer scrolls the window; `focus-content`
  scrolls the work area to its top.
- The work area's top inset is the head's margin (or the content's, without
  a head) and its bottom room the content's padding, not padding on the
  scroll box: WebKit sticks a sticky part inside its scroller's padding, so
  a data head stood 16 px under the top edge with content showing above it.
- The frame is `100dvh` from the first paint (CSS, before the element's code
  runs), so nothing shifts when the code adopts it. A shell inside a box that
  scrolls (an example frame) leaves the document alone; the page gives it the
  box's height (`.sf-admin-shell { block-size: 100% }`, as the site's
  examples do), and the examples drop their menu column height.
- Probes: `tests/browser/admin-shell-content-scroll.browser.mjs` (Chromium,
  Firefox, WebKit at 1440, 768, 390, three loads: the bar, the menu and the
  top line keep their box on every frame of wheel scroll and of wheel past
  both edges, the document stays at 0, the work area scrolls; keys, anchor,
  focus, reload, print); `admin-shell-frame.browser.mjs` asserts the new rule.

## 1.3.1 (2026-12-08)

Built against ui-23a7f858ed53 (SIMAI Framework pair of group build 22,
npm `@simai-studio/ui@5.20261129.1334`, ui-source `397ac67a77a7`), as 1.3.0.
Requires Core runtime `>=1.67.0` and no other set. `sf-admin-menu` 1.18.1
and `sf-admin-shell` 1.1.1 (patches); `sf-admin-notifications` 1.0.0 and
`sf-admin-activity` 1.0.0 unchanged.

The admin frame's top row is one line (owner remark 2026-12-04, Larena
«Настройки → Обзор»): the rail's mark cell, the section column's head and
the page head's crumbs row are equally tall (the ladder's d4), share one
centre line and end on one y.

- `sf-admin-shell`: on a wide screen a head with crumbs stands its crumbs
  row on d4 from the top of the work area, centred; the work area gives up
  its top inset for it and the head's gap after the row is 0 (the row's own
  room). Before, the crumbs' centre was 4 px under the mark's at 1440 and
  2 px over it at 768. A head without crumbs and the phone are unchanged.
- `sf-admin-menu`: an expanded first level's site block is the d4 cell too,
  its trigger centred and its line drawn inside the cell as the rail's is;
  it was d4 and a px (padding and a border), the line 1 px under the row.
- Probe `tests/browser/admin-shell-top-row.browser.mjs`: heights, centres
  and the line at 1440 and 768, light and dark, rail+column and expanded,
  three loads; the phone top line's centre at 390.

Two `sf-admin-menu` defects from Larena 1.7.58:

- A page with nothing under it no longer narrows the menu (msg-2d1dd4619d0e):
  on a wide screen with two panels, a page whose row stands in the first
  level itself -- a page row («Изменения к публикации», «Обзор сайта») or a
  root with no rows («История») -- keeps the column the person keeps open,
  showing that row's own level (its name in the head, the row as the
  current page). Before, the column closed there (`data-column` `none`) and
  the work area moved by the column's 256 px. A root with no rows is the
  page it names: a press opens it as a page row does (`item.open`), never
  an empty column, and never hides the column. Whether the column is open
  stays the person's choice («hide», Ctrl/Cmd+B); hidden, such a page is
  `data-column="hidden"` with «Показать колонку». `expected-columns="1"` is
  for a page where the menu will draw no column (the person hid it, or one
  panel). Phone and one panel are unchanged.
- A rail tooltip takes no room in Safari (msg-3cdce3b136fe): the tooltips'
  holder `.sf-admin-nav-tips` was `display: contents`, and in WebKit a shown
  tooltip widened the menu by its own width (+62 px «Данные», +85 px
  «Библиотека» at 1280), moving the page right while it stood. The holder is
  now an absolute box of no size; the tooltip is placed fixed by SIMAI
  Framework's controller as before and looks the same.
- Probes `tests/browser/admin-menu-own-level.browser.mjs` (1440 and 768,
  light and dark, rail and expanded, three loads, real presses) and
  `tests/browser/admin-menu-rail-tooltip-room.browser.mjs` (WebKit and
  Chromium at 1280, light and dark, three loads, real hover);
  `admin-set-lab.mjs` opens pages in WebKit on `lab(out, {engine: 'webkit'})`.

## 1.3.0 (2026-11-30)

Built against ui-23a7f858ed53 (SIMAI Framework pair of group build 22,
npm `@simai-studio/ui@5.20261129.1334`, ui-source `397ac67a77a7`).
Requires Core runtime `>=1.67.0` and no other set: the menu view base
(core/js/menu-view, layer-stack, position) is bundled, and its shared
state (the Cmd/Ctrl+B registry, the layer stack) lives on the page's
global, so an older Core on the page does not split it.

The owner's menu decision C436 (ui-control
control/smart-architecture/standard/menu-c436.md, the admin part):

- `sf-admin-menu` 1.18.0 (a minor): the shared view of sf-menu 1.17.1, from
  the Framework's base, not a fork. The first level is overlay by default
  (a rail; a 300 ms rest or keyboard focus draws the expanded first level
  over the content and it closes 150 ms after the mouse left); expanded and
  rail are choices (`first-level`). The person changes it in the profile
  («Вид меню»), kept in `sf-admin-menu/main` `firstLevel`, and the choice
  beats the product's attribute; a printed `data-sf-preferences` gives the
  first frame. New settings `panels` (two kept, one added, with `branches`
  inline, drill, and flyout only with the rail), `side` (start, end) and
  `adapt`; the phone is always a drawer (a menu outside sf-admin-shell draws
  its own «Меню» button and modal drawer; the page's `open` takes it).
  Ctrl/Cmd+B with two panels still hides the section column (C321). New
  event `sf-admin-menu-layout`; `sf-admin-menu-toggle` also says kind
  `layer`. Host states `data-first-level`, `data-panels`, `data-branches`,
  `data-side`, `data-collapsed`, `data-resolved`. Rail tooltips say the
  count the accessible name says («История, 12 непрочитанных»; DEV
  msg-b9e6adf0).
- `sf-admin-shell` 1.1.0 (a minor): the reserve before the menu draws
  follows its first level (256 for expanded) and panels, and a menu with
  `side="end"` stands at the end of the row.
- The admin's phone boundary is the Framework's 44rem (was 48rem): pages
  between 704 and 768 px get the overlay rail instead of the full-width
  menu (C436 resolved ambiguity 2).

Second pass of the candidate (DEV's return of the round, acceptance
2026-11-29; sf-admin-menu stays 1.18.0, nothing of it was released):

- No rail tooltip over the open overlay: a pointer resting on the rail
  opened the overlay at 300 ms and the rail control's tooltip rose over it
  at C59's 0.5 s, covering the name under the pointer (R1). The rail's
  tooltip links are not drawn while the overlay is open; the tooltip
  surfaces stay hidden in place.
- The overlay's first level stands on the rail's grid: every row where the
  rail's square stands (inset, a2 above and below, glyph inset), the mark's
  block as tall as the rail's, the divider on the rail's line; opening the
  overlay moves no icon, mark or avatar (it moved them 7-27 px up and 3 px
  aside, R2).
- A press in the two-panel overlay acts on the row it lands in (R3): each
  row takes the pointer and forwards a press by its key, except the square
  of its icon where the rail's control of the same key is measured to stand
  exactly under it -- there the press (a test's or a voice control's click
  too) lands on that real control. The strip that let the pointer through
  wherever it was pressed whatever rail control stood at that point. A right
  click on a row opens the root's short menu, as on the rail.
  A press in the overlay on the root whose column is shown keeps that
  column open (the overlay covered it; the person picked a section): the
  rail's own «press the shown root to hide its column» (AM-49) holds only
  for a press on the rail without the overlay (register AMR-31: the icon
  square of «Сайт» hid the column).
- One panel, overlay: a press on a rail root with rows opens the overlay
  with that root unfolded (inline) or gone inside (drill); it showed nothing
  (R4).
- The flyout's rest delay is the base's MENU_REST_DELAY, not a literal (R5).
- Two panels: the overlay covers the section column whole and ends on its
  far edge (the published two-column width), leaving no strip of it with cut
  words beside it (note 2); the column stays in the flow.
- Escape on an overlay a resting mouse opened holds it closed until the
  pointer leaves, not until a focus that never comes.
- Docs: `first-level="expanded"` with `adapt="none"` leaves 176 px of content
  at 720 with two panels; a standalone menu on a phone needs its static
  markup printed by the host.
- Probe tests/browser/admin-menu-overlay-return (R1-R4 and note 2 by real
  presses, LTR and RTL, 1440/1024/768/390, mouse and touch).

Third pass of the candidate (DEV's re-acceptance, return R6; sf-admin-menu
stays 1.18.0):

- After a press in the overlay at a row's name (off the rail's strip), a
  rest on the rail opens the overlay again (R6, a regression of the R3
  change): the forwarded press held the overlay closed until the pointer
  left the whole menu, because the closed overlay sends no pointerout and
  the section column the pointer crossed did not count as leaving the
  rail. The hold after a press now ends wherever the pointer is seen off
  the rail and the overlay, and a press that lands off the rail's strip
  holds nothing; a press on the rail itself still holds it while the
  pointer stays on the rail.
- Probe tests/browser/admin-menu-overlay-name-press (R6 on the set's demo
  page: press by name, back via the column, straight, at once, and by the
  icon; 1440/1024/768, LTR and RTL, three loads at 1440).

## 1.2.3 (2026-11-27)

Built against ui-4f5678e8c0ed (SIMAI Framework pair of group build 20,
npm `@simai-studio/ui@5.20261127.1637`, ui-source `1b1b9ea75610`).
Requires Core runtime `>=1.67.0` and no other set.

The components of 1.2.2 (sf-admin-shell 1.0.1, sf-admin-notifications
1.0.0, sf-admin-activity 1.0.0; sf-admin-menu 1.17.2), rebuilt over the
new pair: a site serves a set only over its own exact pair, and 1.2.2 is
built over ui-73df5d1b4d4c. No behaviour changed.

## 1.2.2 (2026-11-26)

Built against ui-73df5d1b4d4c (SIMAI Framework pair of group build 19,
npm `@simai-studio/ui@5.20261125.1855`, ui-source `5e30b946fd0e`).
Requires Core runtime `>=1.67.0` and no other set.

The components of 1.2.1 (sf-admin-shell 1.0.1, sf-admin-notifications
1.0.0, sf-admin-activity 1.0.0; sf-admin-menu 1.17.2), rebuilt over the
new pair: a site serves a set only over its own exact pair, and 1.2.1 is
built over ui-3963bfe39302.

- `sf-admin-menu` 1.17.2 (a patch): in the setting mode, an Escape pressed
  in the ⌘K window closes the window only. The menu asked whether the
  window was open by `sf-search[open]`, but sf-search marks its open window
  with the host state `data-open`, so the same Escape also left the setting
  mode. The menu now reads `sf-search[data-open]`.

## 1.2.1 (2026-11-25)

Built against ui-3963bfe39302 (SIMAI Framework pair of group build 18,
npm `@simai-studio/ui@5.20261124.2316`, ui-source `96234dd717fb`).
Requires Core runtime `>=1.67.0` and no other set.

The components of 1.2.0 (sf-admin-shell 1.0.1, sf-admin-notifications
1.0.0, sf-admin-activity 1.0.0; sf-admin-menu 1.17.1), rebuilt over the
new pair: a site serves a set only over its own exact pair, and 1.2.0 is
built over ui-b4f79e1c58b7. No behaviour changed. What the pair forced:

- `sf-admin-menu` 1.17.1 (a patch): the pair's first-paint gate rule 24d
  now counts the sheets the Loader fetches for the printed parts after the
  element drew. The object menu's skeleton draws skeleton rows, and its
  example's sheet list (`static/sheets.json`) lacked
  `component/skeleton/css/skeleton.min.css`; the list now names it.
- The four `smart.manifest.json` carry the release pair marker in
  `compatibility.runtime_pair` (forty zeros; ui-source 96234dd71's
  generate-component-files writes it, and its content hash reads the field
  as the marker), not the old ui revision. The marker is hash-neutral, so it
  moves no component version.

## 1.2.0 (2026-11-23)

Built against ui-b4f79e1c58b7 (SIMAI Framework pair of group build 17,
npm `@simai-studio/ui@5.20261123.1101`, ui-source `e59dbad1c108`), as 1.1.0.
Requires Core runtime `>=1.67.0` and no other set.

`sf-admin-menu` 1.17.0 (a minor; DEV msg-25d02219, Larena msg-bc572080):
a closed menu fetches only what it draws.

- The ⌘K window (`sf-search` and the parts it is drawn with) is drawn on its
  first open, not with the menu, and stays drawn. Its code is fetched ahead
  when a pointer or the focus is on the search row, or Ctrl/⌘ is pressed.
- A control's part is fetched when a pointer comes over it or the focus
  reaches it: the bell's panel (`sf-drawer`), the person, rail root and site
  menus (`sf-menu-context`); the setting mode's parts when a menu with
  «Настроить меню» opens.
- A press waits up to 30 s for the part it opens: the Loader's `ensure`
  gives up after 3 s by default, and on a slow line the first press of the
  person menu, the bell or ⌘K did nothing.
- Relations: `cl-button` and `cl-input` are lazy; `inputs` (brought by
  `cl-input`) and the free `admin-menu` component (the former items menu's
  class enhancer and sheet, `.sf-admin-menu-*`, which the element does not
  use) are no longer relations. The find row holds a rung-1 control's height
  until its field is defined.
- On a Larena-like page (sets pro, chart and admin declared) with the menu
  closed: 88 files before, 49 after; the menu alone: 83 before, 42 after.
- Unchanged: settings, values, events, actions, words, the port. «Уведомления»
  is drawn only when the host announces the `notifications` capability
  (since 1.15.0).

`sf-admin-shell` 1.0.1 (a patch; DEV acceptance LM-R1): on a phone with the
menu open, Escape goes first to a layer opened over the menu. The bell's
notifications panel is a non-modal `sf-drawer` that leaves the focus on the
bell, so the shell's Escape closed the menu under the open panel, the panel
stayed and the focus went to the hidden menu button. Now the first Escape
closes the panel and the focus comes back to the bell; the next one closes
the menu. Browser probe `admin-shell-phone-escape` (390, light and dark).

## 1.1.0 (2026-11-23)

Built against ui-b4f79e1c58b7 (SIMAI Framework pair of group build 17,
npm `@simai-studio/ui@5.20261123.1101`, ui-source `e59dbad1c108`).
Requires Core runtime `>=1.67.0` (the `path-end` slot of sf-header-page and
sf-progress-run's notice Retry and Cancel) and no other set.

Three components join the menu as `preview` (owner decisions C420 and C421 of
2026-11-22, with C415–C419 and C320–C342; study ui-control
`control/research/2026-11-22-admin-shell-study`):

- `sf-admin-shell` 1.0.0: the admin page frame on document scroll. Slots
  `bar`, `menu`, `head`, `top-end`, the content unslotted; settings `width`
  (list|read), `menu-reserve` (rail-column|rail|none), `product`,
  `skip-label`, `menu-open`; actions `open-menu`, `close-menu`,
  `focus-content`; events `menu-open`, `menu-close` {reason}. Writes
  `--sf-admin-shell-stick` (what sticks at the top) for a page's sticky parts.
- `sf-admin-notifications` 1.0.0: the notifications list. Settings `look`
  (panel|page), `group-by` (day|object), `fold`, `unread-only`,
  `history-href`, `settings-href`, `heading-level`, `items`; actions
  `refresh`, `read-all`, `read {keys}`, `add {item}`, `load-more`; events
  `open`, `read`, `read-all`, `load-more`, `failed`. Data over
  `simai.admin-navigation-port` 1.1.0 (`notifications.load`,
  `notifications.read`) or `items`.
- `sf-admin-activity` 1.0.0: the background-activity indicator. Settings
  `runs`, `history-href`, `size`, `placement`, `notify`; actions `refresh`,
  `show`, `close`; events `open`, `close`, `retry`, `cancel`, `finished`.

`sf-admin-menu` 1.15.1 (a patch, the follow-up the set build found):

- The bell opens the set's notifications panel when the page holds one: an
  `sf-admin-notifications` in its panel look (not `look="page"`) inside an
  `sf-drawer`, found by markup. The bell opens and closes that drawer, the
  list reads the port again as it opens, `aria-expanded` follows the drawer,
  Escape closes it and the focus comes back to the bell. A page no longer
  intercepts the bell. Without such a list the menu draws its own as before.
  No new event or setting.
- `notifications.read` carries the port's payload `{keys, all}`
  (`simai.admin-navigation-port` 1.1.0): a notice opened from the menu's own
  list was read with `{ids}`, and not at all once sf-drawer had carried the
  list into its portal (the click listener sat on the drawer element). The
  event `sf-admin-menu-read` keeps its vocabulary field `ids`.

`sf-admin-menu` 1.16.0 and the port editions (SIMAI Framework AN-2,
`simai.admin-navigation-port` 1.2.0, additive):

- Every implementer of the port in the set declares the editions it takes in
  `component.json` `x-port.supports`, which the pair's port edition gate
  reads: `sf-admin-menu` 1.0.0, 1.1.0, 1.2.0 (its declared edition stays
  1.1.0); `sf-admin-notifications` and `sf-admin-activity` 1.1.0, 1.2.0.
- `sf-admin-notifications` reads a notification's `object`, `level` and
  `resolved` from a host that declares 1.2.0 or later; a 1.1.0 host's
  notifications are drawn as in 1.1.0. The setting `items` keeps all three.
- `sf-admin-activity` asks `activity.load`, `activity.retry {id}` and
  `activity.cancel {id}` of a host that declares 1.2.0 or later and offers
  `activity`, takes the runs of the answer, and offers no Retry for a run with
  `retryable: false` (new optional field of the setting `runs`). A 1.1.0 host
  is asked nothing.

Two defects the admin settings study found (ui-control
`control/research/2026-11-22-admin-settings-study`):

- `sf-admin-menu` 1.16.1 (AS-6): `sf-admin-menu-navigate` is cancelable and
  is sent before the menu marks anything. A page with unsaved changes calls
  `preventDefault()`: the current row, the phone screen and the focus stay,
  the menu goes nowhere and an object-menu link is not followed; the page
  that later agrees goes there itself and sets `current`. Before, the menu
  marked the pressed row first and offered no way to refuse. `sf-admin-shell`
  closes its phone menu on the event only when no listener refused it.
- `sf-admin-shell` 1.0.0 (AS-5, before its first release): the shell places
  only what is in it now. A node it placed and the page then took out is
  forgotten, never put back (a page that swapped its body without a reload
  got the old form back when the phone menu closed: two forms at 390).

Over the SIMAI Framework group build 17 (ui-source `e59dbad1c108`, which took
in `feat/admin-shell-parts`): the two fallbacks are gone. The activity indicator goes in sf-header-page's
slot `path-end` (AS-2) instead of the shell's `.sf-admin-shell-path` row,
which is removed; a failed run's «Повторить» is sf-progress-run's own in the
notice look (AS-4) instead of the set's sf-button under it (the relation
`cl-button` and the word `retry` of sf-admin-activity go with it). AS-1 and
AS-3 needed none. sf-admin-notifications and sf-admin-activity declare port
edition 1.2.0. Port 1.2.0 carries what the
1.1.0 gap lacked (see above). A running cancelable run's notice row offers
sf-progress-run's own «Отменить» (ASR-1): one click asks the host
`activity.cancel {id}` and sends `sf-admin-activity-cancel`. `activity.load`,
`activity.retry` and `activity.cancel` carry no `event` (ASR-2); the
`x-port.sha256` of the indicator and the list name the 1.2.0 bytes of the pair.

## 1.0.0 (candidate, 2026-11-22)

The first release of the set: the admin menu `sf-admin-menu` 1.15.0, the
navigation menu the owner approved on the showcase (decision C384 of
2026-11-19, with C320–C329 and C352–C354; order AM-1..AM-61), released on
its own as the set's first step (decisions C415–C418 of 2026-11-22).

Built and tested against SIMAI Framework `ui-9ceecc24c988`
(npm `@simai-studio/ui@5.20261121.928`, ui-source `e7ea89e07a3a`).
Requires Core runtime `>=1.61.0` and no other set.

### Public CSS variables (9)

| Variable | Type | What it sets |
|:---|:---|:---|
| `--sf-admin-menu-color` | color | the menu's ink |
| `--sf-admin-menu-first-background-color` | color | the rail's fill |
| `--sf-admin-menu-second-background-color` | color | the section column's fill |
| `--sf-admin-menu-border-color` | color | the column borders |
| `--sf-admin-menu-padding` | length | the menu's inner padding |
| `--sf-admin-menu-one-column-inline-size` | length | published on `:root`, read by a page: the menu with no open section (`expected-columns="1"`) |
| `--sf-admin-menu-two-columns-inline-size` | length | published on `:root`, read by a page: the menu with its section open |
| `--sf-admin-menu-compact-one-column-inline-size` | length | published on `:root`, read by a page: the rail alone |
| `--sf-admin-menu-compact-two-columns-inline-size` | length | published on `:root`, read by a page: the rail with its section open |

The four inline sizes let a page reserve the menu's room before its code
arrives (no shift on the first paint).

### The navigation port: `simai.admin-navigation-port` 1.1.0

The menu has one path: it draws what a host answers over the port
(`src/core/contracts/ports/simai.admin-navigation-port/1.1.0/port.json` of
ui-source, conformance kit of 39 cases). The page hands the port with the
base action `connectPort({port})` of SIMAI Framework's smart base.

- Data: `navigation` (required: revision, echo, site, items, favourites,
  profiles, rights, person), `sites_page`, `search_results`,
  `notifications_page`.
- Intents: `navigation.load` (since 1.1.0 it carries the page's address and
  is asked again on a page change without a reload), `item.open`,
  `site.switch`, `sites.search`, `search.query`, `search.choose`,
  `favourite.toggle`, `view.profile`, `view.create`, `view.rename`,
  `view.delete`, `view.save`, `view.reset`, `preference.theme`,
  `preference.language`, `preference.compact`, `notifications.load`,
  `notifications.read`, `session.sign-out`.
- Capabilities (a control without its capability is not drawn):
  `site-switch`, `search`, `favourites`, `menu-profiles`, `preferences`,
  `notifications`, `sign-out`.
- Actions: `refresh`, `toggle`, `show-column`, `hide-column`,
  `toggle-column`. Events: `query`, `reset`, `navigate`, `refresh`, `open`,
  `toggle`, `save`, `create`, `rename`, `delete`, `read`, `sign-out`,
  `column-change` (each `sf-admin-menu-<name>`).
- Settings of the element: `search-shortcut`, `current`, `expected-columns`,
  `first-answer`, `open`.

### Not in 1.0.0

- The items path (the menu of `<sf-admin-menu-item>` children, its settings
  menu, search panel, compact mode and persistence, the setting `source`,
  the names `sf-admin-menu-search`, `sf-admin-menu-settings-reset` and
  `setRecentResults`) was removed before this release (AM-7) and has no
  alias. `source="port"` on a page is harmless: it is not read.
- Dated aliases that do ship, until 2026-12-01: the event
  `sf-admin-menu-intent` (split into one event per verb) and the request
  `sf-host-port-request` (`aliases.json`).
