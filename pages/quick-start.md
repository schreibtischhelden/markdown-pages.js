
# Quick start

markdown-pages.js turns a folder of Markdown files into a website – without a build step. One `index.html`, the JavaScript file and your `.md` files are all you need.

## 1. Get the files

**Fork or download** [schreibtischhelden/markdown-pages.js](https://github.com/schreibtischhelden/markdown-pages.js). The repository is a complete, working site – this documentation.

> **Several sites or automatic updates?** Include the library as a Git submodule and let Dependabot update it – see [Use in other projects](?page=use-in-projects).

| File / folder | Purpose |
| :--- | :--- |
| `index.html` | The only HTML page – loads everything else |
| `markdown-pages.js` | Fetches, converts, sanitizes and renders the Markdown |
| `assets/vendor/` | Showdown, DOMPurify, showdown-forms, markdown-pages-editor, highlight.js, Pico CSS – no CDN needed |
| `README.md` | Content of the home page |
| `header.md`, `footer.md` | Optional header and footer |
| `pages/*.md` | Further pages, linked as `?page=name` |
| `menu.json` | Optional navigation, see [Menu](?page=menu) |
| `assets/user-styles.css`, `assets/user-scripts.js` | Optional example styles and scripts (dark mode, highlighting) |
| `assets/docs.css`, `assets/docs.js` | Optional documentation theme used on this site |

## 2. Minimal index.html

```html
<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; object-src 'none'; base-uri 'self'; form-action 'self'">
	<title>My site</title>
	<link rel="stylesheet" href="assets/user-styles.css">
	<script defer src="markdown-pages.js"></script>
</head>
<body>
	<header></header>
	<main></main>
	<footer></footer>
	<script src="assets/user-scripts.js"></script>
</body>
</html>
```

`markdown-pages.js` loads its libraries from `assets/vendor/` **relative to its own location**, so keep both together.

With `defer`, the browser does not wait for the script while it reads the page. A script of your own that sets [options](?page=api) needs `defer` too and comes after `markdown-pages.js`:

```html
<script defer src="markdown-pages.js"></script>
<script defer src="assets/site.js"></script>
```

Without `defer` on `markdown-pages.js`, everything works as before.

### Faster loading

The browser learns about the three libraries only from `markdown-pages.js`. On slow connections, the page appears sooner if `<head>` names them:

```html
<link rel="preload" as="script" href="assets/vendor/showdown/showdown.min.js">
<link rel="preload" as="script" href="assets/vendor/dompurify/purify.min.js">
<link rel="preload" as="script" href="assets/vendor/showdown-forms/showdown-forms.js">
```

### Alternative: load from a CDN

Every release is tagged (current: `v2.5.2`, see [Releases](https://github.com/schreibtischhelden/markdown-pages.js/releases)), so the files can also be loaded from jsDelivr instead of copying them. The libraries are then loaded from the same CDN folder:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/schreibtischhelden/markdown-pages.js@v2.5.2/assets/user-styles.css">
<script defer src="https://cdn.jsdelivr.net/gh/schreibtischhelden/markdown-pages.js@v2.5.2/markdown-pages.js"></script>
<!-- at the end of <body>: -->
<script src="https://cdn.jsdelivr.net/gh/schreibtischhelden/markdown-pages.js@v2.5.2/assets/user-scripts.js"></script>
```

Always use a fixed version tag, never a branch. With a Content Security Policy, allow the CDN: `script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net`. Your Markdown files, `menu.json` etc. are still loaded from your own site.

## 3. Write content

Put the home page into `README.md` and further pages into `pages/`:

```markdown
# My page

Check out the [sample page](?page=sample-page).
```

## 4. Try it locally

Pages are loaded with `fetch()`, which does not work from `file://`. Start any static web server in the folder:

```bash
python -m http.server 8000
# or
npx serve .
```

Then open `http://localhost:8000`.

> **Tip:** There is no build step – Markdown files can be edited directly where they are hosted, e.g. in the GitHub web editor.
