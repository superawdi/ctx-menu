(function (global) {
  'use strict';
  let active;
  const pad = 8;
  const clamp = (x, size, limit) => Math.max(pad, Math.min(x, limit - pad - size));
  const viewport = () => ({
    w: document.documentElement.clientWidth,
    h: document.documentElement.clientHeight
  });

  // Preserve the legacy helper's document coordinates and jQuery argument.
  function setContextMenuPostion(event, contextMenu) {
    const {w, h} = viewport();
    function axis(point, size, limit) {
      return clamp(point + size > limit - pad ? point - size : point, size, limit);
    }
    return {
      x: scrollX + axis(event.pageX - scrollX, contextMenu.outerWidth(), w),
      y: scrollY + axis(event.pageY - scrollY, contextMenu.outerHeight(), h)
    };
  }

  function SetContextMenu(event, items, onClick) {
    if (event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    const anchor = {
      x: event.pageX == null ? event.clientX : event.pageX - scrollX,
      y: event.pageY == null ? event.clientY : event.pageY - scrollY
    };
    const previous = active?.previous ?? document.activeElement;
    const controller = new AbortController();
    const listen = (target, type, fn) =>
      target.addEventListener(type, fn, {signal: controller.signal});
    const blocked = li => li.matches('.disabled,.separator,[aria-disabled="true"],[role="separator"]');
    const path = [];
    let timer, frame;

    function build(list, depth) {
      const menu = document.createElement('ul');
      menu.className = depth ? 'cmenu' : 'cmenu-container cmenu small-scroll';
      menu.dataset.ctxV2 = '';
      menu.role = 'menu';
      menu.tabIndex = -1;
      menu.hidden = !!depth;
      listen(menu, 'scroll', schedule);
      for (const item of list) {
        const li = document.createElement('li');
        li.className = 'menuItem' + (item.css ? ' ' + item.css : '');
        li.innerHTML = item.text; // Legacy trusted HTML, including icon spans.
        li.role = li.matches('.separator') ? 'separator' : 'menuitem';
        li.tabIndex = -1;
        const child = Array.isArray(item.menu) ? build(item.menu, depth + 1) : null;
        if (child) {
          li.classList.add('submenu');
          li.setAttribute('aria-haspopup', 'menu');
          li.setAttribute('aria-expanded', 'false');
          li.append(child);
        }
        listen(li, 'pointerenter', e => {
          if (e.pointerType === 'touch') return;
          clearTimeout(timer);
          // Delay sibling changes while crossing rows diagonally toward a child.
          if (path[depth + 1]?.parentElement === li) return;
          if (path[depth + 1]) timer = setTimeout(() => reveal(li, child, depth), 300);
          else reveal(li, child, depth);
        });
        listen(li, 'click', e => {
          if (e.target.closest('ul[data-ctx-v2]') !== menu) return;
          if (blocked(li) || child) {
            e.preventDefault();
            e.stopPropagation();
            if (!blocked(li)) reveal(li, child, depth, true);
            return;
          }
          if (typeof item.onClick === 'function') item.onClick(e, event, item, menu);
          else if (typeof onClick === 'function') onClick(e, event, item, menu);
        });
        menu.append(li);
      }
      listen(menu, 'pointerenter', () => clearTimeout(timer));
      return menu;
    }

    const root = build(items, 0);
    active?.close();
    active = {previous, close};
    path.push(root);
    document.body.append(root);

    function trim(depth) {
      clearTimeout(timer);
      while (path.length > depth + 1) {
        const child = path.pop();
        if (child.contains(document.activeElement)) child.parentElement.focus({preventScroll:true});
        child.hidden = true;
        child.parentElement.setAttribute('aria-expanded', 'false');
      }
    }

    function reveal(li, child, depth, keyboard = false) {
      trim(depth);
      if (!child || blocked(li)) return;
      li.setAttribute('aria-expanded', 'true');
      child.hidden = false;
      path.push(child);
      layout();
      if (keyboard && !child.hidden) focusRow(child, 0);
    }

    function layout() {
      const {w, h} = viewport();
      for (const [depth, menu] of path.entries()) {
        // Use the whole padded viewport when neither side of the anchor fits.
        // Border-box max-height leaves short lists at natural height.
        menu.style.maxHeight = Math.max(0, h - 2 * pad) + 'px';
        menu.style.maxWidth = Math.max(0, w - 2 * pad) + 'px';
        const {width, height} = menu.getBoundingClientRect();
        let x, y;
        if (!depth) {
          x = anchor.x + width <= w - pad ? anchor.x : anchor.x - width;
          y = anchor.y + height <= h - pad ? anchor.y : anchor.y - height;
        } else {
          // Fixed descendants escape the parent's scroll clip without reparenting.
          // Re-read the visible trigger after every ancestor scroll.
          const row = menu.parentElement;
          const r = row.getBoundingClientRect();
          const p = path[depth - 1].getBoundingClientRect();
          if (r.bottom <= p.top + 1 || r.top >= p.bottom - 1) {
            trim(depth - 1);
            break;
          }
          const preferLeft = depth > 1 && path[depth - 1].parentElement.classList.contains('edge-left');
          const left = (preferLeft && p.left >= width + pad) ||
            (w - p.right < width + pad && p.left > w - p.right);
          row.classList.toggle('edge-left', left);
          x = left ? p.left - width + 1 : p.right - 1;
          y = r.top - 5;
        }
        menu.style.left = clamp(x, width, w) + 'px';
        menu.style.top = clamp(y, height, h) + 'px';
      }
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    }
    function close() {
      const restore = root.contains(document.activeElement);
      controller.abort();
      observer.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      root.remove();
      active = null;
      if (restore) previous?.focus?.({preventScroll:true});
    }

    const rows = menu => Array.from(menu.children).filter(li => !blocked(li) && li.getClientRects().length);
    function focusRow(menu, index) {
      const list = rows(menu);
      const row = list[(index + list.length) % list.length] || menu;
      row.focus({preventScroll:true});
      if (row === menu) return;
      const p = menu.getBoundingClientRect(), r = row.getBoundingClientRect();
      if (r.top < p.top + 5) menu.scrollTop += r.top - p.top - 5;
      else if (r.bottom > p.bottom - 5) menu.scrollTop += r.bottom - p.bottom + 5;
    }
    listen(window, 'keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (!root.contains(e.target)) return;
      clearTimeout(timer);
      if (e.key === 'Tab') { close(); return; }
      const menu = e.target.closest('[data-ctx-v2]');
      const depth = path.indexOf(menu);
      const list = rows(menu), i = list.indexOf(e.target);
      switch (e.key) {
        case 'ArrowDown': case 'ArrowUp': case 'Home': case 'End':
          trim(depth);
          focusRow(menu, e.key === 'Home' ? 0 : e.key === 'End' ? -1 :
            e.key === 'ArrowDown' ? i + 1 : i < 0 ? -1 : i - 1);
          break;
        case 'ArrowLeft': if (depth) trim(depth - 1); break;
        case 'ArrowRight': if (list[i]?.matches('.submenu')) list[i].click(); break;
        case 'Enter': case ' ': list[i]?.click(); break;
        default: return;
      }
      e.preventDefault();
    });
    listen(root, 'pointerleave', () => {
      clearTimeout(timer);
      timer = setTimeout(() => trim(0), 350);
    });
    listen(window, 'click', e => {
      if (!path.includes(e.target)) close();
    });
    listen(window, 'resize', schedule);
    const observer = new ResizeObserver(schedule);
    root.querySelectorAll('[data-ctx-v2]').forEach(menu => observer.observe(menu));
    observer.observe(root);
    layout();
    root.focus({preventScroll:true});
    return root;
  }

  global.SetContextMenu = SetContextMenu;
 // global.setContextMenuPostion = setContextMenuPostion;
})(window);
