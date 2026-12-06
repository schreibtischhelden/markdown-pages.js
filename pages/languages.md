# Languages

A site can offer its pages, header, footer, menu and 404 page in more than one language. Translations are ordinary files next to the originals; no script of your own is needed.

Language support is **off** unless `MarkdownPages.languages` is set. Without it, nothing on this page applies and `?lang=…` is an ordinary query parameter.

## Setup

List the languages after `markdown-pages.js` has loaded, before the page is rendered (e.g. in a script directly after it in `<head>`, or in `assets/user-scripts.js` at the end of `<body>`):

```javascript
MarkdownPages.languages = ['en-GB', 'de']; // first entry = default language
```

The first entry is the **default language**: the files without a suffix are written in it, and they are the fallback for every other language.

## File names

A translation has the language tag before the extension, spelled exactly as in `languages` (file names are case-sensitive on most hosts):

| Default language | German (`de`) |
| :--- | :--- |
| `README.md` (or [`homeUrl`](?page=api#options), e.g. `home.md`) | `README-de.md` (`home-de.md`) |
| `pages/about.md` | `pages/about-de.md` |
| `header.md`, `footer.md`, `404.md` | `header-de.md`, `footer-de.md`, `404-de.md` |
| `menu.json` | `menu-de.json` |

Every translation is optional. If `pages/about-de.md` does not exist, `pages/about.md` is shown; if `header-de.md` is missing, `header.md` is used; if there is no `menu-de.json`, `menu.json` is used (its links still keep the language). A missing translation costs one extra request.

## How the language is chosen

1. **The URL**: `?page=about&lang=de`, or `?lang=de` for the home page. Every language version has its own link that can be shared and bookmarked.
2. **A stored choice** – only with `MarkdownPages.rememberLanguage = true`: the last language opened with `?lang=…` is kept in `localStorage` and used when a later visit's URL names no language.
3. **The browser** – only with `MarkdownPages.detectLanguage = true`: the first entry of `navigator.languages` that is configured. A regional tag also matches its primary language: `de-AT` and `de-CH` choose `de`, `en-US` chooses `en-GB`.
4. Otherwise the **default language**.

Steps 2 and 3 are off by default: search engines and link previews only see the default language, and a page that changes its language by itself can be surprising. Neither ever redirects; the URL stays as it was opened.

Only tags listed in `languages` are used. Any other `lang` value (an unknown language, a path) is ignored, so the parameter can never be used to request other files.

Links that markdown-pages.js generates – menus from `menu.json` and the language switch – keep `&lang=…`, so navigation stays in the chosen language. Write links in your Markdown files to the page in the same language, e.g. `[Über uns](?page=about&lang=de)` in a German page. While the default language is shown and was not chosen explicitly, generated links stay without `lang`.

## Language switch

`{{languages}}` in any Markdown file (typically `header.md`), or an element in `index.html`, becomes a list of links to the current page in every configured language:

```html
<nav data-mdp-languages></nav>
```

```html
<nav data-mdp-languages class="mdp-languages" aria-label="Language">
	<ul>
		<li class="mdp-languages-current"><a href="?page=about&amp;lang=en-GB" hreflang="en-GB" lang="en-GB" aria-current="true">British English</a></li>
		<li><a href="?page=about&amp;lang=de" hreflang="de" lang="de">Deutsch</a></li>
	</ul>
</nav>
```

The labels are the names of the languages in their own language (from the browser's `Intl.DisplayNames`). Set your own with `MarkdownPages.languageNames = { 'en-GB': 'English', de: 'Deutsch' }`. Without `languages`, the element stays empty and hidden, and `{{languages}}` is left as text.

## Language of the shown content

- `<html lang>` is set to the language of the file actually shown in `<main>` – the default language when the page fell back – so screen readers, hyphenation and the browser's translation offer use the right language.
- `<main>`, `<header>` and `<footer>` get a `lang` attribute each, since a header can fall back while the page is translated (or the other way round).
- When the page fell back, `<main>` gets `data-mdp-lang-fallback` with the requested language. There is no built-in notice, so you can add one in your own words, for example:

```css
main[data-mdp-lang-fallback="de"]::before {
	content: "Diese Seite gibt es noch nicht auf Deutsch.";
	display: block;
	font-style: italic;
}
```

- The `mdp:rendered` event has `lang` (shown language), `requestedLang` and `fallback` in its `detail`.
- `MarkdownPages.language` is the chosen language (`null` without `languages`).

## Options

| Property | Default | Description |
| :--- | :--- | :--- |
| `languages` | `[]` | Language tags; the first is the default language. Empty switches language support off |
| `detectLanguage` | `false` | Use `navigator.languages` when the URL names no language |
| `rememberLanguage` | `false` | Store the language of a `?lang=…` URL in `localStorage` and use it when the URL names none |
| `languageNames` | `{}` | Labels of the language switch by tag |
