// Unit tests for the pure functions of markdown-pages.js.
// Run with: npm test   (Node.js >= 20, no dependencies needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// load the browser script in a sandbox without document -> it only defines MarkdownPages
const source = readFileSync(new URL('../markdown-pages.js', import.meta.url), 'utf8');
const sandbox = { URLSearchParams, URL };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const { resolvePage, isSafePath, pageSource } = sandbox.MarkdownPages;

test('resolvePage maps the query string to Markdown files', async (t) => {
	const cases = [
		['', 'README.md'],
		['?', 'README.md'],
		['?page=sample-page', 'pages/sample-page.md'],
		['?page=sample-page.md', 'pages/sample-page.md'],
		['?about', 'about.md'],
		['?about.md', 'about.md'],
		['?docs=intro', 'docs/intro.md'],
		['?docs=guide/setup', 'docs/guide/setup.md'],
		['?page=v1.2-notes', 'pages/v1.2-notes.md'],
	];
	for (const [search, expected] of cases) {
		await t.test(search || '(empty)', () => {
			// Act + Assert
			assert.equal(resolvePage(search), expected);
		});
	}
});

test('resolvePage rejects paths that could leave the site directory or origin', async (t) => {
	const attacks = [
		'?//evil.example/x',                 // protocol-relative URL
		'?https:=//evil.example/x',          // absolute URL split into key/value
		'?page=//evil.example/x',
		'?page=https://evil.example/x',
		'?javascript:alert(1)',
		'?page=../index',                    // path traversal
		'?page=a/../../secret',
		'?.git/config',                      // hidden files
		'?page=.env',
		'?page=a%2F..%2F..%2Fx',
		'?page=a\b',                        // backslash
		'?page=%00',                         // null byte
		'?page=' + 'a'.repeat(300),          // overly long
		'?page=a%20b',                       // whitespace
	];
	for (const search of attacks) {
		await t.test(search.slice(0, 40), () => {
			// Act + Assert
			assert.equal(resolvePage(search), null);
		});
	}
});

test('isSafePath accepts nested relative paths only', () => {
	// Arrange
	const good = ['a', 'a/b', 'A_b-c.d/e'];
	const bad = ['', '/a', 'a/', 'a//b', '..', 'a/..', '.hidden', 'a:b', 'a?b', 'a#b'];

	// Act + Assert
	good.forEach((p) => assert.equal(isSafePath(p), true, p));
	bad.forEach((p) => assert.equal(isSafePath(p), false, p));
});

test('resolvePage rejects encoded and scheme-based variants', async (t) => {
	const attacks = [
		'?page=%2F%2Fevil.example%2Fx',      // encoded protocol-relative
		'?%2F%2Fevil.example',
		'?page=%5C%5Cevil.example',          // encoded backslashes
		'?page=..%2Fsecret',
		'?page=%2e%2e/secret',               // encoded dots
		'?data:text/plain,x',
		'?javascript=alert(1)',              // key "javascript", value with "("
		'?page=a/b?c',
		'?page=a#b',
		'?page=%252e%252e',                  // double encoding stays literal "%"
	];
	for (const search of attacks) {
		await t.test(search, () => {
			assert.equal(resolvePage(search), null);
		});
	}
});

test('every resolved page stays in the site directory on the same origin', () => {
	// Arrange
	const { sameOriginUrl } = sandbox.MarkdownPages;
	const base = 'https://example.test/site/index.html?page=x';
	const searches = ['', '?page=a', '?docs=guide/setup', '?about', '?page=v1.2-notes'];

	// Act + Assert
	for (const search of searches) {
		const href = sameOriginUrl(resolvePage(search), base, true);
		assert.ok(href.startsWith('https://example.test/site/'), href);
	}
});

test('sameOriginUrl refuses other origins and, when confined, other directories', () => {
	// Arrange
	const { sameOriginUrl } = sandbox.MarkdownPages;
	const base = 'https://example.test/site/index.html';

	// Act + Assert
	assert.equal(sameOriginUrl('pages/a.md', base, true), 'https://example.test/site/pages/a.md');
	assert.equal(sameOriginUrl('menu.json', base, false), 'https://example.test/site/menu.json');
	assert.equal(sameOriginUrl('/menu.json', base, false), 'https://example.test/menu.json');
	assert.equal(sameOriginUrl('/menu.json', base, true), null);
	assert.equal(sameOriginUrl('../secret.md', base, true), null);
	assert.equal(sameOriginUrl('//evil.example/x', base, false), null);
	assert.equal(sameOriginUrl('https://evil.example/x', base, false), null);
	assert.equal(sameOriginUrl('javascript:alert(1)', base, false), null);
	assert.equal(sameOriginUrl('data:text/plain,x', base, false), null);
});

test('isSafeHeadingId keeps generated heading ids except reserved library globals', () => {
	const { isSafeHeadingId } = sandbox.MarkdownPages;
	// ids DOMPurify would drop as document properties, but safe on headings
	['fonts', 'attributes', 'forms', 'location', 'name', 'top', 'quick-start', 'v1_2'].forEach((id) => {
		assert.equal(isSafeHeadingId(id), true, id);
	});
	// reserved globals and unusual values
	['hljs', 'HLJS', 'showdown', 'DOMPurify', 'markdownpages', '', '-x', 'a b', 'a"b', 'x'.repeat(101), null].forEach((id) => {
		assert.equal(isSafeHeadingId(id), false, String(id));
	});
});

test('pageSource fetches the home page from homeUrl', async (t) => {
	const cases = [
		['README.md', 'README.md', 'README.md'],
		['README.md', undefined, 'README.md'],
		['README.md', 'profile/README.md', 'profile/README.md'],
		['README.md', 'home.md', 'home.md'],
		['pages/about.md', 'profile/README.md', 'pages/about.md'],
	];
	for (const [page, homeUrl, expected] of cases) {
		await t.test(`${page} with ${homeUrl}`, () => {
			// Act + Assert
			assert.equal(pageSource(page, homeUrl), expected);
		});
	}
});

test('pageSource falls back to README.md for unsafe homeUrl values', async (t) => {
	const unsafe = ['../README.md', '//evil.example/x.md', 'https://evil.example/x.md', '.git/config.md', 'profile/README', '', null, 42];
	for (const homeUrl of unsafe) {
		await t.test(String(homeUrl), () => {
			// Act + Assert
			assert.equal(pageSource('README.md', homeUrl), 'README.md');
		});
	}
});
