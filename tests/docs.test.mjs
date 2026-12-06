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
