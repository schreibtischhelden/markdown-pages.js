
# Menu


The navigation is defined once in a `menu.json` file next to `index.html` and inserted into any Markdown file (including `header.md` and `footer.md`) with placeholders.

## menu.json

```json
{
	"main": [
		{ "title": "Home", "href": "." },
		{ "title": "Sample page", "page": "sample-page" },
		{
			"title": "Docs",
			"id": "docs",
			"page": "docs",
			"children": [
				{ "title": "Install", "page": "install" },
				{ "title": "Usage", "href": "?docs=usage" }
			]
		},
		{ "title": "GitHub", "href": "https://github.com/schreibtischhelden/markdown-pages.js" }
	]
}
```

| Field | Required | Description |
| :--- | :--- | :--- |
| `title` | yes | Link text (plain text, HTML is not interpreted) |
| `page` | one of `page` / `href` | Page in the `pages/` folder, `"install"` → `?page=install` |
| `href` | one of `page` / `href` | Any link: relative (`.`, `?docs=usage`) or `http(s):` / `mailto:` – other schemes are ignored |
| `id` | no | Name for `{{menu:sub:<id>}}`, defaults to `page` or the title in lowercase with dashes |
| `children` | no | Submenu items (same fields, max. 5 levels) |
| `search` | no | `false` leaves the page out of the search and the tags, see [below](#leave-pages-out-of-the-search) |
| `tags` | no | `false` leaves the page out of the [tags](?page=tags) only, `true` keeps it there despite `"search": false` |

Items without a valid `page` / `href` and without children are skipped.

## Leave pages out of the search

Pages that repeat the text of others, such as an archive, show up as duplicate results in the search of the documentation theme. `"search": false` leaves a page out; it stays in the menu and in the previous/next navigation:

```json
{ "title": "Archive", "page": "archive", "search": false }
```

The setting applies to that entry only, not to its `children`. On a group without `page`/`href` it applies to all entries below it; a single entry is included again with `"search": true`.

Such a page is also left out of the [tag](?page=tags) pages and the tag overview. `"tags": false` or `"tags": true` sets this on its own:

| Entry | Search | Tags |
| :--- | :--- | :--- |
| `"search": false` | no | no |
| `"tags": false` | yes | no |
| `"search": false, "tags": true` | no | yes |

## Placeholders

Write the placeholder on its own line (it replaces the paragraph) or inline:

| Placeholder | Output |
| :--- | :--- |
| `{{menu:main}}` | Top-level items of the main menu (typically in `header.md`) |
| `{{menu:tree}}` | The whole menu with all levels as nested list – e.g. a grouped documentation navigation |
| `{{menu:sub:<id>}}` | Submenu of the main menu item with that `id`, e.g. `{{menu:sub:docs}}` |
| `{{menu:current}}` | Submenu of the main menu item that contains the current page – shown on the item's own page and all its subpages, hidden elsewhere |

Placeholders inside code (`` `...` `` or code blocks) are not replaced. Instead of a placeholder, an element like `<nav data-mdp-menu="sub:docs"></nav>` can be used – also directly in `index.html`, outside of `header`/`main`/`footer`. This site does that for the sidebar: `<nav data-mdp-menu="tree">`. Groups without `page`/`href` (e.g. *Usage*) are shown as headings.

Related: `{{toc}}` (or `<nav data-mdp-toc>`) inserts a table of contents of the current page, see [Writing pages](?page=writing-pages#table-of-contents).

## Sections of the current page

Add `data-mdp-menu-toc` to a menu element to show the `h2`/`h3` headings of the current page as a submenu of the current item – useful for long pages in a sidebar:

```html
<nav data-mdp-menu="tree" data-mdp-menu-toc></nav>
```

The sections are inserted as `<ul class="mdp-menu-toc">` into the list item of the current page, after its link and before its subpages. Hidden headings are left out. They are refreshed whenever the table of contents is rebuilt (after rendering, on `MarkdownPages.buildToc()` and, with `data-mdp-toc-live` on the same element, whenever `<main>` changes):

```html
<nav data-mdp-menu="tree" data-mdp-menu-toc data-mdp-toc-live></nav>
```

The attributes work on any nested menu (`tree`, `current`, `sub:<id>`), in `index.html` or as HTML in `header.md`; the `{{menu:…}}` placeholders cannot carry them. Without `menu.json` there is no current item, so nothing is added.

## Without menu.json (fallback)

`menu.json` is optional. If it is missing, cannot be loaded or is invalid (no valid JSON or no `"main"` array), the error is caught, the placeholders are removed and the previous, hand-written navigation is used – a note is logged to the browser console.

Mark the hand-written navigation with `data-mdp-menu-fallback`. It is shown only when no menu could be loaded and removed otherwise:

```html
{{menu:main}}

<p role="navigation" data-mdp-menu-fallback>
    <a href=".">Home</a> • 
    <a href="?page=sample-page">sample page</a>
</p>
```

`header.md` of this site works exactly like that.

## Styling

The link of the current page gets `aria-current="page"`, its list item the class `mdp-menu-item-current`, parent items the class `mdp-menu-item-active`. The menus have the classes `mdp-menu` and `mdp-menu-main` / `mdp-menu-tree` / `mdp-menu-sub` / `mdp-menu-current` for styling. The sections of the current page (`data-mdp-menu-toc`) are a `ul.mdp-menu-toc`.

