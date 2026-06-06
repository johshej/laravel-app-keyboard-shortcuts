# @johshej/keyboard-shortcuts

A tiny (~6 KB), framework-agnostic keyboard shortcut engine for web apps.
Originally extracted from the Sheet app, designed to make it easy to apply the
same conventions in any other app (Laravel, Symfony, plain HTML, Vue, React, …).

## Conventions

These are the patterns the library is built around. They are recommendations,
not enforced — your config decides which ones to actually use.

- **`g` + first letter of page** → navigate to a main page.
  If two pages share a first letter, pick another distinctive letter from the
  page name.
- **`?`** → opens an auto-generated help overlay.
- **Single letters** → page-local actions (`n` = new, `e` = edit, `a` = add,
  `s` = share, `r` / `Delete` = remove, etc.).
- **Arrow keys** → move selection in a list/grid of `[data-selectable]`
  elements. **Enter** → open. **Delete** → delete.
- **Shift + arrow keys** → move the selected element (handled by the caller).
- **Ctrl/⌘ + Enter** → submit the current form (handled by the caller).

## Install

```bash
npm install @johshej/keyboard-shortcuts
```

Or drop the IIFE build into your page directly:

```html
<script src="https://cdn.jsdelivr.net/gh/johshej/laravel-app-keyboard-shortcuts/dist/shortcuts.iife.js"></script>
```

## Usage

```js
import { initShortcuts } from '@johshej/keyboard-shortcuts';

initShortcuts({
    // Resolve route names referenced by sequences to URLs.
    routes: {
        gigsIndex:    '/gigs',
        gigsCreate:   '/gigs/create',
        sheetsIndex:  '/sheets',
        sheetsCreate: '/sheets/create',
        teamsIndex:   '/teams',
    },

    // Sequence prefixes: first key, then per follow-up key.
    sequences: {
        g: { g: 'gigsIndex', s: 'sheetsIndex', t: 'teamsIndex', n: 'gigsCreate' },
        s: { n: 'sheetsCreate' },
    },

    // Per-view handlers, keyed by the value of [data-view] on the page.
    views: {
        'gigs-index': (e, h) => {
            if (e.key === 'ArrowUp')   { h.moveSelection(-1); return true; }
            if (e.key === 'ArrowDown') { h.moveSelection( 1); return true; }
            if (e.key === 'Enter') {
                const a = h.currentActive();
                if (a?.href) h.go(a.href);
                return true;
            }
            if (e.key === 'n') { h.go(h.routes.gigsCreate); return true; }
        },
    },

    // Help overlay shown on "?".
    help: {
        title: 'Keyboard Shortcuts',
        sections: [
            {
                heading: 'Global',
                items: [
                    { keys: 'g then g', description: 'Gigs' },
                    { keys: 'g then s', description: 'Sheets' },
                    { keys: '?',       description: 'This help' },
                ],
            },
        ],
    },

    // Run after DOMContentLoaded and on every SPA navigation.
    onReady: (h) => {
        if (h.getView() === 'gigs-index') h.selectFirst('[data-list="gigs"]');
    },
});
```

### IIFE (no build step)

```html
<script src="…/dist/shortcuts.iife.js"></script>
<script>
    KeyboardShortcuts.initShortcuts({ /* same options */ });
</script>
```

## Helpers passed to view handlers / onReady

| name | what |
|---|---|
| `go(url)` | `window.location.href = url` |
| `setActive(el)` | mark `el` as `.active` and scroll into view |
| `currentActive()` | currently-active `[data-selectable]` |
| `selectFirst(sel?)` | activate first `[data-selectable]` (in container `sel`) |
| `moveSelection(delta)` | move active by N (N can be `±gridCols()` to step rows) |
| `gridCols()` | reads integer from `[data-grid-cols]` |
| `getView()` | reads `[data-view]` |
| `isTyping(e)` | true if focus is in input/textarea/contenteditable |
| `showHelp()` / `hideHelp()` | toggle the help overlay |
| `routes` | the routes map you passed in |

## Build

```bash
node scripts/build.mjs
```

Generates `dist/shortcuts.iife.js` (defines `window.KeyboardShortcuts`) and
`dist/shortcuts.cjs.js` for Node consumers.

## License

MIT
