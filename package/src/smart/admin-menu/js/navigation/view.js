// The first-level view of sf-admin-menu (owner decision C436, normative text
// ui-control control/smart-architecture/standard/menu-c436.md, the admin
// part): the menu takes SIMAI Framework's navigation base
// (core/js/menu-view.js) -- the resolution of the written view into the drawn
// one (rules R1-R15), the width step, the one Cmd/Ctrl+B of the page, the
// rest intent a mouse opens layers with, the reflected state -- and the
// Framework's layer stack and top layer for what it draws over the page. It
// keeps none of their logic: a fix to a rule, a timing or the shortcut is the
// base's (C178, fix in the lowest owning layer).
//
// What is the admin's own here: the person's choice of the view in the
// profile menu («Вид меню», SF.Preferences key sf-admin-menu/main, field
// firstLevel; the person's choice beats the first-level attribute, which is
// the product's default), the two panels (the rail and the section column),
// the overlay over the rail, the one-panel branches and the phone drawer of
// a menu no page frame hosts.
import {
    MENU_CLOSE_GRACE,
    MENU_FIRST_LEVELS,
    MENU_REST_DELAY,
    menuStep,
    noteMenuResolution,
    reflectMenuView,
    registerMenuShortcut,
    resolveMenuView,
    sameMenuView,
    watchMenuStep,
    watchPointerKind,
    watchRestIntent,
} from "../../../../core/js/menu-view.js";
import {liftToTopLayer} from "../../../../core/js/position.js";
import {closeLayer, focusablesIn, openLayer, openLayers, returnLayerFocus} from "../../../../core/js/layer-stack.js";

export {MENU_FIRST_LEVELS};

// A page frame that hosts the menu on a phone: sf-admin-shell's phone menu is
// the drawer (its top line's button opens it), so the menu draws its screens
// in place there and never a second drawer (C436 resolved ambiguity 3).
export function hostingShell(element) {
    return element?.closest?.("sf-admin-shell") ?? null;
}

/** The written view of the element, in the base's vocabulary. */
export function writtenView(element, choice = "") {
    const person = MENU_FIRST_LEVELS.includes(choice) ? choice : "";
    const attribute = element?.getAttribute?.("first-level") ?? "";
    return {
        tag: "sf-admin-menu",
        firstLevel: person || (MENU_FIRST_LEVELS.includes(attribute) ? attribute : "overlay"),
        panels: element?.getAttribute?.("panels") === "one" ? "one" : "two",
        branches: element?.getAttribute?.("branches") ?? "inline",
        side: element?.getAttribute?.("side") === "end" ? "end" : "start",
        adapt: element?.getAttribute?.("adapt") === "none" ? "none" : "auto",
        orientation: "vertical",
        collapse: "auto",
        written: {
            firstLevel: Boolean(person) || element?.hasAttribute?.("first-level"),
            branches: Boolean(element?.hasAttribute?.("branches")),
            side: Boolean(element?.hasAttribute?.("side")),
        },
    };
}

// The view state the controller keeps: the step and the input in use (watched
// through the base), the open layers, and the one-panel branches.
export class AdminMenuView {
    constructor(controller) {
        this.controller = controller;
        const element = controller.element;
        this.step = menuStep();
        this.touch = false;
        this.overlayOpen = false;
        // After Escape the overlay rests closed until the focus has left the
        // rail (section 6).
        this.overlayHold = false;
        this.drawerOpen = false;
        // One panel: the roots unfolded in place, the root gone inside (drill),
        // the root whose flyout is open (rail only).
        this.inline = new Set();
        // One panel, inline: the root that holds the page stands open until
        // the person folds it (inlineClosed); others open when pressed.
        this.inlineClosed = new Set();
        this.inlineState = {has: (key) => this.inlineOpen(key)};
        this.drill = "";
        this.flyout = "";
        this.source = "";
        this.reported = null;
        this.layers = new Map();
        // The page's open at connection opens the drawer on a phone.
        this.drawerOpen = Boolean(element.open) && this.step === "phone" && !this.hosted;
        this.stopStep = watchMenuStep((step) => {
            this.step = step;
            controller.stepChanged?.();
            this.relayout("adapt");
        });
        this.stopPointer = watchPointerKind(element, (touch) => {
            if (touch === this.touch) return;
            this.touch = touch;
            this.relayout("adapt");
        });
        this.rest = watchRestIntent({
            roots: () => [this.railColumn(), this.overlayElement()].filter(Boolean),
            open: () => this.setOverlay(true, "user"),
            close: () => this.setOverlay(false, "user"),
            grace: MENU_CLOSE_GRACE.overlay,
            isOpen: () => this.overlayOpen,
            allowed: () => this.overlayAllowed(),
        });
        this.flyoutRest = watchRestIntent({
            roots: () => [this.flyoutOpener(), this.flyoutElement()].filter(Boolean),
            open: () => {},
            close: () => this.setFlyout("", "user"),
            grace: MENU_CLOSE_GRACE.flyout,
            isOpen: () => Boolean(this.flyout),
            allowed: () => false,
        });
        this.onPointerOver = (event) => this.restOnRoot(event);
        element.addEventListener("pointerover", this.onPointerOver);
        // A press on the rail's real control (under the overlay, its strip
        // lets the pointer through) closes the overlay and keeps it closed:
        // what the control opens stands beside the rail, and the overlay waits
        // until the pointer has left the rail.
        this.pressHold = false;
        this.onRailPress = (event) => {
            if (!this.railColumn()?.contains(event.target)) return;
            // A pointer's press is an act, not a rest: the overlay does not
            // open over what it opens until the pointer has left the rail. A
            // key's press holds it as an Escape does: until the focus leaves.
            if (event.detail > 0) this.pressHold = true;
            else if (this.overlayOpen) this.overlayHold = true;
            if (this.overlayOpen) {
                // A pointer pressed through the overlay's icon square; a key's
                // press is on the focused rail control itself (AM-49 holds).
                if (event.detail > 0) this.markOverlayPress();
                this.setOverlay(false, "user");
            }
        };
        this.onPointerOut = (event) => {
            if (!this.pressHold) return;
            const to = event.relatedTarget;
            if (to && this.onRailOrOverlay(to)) return;
            this.pressHold = false;
        };
        // The pointer seen anywhere off the rail and the overlay has left the
        // rail, wherever it came from: a press made in the overlay closes it
        // under the pointer, and the closed overlay sends no pointerout, so
        // the section column the pointer then crosses releases the hold (DEV
        // return R6, 2026-11-29: a press on a row's name held the overlay
        // closed until the pointer left the whole menu).
        this.onPointerSeen = (event) => {
            if (this.pressHold && !this.onRailOrOverlay(event.target)) this.pressHold = false;
        };
        element.addEventListener("click", this.onRailPress, true);
        element.addEventListener("pointerout", this.onPointerOut);
        document.addEventListener("pointerover", this.onPointerSeen, true);
        this.onKeyDown = (event) => this.keyDown(event);
        element.addEventListener("keydown", this.onKeyDown);
        this.onFocusIn = (event) => this.focusIn(event);
        this.onFocusOut = (event) => this.focusOut(event);
        document.addEventListener("focusin", this.onFocusIn);
        document.addEventListener("focusout", this.onFocusOut);
        this.leaveShortcut = registerMenuShortcut(element, {
            priority: 1,
            accepts: () => controller.status === "ready" && this.current().firstLevel !== "drawer" && !controller.edit?.on,
            toggle: ({source}) => this.shortcut(source),
        });
        this.onPlace = () => this.placeLayers();
        globalThis.addEventListener?.("resize", this.onPlace);
        globalThis.addEventListener?.("scroll", this.onPlace, true);
    }

    dispose() {
        this.stopStep?.();
        this.stopPointer?.();
        this.rest?.destroy();
        this.flyoutRest?.destroy();
        this.leaveShortcut?.();
        this.controller.element.removeEventListener("pointerover", this.onPointerOver);
        this.controller.element.removeEventListener("click", this.onRailPress, true);
        this.controller.element.removeEventListener("pointerout", this.onPointerOut);
        document.removeEventListener("pointerover", this.onPointerSeen, true);
        this.controller.element.removeEventListener("keydown", this.onKeyDown);
        document.removeEventListener("focusin", this.onFocusIn);
        document.removeEventListener("focusout", this.onFocusOut);
        globalThis.removeEventListener?.("resize", this.onPlace);
        globalThis.removeEventListener?.("scroll", this.onPlace, true);
        clearTimeout(this.flyoutTimer);
        for (const owner of [...this.layers.keys()]) this.leave(owner);
    }

    get element() {
        return this.controller.element;
    }

    // ─── what the menu draws ────────────────────────────────────────────────

    // The person's choice in the profile menu, or "" (section 6).
    choice() {
        const kept = this.controller.preference?.firstLevel;
        return MENU_FIRST_LEVELS.includes(kept) ? kept : "";
    }

    written() {
        return writtenView(this.element, this.choice());
    }

    // Cmd/Ctrl+B's other form of a one-panel menu, kept with the view
    // preference (key sf-admin-menu/main, fields collapsed and from). A kept
    // value whose from is not the written first level now is dropped, as the
    // base keeps sf-menu's (readMenuMemory): a changed default is not
    // overridden by an old flip.
    collapsed(from) {
        const kept = this.controller.preference;
        if (typeof kept.collapsed !== "boolean") return false;
        if (kept.from !== from) return false;
        return kept.collapsed;
    }

    // The view the menu draws now (section 4).
    current() {
        const written = this.written();
        const controller = this.controller;
        const iconless = controller.roots?.().some((row) => !["divider", "heading"].includes(row.kind) && !row.icon) ?? false;
        return resolveMenuView(written, {
            step: this.step,
            touch: this.touch,
            hosted: false,
            collapsed: written.panels === "one" && this.collapsed(written.firstLevel),
            iconless,
        });
    }

    // On a phone the menu is a drawer: a page frame's (sf-admin-shell) or its own.
    get hosted() {
        return Boolean(hostingShell(this.element));
    }

    // Whether the first level stands in the flow as a rail of squares.
    railDrawn(view = this.current()) {
        return view.firstLevel === "rail" || view.firstLevel === "overlay";
    }

    overlayAllowed() {
        const view = this.current();
        return view.firstLevel === "overlay" && !this.controller.edit?.on && !this.touch && !this.overlayHold
            && !this.pressHold && !this.otherLayerOpen() && this.controller.status === "ready";
    }

    // A layer that is not the menu's own (the person's menu, a row's menu,
    // the bell's panel, the ⌘K window) is open: the overlay stays closed, so
    // it never covers what the rail opened.
    otherLayerOpen() {
        const toasts = new Set(openLayers("toast"));
        return openLayers().some((owner) => !this.layers.has(owner) && !toasts.has(owner) && owner?.isConnected !== false);
    }

    onRailOrOverlay(node) {
        return node instanceof Node && Boolean(this.railColumn()?.contains(node) || this.overlayElement()?.contains(node));
    }

    railColumn() {
        return this.element.querySelector(":scope > nav > .sf-admin-nav-first[data-compact='true']");
    }

    overlayElement() {
        return this.element.querySelector(":scope > nav > [data-sf-admin-nav-overlay]");
    }

    flyoutElement() {
        return this.element.querySelector(":scope > nav > [data-sf-admin-nav-flyout]");
    }

    flyoutOpener() {
        if (!this.flyout) return null;
        return this.railColumn()?.querySelector(`a.sf-admin-nav-row--first[data-key="${CSS.escape(this.flyout)}"]`) ?? null;
    }

    drawerElement() {
        return this.element.querySelector(":scope > nav > [data-sf-admin-nav-drawer]");
    }

    drawerButton() {
        return this.element.querySelector(":scope > nav > .sf-admin-nav-menu-button");
    }

    // ─── changes ────────────────────────────────────────────────────────────

    relayout(source) {
        this.source = source;
        this.closeLayers(source);
        this.controller.update("view");
    }

    // Every open layer closes: a change of the view starts from closed layers.
    closeLayers(source = "adapt") {
        if (this.overlayOpen) this.setOverlay(false, source);
        if (this.flyout) this.setFlyout("", source);
        if (this.drawerOpen && this.current().firstLevel !== "drawer") this.setDrawer(false, source);
    }

    // The profile menu's «Вид меню» (section 6): the person's view, kept.
    choose(firstLevel) {
        if (!MENU_FIRST_LEVELS.includes(firstLevel)) return false;
        this.controller.keepPreference({firstLevel});
        this.relayout("user");
        return true;
    }

    // Cmd/Ctrl+B for this menu (section 6): two panels hide or show the
    // section column (C321, column-change); one panel toggles the first level
    // between its two forms, kept with the view preference.
    shortcut(source = "user") {
        const view = this.current();
        if (view.firstLevel === "drawer") return {outcome: "refused", reason: "drawer"};
        if (view.panels === "two") {
            this.controller.toggleColumn();
            return {outcome: "applied"};
        }
        const from = this.written().firstLevel;
        const next = !this.collapsed(from);
        this.controller.keepPreference({collapsed: next, from});
        this.relayout(source === "method" ? "method" : "user");
        return {outcome: "applied"};
    }

    setOverlay(open, source = "user") {
        const next = Boolean(open) && this.current().firstLevel === "overlay" && !this.controller.edit?.on;
        if (next === this.overlayOpen) return false;
        this.overlayOpen = next;
        if (!next) this.rest?.cancel();
        this.controller.update("overlay");
        this.element.sfEmit?.("toggle", {kind: "layer", layer: "overlay", open: next, source, id: null});
        return true;
    }

    setFlyout(key, source = "user") {
        const view = this.current();
        const next = key && view.panels === "one" && view.branches === "flyout" ? String(key) : "";
        if (next === this.flyout) return false;
        const before = this.flyout;
        this.flyout = next;
        this.controller.update("flyout");
        if (before) this.element.sfEmit?.("toggle", {kind: "layer", layer: "flyout", open: false, source, id: before});
        if (next) this.element.sfEmit?.("toggle", {kind: "layer", layer: "flyout", open: true, source, id: next});
        return true;
    }

    setDrill(key, source = "user") {
        const next = key ? String(key) : "";
        if (next === this.drill) return false;
        const before = this.drill;
        this.drill = next;
        this.controller.update("drill");
        this.element.sfEmit?.("toggle", {kind: "layer", layer: "inline", open: Boolean(next), source, id: next || before});
        return true;
    }

    inlineOpen(key) {
        if (this.inline.has(key)) return true;
        if (this.inlineClosed.has(key)) return false;
        const root = this.controller.rootByKey(key);
        return Boolean(root && root.kind === "root" && this.controller.holdsCurrent(root));
    }

    toggleInline(key, source = "user") {
        const open = !this.inlineOpen(key);
        if (open) {
            this.inline.add(key);
            this.inlineClosed.delete(key);
        } else {
            this.inline.delete(key);
            this.inlineClosed.add(key);
        }
        this.controller.update("inline");
        this.element.sfEmit?.("toggle", {kind: "layer", layer: "inline", open, source, id: key});
    }

    // The drawer of a menu no frame hosts (R11): the «Меню» button opens it,
    // the page's open writes it.
    setDrawer(open, source = "user", {focusBack = false} = {}) {
        const next = Boolean(open) && this.current().firstLevel === "drawer" && !this.hosted;
        if (next === this.drawerOpen) return false;
        this.drawerOpen = next;
        this.drawerFocusBack = !next && focusBack;
        this.controller.update("drawer");
        this.element.sfEmit?.("toggle", {kind: "layer", layer: "drawer", open: next, source, id: null});
        // A page that writes open hears the drawer closed the same way.
        if (!next && this.element._sfOpenGiven && this.element.open) this.element.open = false;
        return true;
    }

    // ─── input ──────────────────────────────────────────────────────────────

    // A mouse resting on a rail root with rows opens its flyout after the
    // rest delay; the neighbour root switches at once (section 7).
    restOnRoot(event) {
        this.markHover(event);
        if (event.pointerType !== "mouse") return;
        const view = this.current();
        if (view.panels !== "one" || view.branches !== "flyout" || view.firstLevel !== "rail") return;
        const row = event.target?.closest?.(".sf-admin-nav-first[data-compact='true'] a.sf-admin-nav-row--first[data-key]");
        clearTimeout(this.flyoutTimer);
        if (!row) return;
        const root = this.controller.rootByKey(row.dataset.key);
        if (!root || root.kind !== "root" || !this.controller.branchOf(root)) return;
        if (this.flyout === root.key) return;
        if (this.flyout) {
            this.setFlyout(root.key, "user");
            return;
        }
        this.flyoutTimer = setTimeout(() => {
            if (row.matches(":hover")) this.setFlyout(root.key, "user");
        }, MENU_REST_DELAY);
    }

    // The flyout's keys (section 6): ArrowRight (ArrowLeft in RTL) on a rail
    // root opens it and moves the focus to its first row; ArrowLeft and
    // Escape close it and give the focus back to the root. Drill: Escape and
    // ArrowLeft in a root gone inside come back to it.
    keyDown(event) {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        const view = this.current();
        if (view.panels !== "one") return;
        const rtl = getComputedStyle(this.element.querySelector(":scope > nav") ?? this.element).direction === "rtl";
        const inward = rtl ? "ArrowLeft" : "ArrowRight";
        const outward = rtl ? "ArrowRight" : "ArrowLeft";
        const target = event.target;
        if (view.branches === "flyout") {
            const row = target?.closest?.(".sf-admin-nav-first[data-compact='true'] a.sf-admin-nav-row--first[data-key]");
            if (row && event.key === inward) {
                const root = this.controller.rootByKey(row.dataset.key);
                if (!root || !this.controller.branchOf(root)) return;
                event.preventDefault();
                this.setFlyout(root.key, "user");
                this.controller.whenDrawn(() => this.flyoutElement()?.querySelector("a[href], button")?.focus({preventScroll: true}));
                return;
            }
            if (this.flyoutElement()?.contains(target) && event.key === outward) {
                event.preventDefault();
                this.flyoutEscape();
            }
            return;
        }
        if (view.branches === "drill" && this.drill && (event.key === "Escape" || event.key === outward)
            && target?.closest?.("[data-sf-admin-nav-one]") && !target.closest("input, textarea")) {
            event.preventDefault();
            event.stopPropagation();
            this.controller.drillBack();
        }
    }

    focusIn(event) {
        const target = event.target;
        const view = this.current();
        const rail = this.railColumn();
        const overlay = this.overlayElement();
        if (view.firstLevel !== "overlay") return;
        const inRail = Boolean(rail?.contains(target));
        const inOverlay = Boolean(overlay?.contains(target));
        if (!inRail && !inOverlay) {
            this.overlayHold = false;
            if (this.overlayOpen) this.setOverlay(false, "user");
            return;
        }
        if (inRail && !this.overlayHold && !this.overlayOpen && this.overlayAllowed() && target.matches?.(":focus-visible")) {
            this.setOverlay(true, "user");
            // One panel: the overlay is the real menu, the focus goes into it.
            if (view.panels === "one") this.controller.whenDrawn(() => this.focusOverlayRow(target));
        }
        this.markFocus();
    }

    focusOut(event) {
        const to = event.relatedTarget;
        if (!this.overlayOpen || !to) {
            this.markFocus();
            return;
        }
        const rail = this.railColumn();
        const overlay = this.overlayElement();
        if (!rail?.contains(to) && !overlay?.contains(to) && !this.element.contains(to)) this.setOverlay(false, "user");
        this.markFocus();
    }

    // Two panels: the overlay over the rail is a picture of the expanded first
    // level (aria-hidden); the rail's real controls keep the focus, and the
    // overlay marks the row they stand for.
    markFocus() {
        const overlay = this.overlayElement();
        if (!overlay || this.current().panels !== "two") return;
        const active = document.activeElement;
        const key = active?.closest?.("[data-mirror]")?.dataset.mirror ?? "";
        const visible = Boolean(active?.matches?.(":focus-visible")) && this.railColumn()?.contains(active);
        for (const row of overlay.querySelectorAll("[data-mirror]")) {
            const on = visible && row.dataset.mirror === key ? "true" : "false";
            if (row.dataset.focus !== on) row.dataset.focus = on;
        }
    }

    // Two panels: where a row's icon square lets the pointer through to the
    // rail's own control of that key, the row it stands for is marked as
    // under the pointer.
    markHover(event) {
        const overlay = this.overlayElement();
        if (!overlay || this.current().panels !== "two") return;
        const holder = event.target?.closest?.("[data-mirror]");
        const key = holder && this.railColumn()?.contains(holder) ? holder.dataset.mirror : "";
        for (const row of overlay.querySelectorAll("[data-mirror]")) {
            const on = row.dataset.mirror === key ? "true" : "false";
            if (row.dataset.hover !== on) row.dataset.hover = on;
        }
    }

    // Two panels: a row's icon square lets the pointer through only where the
    // rail's control of the same key stands exactly under it -- the same box
    // on the rail's grid (navigation.css). A row that stands anywhere else (a
    // root the rail keeps under «…», a row after a name on two lines, the
    // menu at the end side) takes the pointer whole and forwards the press by
    // its key: a press never reaches another item (DEV return R3).
    markThrough() {
        const overlay = this.overlayElement();
        const rail = this.railColumn();
        if (!overlay || !rail || this.current().panels !== "two") return;
        const near = (a, b) => Math.abs(a - b) < 0.5;
        for (const row of overlay.querySelectorAll("[data-mirror]")) {
            const real = rail.querySelector(`[data-mirror="${CSS.escape(row.dataset.mirror)}"]`);
            let through = false;
            if (real && real.getClientRects().length) {
                const a = real.getBoundingClientRect();
                const b = row.getBoundingClientRect();
                const rtl = getComputedStyle(row).direction === "rtl";
                through = near(a.top, b.top) && near(a.height, b.height) && near(a.width, a.height)
                    && (rtl ? near(a.right, b.right) : near(a.left, b.left)) && a.width <= b.width;
            }
            const value = through ? "true" : "false";
            if (row.dataset.through !== value) row.dataset.through = value;
        }
    }

    // Whether a pointer event's point stands on the rail's strip (where the
    // pointer is, for the hold only; a press acts by its target, R3).
    pointOnRail(event) {
        const box = this.railColumn()?.getBoundingClientRect();
        const {clientX: x, clientY: y} = event;
        return Boolean(box) && x >= box.left && x < box.right && y >= box.top && y < box.bottom;
    }

    focusOverlayRow(from) {
        const overlay = this.overlayElement();
        if (!overlay) return;
        const key = from?.closest?.("[data-mirror]")?.dataset.mirror ?? "";
        const target = (key && overlay.querySelector(`[data-mirror="${CSS.escape(key)}"]`)) || focusablesIn(overlay)[0];
        target?.focus?.({preventScroll: true});
    }

    // A press in the two-panel overlay acts on the row it lands in -- the
    // event's target, never the point under it (DEV return R3, 2026-11-29: a
    // strip that let the pointer through to the rail pressed whatever rail
    // control stood at that point, «Сайт» for the icon of «Люди»). The row's
    // key names the rail control it stands for; that control is pressed, with
    // the press's keys and count, so the menus it opens anchor to the rail.
    // The overlay rests closed while the pointer stays on the rail, as after
    // a press on the rail itself; a press that lands off the rail's strip
    // (a row's name over the section column) holds nothing: the pointer is
    // not on the rail, and a rest there later opens the overlay (DEV R6).
    mirrorPress(event) {
        const holder = event.target?.closest?.("[data-mirror]");
        if (!holder) return;
        event.preventDefault();
        event.stopPropagation();
        const key = holder.dataset.mirror;
        const real = this.railColumn()?.querySelector(`[data-mirror="${CSS.escape(key)}"]`);
        this.markOverlayPress();
        this.setOverlay(false, "user");
        if (real) {
            const {detail, ctrlKey, metaKey, shiftKey, altKey} = event;
            real.dispatchEvent(new MouseEvent("click", {
                bubbles: true, cancelable: true, composed: true, view: globalThis, button: 0,
                detail, ctrlKey, metaKey, shiftKey, altKey,
            }));
            if (!this.pointOnRail(event)) this.pressHold = false;
            return;
        }
        // A root the rail keeps under «…»: opened as its row would be.
        const row = this.controller.rootByKey(key);
        if (row) this.controller.openRow(row, null);
    }

    // A right click in the two-panel overlay: the short menu of the rail root
    // the row stands for (C325), beside the rail control, as on the rail.
    mirrorContextMenu(event) {
        const holder = event.target?.closest?.("[data-mirror]");
        if (!holder || event.shiftKey) return;
        const key = holder.dataset.mirror;
        const real = this.railColumn()?.querySelector(`a.sf-admin-nav-row--first[data-mirror="${CSS.escape(key)}"]`);
        const row = this.controller.rootByKey(key);
        if (!real || !row) return;
        event.stopPropagation();
        this.pressHold = true;
        this.setOverlay(false, "user");
        if (this.controller.openRootMenu(row, real)) event.preventDefault();
    }

    // One panel, overlay: a press on a rail root that has rows opens the
    // overlay with that root open the way the branches say -- unfolded in
    // place (inline) or gone inside (drill) -- as a rest on the rail would,
    // and a pressed root is the answer the person sees (DEV return R4,
    // 2026-11-29: the press held the overlay closed and only flipped
    // aria-expanded on the rail). False when the press is not one of these.
    // A press made in the overlay (on its row, or through a row's icon square
    // to the rail control) reads what the overlay showed: the person pressed
    // a labelled root over a covered column, so the root's column opens; it is
    // never the rail's «press the shown root to hide its column» (AM-49),
    // which would hide a column the person could not see (register AMR-31).
    // The mark lives for the one press that is being dispatched.
    markOverlayPress() {
        this.overlayPress = true;
        setTimeout(() => { this.overlayPress = false; }, 0);
    }

    takeOverlayPress() {
        const pressed = Boolean(this.overlayPress);
        this.overlayPress = false;
        return pressed;
    }

    pressRailRoot(row, event) {
        const view = this.current();
        const from = event?.currentTarget;
        if (view.panels !== "one" || view.firstLevel !== "overlay" || this.touch) return false;
        if (!from || !this.railColumn()?.contains(from)) return false;
        if (this.controller.edit?.on || this.otherLayerOpen()) return false;
        this.pressHold = false;
        this.overlayHold = false;
        if (view.branches === "drill") {
            this.drill = row.key;
        } else {
            this.inline.add(row.key);
            this.inlineClosed.delete(row.key);
        }
        this.setOverlay(true, "user");
        this.element.sfEmit?.("toggle", {kind: "layer", layer: "inline", open: true, source: "user", id: row.key});
        // A key's press (Enter, Space) takes the focus into the overlay, the
        // real menu here (section 6); a pointer's leaves it where it was.
        if (!event.detail) {
            this.controller.whenDrawn(() => {
                const overlay = this.overlayElement();
                const target = view.branches === "drill"
                    ? overlay?.querySelector("[data-sf-admin-nav-drill-back]")
                    : overlay?.querySelector(`a.sf-admin-nav-row--first[data-key="${CSS.escape(row.key)}"]`);
                target?.focus?.({preventScroll: true});
            });
        }
        return true;
    }

    overlayEscape() {
        if (!this.overlayOpen) return false;
        const active = document.activeElement;
        const key = active?.closest?.("[data-mirror]")?.dataset.mirror ?? "";
        // Opened by the focus: closed until the focus leaves the rail
        // (section 6). Opened by a resting mouse, the focus elsewhere: closed
        // until the pointer leaves, as after a press -- a hold that waited for
        // a focus that never came kept the overlay shut for the whole page.
        if (this.railColumn()?.contains(active) || this.overlayElement()?.contains(active)) this.overlayHold = true;
        else this.pressHold = true;
        this.setOverlay(false, "user");
        const real = key ? this.railColumn()?.querySelector(`[data-mirror="${CSS.escape(key)}"]`) : null;
        if (real && !this.railColumn()?.contains(active)) this.controller.whenDrawn(() => real.focus({preventScroll: true}));
        return true;
    }

    flyoutEscape() {
        if (!this.flyout) return false;
        const key = this.flyout;
        this.setFlyout("", "user");
        this.controller.whenDrawn(() => this.railColumn()?.querySelector(`a.sf-admin-nav-row--first[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll: true}));
        return true;
    }

    drawerEscape() {
        if (!this.drawerOpen) return false;
        // Two panels in the drawer drill: the second screen steps back first.
        if (this.controller.screen === "second") {
            this.controller.back();
            this.controller.whenDrawn(() => this.focusDrawer());
            return true;
        }
        this.setDrawer(false, "user", {focusBack: true});
        return true;
    }

    drawerTab(event) {
        const panel = this.drawerElement()?.querySelector(".sf-admin-nav-drawer-panel");
        const items = focusablesIn(panel);
        if (!items.length) {
            event.preventDefault();
            panel?.focus();
            return;
        }
        const at = items.indexOf(document.activeElement);
        if (event.shiftKey && at <= 0) {
            event.preventDefault();
            items[items.length - 1].focus();
        } else if (!event.shiftKey && at === items.length - 1) {
            event.preventDefault();
            items[0].focus();
        }
    }

    focusDrawer() {
        const panel = this.drawerElement()?.querySelector(".sf-admin-nav-drawer-panel");
        if (!panel || !this.drawerOpen) return;
        if (panel.contains(document.activeElement) && document.activeElement !== panel) return;
        const current = panel.querySelector("[aria-current='page']");
        (current || focusablesIn(panel)[0] || panel).focus({preventScroll: true});
    }

    // ─── layers, after each drawing ─────────────────────────────────────────

    enter(owner, options) {
        this.layers.set(owner, options.lift ? liftToTopLayer(owner) : null);
        openLayer(owner, options);
    }

    leave(owner) {
        if (!this.layers.has(owner)) return false;
        const lift = this.layers.get(owner);
        this.layers.delete(owner);
        const wasTop = closeLayer(owner, {restoreFocus: false});
        lift?.();
        return wasTop;
    }

    syncLayers() {
        const overlay = this.overlayElement();
        for (const owner of [...this.layers.keys()]) {
            if (!owner.isConnected || (owner !== overlay && owner !== this.flyoutElement() && owner !== this.drawerElement())) this.leave(owner);
        }
        if (overlay && this.overlayOpen && !this.layers.has(overlay)) {
            this.enter(overlay, {
                kind: "surface", lift: true,
                root: () => this.element,
                onEscape: () => this.overlayEscape(),
                onOutsidePress: () => this.setOverlay(false, "user"),
            });
        }
        const flyout = this.flyoutElement();
        if (flyout && this.flyout && !this.layers.has(flyout)) {
            this.enter(flyout, {
                kind: "surface", lift: true,
                root: () => this.element,
                onEscape: () => this.flyoutEscape(),
                onOutsidePress: () => this.setFlyout("", "user"),
            });
        }
        const drawer = this.drawerElement();
        if (drawer && this.drawerOpen && !this.layers.has(drawer)) {
            this.enter(drawer, {
                kind: "panel", lift: true, locksPage: true, trapsFocus: true,
                returnTo: this.drawerButton(),
                root: () => drawer.querySelector(".sf-admin-nav-drawer-panel"),
                focusIn: () => this.focusDrawer(),
                onEscape: () => this.drawerEscape(),
                onTab: (event) => this.drawerTab(event),
            });
            requestAnimationFrame(() => this.focusDrawer());
        }
        if (!this.drawerOpen && this.drawerFocusBack) {
            this.drawerFocusBack = false;
            const button = this.drawerButton() ?? this.element.closest("sf-admin-shell")?.menuButton;
            returnLayerFocus(true, button, []);
        }
        this.placeLayers();
        this.markFocus();
    }

    // The overlay over the rail's own area, away from the menu's edge; a
    // flyout beside its root; both fixed in the top layer, so the content
    // under them does not move by a pixel (section 10).
    placeLayers() {
        const rail = this.railColumn();
        const end = this.current().side === "end";
        const rtl = getComputedStyle(this.element.querySelector(":scope > nav") ?? this.element).direction === "rtl";
        const atLeft = end === rtl;
        const set = (node, name, value) => {
            if (node.style.getPropertyValue(name) !== value) node.style.setProperty(name, value);
        };
        const overlay = this.overlayElement();
        if (overlay && rail) {
            const box = rail.getBoundingClientRect();
            const width = overlay.getBoundingClientRect().width;
            set(overlay, "left", `${Math.round(atLeft ? box.left : box.right - width)}px`);
            set(overlay, "top", `${Math.round(box.top)}px`);
            set(overlay, "height", `${Math.round(box.height)}px`);
            this.markThrough();
        }
        const flyout = this.flyoutElement();
        const opener = this.flyoutOpener();
        if (flyout && opener && rail) {
            const box = rail.getBoundingClientRect();
            const row = opener.getBoundingClientRect();
            const width = flyout.getBoundingClientRect().width;
            const height = flyout.getBoundingClientRect().height;
            const room = document.documentElement.clientHeight;
            const top = Math.max(0, Math.min(row.top, room - height));
            set(flyout, "left", `${Math.round(atLeft ? box.right : box.left - width)}px`);
            set(flyout, "top", `${Math.round(top)}px`);
            set(flyout, "max-height", `${Math.round(room)}px`);
        }
    }

    // After each drawing: the reflected state, the rules' console lines and
    // the layout event for a change that is not the first drawing (section 8).
    syncView() {
        const view = this.current();
        reflectMenuView(this.element, view);
        noteMenuResolution(this.element, view.resolved, "sf-admin-menu");
        const before = this.reported;
        this.reported = view;
        const source = this.source || "adapt";
        this.source = "";
        if (!before || sameMenuView(before, view)) return;
        this.element.sfEmit?.("layout", {
            firstLevel: view.firstLevel,
            branches: view.branches,
            panels: view.panels,
            side: view.side,
            collapsed: view.collapsed,
            resolved: [...view.resolved],
            source,
        });
    }
}
