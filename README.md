# ctx-menu

A dependency-free JavaScript context menu with a Fluent-style light and dark theme. Each level measures its own space, flips near screen edges and scrolls independently.

## Try the demo

Open [example.html](example.html) in a browser. Click or right-click the center button or a corner button. Each opening generates a different number of projects and folders. Scroll to a project, hover over **Move to**, then choose a folder. The event log shows which handler ran.

## Quick start

Copy **ctx-menu.css** and **ctx-menu.js** into your site. Load the script before calling `SetContextMenu`. No build step or jQuery is required.

```html
<link rel="stylesheet" href="ctx-menu.css">
<button id="file">Right-click me</button>
<script src="ctx-menu.js"></script>
<script>
  const file = document.querySelector('#file');

  function fallback(click, trigger, item, menu) {
    console.log('Selected', item.text, 'on', trigger.target, 'in', menu);
  }

  file.addEventListener('contextmenu', event => {
    const items = [
      { text: '<span>↗</span>Open', onClick: () => console.log('Open') },
      { text: 'Copy' },
      { text: 'Paste', css: 'disabled' },
      { text: '', css: 'separator' },
      { text: 'Move to', menu: [
        { text: 'Documents' },
        { text: 'Archive', menu: [{ text: '2026' }, { text: '2025' }] }
      ] }
    ];
    SetContextMenu(event, items, fallback);
  });
</script>
```

## API

`SetContextMenu(event, items, onClick)` opens one menu at a time and returns its root `<ul>`. Pass the original contextmenu event. Holding Ctrl skips the custom menu and returns `undefined`. Leave default prevention to the library if you want the browser menu available with Ctrl.

| Item field | Meaning |
| --- | --- |
| `text` | Label rendered as HTML. Use trusted markup only. A leading span provides an icon slot. |
| `css` | Optional space-separated classes. Use `disabled` for an unavailable action or `separator` for a divider. |
| `menu` | Optional array of child items. A submenu trigger opens its children instead of running a leaf action. |
| `onClick` | Optional leaf handler. Takes precedence over the fallback passed to SetContextMenu. |

Both handlers receive `(clickEvent, originalEvent, item, parentList)`. The item is the original object. The parent list is the immediate containing `<ul>`, including for nested actions. Extra fields on your item are available to the handler.

Build the array each time you open the menu for dynamic content. Resolve asynchronous data before passing the array. Changes to the array after rendering do not refresh an open menu.

## Controls

- Hover over a submenu or select it with Right Arrow. Left Arrow returns to its parent.
- Up and Down move between enabled actions. Home and End jump to the first and last.
- Enter or Space activates the focused row. Escape, Tab or an outside click dismisses the menu.

## Styling

Menus attach to the document body. Set variables on `:root` or `body` so every level inherits them.

```css
:root {
  --ctx-scheme: dark;
  --ctx-surface: #25262b;
  --ctx-text: #f5f6fa;
  --ctx-hover: #383a42;
  --ctx-border: #484b54;
  --ctx-accent: #87baff;
  --ctx-radius: 10px;
  --ctx-shadow: 0 10px 30px #0003;
  --ctx-layer: 1200;
}
```

The default theme follows the system using CSS `light-dark()`. Choose a layer that fits your application's modal and dropdown stack. The default is 999999.

## GitHub Pages

When publishing from the root of the main branch, use the path `/ctx-menu/example.html` on your GitHub Pages domain. Keep the script and stylesheet alongside the HTML file.
