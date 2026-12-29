// Unit tests for tags (MarkdownPages.tags) in markdown-pages.js. A minimal
// fake DOM keeps the tests free of dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const source = read('../markdown-pages.js');

// plain copy so deepEqual does not compare objects across vm realms
const plain = (value) => JSON.parse(JSON.stringify(value));

class Node {
	constructor(tag, attributes = {}, ...children) {
		this.tagName = tag.toUpperCase();
		this.nodeType = 1;
		this.attributes = attributes;
		this.childNodes = [];
		this.parentNode = null;
		children.forEach((child) => this.appendChild(child));
	}
	appendChild(child) {
		const node = typeof child === 'string' ? text(child) : child;
		node.parentNode = this;
		this.childNodes.push(node);
		return node;
	}
	setAttribute(name, value) { this.attributes[name] = String(value); }
	hasAttribute(name) { return name in this.attributes; }
	closest(selector) {
		const names = selector.split(',').map((part) => part.trim());
		for (let node = this; node; node = node.parentNode) {
			if (names.some((name) => (name.startsWith('[') ? node.hasAttribute(name.slice(1, -1)) : node.tagName === name.toUpperCase()))) {
				return node;
			}
		}
		return null;
	}
	get previousSibling() {
		return this.parentNode ? this.parentNode.childNodes[this.parentNode.childNodes.indexOf(this) - 1] || null : null;
	}
	replaceChild(fragment, old) {
		this.childNodes.splice(this.childNodes.indexOf(old), 1, ...fragment.childNodes);
		fragment.childNodes.forEach((child) => { child.parentNode = this; });
	}
	get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((child) => child.textContent).join(''); }
	set textContent(value) { this.childNodes = []; if (value) { this.appendChild(value); } }
}

function text(value) {
	return Object.assign(new Node('#text'), { nodeType: 3, nodeValue: value });
}

const all = (root, tag) => root.childNodes.flatMap((child) => (child.tagName === tag ? [child] : []).concat(all(child, tag)));

function load(tags = true, extra = {}) {
	const document = {
		createElement: (tag) => new Node(tag),
		createTextNode: text,
		createDocumentFragment: () => new Node('#fragment'),
		createTreeWalker: (root, show, filter) => {
			const nodes = all(root, '#TEXT').filter((node) => filter.acceptNode(node) === 1);
			return { nextNode() { this.currentNode = nodes.shift(); return !!this.currentNode; } };
		},
	};
	const sandbox = {
		URLSearchParams, URL, console, document,
		NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
		...extra,
	};
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	sandbox.MarkdownPages.tags = tags;
	return sandbox.MarkdownPages;
}

const names = (MarkdownPages, value) => plain(MarkdownPages.findTags(value)).map((found) => found.tag);

test('tags are off by default', () => {
	// Arrange
	const sandbox = { URLSearchParams, URL };
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);

	// Assert
	assert.equal(sandbox.MarkdownPages.tags, false);
	assert.equal(sandbox.MarkdownPages.requestedTag('?tag=foo'), null);
	assert.equal(sandbox.MarkdownPages.resolvePage('?tag=foo'), 'tag/foo.md');
});

test('findTags finds tags at the start or after whitespace', async (t) => {
	const cases = [
		['#foo and #Bar', ['foo', 'bar']],
		['line\n#next', ['next']],
		['#Äpfel #äpfel #A\u0308pfel', ['äpfel', 'äpfel', 'äpfel']],
		['#2026-review #v2 #foo_bar', ['2026-review', 'v2', 'foo_bar']],
		['#foo, #bar. #end-', ['foo', 'bar', 'end']],
		['C# a#b (#c) ##d # e', []],
		['issue #12', []],
		['#' + 'x'.repeat(101), []],
	];
	for (const [value, expected] of cases) {
		await t.test(value.slice(0, 40), () => {
			assert.deepEqual(names(load(), value), expected);
		});
	}
});

test('findTags gives the position of the "#"', () => {
	assert.deepEqual(plain(load().findTags('see #Foo.')), [{ index: 4, length: 4, tag: 'foo' }]);
});

test('purely numeric tags only with { numeric: true }', () => {
	assert.deepEqual(names(load({ numeric: true }), '#12 #foo'), ['12', 'foo']);
	assert.equal(load({ numeric: true }).requestedTag('?tag=12'), '12');
	assert.equal(load().requestedTag('?tag=12'), null);
});

test('findTags is fast on long input', () => {
	const start = Date.now();
	load().findTags('#a' + '-'.repeat(200000) + ' ' + '#'.repeat(200000) + ' #-'.repeat(50000));
	assert.ok(Date.now() - start < 1000);
});

test('requestedTag reads the tag from the URL, resolvePage gives no file', async (t) => {
	const cases = [
		['?tag=Foo', 'foo'],
		['?tag=%C3%84pfel', 'äpfel'],
		['?lang=de&tag=foo', 'foo'],
		['?tag=foo&lang=de', 'foo'],
		['?tag=<img src=x>', null],
		['?tag=../../x', null],
	];
	for (const [search, expected] of cases) {
		await t.test(search, () => {
			const MarkdownPages = load();
			assert.equal(MarkdownPages.requestedTag(search, ['en', 'de']), expected);
			assert.equal(MarkdownPages.resolvePage(search, ['en', 'de']), null);
		});
	}
	assert.equal(load().requestedTag('?page=x&tag=foo'), null);
	assert.equal(load().resolvePage('?page=x&tag=foo'), 'pages/x.md');
	assert.equal(load().resolvePage('?tag'), 'tag.md');
});

test('groupTags sorts by name and lists every page once', () => {
	const a = { title: 'A' };
	const b = { title: 'B' };
	assert.deepEqual(plain(load().groupTags([{ page: b, tags: ['x', 'ä', 'x'] }, { page: a, tags: ['x', 'z'] }])), [
		{ tag: 'ä', pages: [b] },
		{ tag: 'x', pages: [b, a] },
		{ tag: 'z', pages: [a] },
	]);
});

test('linkTags links tags in text, not in code, links and data-mdp-raw', () => {
	// Arrange
	const main = new Node('main', {},
		new Node('p', {}, 'a #Foo and #Äpfel, b'),
		new Node('p', {}, new Node('code', {}, '#no'), ' ', new Node('a', {}, '#no'), ' ', new Node('b', {}, '#yes')),
		new Node('div', { 'data-mdp-raw': '' }, new Node('p', {}, '#no')),
		new Node('p', {}, 'word', new Node('b', {}, '#no'), new Node('br'), '#line'),
		new Node('p', {}, new Node('span', { 'data-mdp-raw': '' }, '#'), 'no'));
	const before = main.textContent;

	// Act
	load().linkTags(main);

	// Assert
	const links = all(main, 'A').filter((a) => a.className === 'mdp-tag');
	assert.deepEqual(links.map((a) => [a.textContent, a.attributes.href]), [
		['#Foo', '?tag=foo'],
		['#Äpfel', '?tag=%C3%A4pfel'],
		['#yes', '?tag=yes'],
		['#line', '?tag=line'],
	]);
	assert.equal(main.textContent, before);
});

test('linkTags changes nothing with tags switched off', () => {
	const main = new Node('main', {}, new Node('p', {}, '#foo'));
	load(false).linkTags(main);
	assert.equal(all(main, 'A').length, 0);
});

test('toHtml keeps "\\#tag" apart from tags, only with tags switched on', () => {
	// Arrange
	const module = { exports: {} };
	vm.runInThisContext(`(function (module, exports) {${read('../assets/vendor/showdown/showdown.min.js')}\n})`).call({}, module, module.exports);
	const DOMPurify = { addHook() {}, sanitize: (html) => html };
	const convert = (tags, markdown) => load(tags, { showdown: module.exports, DOMPurify }).toHtml(markdown);

	// Assert
	assert.equal(convert(true, 'a \\#foo #bar'), '<p>a <span data-mdp-raw>#</span>foo #bar</p>');
	assert.equal(convert(false, 'a \\#foo #bar'), '<p>a #foo #bar</p>');
	assert.equal(convert(true, '`\\#foo`'), '<p><code>\\#foo</code></p>');
	assert.equal(convert(true, '```\n\\#foo\n```'), '<pre><code>\\#foo\n</code></pre>');
	assert.equal(convert(true, '    \\#foo'), '<pre><code>\\#foo\n</code></pre>');
	assert.equal(convert(true, 'a \\\\#foo'), '<p>a \\#foo</p>');
	assert.equal(convert(true, '#foo'), '<p>#foo</p>');
	// the id of a heading and URLs stay the same
	assert.match(convert(true, '## C \\#foo'), /^<h2 id="cfoo|^<h2 id="c-foo/);
	assert.equal(convert(true, '## C \\#foo').match(/id="[^"]*"/)[0], convert(false, '## C \\#foo').match(/id="[^"]*"/)[0]);
	assert.doesNotMatch(convert(true, '[x](a\\#b "t \\#c") \\#d'), /\u0003/);
});

test('loadTags leaves out pages with "tags" or "search" false and does not load them', async () => {
	// Arrange
	const requested = [];
	const files = {
		'menu.json': JSON.stringify({ main: [
			{ title: 'Home', href: '.', search: false },
			{ title: 'Post', page: 'post' },
			{ title: 'Hidden', page: 'hidden', tags: false },
			{ title: 'Again', page: 'hidden' },
		] }),
		'pages/post.md': '#foo',
		'pages/hidden.md': '#foo #bar',
	};
	const MarkdownPages = load(true, {
		location: { href: 'https://example.org/', search: '' },
		fetch: (url) => {
			const path = url.replace('https://example.org/', '');
			requested.push(path);
			return Promise.resolve({ ok: path in files, text: () => Promise.resolve(files[path]) });
		},
		showdown: { Converter: function () { this.setOption = () => {}; this.makeHtml = (markdown) => markdown; } },
		DOMPurify: { addHook() {}, sanitize: (html) => html },
		DOMParser: function () { this.parseFromString = (html) => ({ body: new Node('body', {}, html) }); },
	});

	// Act
	const tags = plain(await MarkdownPages.loadTags());

	// Assert
	assert.deepEqual(tags.map((entry) => [entry.tag, entry.pages.map((page) => page.title)]), [['bar', ['Again']], ['foo', ['Post', 'Again']]]);
	assert.deepEqual(requested, ['menu.json', 'pages/post.md', 'pages/hidden.md']);
});

test('"+" belongs to a tag at its end only', async (t) => {
	const cases = [
		['#C++ and #Disney+.', ['c++', 'disney+']],
		['#DS918+ #ds918', ['ds918+', 'ds918']],
		['#foo+bar #foo++bar #foo+-x #foo+_x', ['foo', 'foo', 'foo', 'foo']],
		['#+ #++foo #12+', []],
	];
	for (const [value, expected] of cases) {
		await t.test(value, () => assert.deepEqual(names(load(), value), expected));
	}
	assert.deepEqual(names(load({ numeric: true }), '#12+'), ['12+']);
	assert.deepEqual(plain(load().findTags('a #C++, b')), [{ index: 2, length: 4, tag: 'c++' }]);
});

test('requestedTag takes "+" encoded and typed by hand', () => {
	for (const search of ['?tag=c%2B%2B', '?tag=c++', '?tag=C++&lang=de']) {
		assert.equal(load().requestedTag(search, ['en', 'de']), 'c++', search);
	}
	assert.equal(load().requestedTag('?tag=foo bar'), null);
});

test('findTags is fast on many "+"', () => {
	const start = Date.now();
	load().findTags('#a' + '+'.repeat(200000) + 'b ' + '#a+b'.repeat(50000) + ' #a+'.repeat(50000));
	assert.ok(Date.now() - start < 1000);
});
