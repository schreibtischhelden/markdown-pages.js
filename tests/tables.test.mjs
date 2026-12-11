// Unit tests for tables in markdown-pages.js: the wrapper of every table,
// its enlarge button and the dialog that shows the table enlarged.
// A minimal fake DOM keeps the tests free of dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../markdown-pages.js', import.meta.url), 'utf8');

class FakeElement {
	constructor(tag) {
		this.tagName = tag.toUpperCase();
		this.attributes = new Map();
		this.childNodes = [];
		this.parentNode = null;
		this.listeners = {};
		this.text = '';
	}
	get className() { return this.getAttribute('class') || ''; }
	set className(value) { this.setAttribute('class', value); }
	get classList() {
		return { contains: (name) => this.className.split(/\s+/).includes(name) };
	}
	setAttribute(name, value) { this.attributes.set(name, String(value)); }
	getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
	hasAttribute(name) { return this.attributes.has(name); }
	removeAttribute(name) { this.attributes.delete(name); }
	get isConnected() {
		let node = this;
		while (node.parentNode) {
			node = node.parentNode;
		}
		return node.tagName === 'BODY';
	}
	set textContent(value) {
		this.childNodes.forEach((child) => { child.parentNode = null; });
		this.childNodes = [];
		this.text = value;
	}
	insertBefore(child, reference) {
		if (child.parentNode) {
			child.parentNode.childNodes.splice(child.parentNode.childNodes.indexOf(child), 1);
		}
		const index = reference ? this.childNodes.indexOf(reference) : this.childNodes.length;
		this.childNodes.splice(index, 0, child);
		child.parentNode = this;
		return child;
	}
	appendChild(child) { return this.insertBefore(child, null); }
	cloneNode() {
		const copy = new FakeElement(this.tagName);
		this.attributes.forEach((value, name) => copy.setAttribute(name, value));
		this.childNodes.forEach((child) => copy.appendChild(child.cloneNode(true)));
		return copy;
	}
	addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
	dispatch(type, event = {}) { (this.listeners[type] || []).forEach((listener) => listener({ target: this, ...event })); }
	querySelectorAll(selector) {
		const match = selector === '[id]'
			? (node) => node.hasAttribute('id')
			: selector.startsWith('.')
				? (node) => node.classList.contains(selector.slice(1))
				: (node) => node.tagName === selector.toUpperCase();
		const result = [];
		const walk = (node) => node.childNodes.forEach((child) => {
			if (match(child)) {
				result.push(child);
			}
			walk(child);
		});
		walk(this);
		return result;
	}
	querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

class FakeDialog extends FakeElement {
	constructor() {
		super('dialog');
		this.open = false;
	}
	showModal() { this.open = true; }
	close() { this.open = false; this.dispatch('close'); }
}

class FakeButton extends FakeElement {
	focus() { this.focused = true; }
}

function load() {
	const body = new FakeElement('body');
	const document = {
		body,
		createElement: (tag) => (tag === 'dialog' ? new FakeDialog() : tag === 'button' ? new FakeButton(tag) : new FakeElement(tag)),
		createElementNS: (ns, tag) => new FakeElement(tag),
	};
	const sandbox = { URLSearchParams, URL, document };
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return { MarkdownPages: sandbox.MarkdownPages, body };
}

function page() {
	const { MarkdownPages, body } = load();
	const main = body.appendChild(new FakeElement('main'));
	const table = main.appendChild(new FakeElement('table'));
	table.setAttribute('id', 'versions');
	const cell = table.appendChild(new FakeElement('td'));
	cell.setAttribute('id', 'cell');
	return { MarkdownPages, body, main, table };
}

test('wrapTables wraps every table once, with a scroll area and an enlarge button', () => {
	const { MarkdownPages, main, table } = page();
	const quote = main.appendChild(new FakeElement('blockquote'));
	const nested = quote.appendChild(new FakeElement('table'));
	MarkdownPages.wrapTables(main);
	MarkdownPages.wrapTables(main);

	const wrapper = main.childNodes[0];
	assert.equal(wrapper.className, 'mdp-table');
	assert.deepEqual(wrapper.childNodes.map((node) => node.className), ['mdp-table-scroll', 'mdp-table-expand']);
	assert.equal(wrapper.childNodes[0].childNodes[0], table);
	assert.equal(quote.childNodes[0].className, 'mdp-table');
	assert.equal(quote.querySelector('table'), nested);
	assert.equal(main.querySelectorAll('.mdp-table').length, 2);

	const button = wrapper.childNodes[1];
	assert.equal(button.type, 'button');
	assert.equal(button.getAttribute('aria-label'), 'Enlarge table');
	assert.equal(button.childNodes[0].getAttribute('aria-hidden'), 'true');
});

test('the enlarge button shows a copy of the table in a modal dialog', () => {
	const { MarkdownPages, body, main, table } = page();
	MarkdownPages.wrapTables(main);
	main.querySelector('.mdp-table-expand').dispatch('click');

	const dialog = body.querySelector('dialog');
	assert.equal(dialog.className, 'mdp-table-dialog');
	assert.equal(dialog.open, true);
	const copy = dialog.querySelector('.mdp-table-dialog-content').childNodes[0];
	assert.equal(copy.tagName, 'TABLE');
	assert.notEqual(copy, table);
	// ids stay unique: the copy has none, the original keeps them
	assert.equal(copy.querySelectorAll('[id]').length + (copy.hasAttribute('id') ? 1 : 0), 0);
	assert.equal(table.getAttribute('id'), 'versions');
	assert.equal(dialog.querySelector('.mdp-table-close').focused, true);
});

test('the dialog closes with its button or a click on the backdrop and is reused', () => {
	const { MarkdownPages, body, main } = page();
	MarkdownPages.wrapTables(main);
	const expand = main.querySelector('.mdp-table-expand');

	expand.dispatch('click');
	const dialog = body.querySelector('dialog');
	dialog.querySelector('.mdp-table-close').dispatch('click');
	assert.equal(dialog.open, false);
	assert.equal(dialog.querySelector('.mdp-table-dialog-content').childNodes.length, 0);

	expand.dispatch('click');
	// a click inside the box does not close it, one beside it does
	dialog.dispatch('click', { target: dialog.querySelector('.mdp-table-dialog-box') });
	assert.equal(dialog.open, true);
	dialog.dispatch('click');
	assert.equal(dialog.open, false);
	assert.equal(body.querySelectorAll('dialog').length, 1);
});

test('tableLabels sets the accessible names of the buttons', () => {
	const { MarkdownPages, body, main } = page();
	MarkdownPages.tableLabels = { expand: 'Tabelle vergrößern', close: 'Schließen' };
	MarkdownPages.wrapTables(main);
	main.querySelector('.mdp-table-expand').dispatch('click');
	assert.equal(main.querySelector('.mdp-table-expand').getAttribute('title'), 'Tabelle vergrößern');
	assert.equal(body.querySelector('.mdp-table-close').getAttribute('aria-label'), 'Schließen');
});
