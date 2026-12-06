// Unit tests for the language support (MarkdownPages.languages) of markdown-pages.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../markdown-pages.js', import.meta.url), 'utf8');
const sandbox = { URLSearchParams, URL };
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const {
	resolvePage, languageList, matchLanguage, chooseLanguage, localizedFile, localizeHref, localizeMenu, normalizeMenu,
} = sandbox.MarkdownPages;

// plain copy so deepEqual does not compare objects across vm realms
const plain = (value) => JSON.parse(JSON.stringify(value));

const languages = ['en-GB', 'de'];

test('languages are off by default', () => {
	// Assert
	assert.deepEqual(plain(sandbox.MarkdownPages.languages), []);
	assert.equal(sandbox.MarkdownPages.detectLanguage, false);
	assert.equal(sandbox.MarkdownPages.rememberLanguage, false);
	assert.equal(chooseLanguage({ languages: [], search: '?lang=de' }), null);
});

test('without languages "lang" is an ordinary page parameter, as before', () => {
	// Act + Assert
	assert.equal(resolvePage('?lang=de'), 'lang/de.md');
	assert.equal(resolvePage('?lang=de', []), 'lang/de.md');
});

test('with languages "lang" selects the language, never the page', async (t) => {
	const cases = [
		['?lang=de', 'README.md'],
		['?lang=xx', 'README.md'],
		['?page=about&lang=de', 'pages/about.md'],
		['?lang=de&page=about', 'pages/about.md'],
		['?about&lang=de', 'about.md'],
	];
	for (const [search, expected] of cases) {
		await t.test(search, () => {
			// Act + Assert
			assert.equal(resolvePage(search, languages), expected);
		});
	}
});

test('languageList keeps valid, distinct tags only', () => {
	// Act
	const list = languageList(['en-GB', 'de', 'DE', '../x', 'de/../../etc', '', 42, 'zh-Hant-TW', 'x']);

	// Assert
	assert.deepEqual(plain(list), ['en-GB', 'de', 'zh-Hant-TW']);
	assert.deepEqual(plain(languageList(undefined)), []);
	assert.deepEqual(plain(languageList('de')), []);
});

test('localizedFile puts the tag before the extension', async (t) => {
	const cases = [
		['README.md', 'de', 'README-de.md'],
		['home.md', 'de', 'home-de.md'],
		['profile/README.md', 'de', 'profile/README-de.md'],
		['pages/about.md', 'de', 'pages/about-de.md'],
		['pages/v1.2-notes.md', 'de', 'pages/v1.2-notes-de.md'],
		['header.md', 'de', 'header-de.md'],
		['404.md', 'de', '404-de.md'],
		['menu.json', 'de', 'menu-de.json'],
		['docs.v1/menu', 'de', 'docs.v1/menu-de'],
		['pages/about.md', 'DE', 'pages/about-de.md'],      // spelling from the list
	];
	for (const [file, lang, expected] of cases) {
		await t.test(`${file} ${lang}`, () => {
			// Act + Assert
			assert.equal(localizedFile(file, lang, languages), expected);
		});
	}
});

test('localizedFile gives the file itself for the default language and unknown tags', async (t) => {
	const cases = [
		['en-GB', 'default language'],
		['en-gb', 'default language, other case'],
		['fr', 'not configured'],
		['../../etc/passwd', 'path in the tag'],
		['de/../x', 'path in the tag'],
		[null, 'no tag'],
	];
	for (const [lang, label] of cases) {
		await t.test(label, () => {
			// Act + Assert
			assert.equal(localizedFile('pages/about.md', lang, languages), 'pages/about.md');
		});
	}
	assert.equal(localizedFile('pages/about.md', 'de', []), 'pages/about.md');
});

test('matchLanguage uses the first configured preferred language, also by primary subtag', async (t) => {
	const cases = [
		[['de-AT', 'en'], 'de'],
		[['de-CH'], 'de'],
		[['en-US', 'de'], 'en-GB'],
		[['EN-gb'], 'en-GB'],
		[['fr-FR', 'de-DE'], 'de'],
		[['fr', 'it'], null],
		[[], null],
		[undefined, null],
		[['../de'], null],
	];
	for (const [preferred, expected] of cases) {
		await t.test(JSON.stringify(preferred), () => {
			// Act + Assert
			assert.equal(matchLanguage(preferred, languages), expected);
		});
	}
	// an exact match wins over an earlier primary subtag match
	assert.equal(matchLanguage(['de-AT'], ['de', 'de-AT']), 'de-AT');
});

test('chooseLanguage: URL, then stored choice, then browser, then default', async (t) => {
	const base = { languages, search: '', stored: null, preferred: ['de-AT'], detect: false, remember: false };
	const cases = [
		['default without options', {}, 'en-GB', 'default'],
		['URL', { search: '?page=x&lang=de' }, 'de', 'url'],
		['URL, other case', { search: '?lang=DE' }, 'de', 'url'],
		['URL default language', { search: '?lang=en-GB', detect: true }, 'en-GB', 'url'],
		['browser when enabled', { detect: true }, 'de', 'browser'],
		['browser ignored when off', { detect: false }, 'en-GB', 'default'],
		['stored when enabled', { stored: 'de', remember: true, preferred: [] , detect: true }, 'de', 'stored'],
		['stored ignored when off', { stored: 'de' }, 'en-GB', 'default'],
		['stored beats browser', { stored: 'en-GB', remember: true, detect: true }, 'en-GB', 'stored'],
		['URL beats stored', { search: '?lang=de', stored: 'en-GB', remember: true }, 'de', 'url'],
		['unknown URL tag is ignored', { search: '?lang=fr' }, 'en-GB', 'default'],
		['URL path is ignored', { search: '?lang=../../etc/passwd', detect: true }, 'de', 'browser'],
		['unknown stored tag is ignored', { stored: '../x', remember: true }, 'en-GB', 'default'],
	];
	for (const [label, options, lang, from] of cases) {
		await t.test(label, () => {
			// Act
			const choice = chooseLanguage({ ...base, ...options });

			// Assert
			assert.deepEqual(plain(choice), { lang, source: from });
		});
	}
});

test('localizeHref keeps the language in links of this site', async (t) => {
	const cases = [
		['?page=about', '?page=about&lang=de'],
		['?page=about#intro', '?page=about&lang=de#intro'],
		['?page=about&lang=en-GB', '?page=about&lang=de'],
		['?SECURITY', '?SECURITY=&lang=de'],
		['.', './?lang=de'],
		['./', './?lang=de'],
		['', '?lang=de'],
		['index.html', 'index.html?lang=de'],
		['#section', '#section'],
		['https://example.org/?page=x', 'https://example.org/?page=x'],
		['mailto:a@example.org', 'mailto:a@example.org'],
		['docs/file.pdf', 'docs/file.pdf'],
	];
	for (const [href, expected] of cases) {
		await t.test(href || '(empty)', () => {
			// Act + Assert
			assert.equal(localizeHref(href, 'de'), expected);
		});
	}
	assert.equal(localizeHref('?page=about', null), '?page=about');
});

test('"?SECURITY=&lang=de" still resolves to the same page', () => {
	// Act + Assert
	assert.equal(resolvePage('?SECURITY=&lang=de', languages), 'SECURITY.md');
});

test('localizeMenu adds lang to links but keeps files for the current page', () => {
	// Arrange
	const menu = normalizeMenu({
		main: [
			{ title: 'Home', href: '.' },
			{ title: 'Docs', page: 'docs', children: [{ title: 'Install', page: 'install' }] },
			{ title: 'GitHub', href: 'https://github.com/' },
		],
	});

	// Act
	const localized = plain(localizeMenu(menu, 'de'));

	// Assert
	assert.equal(localized.main[0].href, './?lang=de');
	assert.equal(localized.main[0].file, 'README.md');
	assert.equal(localized.main[1].href, '?page=docs&lang=de');
	assert.equal(localized.main[1].children[0].href, '?page=install&lang=de');
	assert.equal(localized.main[1].children[0].file, 'pages/install.md');
	assert.equal(localized.main[2].href, 'https://github.com/');
	assert.equal(localizeMenu(menu, null), menu);
});
