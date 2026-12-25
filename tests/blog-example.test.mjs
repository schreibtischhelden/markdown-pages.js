// Runs the build script shown in pages/blog.md with the files shown there, so
// that the example keeps working.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const page = readFileSync(new URL('../pages/blog.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

// first code block of a language that contains text
function example(language, text) {
	const blocks = [...page.matchAll(/^```(\w+)\n([^]*?)^```$/gm)];
	const block = blocks.find((match) => match[1] === language && match[2].includes(text));
	assert.ok(block, `no ${language} example with ${text}`);
	return block[2];
}

function build(t, posts, library = true) {
	const dir = mkdtempSync(join(tmpdir(), 'mdp-blog-'));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	mkdirSync(join(dir, 'posts'));
	if (library) {
		mkdirSync(join(dir, 'lib/markdown-pages'), { recursive: true });
		writeFileSync(join(dir, 'lib/markdown-pages/markdown-pages.js'), '');
		writeFileSync(join(dir, 'lib/markdown-pages/LICENSE'), 'MIT');
	}
	writeFileSync(join(dir, 'build.mjs'), example('javascript', 'readdirSync'));
	writeFileSync(join(dir, 'home.md'), example('markdown', '<!-- posts -->'));
	writeFileSync(join(dir, 'menu.json'), example('json', 'archive'));
	for (const [name, text] of Object.entries(posts)) {
		writeFileSync(join(dir, 'posts', name), text);
	}
	execFileSync(process.execPath, ['build.mjs'], { cwd: dir, stdio: 'pipe' });
	return (file) => readFileSync(join(dir, '_site', file), 'utf8');
}

test('blog example: home page, archive, posts and menu', (t) => {
	// Act
	const read = build(t, {
		'2027-01-05-hello-world.md': example('markdown', '# Hello world'),
		'2027-02-01-b.md': '\uFEFF# A < B & $&\r\n\r\nShort.\r\n',
		'draft.md': 'not a post',
	});

	// Assert
	const home = read('README.md');
	assert.match(home, /^# My blog/);
	assert.ok(home.indexOf('2027-02-01-b') < home.indexOf('2027-01-05-hello-world'), 'newest first');
	assert.match(home, /<h2><a href="\?posts=2027-02-01-b">A &lt; B &amp; \$&amp;<\/a><\/h2>/);
	assert.match(home, /The first paragraph is the excerpt/);
	assert.doesNotMatch(home, /The rest is only shown in the post|<!-- posts -->|draft/);
	assert.equal(home.match(/Read more/g).length, 1);

	assert.match(read('pages/archive.md'), /{{tags}}[^]*<time datetime="2027-01-05">5 January 2027<\/time> <a href="\?posts=2027-01-05-hello-world">Hello world</);
	assert.match(read('posts/2027-01-05-hello-world.md'), /^# Hello world\n\n<p><time[^]*#baking/);

	assert.equal(read('lib/markdown-pages/LICENSE'), 'MIT');

	const [homeItem, archive] = JSON.parse(read('menu.json')).main;
	assert.equal(homeItem.search, false);
	assert.equal(archive.search, false);
	assert.deepEqual(archive.children, [
		{ title: 'A < B & $&', href: '?posts=2027-02-01-b' },
		{ title: 'Hello world', href: '?posts=2027-01-05-hello-world' },
	]);
});

test('blog example: a post without a title stops the build', (t) => {
	assert.throws(() => build(t, { '2027-01-05-x.md': 'no title' }), /must start with/);
});

test('blog example: a missing submodule stops the build', (t) => {
	assert.throws(() => build(t, {}, false), /git submodule update --init/);
});
