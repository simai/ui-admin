import {html, nothing} from "lit";

// A rail control's name is a SIMAI Framework tooltip on hover and keyboard
// focus (C320, AM-25), not the browser's title: the Framework's data-tooltip
// controller links the control to its surface, keeps the timing of C59, says
// a shortcut on the control (aria-keyshortcuts) and closes it on Escape. The
// surfaces are collected while the menu draws and stand together at its end;
// they are placed fixed, so the rail's scroll box does not cut them. Off the
// rail nothing has a tooltip: the names are written.
//
// The tooltip says what the control's name says (C436 section 11, DEV
// msg-b9e6adf0): a rail row whose name carries a count or a status
// («История, 12 непрочитанных») shows the same words, not the bare label. It
// stands on the side away from the menu's edge: the end of a menu at the
// start, the start of a menu at the end (side="end").
//
// While the overlay stands open over the rail (first-level="overlay") the
// rail has no tooltips: the overlay already writes each name with its count,
// and a rail tooltip rising under a resting pointer covered the very name the
// pointer was on (DEV return R1, 2026-11-29). The control's link is not drawn
// (data-tooltip absent), so SIMAI Framework's controller drops it with its
// pending timer; it is linked again when the overlay closes or is held
// closed. The surfaces stay where they are, hidden from the start (hidden is
// what the controller gives back when it lets a control go), so nothing is
// added to the menu's row while it draws.
export function tip(context, key, text, shortcut = null, {always = false, arrow = null} = {}) {
    if ((!context.compact && !always) || !text || !Array.isArray(context.tips)) return nothing;
    const id = `${context.tipPrefix}-${context.tips.length + 1}`;
    const away = context.side === "end" ? "inline-end" : "inline-start";
    context.tips.push({id, key, text, shortcut, arrow: arrow ?? away});
    return context.overlayOpen && !always ? nothing : id;
}

export function renderTips(context) {
    if (!context.tips?.length) return nothing;
    return html`<div class="sf-admin-nav-tips">${context.tips.map((entry) => html`<sf-tooltip id=${entry.id} hidden
        appearance="dark" arrow=${entry.arrow || "inline-start"} text=${entry.text} shortcut=${entry.shortcut || nothing}></sf-tooltip>`)}</div>`;
}
