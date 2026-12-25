
# JavaScript API

`markdown-pages.js` exposes a global `MarkdownPages` object. Set options from a script after `markdown-pages.js` that runs before the event `DOMContentLoaded` has ended, e.g. directly after it in `<head>`. If `markdown-pages.js` is loaded with `defer`, that script needs `defer` as well.

## Options

| Property | Default | Description |
| :--- | :--- | :--- |
| `showdownOptions` | see [Writing pages](?page=writing-pages#markdown-options) | Options passed to the Showdown converter |
| `sanitizeConfig` | `{ ADD_ATTR: ['target'], FORBID_TAGS: ['style'] }` | Extra [DOMPurify settings](https://github.com/cure53/DOMPurify#can-i-configure-dompurify) – e.g. `ADD_TAGS: ['iframe']` for trusted embeds |
| `extensions` | forms extension | Showdown extensions (objects) used for every conversion |
| `autoLinks` | `true` | Link plain `http(s)` URLs in the text |
| `extendedSyntax` | footnotes, definition lists, highlight, sub- and superscript, automatic links | Showdown extensions for the [extended syntax](?page=writing-pages#markdown-syntax), applied before `extensions`. `[]` switches them off |
| `menuUrl` | `'menu.json'` | Location of the menu file |
| `homeUrl` | `'README.md'` | Markdown file of the home page, relative to `index.html` – e.g. `'profile/README.md'` to show a README from a git submodule. Must be a relative `.md` path without `..`, otherwise `README.md` is used. Links and images in that file are still resolved relative to `index.html` |
| `languages`, `detectLanguage`, `rememberLanguage`, `languageNames` | `[]`, `false`, `false`, `{}` | Translated pages, header, footer and menu, see [Languages](?page=languages). Off unless `languages` is set |
| `tags` | `false` | `#tag` in the text links to a list of all pages with that tag, see [Tags](?page=tags). `{ numeric: true }` also takes purely numeric ones such as `#12` |
| `tagLabels` | `{ list: 'Tags', empty: 'No pages with this tag.' }` | Accessible name of the tag overview and the text of a tag page without pages |
| `enlargeLabels` | `{ table: 'Enlarge table', image: 'Enlarge image', close: 'Close', scroll: 'Scrollable table' }` | Accessible names (and tooltips) of the buttons that show a table or image [enlarged](?page=writing-pages#enlarge-tables-and-images) and of the close button of that view; `scroll` names a table that scrolls sideways |
| `enlargeMinSize` | `{ width: 96, height: 64 }` | Images shown smaller than this (in pixels) get no enlarge button – icons and badges stay as they are |
| `tocDelay` | `50` | Milliseconds a live table of contents (`data-mdp-toc-live`) waits after the last change of `<main>` before it is rebuilt |
| `formsOptions` | `{ idPrefix: 'mdp-form', dataPrefix: 'mdp' }` | Options for [showdown-forms](https://github.com/schreibtischhelden/showdown-forms) |

```javascript
MarkdownPages.showdownOptions.simpleLineBreaks = false;
MarkdownPages.sanitizeConfig.ADD_TAGS = ['iframe'];
```

## Events

| Event | Target | `detail` |
| :--- | :--- | :--- |
| `mdp:rendered` | `document` | `{ region, page }` – `region` is `'main'`, `'header'` or `'footer'`, `page` the file (`'pages/x.md'`); after a region was rendered (menus and table of contents included). With [languages](?page=languages) also `lang` (language of the shown file), `requestedLang` and `fallback`. On a [tag page](?page=tags) `page` is `null` and `tag` the tag |
| `mdp:form-submit` | the form (bubbles) | `{ data: FormData }` – a form without `action` was submitted |
| `markdown-pages-editor:preview` | the editor's preview element (bubbles) | `{ editor }` – the preview of an [editor](?page=editor) was updated |

## Properties and functions

| Name | Description |
| :--- | :--- |
| `ready` | Promise, resolved when all regions are rendered |
| `enlarge(element)` | Shows a copy of a `<table>` or `<img>` element enlarged, centred over the window – what the enlarge buttons do |
| `baseUrl` | URL of the folder that contains `markdown-pages.js` |
| `resolvePage(search[, languages])` | Maps a query string to a Markdown file (`'?page=x'` → `'pages/x.md'`), `null` if not allowed. With languages a `lang` parameter is skipped, with [tags](?page=tags) `?tag=x` gives `null` |
| `isSafePath(path)` | Checks a relative page path |
| `language` | The chosen language, `null` without `languages` |
| `chooseLanguage(options)`, `matchLanguage(preferred, languages)`, `localizedFile(file, lang, languages)`, `localizeHref(href, lang)`, `localizeMenu(menu, lang)`, `languageList(languages)` | [Language](?page=languages) helpers: choose the language, the file name of a translation (`'pages/about.md'` → `'pages/about-de.md'`), keep `lang` in links |
| `selectLanguage()`, `fillLanguages(elements)` | Chooses the language on start (sets `language`); fills `[data-mdp-languages]` elements with the language switch |
| `toHtml(markdown)` | Converts and sanitizes Markdown, returns HTML |
| `requestedTag(search[, languages])` | The [tag](?page=tags) selected by a query string (`'?tag=Foo'` → `'foo'`), otherwise `null` |
| `findTags(text)` | The [tags](?page=tags) in a plain text as `{ index, length, tag }` |
| `loadTags()` | Promise with all [tags](?page=tags) of the pages in `menu.json`: `{ tag, pages: [{ title, href, file, section }] }`, sorted by name |
| `linkTags(root)`, `fillTags(elements)` | Links the [tags](?page=tags) in the text below `root`; fills `[data-mdp-tags]` elements with the overview |
| `loadMenu()` | Promise with the normalised `menu.json`, `null` if missing or invalid |
| `flattenMenu(menu)` | All linked menu items in order (`title`, `href`, `file`, `section`, `search`, `tags`) – `search` and `tags` are `false` for pages [left out of the search or the tags](?page=menu#leave-pages-out-of-the-search) |
| `normalizeMenu(data)`, `parseMenu(text)`, `menuItemsFor(menu, kind, file)` | Menu helpers, see [Menu](?page=menu) |
| `applyMenus(root)` | Replaces menu placeholders below `root` and fills them |
| `buildToc()` | Fills all `[data-mdp-toc]` elements and the page sections of `[data-mdp-menu-toc]` menus from the visible `h2`/`h3` headings in `<main>` – call it after showing or hiding sections, or use live mode |
| `watchToc()` | Starts the live mode observer on `<main>` if a `[data-mdp-toc-live]` element exists (called after each render, runs once); returns whether it is active |
| `tocEntries(headings, root)`, `isHidden(element, root)` | Table of contents helpers: visible headings as nested `{ id, title, children }`, and whether an element or an ancestor below `root` is hidden |
| `isSafeHeadingId(id)` | Whether a heading id is kept by the sanitizer hook |
| `setupForms(showdownForms)`, `formsExtension` | Forms integration |
| `editor(target, options)`, `editorOptions` | [Markdown editor](?page=editor) with a preview rendered like the site – needs `assets/vendor/markdown-pages-editor/markdown-pages-editor.js` |

## Example: open external links in a new tab

```javascript
document.addEventListener('mdp:rendered', function (event) {
	if (event.detail.region !== 'main') {
		return;
	}
	document.querySelectorAll('main a[href^="https://"]').forEach(function (link) {
		link.target = '_blank';
		link.rel = 'noopener noreferrer';
	});
});
```
