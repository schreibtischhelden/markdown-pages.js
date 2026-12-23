// Unit tests for the menu.json handling of markdown-pages.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../markdown-pages.js', import.meta.url), 'utf8');
const sandbox = { URLSearchParams, URL };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const { normalizeMenu, parseMenu, menuItemsFor } = sandbox.MarkdownPages;

// plain copy so deepEqual does not compare objects across vm realms
const plain = (value) => JSON.parse(JSON.stringify(value));

const menu = normalizeMenu({
	main: [
		{ title: 'Home', href: '.' },
		{ title: 'Docs', id: 'docs', page: 'docs', children: [
			{ title: 'Install', page: 'install' },
			{ title: 'Usage', href: '?docs=usage' },
		] },
		{ title: 'Blog', page: 'blog', children: [{ title: 'First post', page: 'first-post' }] },
	],
});

test('normalizeMenu builds links and ids', () => {
	// Act
	const docs = menu.main[1];

	// Assert
	assert.equal(menu.main[0].file, 'README.md');
	assert.equal(docs.href, '?page=docs');
	assert.equal(docs.file, 'pages/docs.md');
	assert.equal(docs.children[1].file, 'docs/usage.md');
	assert.equal(menu.main[2].id, 'blog');
});

test('menuItemsFor returns the top level for "main"', () => {
	assert.deepEqual(plain(menuItemsFor(menu, 'main', 'README.md')).map((i) => i.title), ['Home', 'Docs', 'Blog']);
});

test('menuItemsFor returns the children of an item for "sub:<id>"', () => {
	assert.deepEqual(plain(menuItemsFor(menu, 'sub:docs', 'README.md')).map((i) => i.title), ['Install', 'Usage']);
	assert.deepEqual(plain(menuItemsFor(menu, 'sub:unknown', 'README.md')), []);
});

test('menuItemsFor "current" follows the current page and its subpages', () => {
	assert.deepEqual(plain(menuItemsFor(menu, 'current', 'pages/docs.md')).map((i) => i.title), ['Install', 'Usage']);
	assert.deepEqual(plain(menuItemsFor(menu, 'current', 'pages/install.md')).map((i) => i.title), ['Install', 'Usage']);
	assert.deepEqual(plain(menuItemsFor(menu, 'current', 'pages/first-post.md')).map((i) => i.title), ['First post']);
	assert.deepEqual(plain(menuItemsFor(menu, 'current', 'README.md')), []);
});

test('normalizeMenu drops unsafe or invalid entries', () => {
	// Arrange
	const input = { main: [
		{ title: 'js', href: 'javascript:alert(1)' },
		{ title: 'js2', href: ' JaVaScRiPt:alert(1)' },
		{ title: 'tab', href: 'java\tscript:alert(1)' },
		{ title: 'data', href: 'data:text/html,<script>alert(1)</script>' },
		{ title: 'proto-relative', href: '//evil.example/x' },
		{ title: 'traversal', page: '../secret' },
		{ title: '' , page: 'empty-title' },
		{ page: 'no-title' },
		'not an object',
		null,
		{ title: 'ok', href: 'https://example.com' },
		{ title: 'mail', href: 'mailto:info@example.com' },
	] };

	// Act
	const result = plain(normalizeMenu(input).main).map((i) => i.title);

	// Assert
	assert.deepEqual(result, ['ok', 'mail']);
});

test('normalizeMenu keeps titles as plain text', () => {
	// titles are inserted with textContent - they must not be altered here
	const result = normalizeMenu({ main: [{ title: '<img src=x onerror=alert(1)>', page: 'a' }] });
	assert.equal(result.main[0].title, '<img src=x onerror=alert(1)>');
});

test('normalizeMenu tolerates missing or malformed data', () => {
	assert.deepEqual(plain(normalizeMenu(null)), { main: [] });
	assert.deepEqual(plain(normalizeMenu({ main: 'x' })), { main: [] });
});

test('parseMenu accepts a valid menu.json', () => {
	// Act
	const result = plain(parseMenu('{"main":[{"title":"Home","href":"."}]}'));

	// Assert
	assert.equal(result.main[0].title, 'Home');
});

test('parseMenu throws on invalid menu.json so the fallback navigation is used', () => {
	const invalid = ['', '{ "main": [ broken', 'null', '[]', '{"main": "x"}', '{"menu": []}'];
	invalid.forEach((text) => assert.throws(() => parseMenu(text), undefined, text));
});

test('ids are derived from titles without leading or trailing dashes', () => {
	const result = normalizeMenu({ main: [{ title: '--- Über uns! ---', href: '.' }, { title: '-'.repeat(50000) + 'x', href: '.' }] });
	assert.equal(result.main[0].id, 'ber-uns');
	assert.equal(result.main[1].id, 'x');
});

test('menuItemsFor "tree" returns the whole menu including children', () => {
	// Act
	const tree = plain(menuItemsFor(menu, 'tree', 'README.md'));

	// Assert
	assert.deepEqual(tree.map((i) => i.title), ['Home', 'Docs', 'Blog']);
	assert.deepEqual(tree[1].children.map((i) => i.title), ['Install', 'Usage']);
});

test('flattenMenu lists linked items in menu order with their section', () => {
	// Arrange
	const docs = normalizeMenu({ main: [
		{ title: 'Home', href: '.' },
		{ title: 'Usage', children: [
			{ title: 'Menu', page: 'menu' },
			{ title: 'Forms', page: 'forms', children: [{ title: 'Fields', page: 'fields' }] },
		] },
		{ title: 'GitHub', href: 'https://example.com' },
	] });

	// Act
	const flat = plain(sandbox.MarkdownPages.flattenMenu(docs));

	// Assert
	assert.deepEqual(flat.map((i) => i.title), ['Home', 'Menu', 'Forms', 'Fields', 'GitHub']);
	assert.deepEqual(flat.map((i) => i.section), [null, 'Usage', 'Usage', 'Usage', null]);
	assert.equal(flat[1].file, 'pages/menu.md');
	assert.deepEqual(plain(sandbox.MarkdownPages.flattenMenu(null)), []);
});

test('"search": false applies to the entry, on a group without link to its children', () => {
	// Arrange
	const input = normalizeMenu({ main: [
		{ title: 'Home', href: '.' },
		{ title: 'Blog', page: 'blog', search: false, children: [{ title: 'Post', page: 'post' }] },
		{ title: 'Archive', search: false, children: [
			{ title: '2024', page: '2024' },
			{ title: '2025', page: '2025', search: true },
			{ title: 'Older', children: [{ title: '2001', page: '2001' }] },
		] },
		{ title: 'Odd', page: 'odd', search: 'false' },
	] });
	const searchable = (menuData) => plain(sandbox.MarkdownPages.flattenMenu(menuData))
		.filter((i) => i.search).map((i) => i.title);

	// Assert
	assert.deepEqual(searchable(input), ['Home', 'Post', '2025', 'Odd']);
	assert.deepEqual(searchable(sandbox.MarkdownPages.localizeMenu(input, 'de')), ['Home', 'Post', '2025', 'Odd']);
	// the pages stay in the list for previous/next
	assert.equal(sandbox.MarkdownPages.flattenMenu(input).length, 7);
});

test('"tags" follows "search" unless it is set itself', () => {
	// Arrange
	const input = normalizeMenu({ main: [
		{ title: 'Plain', page: 'plain' },
		{ title: 'Search off', page: 'a', search: false, children: [{ title: 'Child', page: 'child' }] },
		{ title: 'Tags off', page: 'b', tags: false },
		{ title: 'Only tags', page: 'c', search: false, tags: true },
		{ title: 'Group', tags: false, children: [
			{ title: 'In group', page: 'd' },
			{ title: 'Back in', page: 'e', tags: true },
		] },
		{ title: 'Odd', page: 'odd', tags: 0 },
	] });
	const flags = (menuData) => plain(sandbox.MarkdownPages.flattenMenu(menuData)).map((i) => [i.title, i.search, i.tags]);
	const expected = [
		['Plain', true, true],
		['Search off', false, false],
		['Child', true, true],
		['Tags off', true, false],
		['Only tags', false, true],
		['In group', true, false],
		['Back in', true, true],
		['Odd', true, true],
	];

	// Assert
	assert.deepEqual(flags(input), expected);
	assert.deepEqual(flags(sandbox.MarkdownPages.localizeMenu(input, 'de')), expected);
});
