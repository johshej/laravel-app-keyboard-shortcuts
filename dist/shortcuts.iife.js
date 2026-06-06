;(function (root) {
/**
 * @johshej/keyboard-shortcuts
 *
 * Framework-agnostic keyboard shortcut engine.
 *
 * Conventions (recommended, not enforced):
 *   - "g" prefix + first letter of the page name → navigate to a main page.
 *     If two pages share a first letter, pick another distinctive letter
 *     from the page name.
 *   - "?"        → open the help overlay (auto-generated from the config).
 *   - Single letters → page-local actions (e.g. "n" = new, "e" = edit,
 *     "a" = add, "s" = share, "r"/"Delete" = remove).
 *   - Arrow keys → move selection in a list/grid of `[data-selectable]`.
 *     Enter → open. Delete → delete. Shift+arrows → move element (caller).
 *   - Ctrl+Enter → submit the current form (handled by the caller, not here).
 *
 * Public API:
 *   import { initShortcuts } from '@johshej/keyboard-shortcuts'
 *   initShortcuts({ routes, sequences, views, help, attribute, gridAttribute })
 *
 *   See README for the full config shape.
 */

const DEFAULT_OPTS = {
    /** Map of named routes used by the sequence handlers. Each value is a URL or null. */
    routes: {},

    /**
     * Sequence definitions. Example:
     *   sequences: {
     *     g: { g: 'gigsIndex', s: 'sheetsIndex', t: 'teamsIndex', n: 'gigsCreate' },
     *     s: { n: 'sheetsCreate' }
     *   }
     * Values are either route names (resolved against opts.routes) or
     * functions `(ev) => void` that perform the action.
     */
    sequences: {},

    /**
     * Per-view handlers keyed by the value of the `data-view` attribute on
     * an element somewhere in the page. Each handler receives the keyboard
     * event and a helper bag, and may return `true` to mark the event
     * handled (preventDefault is called automatically when truthy).
     */
    views: {},

    /**
     * Help overlay configuration. Either:
     *   - `false` to disable the built-in overlay (you handle "?" yourself), or
     *   - an object: { title, sections: [{ heading, items: [{ keys, description }] }] }
     */
    help: false,

    /** Attribute that marks selectable list/grid items. */
    attribute: 'data-selectable',

    /** Attribute that carries an integer grid column count for grid navigation. */
    gridAttribute: 'data-grid-cols',

    /** How long (ms) we wait for the second key of a sequence before timing out. */
    sequenceTimeoutMs: 800,

    /** Optional: called once on init. Useful for selecting the first item, focusing, etc. */
    onReady: null,

    /**
     * Optional: called when navigation occurs in apps that use SPA-ish
     * navigation events (Livewire, Turbo). Defaults to listening to
     * `livewire:navigated` and `turbo:load` if present.
     */
    navigationEvents: ['livewire:navigated', 'turbo:load'],
};

function isTyping(e) {
    const t = e.target;
    if (!t) return false;
    const tag = (t.tagName || '').toLowerCase();
    if (t.isContentEditable) return true;
    return tag === 'input' || tag === 'textarea' || tag === 'select';
}

function getView() {
    const el = document.querySelector('[data-view]');
    return el ? el.getAttribute('data-view') : null;
}

function go(url) {
    if (url) window.location.href = url;
}

function buildHelpHtml(help) {
    const sections = (help.sections || []).map((sec) => {
        const items = (sec.items || [])
            .map(
                (it) =>
                    `<li><strong>${escapeHtml(it.keys)}</strong>: ${escapeHtml(
                        it.description
                    )}</li>`
            )
            .join('');
        return `<strong>${escapeHtml(sec.heading)}</strong><ul>${items}</ul><br/>`;
    }).join('');

    return `
    <div id="kb-help-overlay" style="position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;">
      <div style="background:#fff;color:#111;padding:20px;border-radius:8px;max-width:720px;width:92%;max-height:90vh;overflow:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <h2 style="font-size:18px;margin:0">${escapeHtml(help.title || 'Keyboard Shortcuts')}</h2>
          <button id="kb-help-close" style="border:0;background:#eee;padding:6px 10px;border-radius:6px;cursor:pointer">Close (Esc)</button>
        </div>
        <div style="font-size:14px;line-height:1.6">${sections}</div>
      </div>
    </div>`;
}

function escapeHtml(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function initShortcuts(userOpts = {}) {
    const opts = { ...DEFAULT_OPTS, ...userOpts };
    const { routes, sequences, views, attribute, gridAttribute } = opts;

    let seq = '';
    let seqTimer = null;
    const resetSeq = () => {
        seq = '';
        if (seqTimer) {
            clearTimeout(seqTimer);
            seqTimer = null;
        }
    };
    // expose for callers that need to gate page-level "s/e/..." handlers
    // while a sequence prefix is pending.
    window.getShortcutSeq = () => seq;

    function setActive(el) {
        document
            .querySelectorAll(`[${attribute}].active`)
            .forEach((n) => n.classList.remove('active'));
        if (el) {
            el.classList.add('active');
            el.scrollIntoView({ block: 'nearest' });
        }
    }
    function currentActive() {
        return document.querySelector(`[${attribute}].active`);
    }
    function selectFirst(containerSelector) {
        const container = containerSelector
            ? document.querySelector(containerSelector)
            : document;
        if (!container) return;
        const items = container.querySelectorAll(`[${attribute}]`);
        if (items.length) setActive(items[0]);
    }
    function moveSelection(delta) {
        const items = Array.from(document.querySelectorAll(`[${attribute}]`));
        if (!items.length) return;
        let index = items.findIndex((n) => n.classList.contains('active'));
        if (index < 0) index = 0;
        const next = Math.max(0, Math.min(items.length - 1, index + delta));
        setActive(items[next]);
    }
    function gridCols() {
        const grid = document.querySelector(`[${gridAttribute}]`);
        if (!grid) return 0;
        return parseInt(grid.getAttribute(gridAttribute), 10) || 0;
    }

    function showHelp() {
        if (!opts.help) return;
        if (document.getElementById('kb-help-overlay')) return;
        const wrap = document.createElement('div');
        wrap.innerHTML = buildHelpHtml(opts.help);
        document.body.appendChild(wrap.firstElementChild);
        const closeBtn = document.getElementById('kb-help-close');
        if (closeBtn) closeBtn.addEventListener('click', hideHelp);
    }
    function hideHelp() {
        const el = document.getElementById('kb-help-overlay');
        if (el) el.remove();
    }

    const helpers = {
        go,
        setActive,
        currentActive,
        selectFirst,
        moveSelection,
        gridCols,
        getView,
        isTyping,
        showHelp,
        hideHelp,
        routes,
    };

    function runRouteOrFn(target, e) {
        if (typeof target === 'function') return target(e, helpers);
        if (typeof target === 'string' && routes[target]) {
            go(routes[target]);
            return true;
        }
        return false;
    }

    function handlePerView(e) {
        const view = getView();
        if (!view) return false;
        const handler = views[view];
        if (!handler) return false;
        const handled = handler(e, helpers);
        if (handled) e.preventDefault();
        return !!handled;
    }

    function handleSequence(e) {
        // If we're already inside a sequence, see if this key completes one.
        if (seq && sequences[seq] && sequences[seq][e.key] !== undefined) {
            e.preventDefault();
            const target = sequences[seq][e.key];
            resetSeq();
            runRouteOrFn(target, e);
            return true;
        }
        // Otherwise, if this key STARTS a known sequence, buffer it.
        if (sequences[e.key]) {
            seq = e.key;
            if (seqTimer) clearTimeout(seqTimer);
            seqTimer = setTimeout(resetSeq, opts.sequenceTimeoutMs);
            return true;
        }
        return false;
    }

    function onKey(e) {
        if (e.defaultPrevented) return;
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (isTyping(e)) return;

        if (e.key === '?') {
            e.preventDefault();
            showHelp();
            return;
        }
        if (e.key === 'Escape') {
            const hadHelp = !!document.getElementById('kb-help-overlay');
            hideHelp();
            if (!hadHelp && window.history && window.history.length > 1) {
                e.preventDefault();
                window.history.back();
            }
            return;
        }

        // Per-view handlers come first — they may override globals.
        if (handlePerView(e)) return;

        // Then sequences (gx, sx, …).
        if (handleSequence(e)) return;
    }

    window.addEventListener('keydown', onKey);

    function init() {
        if (typeof opts.onReady === 'function') opts.onReady(helpers);
    }

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
    (opts.navigationEvents || []).forEach((evt) =>
        window.addEventListener(evt, init)
    );

    return {
        helpers,
        destroy() {
            window.removeEventListener('keydown', onKey);
        },
    };
}


  root.KeyboardShortcuts = { initShortcuts: initShortcuts };
})(typeof window !== 'undefined' ? window : globalThis);
