// Unit tests for the documentation theme script assets/docs.js: the target
// of the "Edit this page" link from <meta name="mdp-edit-base">.
// A minimal fake DOM keeps the tests free of dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../assets/docs.js', import.meta.url), 'utf8');

const PAGE = 'https://docs.example.org/site/index.html?page=intro';

class FakeElement {
	constructor(tag, attributes = {}) {
		this.tagName = tag.toUpperCase();
		this.attributes = new Map(Object.entries(attributes));
		this.childNodes = [];
		this.className = '';
		this.textContent = '';
	}
	setAttribute(name, value) { this.attributes.set(name, String(value)); }
	getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
	get firstChild() { return this.childNodes[0] || null; }
	insertBefore(child, reference) {
		const index = reference ? this.childNodes.indexOf(reference) : this.childNodes.length;
		this.childNodes.splice(index, 0, child);
		return child;
	}
}

// Runs docs.js on a page with the given mdp-edit-base meta element
// (undefined: no element) and renders the main region of `file`.
function render(content, { file = 'pages/intro.md', href = PAGE } = {}) {
	const main = new FakeElement('main');
	const meta = content === undefined ? null : new FakeElement('meta', { name: 'mdp-edit-base', content });
	const listeners = {};
	const warnings = [];
	const document = {
		querySelector(selector) {
			if (selector === 'main') {
				return main;
			}
			if (selector === 'meta[name="mdp-edit-base"]') {
				return meta;
			}
			return null;
		},
		querySelectorAll() { return []; },
		getElementById() { return null; },
		createElement(tag) { return new FakeElement(tag); },
		addEventListener(type, listener) { (listeners[type] = listeners[type] || []).push(listener); },
		body: { classList: { contains() { return false; } } },
	};
	const window = {
		location: { href, origin: new URL(href).origin, search: new URL(href).search },
		MarkdownPages: {
			resolvePage() { return file; },
			loadMenu() { return Promise.resolve(null); },
			flattenMenu() { return []; },
		},
	};
	const console = { warn(...args) { warnings.push(args.join(' ')); } };
	vm.runInNewContext(source, { document, window, console, URL });
	(listeners['mdp:rendered'] || []).forEach((listener) => listener({ detail: { region: 'main' } }));
	const link = main.childNodes.find((node) => node.className === 'docs-edit') || null;
	return { href: link ? link.getAttribute('href') : null, warnings };
}

test('no meta element: no edit link', () => {
	const result = render(undefined);
	assert.equal(result.href, null);
	assert.deepEqual(result.warnings, []);
});

test('empty content: no edit link', () => {
	assert.equal(render('').href, null);
	assert.equal(render('   ').href, null);
	assert.deepEqual(render('').warnings, []);
});

test('https URL: value + file name', () => {
	const result = render('https://github.com/example/example-docs/edit/main/');
	assert.equal(result.href, 'https://github.com/example/example-docs/edit/main/pages/intro.md');
	assert.deepEqual(result.warnings, []);
});

test('relative and same-origin URLs are accepted', () => {
	assert.equal(render('edit/').href, 'edit/pages/intro.md');
	assert.equal(render('/raw/').href, '/raw/pages/intro.md');
	// same origin on a plain http page (e.g. a local server)
	assert.equal(render('http://localhost:8080/src/', { href: 'http://localhost:8080/?page=intro' }).href,
		'http://localhost:8080/src/pages/intro.md');
	assert.equal(render('src/', { href: 'http://localhost:8080/?page=intro' }).href, 'src/pages/intro.md');
});

test('javascript:, http:, data: and invalid values are rejected with a warning', () => {
	for (const value of [
		'javascript:alert(1)//',
		' JavaScript:alert(1)//',
		'http://github.com/example/example-docs/edit/main/',
		'data:text/html,<script>alert(1)</script>',
		'https://[invalid',
	]) {
		const result = render(value);
		assert.equal(result.href, null, value);
		assert.equal(result.warnings.length, 1, value);
		assert.match(result.warnings[0], /mdp-edit-base/);
	}
});

test('no edit link on the 404 page', () => {
	assert.equal(render('https://example.org/edit/', { file: '404.md' }).href, null);
});

// ---------------------------------------------------------------- search

const DECODED = { '&nbsp;': '\u00a0', '&quot;': '"', '&#39;': "'", '&#x27;': "'", '&uuml;': 'ü', '&lt;': '<', '&gt;': '>', '&amp;': '&' };

class FakeNode {
	constructor(tag) {
		this.tag = tag;
		this.childNodes = [];
		this.attributes = {};
		this.dataset = {};
		this.listeners = {};
		this.style = {};
		this.ownText = '';
	}
	setAttribute(name, value) { this.attributes[name] = String(value); }
	getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
	removeAttribute(name) { delete this.attributes[name]; }
	addEventListener(type, listener) { this.listeners[type] = listener; }
	appendChild(child) { this.childNodes.push(child); return child; }
	get textContent() { return this.ownText + this.childNodes.map((child) => child.textContent).join(''); }
	set textContent(text) { this.ownText = String(text); this.childNodes = []; }
	// <textarea>: decodes a single entity, anything else must not be passed in
	set innerHTML(html) {
		assert.equal(this.tag, 'textarea');
		assert.match(html, /^&#?\w+;$/);
		this.value = html in DECODED ? DECODED[html] : html;
	}
}

// Types query into the search and returns the snippets of the results
async function searchFor(query, markdown, page = {}, inspect = () => {}) {
	const input = new FakeNode('input');
	const body = new FakeNode('body');
	input.parentNode = new FakeNode('form');
	const listeners = {};
	const document = {
		body,
		getElementById() { return input; },
		createElement(tag) { return new FakeNode(tag); },
		createTextNode(text) { const node = new FakeNode('#text'); node.textContent = text; return node; },
		addEventListener(type, listener) { listeners[type] = listener; },
	};
	const window = {
		location: { search: '' },
		MarkdownPages: {
			loadMenu() { return Promise.resolve({}); },
			flattenMenu() { return [{ title: 'Page', section: null, href: '?page=a', file: 'pages/a.md', ...page }]; },
		},
	};
	const fetch = () => Promise.resolve({ ok: true, text: () => Promise.resolve(markdown) });
	vm.runInNewContext(source, { document, window, fetch, console, URL });
	listeners['mdp:rendered']({ detail: { region: 'header' } });
	input.value = query;
	input.listeners.input();
	await new Promise((resolve) => setTimeout(resolve, 0));
	inspect({ input, status: body.childNodes[0] });
	const snippets = [];
	(function collect(node) {
		if (node.className === 'docs-result-snippet') {
			snippets.push(node.textContent);
		}
		node.childNodes.forEach(collect);
	})(input.parentNode);
	return snippets;
}

test('search: entities are decoded and can be found', async () => {
	const markdown = '# Synology&#39;s &quot;Gr&uuml;n&quot;&nbsp;text\n\n*Tom* &#x27;n&#x27; Co';
	assert.deepEqual(await searchFor("synology's", markdown), ['Synology\'s "Grün" text Tom \'n\' Co…']);
	assert.equal((await searchFor('grün', markdown)).length, 1);
	assert.equal((await searchFor('nbsp', markdown)).length, 0);
});

test('search: entities in code stay as written', async () => {
	assert.deepEqual(await searchFor('indents', '`&nbsp;` indents'), ['&nbsp; indents…']);
	assert.deepEqual(await searchFor('after', '```html\na &#39; b\n```\nafter &#39;'), ["html a &#39; b after '…"]);
});

test('search: decoded characters are text, neither Markdown nor HTML', async () => {
	assert.deepEqual(await searchFor('tag', 'tag &lt;b&gt; &amp;lt;'), ['tag <b> &lt;…']);
});

test('search: Markdown characters are removed, unknown entities stay', async () => {
	assert.deepEqual(await searchFor('one', '## one #two **three** &#x; &foo;'), ['one two three & x; &foo;…']);
});

test('search: pages with search false are left out', async () => {
	assert.equal((await searchFor('text', 'some text', { search: true })).length, 1);
	assert.equal((await searchFor('text', 'some text', { search: false })).length, 0);
});

test('search: the number of results is announced and the first one is active', async () => {
	await searchFor('salt', 'Salt and pepper', {}, ({ input, status }) => {
		assert.equal(status.getAttribute('role'), 'status');
		assert.equal(status.textContent, '1 result');
		assert.equal(input.getAttribute('role'), 'combobox');
		assert.equal(input.getAttribute('aria-expanded'), 'true');
		assert.equal(input.getAttribute('aria-activedescendant'), 'docs-search-results-0');
	});
	await searchFor('sugar', 'Salt and pepper', {}, ({ input, status }) => {
		assert.equal(status.textContent, 'No results for "sugar"');
		assert.equal(input.getAttribute('aria-activedescendant'), null);
	});
});
