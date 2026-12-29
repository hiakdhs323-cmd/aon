export function setupWikiInteractions(root) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const hoverPointer = matchMedia("(hover: hover) and (pointer: fine)");
  const foldings = new Map();
  const footnoteSelector = 'a.wiki-fn-content, a[data-wiki-footnote-target], a[href^="#fn-"], a[href^="#fn_"]';
  const preview = document.createElement("div");
  preview.className = "nm-footnote-preview";
  preview.id = `${root.id || "wiki"}-footnote-preview`;
  preview.setAttribute("popover", "manual");
  preview.setAttribute("role", "dialog");
  preview.setAttribute("aria-label", "각주 내용");
  const supportsPopover = typeof preview.showPopover === "function";
  let activeNote = null;
  let pinned = false;
  let showTimer, hideTimer, exitTimer, positionFrame, revealFrame;

  function previewIsOpen() {
    return supportsPopover ? preview.matches(":popover-open") : preview.hasAttribute("data-open");
  }

  // Measure the visible size before cancelling an in-flight transition so a
  // second click reverses smoothly, even for nested sections and long pages.
  function toggleFolding(panel, heading = null) {
    const previous = foldings.get(panel);
    const expanded = heading ? !heading.classList.contains("wiki-heading-folded") : panel.open;
    const target = !(previous?.target ?? expanded);
    const start = panel.getBoundingClientRect();
    previous?.cancel();
    const toc = !heading && panel.matches(".wiki-macro-toc, .wiki-macro-toc > details");
    const show = (visible) => {
      if (heading) panel.classList.toggle("wiki-heading-content-folded", !visible);
      else panel.open = visible;
    };
    if (heading) {
      heading.classList.toggle("wiki-heading-folded", !target);
      const button = heading.querySelector(":scope > .nm-section-toggle");
      button?.setAttribute("aria-expanded", String(target));
    }
    const finish = () => {
      show(target);
      panel.removeAttribute("data-nm-closing");
      foldings.delete(panel);
    };
    if (reducedMotion.matches || typeof panel.animate !== "function") return finish();

    show(target);
    const end = panel.getBoundingClientRect();
    if (start.height === end.height && (!toc || start.width === end.width)) return finish();
    // Keep the content laid out while closing so only its viewport collapses.
    show(true);
    panel.toggleAttribute("data-nm-closing", !target);
    const frame = (rect) => ({
      height: rect.height + "px", overflow: "clip", boxSizing: "border-box",
      ...(toc ? {width: rect.width + "px"} : {})
    });
    const animation = panel.animate([frame(start), frame(end)], {
      duration: 210, easing: "cubic-bezier(.2,.7,.3,1)"
    });
    const cancel = () => {
      animation.onfinish = null;
      animation.cancel();
    };
    animation.onfinish = finish;
    foldings.set(panel, {target, cancel, finish() { cancel(); finish(); }});
  }

  function setupHeadings() {
    for (const heading of root.querySelectorAll(".wiki-heading")) {
      const content = heading.nextElementSibling;
      if (!content?.classList.contains("wiki-heading-content") || heading.querySelector(":scope > .nm-section-toggle")) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nm-section-toggle";
      button.setAttribute("aria-label", heading.textContent.trim() + " 문단 접기 또는 펼치기");
      button.setAttribute("aria-expanded", String(!heading.classList.contains("wiki-heading-folded")));
      heading.prepend(button);
    }
  }

  function noteContent(note) {
    const id = note.dataset.wikiFootnoteTarget;
    if (!id) return null;
    // Preview and the hidden document view coexist in the DOM. A document-wide
    // getElementById() can return the hidden page's duplicate fn-1 before the
    // current preview's target. Resolve the footnote strictly within this root.
    const anchor = [...root.querySelectorAll("[id]")].find((element) => element.id === id);
    return anchor?.closest(".footnote-list") || null;
  }

  function positionPreview() {
    if (!activeNote || !previewIsOpen()) return;
    const anchor = activeNote.getBoundingClientRect();
    if (!activeNote.isConnected || !activeNote.getClientRects().length) {
      hidePreview(true);
      return;
    }
    const gap = 8;
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    if (anchor.bottom < 0 || anchor.top > height) {
      hidePreview(true);
      return;
    }
    const above = anchor.top - gap * 2;
    const below = height - anchor.bottom - gap * 2;
    preview.style.maxHeight = `${Math.max(24, Math.min(320, Math.max(above, below)))}px`;
    const panel = preview.getBoundingClientRect();
    const topSide = panel.height <= above || above >= below;
    const left = Math.max(gap, Math.min(anchor.left + anchor.width / 2 - panel.width / 2, width - panel.width - gap));
    const top = Math.max(gap, Math.min(topSide ? anchor.top - panel.height - gap : anchor.bottom + gap, height - panel.height - gap));
    preview.style.left = `${left}px`;
    preview.style.top = `${top}px`;
  }

  function schedulePosition() {
    cancelAnimationFrame(positionFrame);
    positionFrame = requestAnimationFrame(positionPreview);
  }

  function hidePreview(immediate = false) {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    clearTimeout(exitTimer);
    cancelAnimationFrame(revealFrame);
    cancelAnimationFrame(positionFrame);
    preview.removeAttribute("data-visible");
    const finish = () => {
      if (supportsPopover && preview.matches(":popover-open")) preview.hidePopover();
      preview.removeAttribute("data-open");
      activeNote?.setAttribute("aria-expanded", "false");
      activeNote = null;
      pinned = false;
    };
    if (immediate) finish();
    else exitTimer = setTimeout(finish, 125);
  }

  function showPreview(note, immediate = false) {
    const content = noteContent(note);
    if (!content) return;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    clearTimeout(exitTimer);
    if (activeNote !== note) {
      activeNote?.setAttribute("aria-expanded", "false");
      const copy = content.cloneNode(true);
      copy.removeAttribute("id");
      copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      preview.replaceChildren(copy);
      activeNote = note;
      note.setAttribute("aria-expanded", "true");
    }
    preview.style.transition = immediate ? "none" : "";
    if (!preview.isConnected) root.append(preview);
    if (supportsPopover) {
      if (!preview.matches(":popover-open")) preview.showPopover();
    } else {
      preview.setAttribute("data-open", "");
    }
    positionPreview();
    cancelAnimationFrame(revealFrame);
    if (!activeNote) return;
    if (immediate) preview.setAttribute("data-visible", "");
    else revealFrame = requestAnimationFrame(() => preview.setAttribute("data-visible", ""));
  }

  function keepPreview() {
    clearTimeout(hideTimer);
    clearTimeout(exitTimer);
    if (activeNote) preview.setAttribute("data-visible", "");
  }

  function scheduleHide() {
    if (pinned) return;
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      const focused = document.activeElement;
      if (preview.contains(focused) || activeNote?.contains(focused)) return;
      hidePreview();
    }, 120);
  }

  root.addEventListener("click", (event) => {
    const clickedNote = event.target instanceof Element
      ? event.target.closest(footnoteSelector)
      : null;
    if (clickedNote?.hasAttribute("aria-controls") && !preview.contains(clickedNote)) {
      event.preventDefault();
      event.stopPropagation();
      // A tap can focus the marker before click. Only toggle a preview
      // already opened by an explicit activation, never a focus preview.
      if (activeNote === clickedNote && pinned) {
        hidePreview(true);
      } else {
        pinned = true;
        showPreview(clickedNote, true);
      }
      return;
    }
    if (!(event.target instanceof Element) || event.target.closest("a, button:not(.nm-section-toggle), input, select, textarea")) return;
    const summary = event.target.closest("summary");
    const details = summary?.parentElement;
    if (details?.matches("details.wiki-folding, details.wiki-macro-toc, .wiki-macro-toc > details") && root.contains(details)) {
      event.preventDefault();
      hidePreview(true);
      toggleFolding(details);
      return;
    }
    const heading = event.target.closest(".wiki-heading");
    if (!heading || !root.contains(heading)) return;
    const content = heading.nextElementSibling;
    if (!content?.classList.contains("wiki-heading-content")) return;
    hidePreview(true);
    toggleFolding(content, heading);
  }, true);

  root.addEventListener("pointerover", (event) => {
    if (pinned || !hoverPointer.matches || event.pointerType === "touch" || !(event.target instanceof Element)) return;
    const note = event.target.closest(footnoteSelector);
    if (!note || preview.contains(note) || note.contains(event.relatedTarget)) return;
    keepPreview();
    clearTimeout(showTimer);
    const instant = activeNote && previewIsOpen();
    showTimer = setTimeout(() => showPreview(note), instant ? 0 : 100);
  });

  root.addEventListener("pointerout", (event) => {
    if (!hoverPointer.matches || event.pointerType === "touch" || !(event.target instanceof Element)) return;
    const note = event.target.closest(footnoteSelector);
    if (!note || note.contains(event.relatedTarget) || preview.contains(event.relatedTarget)) return;
    scheduleHide();
  });

  preview.addEventListener("pointerenter", keepPreview);
  preview.addEventListener("pointerleave", scheduleHide);
  root.addEventListener("focusin", (event) => {
    if (!(event.target instanceof Element) || preview.contains(event.target)) return;
    const note = event.target.closest(footnoteSelector);
    if (note?.matches(":focus-visible") && (!pinned || activeNote !== note)) {
      if (pinned) hidePreview(true);
      showPreview(note, true);
    }
  });

  root.addEventListener("focusout", (event) => {
    if (preview.contains(event.relatedTarget) || activeNote?.contains(event.relatedTarget)) return;
    if (event.relatedTarget && pinned) hidePreview(true);
    else scheduleHide();
  });

  root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const note = event.target.closest?.(footnoteSelector);
    if (!note?.hasAttribute("aria-controls") || preview.contains(note)) return;
    event.preventDefault();
    if (!event.repeat) note.click();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !activeNote) return;
    const trigger = activeNote;
    const returnFocus = preview.contains(document.activeElement);
    if (returnFocus) trigger.focus({ preventScroll: true });
    hidePreview(true);
    event.preventDefault();
  });

  document.addEventListener("pointerdown", (event) => {
    if (!preview.contains(event.target) && !activeNote?.contains(event.target)) hidePreview(true);
  });

  window.addEventListener("scroll", schedulePosition, true);
  window.addEventListener("resize", schedulePosition);
  const observer = new ResizeObserver(schedulePosition);
  observer.observe(preview);
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) [...foldings.values()].forEach((state) => state.finish());
  });

  return {
    refresh() {
      setupHeadings();
      root.querySelectorAll(footnoteSelector).forEach((note) => {
        const href = note.getAttribute("href") || "";
        if (!note.getAttribute("data-wiki-footnote-target") && href.startsWith("#")) {
          let id = href.slice(1);
          try { id = decodeURIComponent(id); } catch {}
          note.dataset.wikiFootnoteTarget = id;
        }
        if (noteContent(note)) {
          note.removeAttribute("title");
          note.removeAttribute("href");
          note.setAttribute("role", "button");
          note.setAttribute("tabindex", "0");
          note.setAttribute("aria-controls", preview.id);
          note.setAttribute("aria-expanded", "false");
        }
      });
    },
    reset() {
      hidePreview(true);
      preview.remove();
      [...foldings.values()].forEach((state) => state.finish());
    },
  };
}
