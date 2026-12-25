// Unit tests for the start of markdown-pages.js: when the options are read
// and the files are requested, with and without <script defer>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../markdown-pages.js', import.meta.url), 'utf8');
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

function load({ readyState, defer = false, menu = false }) {
	const listeners = {};
	const requests = [];
	const scripts = [];
	const errors = [];
	const document = {
		readyState,
		currentScript: { src: 'https://example.org/lib/markdown-pages.js', defer },
		head: { appendChild(script) { scripts.push(script); } },
		createElement: () => ({}),
		createDocumentFragment: () => ({ querySelectorAll: () => [] }),
		querySelector: (selector) => (menu && selector === '[data-mdp-menu]' ? {} : null),
		querySelectorAll: () => [],
		addEventListener(type, listener) { (listeners[type] ||= []).push(listener); },
	};
	const window = { location: { href: 'https://example.org/', search: '', hash: '' } };
	const fetch = (href) => {
		requests.push(href.replace('https://example.org/', ''));
		return Promise.resolve({ ok: false });
	};
	vm.runInNewContext(source, { window, document, fetch, URL, URLSearchParams, setTimeout, console: { error: (...args) => errors.push(args.join(' ')), info() {} } });
	return {
		MarkdownPages: window.MarkdownPages,
		requests,
		scripts,
		errors,
		on: (type, listener) => document.addEventListener(type, listener),
		fire(type, state) {
			document.readyState = state;
			(listeners[type] || []).forEach((listener) => listener());
		},
	};
}

for (const [name, options] of [['in <head>', { readyState: 'loading' }], ['with defer', { readyState: 'interactive', defer: true }]]) {
	test(`script ${name}: options are read after DOMContentLoaded, files requested before the libraries are loaded`, async () => {
		const page = load({ ...options, menu: true });
		assert.equal(page.scripts.length, 3);
		await tick();
		assert.deepEqual(page.requests, []);

		page.MarkdownPages.homeUrl = 'home.md';
		page.on('DOMContentLoaded', () => { page.MarkdownPages.menuUrl = 'nav.json'; });
		page.fire('DOMContentLoaded', 'interactive');
		await tick();
		assert.deepEqual([...new Set(page.requests)].sort(), ['404.md', 'footer.md', 'header.md', 'home.md', 'nav.json']);

		page.fire('readystatechange', 'complete');
		await tick();
		assert.equal(page.requests.length, 5, 'nothing is requested twice');
	});
}

test('script added after the page was parsed starts at once', async () => {
	const page = load({ readyState: 'interactive' });
	await tick();
	assert.ok(page.requests.includes('README.md'));
});

test('script added with defer after DOMContentLoaded starts when the page is complete', async () => {
	const page = load({ readyState: 'interactive', defer: true });
	page.fire('readystatechange', 'complete');
	await tick();
	assert.ok(page.requests.includes('README.md'));
});

test('a library that cannot be loaded is reported once', async () => {
	const page = load({ readyState: 'loading' });
	page.scripts[1].onerror();
	await tick();
	assert.deepEqual(page.errors, []);
	page.fire('DOMContentLoaded', 'interactive');
	await page.MarkdownPages.ready;
	assert.equal(page.errors.length, 1);
	assert.match(page.errors[0], /purify\.min\.js/);
});
