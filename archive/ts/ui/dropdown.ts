//! A portable dropdown menu (ts/ui/dropdown.ts): one menu surface for every
//! creation and view action in the workspace — the Insert menu, the zoom
//! presets, any future document-kind menu. It owns no application state; the
//! caller feeds items and handles picks. Positioning is fixed-rect based, so
//! the menu survives any overflow/scroll container. Closes on outside press,
//! Escape, and window resize. The menu's look rides the closed token set
//! (shell.css classes); the behavior here is DOM-only and framework-free.

export interface MenuItem {
  readonly label: string;
  readonly hint?: string;
  readonly icon?: string;
  readonly disabled?: boolean;
  readonly onPick: () => void;
}

export interface Dropdown {
  readonly el: HTMLButtonElement;
  readonly update: (items: readonly MenuItem[]) => void;
  readonly close: () => void;
  readonly open: () => void;
  readonly isOpen: () => boolean;
}

let openMenu: Dropdown | null = null;

function closeOthers(keep: Dropdown): void {
  if (openMenu && openMenu !== keep) openMenu.close();
}

export function dropdown(label: string, icon: string, items: readonly MenuItem[]): Dropdown {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "dd ctl cmd add";
  btn.setAttribute("aria-label", label);
  btn.setAttribute("aria-haspopup", "menu");
  btn.innerHTML = `<span class="ico" aria-hidden="true">${icon}</span><span class="word">${label}</span><span class="caret" aria-hidden="true"></span>`;

  const menu = document.createElement("div");
  menu.className = "dd-menu";
  menu.setAttribute("role", "menu");
  menu.hidden = true;

  const rebuild = (): void => {
    menu.innerHTML = "";
    for (const item of items) {
      const it = document.createElement("button");
      it.type = "button";
      it.className = "dd-item";
      it.setAttribute("role", "menuitem");
      it.disabled = item.disabled ?? false;
      const ico = document.createElement("span");
      ico.className = "dd-ico";
      ico.innerHTML = item.icon ?? "";
      const word = document.createElement("span");
      word.className = "dd-word";
      word.textContent = item.label;
      it.appendChild(ico);
      it.appendChild(word);
      if (item.hint) {
        const hint = document.createElement("span");
        hint.className = "dd-hint";
        hint.textContent = item.hint;
        it.appendChild(hint);
      }
      it.addEventListener("click", () => {
        if (it.disabled) return;
        item.onPick();
        close();
      });
      menu.appendChild(it);
    }
  };

  const position = (): void => {
    const r = btn.getBoundingClientRect();
    menu.style.position = "fixed";
    menu.style.top = `${Math.round(r.bottom + 4)}px`;
    const flip = r.right + 220 > window.innerWidth;
    menu.style.left = flip
      ? `${Math.round(r.right - 220)}px`
      : `${Math.round(r.left)}px`;
    menu.style.minWidth = `${Math.max(r.width, 160)}px`;
  };

  const onDocPress = (e: PointerEvent): void => {
    if (e.target instanceof Node && menu.contains(e.target)) return;
    if (e.target === btn || (e.target instanceof Node && btn.contains(e.target))) return;
    close();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") close();
  };

  let open = false;
  const close = (): void => {
    if (!open) return;
    open = false;
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", onDocPress);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", position);
    if (openMenu === dropdownSelf) openMenu = null;
  };

  const dropdownSelf = {
    el: btn,
    update: (next: readonly MenuItem[]) => {
      items = next;
      rebuild();
    },
    close,
    open: () => {
      if (open) return;
      closeOthers(dropdownSelf);
      rebuild();
      position();
      menu.hidden = false;
      open = true;
      btn.setAttribute("aria-expanded", "true");
      openMenu = dropdownSelf;
      // Allow the opening click to settle before the outside-press watcher arms.
      requestAnimationFrame(() => {
        document.addEventListener("pointerdown", onDocPress);
        window.addEventListener("keydown", onKey);
        window.addEventListener("resize", position);
      });
    },
    isOpen: () => open,
  } satisfies Dropdown;

  rebuild();
  btn.appendChild(menu);
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (dropdownSelf.isOpen()) dropdownSelf.close();
    else dropdownSelf.open();
  });
  return dropdownSelf;
}
