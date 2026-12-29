# Tags

Write tags directly into the text of a page: `#recipe`. A click on a tag opens a list of all pages with that tag. There is no build step – the browser collects the tags from the pages in `menu.json`.

Tags are off by default. Switch them on in your own script, before the page is rendered:

```javascript
MarkdownPages.tags = true;
```

## Syntax

| Markdown | Result |
| :--- | :--- |
| `#recipe`, `#Äpfel`, `#v2`, `#2026-review` | Tags: letters, digits, `-` and `_`, at the start of a line or after a space |
| `#C++`, `#Disney+` | Tags: `+` is allowed at the end. In `#foo+bar`, the tag is `#foo` |
| `#Recipe` and `#recipe` | The same tag |
| `#12`, `#12+` | Text. Purely numeric tags often mean something else (issue numbers, ranks), `MarkdownPages.tags = { numeric: true };` allows them |
| `\#recipe` | Text |
| `# Recipe` | A heading, because of the space |

Tags are not recognised in code, in links and URLs, and inside elements with [`data-mdp-raw`](?page=writing-pages#placeholders). Only the page itself is searched for tags, not `header.md` and `footer.md`.

## Tag page and overview

`?tag=recipe` lists the titles of all pages with the tag. The placeholder `{{tags}}` in a Markdown file, or `<nav data-mdp-tags></nav>` in `index.html`, lists all tags with the number of pages.

Only pages in [`menu.json`](?page=menu) are found. Entries with `"search": false` or `"tags": false` are [left out](?page=menu#leave-pages-out-of-the-search), for example a home page with excerpts of other pages; the tags on such a page are still links. The tag page and the overview load all of them, so they take longer on sites with very many pages; other pages are not affected.

With [languages](?page=languages) the tags come from the selected language, or from the original where a translation is missing.

## Things to know

- With tags switched on, `?tag=recipe` no longer opens `tag/recipe.md`.
- `MarkdownPages.showdownOptions.requireSpaceBeforeHeadingText` must stay `true` (the default), otherwise `#recipe` at the start of a line becomes a heading.
- The texts are set with `MarkdownPages.tagLabels = { list: 'Tags', empty: 'No pages with this tag.' };`.
- For styling: `a.mdp-tag`, `nav.mdp-tags`, `.mdp-tag-count` and, on the tag page, `ul.mdp-tag-pages`.
