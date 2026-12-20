// Unit tests for excluding regions from placeholder expansion (data-mdp-raw)
// and for the MarkdownPages.placeholders switch. A minimal fake DOM keeps the
// tests free of dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../markdown-pages.js', import.meta.url), 'utf8');

class Node {
	constructor(tag, attributes = {}, ...children) {
		this.tagName = tag.toUpperCase();
		this.attributes = attributes;
		this.childNodes = [];
		this.parentNode = null;
		children.forEach((child) => this.append(child));
	}
	appendChild(child) { return this.append(child); }
	append(child) {
		const node = typeof child === 'string' ? Object.assign(new Node('#TEXT'), { nodeValue: child }) : child;
		node.parentNode = this;
		this.childNodes.push(node);
		return node;
	}
	hasAttribute(name) { return name in this.attributes; }
	getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
	setAttribute(name, value) { this.attributes[name] = String(value); }
	closest(selector) {
		const names = selector.split(',').map((part) => part.trim());
		for (let node = this; node && node.tagName !== '#TEXT'; node = node.parentNode) {
			if (names.some((name) => (name.startsWith('[') ? node.hasAttribute(name.slice(1, -1)) : node.tagName === name.toUpperCase()))) {
				return node;
			}
		}
		return null;
	}
	replaceChild(fragment, old) {
		this.childNodes.splice(this.childNodes.indexOf(old), 1, ...fragment.childNodes);
		fragment.childNodes.forEach((child) => { child.parentNode = this; });
	}
	replaceWith(fragment) { this.parentNode.replaceChild(fragment, this); }
	querySelectorAll() { return []; }
	get textContent() { return this.nodeValue || this.childNodes.map((child) => child.textContent).join(''); }
}

function textNodes(root) {
	return root.childNodes.flatMap((child) => (child.tagName === '#TEXT' ? [child] : textNodes(child)));
}

function load() {
	const document = {
		createElement: (tag) => new Node(tag),
		createTextNode: (value) => Object.assign(new Node('#TEXT'), { nodeValue: value }),
		createDocumentFragment: () => new Node('#fragment'),
		createTreeWalker: (root, show, filter) => {
			const nodes = textNodes(root).filter((node) => filter.acceptNode(node) === 1);
			return { nextNode() { this.currentNode = nodes.shift(); return !!this.currentNode; } };
		},
	};
	const sandbox = { URLSearchParams, URL, console, document, NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 } };
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return sandbox.MarkdownPages;
}

const navs = (root) => {
	const found = [];
	const walk = (node) => node.childNodes.forEach((child) => { if (child.tagName === 'NAV') { found.push(child); } walk(child); });
	walk(root);
	return found;
};

function page() {
	return new Node('main', {},
		new Node('p', {}, '{{menu:main}}'),
		new Node('div', { 'data-mdp-raw': '' },
			new Node('p', {}, 'a {{menu:main}} b {{toc}}'),
			new Node('ul', {}, new Node('li', {}, new Node('em', {}, '{{menu:tree}}')))),
		new Node('p', {}, 'x {{toc}} y'));
}

test('placeholders are expanded by default', () => {
	assert.equal(load().placeholders, true);
});

test('placeholders inside data-mdp-raw, including descendants, stay literal; others expand', () => {
	// Arrange
	const MarkdownPages = load();
	const main = page();

	// Act
	MarkdownPages.applyMenus(main);

	// Assert
	const raw = main.childNodes.find((child) => child.hasAttribute('data-mdp-raw'));
	assert.equal(raw.textContent, 'a {{menu:main}} b {{toc}}{{menu:tree}}');
	assert.equal(navs(raw).length, 0);
	assert.equal(navs(main).length, 2);
	assert.equal(main.childNodes[main.childNodes.length - 1].textContent, 'x  y');
});

test('placeholders: false leaves every placeholder as text', () => {
	// Arrange
	const MarkdownPages = load();
	MarkdownPages.placeholders = false;
	const main = page();

	// Act
	MarkdownPages.applyMenus(main);

	// Assert
	assert.equal(navs(main).length, 0);
	assert.equal(main.childNodes[0].textContent, '{{menu:main}}');
	assert.equal(main.childNodes[main.childNodes.length - 1].textContent, 'x {{toc}} y');
});
