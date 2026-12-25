
# Styles & scripts

markdown-pages.js only renders content – the look comes from the CSS you choose.

## Default styles

`assets/user-styles.css` imports [Pico CSS](https://picocss.com/) 2 from `assets/vendor/pico/` and adds a few adjustments (header, figures, contrast). Pico styles plain HTML, which suits Markdown output; other [classless CSS frameworks](https://dohliam.github.io/dropin-minimal-css/) work too.

Pico 2 uses `--pico-*` variables:

```css
:root {
    --pico-primary: #13b1e5;
    --pico-font-size: 18px;
}
```

## Example scripts

`assets/user-scripts.js` contains:

- **Dark/light mode** – a button with `id="light-toggle"` (e.g. in `header.md`) switches the theme and remembers the choice; the default follows the system setting. Name the button after the pressed state, e.g. `aria-label="Light mode"`; the script sets `aria-pressed`.
- **Syntax highlighting** with highlight.js from `assets/vendor/highlightjs/`, with a light and a dark theme. It is only loaded on pages with a code block.
- **Current page** – marks the link to the current page in a hand-written header navigation.
- A handler for forms without `action` (`mdp:form-submit`), used on the [Forms](?page=forms) page.

Scripts react to the `mdp:rendered` event instead of timeouts:

```javascript
document.addEventListener('mdp:rendered', function (event) {
	if (event.detail.region === 'main') {
		// the page content is in the DOM now
	}
});
```

Inline handlers (`onclick="…"`) do not work – the sanitizer removes them and the Content Security Policy blocks them. Use `addEventListener` in a script file.

## Documentation theme

This site uses the optional documentation theme `assets/docs.css` + `assets/docs.js`, a layout in the style of documentation sites such as [docs.paperless-ngx.com](https://docs.paperless-ngx.com/):

- top bar with logo, search, theme toggle and repository link (`header.md`)
- navigation on the left from `menu.json` (`<nav data-mdp-menu="tree" data-mdp-menu-toc>` in `index.html`), with the sections of the current page below its menu item and the visible section highlighted
- previous/next links and an "Edit this page" link (`<meta name="mdp-edit-base" content="…">` in `index.html`, see below)
- full-text search over all pages in `menu.json` – press `/` to focus it
- mobile navigation below 960px

To reuse it, copy `index.html` and `header.md` and adapt texts and links; `assets/docs.css` and `assets/docs.js` can be used unchanged (see [Use in other projects](?page=use-in-projects#documentation-theme)).

The target of the "Edit this page" link is read from a meta element in the `<head>`; the file name of the page is appended to it:

```html
<meta name="mdp-edit-base" content="https://github.com/example/example-docs/edit/main/">
```

| `content` | "Edit this page" |
| :--- | :--- |
| element missing | no link |
| `""` (empty) | no link |
| `https:` URL, or a URL on the same origin (e.g. relative) | link to `content` + file name |
| anything else (`http:`, `javascript:`, `data:` …) | no link, warning in the console |

## CSS classes

| Selector | Element |
| :--- | :--- |
| `.mdp-menu`, `.mdp-menu-main`, `.mdp-menu-tree`, `.mdp-menu-sub`, `.mdp-menu-current` | Generated menus |
| `.mdp-menu-item-current`, `.mdp-menu-item-active`, `[aria-current="page"]` | Current page and its parents |
| `.mdp-toc` | Generated table of contents |
| `.mdp-menu-toc` | Sections of the current page inside a menu (`data-mdp-menu-toc`) |
| `.mdp-table`, `.mdp-table-scroll` | Wrapper of every rendered table and its sideways scrolling area (`user-styles.css`) |
| `.mdp-image`, `.mdp-image-large`, `.mdp-image-linked` | Every rendered image; large enough for an enlarge button; inside a link |
| `.mdp-image-link` | Link symbol beside the enlarge button of a linked image (decorative) |
| `.mdp-enlarge`, `.mdp-table-expand`, `.mdp-image-expand`, `.mdp-enlarge-visible` | Enlarge buttons of tables and images; an image button while it is shown |
| `.mdp-enlarge-dialog`, `.mdp-enlarge-box`, `.mdp-enlarge-content`, `.mdp-enlarge-close` | The enlarged table or image: a modal `<dialog>` over the whole window, the box in its centre, its content (`.mdp-enlarge-table` / `.mdp-enlarge-image`, with `.mdp-enlarge-caption` for the caption of a figure) and close button |
| `.figure-left`, `.figure-right`, `.img-left`, `.img-right` | Floating figures and images (`user-styles.css`) |
