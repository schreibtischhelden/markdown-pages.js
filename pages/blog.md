# Blog

A blog needs three things markdown-pages.js does not do in the browser: a home page with excerpts of the newest posts, an archive, and a menu that knows every post. A small script creates them when the site is published. The posts themselves stay Markdown files that are rendered in the browser.

This page builds such a blog step by step. For a complete one, see [blog.hm1b.de](https://blog.hm1b.de) and its [source](https://github.com/cptsanifair/blog), which adds update dates, unit tests and automatic updates.

## Layout

```text
my-blog/
├── .github/workflows/pages.yml   ← builds and publishes
├── .gitignore                    ← contains _site/
├── lib/markdown-pages/           ← submodule: this repository
├── assets/
│   ├── site.css
│   └── site.js                   ← options
├── posts/
│   └── 2027-01-05-hello-world.md
├── scripts/build.mjs             ← creates _site/
├── index.html
├── home.md                       ← home page, excerpts are inserted here
├── header.md
├── footer.md
└── menu.json
```

Add the library as a submodule and create `index.html` as described in [Use in other projects](?page=use-in-projects). The blog needs three more lines in `index.html`:

```html
<!-- in <head>, after user-styles.css and markdown-pages.js -->
<link rel="stylesheet" href="assets/site.css">
<script defer src="assets/site.js"></script>
<!-- at the end of <body>: the search -->
<script src="lib/markdown-pages/assets/docs.js"></script>
```

## Posts

A post is a file `posts/YYYY-MM-DD-title.md`. Its address is `?posts=YYYY-MM-DD-title`, and the date in the name sorts the posts.

```markdown
# Hello world

The first paragraph is the excerpt on the home page.

<!--more-->

The rest is only shown in the post. It is about #baking.
```

- The first line is the title.
- `<!--more-->` ends the excerpt. Without it, the home page shows the whole post.
- Do not write `<!--more-->` in a code block of a post: the script would cut the excerpt there.
- Do not use headings before `<!--more-->`: on the home page, the titles of the posts are the headings.
- File names may contain letters without accents, digits, `-`, `_` and `.`. Files with other names are not listed, but they are still published. Keep drafts outside `posts/`.

## Home page, header and menu

`home.md` is the home page. The build replaces the line `<!-- posts -->`:

```markdown
# My blog

Notes on baking.

<!-- posts -->
```

`header.md` contains the menu and the search field:

```html
{{menu:main}}

<form class="docs-search" role="search"><input id="docs-search-input" type="search" placeholder="Search" aria-label="Search the blog" autocomplete="off"></form>
```

`menu.json` lists the home page and the archive. The build adds the posts below the archive; `{{menu:main}}` only shows the top level, so they do not appear in the header.

```json
{
	"main": [
		{ "title": "Home", "href": ".", "search": false },
		{ "title": "Archive", "page": "archive", "search": false }
	]
}
```

## Build script

`scripts/build.mjs` needs Node.js and no packages. It copies the site to `_site/` and creates the home page, the archive and the menu:

```javascript
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const OUT = '_site';
const LIB = 'lib/markdown-pages';
const POSTS_ON_HOME = 7;
const POST_FILE = /^(\d{4}-\d{2}-\d{2})-[\w.-]+\.md$/;
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function readPost(name) {
	const markdown = readFileSync(`posts/${name}`, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
	const match = /^# +(.+)\n([^]*)$/.exec(markdown);
	if (!match) {
		throw new Error(`posts/${name} must start with "# Title"`);
	}
	const date = POST_FILE.exec(name)[1];
	const [excerpt, ...rest] = match[2].split('<!--more-->');
	return {
		name,
		title: match[1].trim(),
		url: `?posts=${name.slice(0, -3)}`,
		time: `<time datetime="${date}">${dateFormat.format(new Date(date))}</time>`,
		excerpt: excerpt.trim(),
		text: match[2].trim(),
		hasMore: rest.length > 0,
	};
}

const link = (post, text) => `<a href="${post.url}">${escapeHtml(text)}</a>`;

const posts = readdirSync('posts').filter((name) => POST_FILE.test(name)).sort().reverse().map(readPost);

if (!existsSync(`${LIB}/markdown-pages.js`)) {
	throw new Error(`${LIB} is missing, run: git submodule update --init`);
}

// only what the site needs
rmSync(OUT, { recursive: true, force: true });
for (const path of ['index.html', 'header.md', 'footer.md', '404.md', 'assets', 'pages', 'posts', `${LIB}/markdown-pages.js`, `${LIB}/assets`, `${LIB}/LICENSE`]) {
	if (existsSync(path)) {
		cpSync(path, `${OUT}/${path}`, { recursive: true });
	}
}
mkdirSync(`${OUT}/pages`, { recursive: true });

// posts: the date below the title
for (const post of posts) {
	writeFileSync(`${OUT}/posts/${post.name}`, `# ${post.title}\n\n<p>${post.time}</p>\n\n${post.text}\n`);
}

// home page: excerpts of the newest posts
const excerpts = posts.slice(0, POSTS_ON_HOME).map((post) => [
	`<h2>${link(post, post.title)}</h2>`,
	`<p>${post.time}</p>`,
	post.excerpt,
	post.hasMore ? `<p>${link(post, `Read more: ${post.title}`)}</p>` : '',
].join('\n\n')).join('\n\n');
writeFileSync(`${OUT}/README.md`, readFileSync('home.md', 'utf8').replace('<!-- posts -->', () => excerpts));

// archive: all tags and all posts
const items = posts.map((post) => `<li>${post.time} ${link(post, post.title)}</li>`);
writeFileSync(`${OUT}/pages/archive.md`, `# Archive\n\n{{tags}}\n\n<ul>\n${items.join('\n')}\n</ul>\n`);

// menu: the posts below the archive, for search and tags
const menu = JSON.parse(readFileSync('menu.json', 'utf8'));
menu.main.find((item) => item.page === 'archive').children = posts.map((post) => ({ title: post.title, href: post.url }));
writeFileSync(`${OUT}/menu.json`, JSON.stringify(menu));
```

Build the site and look at it:

```bash
node scripts/build.mjs
python -m http.server 8000 -d _site
```

Then open `http://localhost:8000`.

## Search and tags

`assets/site.js` switches on [tags](?page=tags):

```javascript
MarkdownPages.tags = true;
MarkdownPages.tagLabels.empty = 'No posts with this tag.';
```

`#baking` in a post then links to all posts with that tag, and `{{tags}}` in the archive lists all tags.

Search and tags cover the pages in `menu.json`, which is why the build adds the posts there. The home page repeats the excerpts and the archive the titles, so every post would be found up to three times. `"search": false` [leaves both out](?page=menu#leave-pages-out-of-the-search), for the search and the tags.

The search comes from `docs.js`. Its styles are part of the documentation theme, so a blog with its own look needs a few lines in `assets/site.css`:

```css
.docs-search {
    position: relative;
    display: flex;
    width: 16rem;
    margin: 0 auto;
}

.docs-search-results {
    position: absolute;
    z-index: 10;
    top: calc(100% + 0.4rem);
    left: 50%;
    transform: translateX(-50%);
    width: min(30rem, calc(100vw - 2rem));
    max-height: 70vh;
    overflow-y: auto;
    margin: 0;
    padding: 0.4rem 0;
    border: 1px solid var(--pico-muted-border-color);
    background: var(--pico-background-color);
}

.docs-search-results li {
    margin: 0;
    padding: 0 0.9rem;
    list-style: none;
}

.docs-search-results a[aria-selected="true"] {
    font-weight: 600;
}

.docs-result-title, .docs-result-snippet {
    display: block;
}

.docs-result-section {
    display: none;
}

/* ids, because Pico rounds the children of [role="search"] */
#docs-search-input, #docs-search-results {
    border-radius: 0.4rem;
}
```

## Publish with GitHub Pages

The site has to be built, so *Deploy from a branch* does not work here. Choose **Settings → Pages → Source: GitHub Actions** and add `.github/workflows/pages.yml`:

```yaml
name: Pages

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: pages-${{ github.ref }}
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          submodules: true
      - run: node scripts/build.mjs
      - if: github.event_name != 'pull_request'
        uses: actions/upload-pages-artifact@v5
        with:
          path: _site

  deploy:
    if: github.event_name != 'pull_request'
    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
    steps:
      - uses: actions/deploy-pages@v5
```

Pull requests are only built. A push to `main` publishes the blog.

Set a custom domain in **Settings → Pages**. With this way of publishing, the files `CNAME` and `.nojekyll` are not needed.

Dependabot keeps the library up to date, see [Use in other projects](?page=use-in-projects#4-dependabot).

> **Automatic merges:** a merge made by a workflow with `GITHUB_TOKEN` starts no other workflow, so the site is not published. Start the deployment in the same step, right after the merge: `gh workflow run pages.yml --ref main`. The job needs the permissions `contents: write` and `pull-requests: write` for the merge, and `actions: write` to start the deployment.

## Atom feed

Feed readers do not run JavaScript, so a feed has to be a file created by the build script. The list `posts` there has all it needs for a feed with titles, dates and links. Two things differ from the pages: links must be complete addresses (`https://blog.example.org/?posts=…`), and the text of a post is still Markdown. To include it in the feed, the build has to convert it to HTML first.
