// What the phone audit measures on a loaded page. It runs inside the page (page.evaluate), so it uses nothing from outside itself.
export const measure = () => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const visible = (el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0'; };
  const out = { wide: [], small: [], tiny: [], hiddenUnderBar: [], closeOverlap: [], controlOverlap: [], scrollsSideways: document.documentElement.scrollWidth > vw + 1 };
  // A sticky bar covers what starts under it at rest (scroll 0) as a fixed one does; what scrolls under it later is the page moving, not a fault.
  const stickyBars = window.scrollY > 2 ? [] : [...document.querySelectorAll('*')].filter((el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.position === 'sticky' && visible(el) && r.height > 30 && r.width > vw * 0.5 && cs.pointerEvents !== 'none' && r.top < 2; });
  const bars = [...document.querySelectorAll('*')].filter((el) => { const cs = getComputedStyle(el); return cs.position === 'fixed' && visible(el) && el.getBoundingClientRect().height > 30 && el.getBoundingClientRect().width > vw * 0.5 && cs.pointerEvents !== 'none'; });
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const label = `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).split(' ')[0]} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`;
    const interactive = el.matches('a[href],button,[role=button],input,select,textarea,[role=tab]');
    if (r.right > vw + 1 && r.left < vw) {
      let clipped = false;
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX) && p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; } }
      if (!clipped && getComputedStyle(el).position !== 'fixed') out.wide.push(`${label} +${Math.round(r.right - vw)}px`);
    }
    // A link's tappable area can reach past its text (a ::after with negative offsets): count it. Apple's target is 44 pt; a text link
    // may be narrower (24 pt, WCAG 2.5.8) because a sentence sets its width.
    let tall = r.height, wide = r.width;
    if (el.matches('a[href]')) { const a = getComputedStyle(el, '::after'); if (a.content !== 'none' && a.position === 'absolute') { tall = r.height - (parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0); wide = r.width - (parseFloat(a.left) || 0) - (parseFloat(a.right) || 0); } }
    const minWide = el.matches('a[href]') ? 24 : 44;
    if (interactive && (wide < minWide || tall < 44) && r.width > 0 && !el.closest('[aria-hidden=true]') && !(el.matches('a') && el.closest('p,li') && r.height >= 20)) out.small.push(`${label} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 11) out.tiny.push(`${label} ${getComputedStyle(el).fontSize}`);
    if (interactive && r.top >= 0 && r.bottom <= vh) {
      for (const b of [...bars, ...stickyBars]) { if (b.contains(el)) continue; if (b.querySelector(':scope > canvas')) continue; /* the full-screen cave covers the page and the island on purpose: it has its own controls and a Close */ const br = b.getBoundingClientRect(); if (r.bottom > br.top + 4 && r.top < br.bottom - 4 && r.left < br.right && r.right > br.left && getComputedStyle(b).zIndex !== 'auto') { out.hiddenUnderBar.push(`${label} under ${b.tagName.toLowerCase()}.${String(b.className).split(' ')[0]}`); break; } }
    }
  }
  // A dialog's Close (or Dismiss, Cancel, ×) may not sit over the dialog's own text: the control's box is tested against every text run's box.
  for (const dlg of document.querySelectorAll('[role=dialog],[role=alertdialog]')) {
    if (!visible(dlg)) continue;
    for (const btn of dlg.querySelectorAll('button,[role=button],a[href]')) {
      const name = (btn.getAttribute('aria-label') || btn.textContent || '').trim();
      if (!/^(close|dismiss|cancel|done|×|✕)/i.test(name) || !visible(btn)) continue;
      const b = btn.getBoundingClientRect();
      const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim() || btn.contains(n) || n.parentElement.closest('[aria-hidden=true]')) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        const hit = [...range.getClientRects()].some((r) => r.width > 2 && r.height > 2 && r.left < b.right - 2 && r.right > b.left + 2 && r.top < b.bottom - 2 && r.bottom > b.top + 2);
        if (hit) { out.closeOverlap.push(`"${name.slice(0, 20)}" over "${n.textContent.trim().slice(0, 30)}"`); break; }
      }
    }
  }
  // One control may not sit over another (a label under a button, two buttons sharing a corner): every pair of visible, on-screen controls in
  // the same layer (the page, or the same fixed bar or dialog) is tested, and a pair that shares more than a quarter of the smaller box counts.
  {
    const layer = (el) => { for (let p = el; p && p !== document.body; p = p.parentElement) { const pos = getComputedStyle(p).position; if (pos === 'fixed' || pos === 'sticky') return p; } return null; };
    // A control scrolled out of its list's box is not on screen: its rect is cut to every clipping ancestor's box first.
    const shown = (el) => {
      let { left, top, right, bottom } = el.getBoundingClientRect();
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (![cs.overflowX, cs.overflowY].some((o) => ['auto', 'scroll', 'hidden', 'clip'].includes(o))) continue;
        const b = p.getBoundingClientRect();
        left = Math.max(left, b.left); top = Math.max(top, b.top); right = Math.min(right, b.right); bottom = Math.min(bottom, b.bottom);
      }
      return { left, top, right, bottom, width: right - left, height: bottom - top };
    };
    const controls = [...document.body.querySelectorAll('a[href],button,[role=button],[role=tab],input:not([type=hidden]),select,textarea')]
      .map((el) => ({ el, r: shown(el) }))
      .filter(({ el, r }) => visible(el) && r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw && !el.closest('[aria-hidden=true]') && !el.disabled)
      .map(({ el, r }) => ({ el, r, layer: layer(el) }));
    const name = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 24)}"`;
    for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i], b = controls[j];
      if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 2 || h <= 2) continue;
      // A control laid whole inside another's box (a card link with its action on top, a show-password button in its field) is a designed layer, not a collision.
      const inside = (x, y) => x.left >= y.left - 2 && x.right <= y.right + 2 && x.top >= y.top - 2 && x.bottom <= y.bottom + 2;
      if (inside(a.r, b.r) || inside(b.r, a.r)) continue;
      if (w * h > 0.25 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) out.controlOverlap.push(`${name(a.el)} over ${name(b.el)}`);
    }
  }
  const cut = (a) => [...new Set(a)].slice(0, 12);
  // Chrome height: the fixed bars a page carries at rest (island/pill, top
  // bars), as px and as a share of the viewport — the workspace number the
  // Apple scale audit tracks per page. Report-only; the ratchet counts stay.
  const chromePx = Math.round(bars.reduce((n, b) => n + Math.min(b.getBoundingClientRect().height, vh), 0));
  return { ...out, wide: cut(out.wide), small: cut(out.small), tiny: cut(out.tiny), hiddenUnderBar: cut(out.hiddenUnderBar), closeOverlap: cut(out.closeOverlap), controlOverlap: cut(out.controlOverlap), chromePx, chromePct: Math.round((chromePx / vh) * 1000) / 10, counts: { wide: out.wide.length, small: out.small.length, tiny: out.tiny.length, hiddenUnderBar: out.hiddenUnderBar.length, closeOverlap: out.closeOverlap.length, controlOverlap: out.controlOverlap.length } };
};
