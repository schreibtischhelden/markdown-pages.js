// Unit tests for enlarging tables and images in markdown-pages.js: the
// wrapper of every table, the enlarge buttons and the dialog that shows a
// table or image centred over the window.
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
		this.style = {};
		this.text = '';
	}
	get className() { return this.getAttribute('class') || ''; }
	set className(value) { this.setAttribute('class', value); }
	get classList() {
		const names = () => this.className.split(/\s+/).filter(Boolean);
		const set = (list) => { this.className = list.join(' '); };
		return {
			contains: (name) => names().includes(name),
			add: (name) => { if (!names().includes(name)) { set(names().concat(name)); } },
			remove: (name) => set(names().filter((known) => known !== name)),
			toggle: (name, force) => (force ? this.classList.add(name) : this.classList.remove(name)),
		};
	}
	setAttribute(name, value) { this.attributes.set(name, String(value)); }
	getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
	hasAttribute(name) { return this.attributes.has(name); }
	removeAttribute(name) { this.attributes.delete(name); }
	get children() { return this.childNodes.filter((node) => node instanceof FakeElement); }
	get nextSibling() {
		return this.parentNode ? this.parentNode.childNodes[this.parentNode.childNodes.indexOf(this) + 1] || null : null;
	}
	get isConnected() {
		let node = this;
		while (node.parentNode) {
			node = node.parentNode;
		}
		return node.tagName === 'BODY';
	}
	get textContent() { return this.text + this.childNodes.map((node) => node.textContent).join(''); }
	set textContent(value) {
		this.childNodes.forEach((child) => { child.parentNode = null; });
		this.childNodes = [];
		this.text = value;
	}
	contains(node) {
		for (let current = node; current; current = current.parentNode) {
			if (current === this) {
				return true;
			}
		}
		return false;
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
	dispatch(type, event = {}) {
		const data = { target: this, preventDefault: () => { data.defaultPrevented = true; }, ...event };
		(this.listeners[type] || []).forEach((listener) => listener(data));
		return data;
	}
	querySelectorAll(selector) {
		const match = selector === '[id]'
			? (node) => node.hasAttribute('id')
			: selector.startsWith('.')
				? (node) => node.classList.contains(selector.slice(1))
				: (node) => node.tagName === selector.toUpperCase();
		const result = [];
		const walk = (node) => node.children.forEach((child) => {
			if (match(child)) {
				result.push(child);
			}
			walk(child);
		});
		walk(this);
		return result;
	}
	querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
	getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0 }; }
}

class FakeText {
	constructor(text) {
		this.textContent = text;
		this.parentNode = null;
	}
	cloneNode() { return new FakeText(this.textContent); }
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
	get hidden() { return this.hasAttribute('hidden'); }
	set hidden(value) { if (value) { this.setAttribute('hidden', ''); } else { this.removeAttribute('hidden'); } }
	get offsetParent() { return this.isConnected ? this.parentNode : null; }
	get offsetWidth() { return 32; }
	focus() { this.focused = true; }
}

class FakeImage extends FakeElement {
	constructor(width = 400, height = 300) {
		super('img');
		this.offsetWidth = width;
		this.offsetHeight = height;
		this.complete = true;
	}
	get src() { return this.getAttribute('src') || ''; }
	set src(value) { this.setAttribute('src', value); }
	get alt() { return this.getAttribute('alt') || ''; }
	set alt(value) { this.setAttribute('alt', value); }
}

function load() {
	const body = new FakeElement('body');
	const document = {
		body,
		createElement: (tag) => (tag === 'dialog' ? new FakeDialog() : tag === 'button' ? new FakeButton(tag) : tag === 'img' ? new FakeImage() : new FakeElement(tag)),
		createElementNS: (ns, tag) => new FakeElement(tag),
	};
	const sandbox = { URLSearchParams, URL, document };
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	const main = body.appendChild(new FakeElement('main'));
	return { MarkdownPages: sandbox.MarkdownPages, body, main };
}

function tablePage() {
	const page = load();
	const table = page.main.appendChild(new FakeElement('table'));
	table.setAttribute('id', 'versions');
	table.appendChild(new FakeElement('td')).setAttribute('id', 'cell');
	return { ...page, table };
}

function image(src, width, height) {
	const img = new FakeImage(width, height);
	img.src = src;
	img.alt = 'An image';
	return img;
}

// ---------------------------------------------------------------- tables

test('wrapTables wraps every table once, with a scroll area and an enlarge button', () => {
	const { MarkdownPages, main, table } = tablePage();
	const quote = main.appendChild(new FakeElement('blockquote'));
	const nested = quote.appendChild(new FakeElement('table'));
	MarkdownPages.wrapTables(main);
	MarkdownPages.wrapTables(main);

	const wrapper = main.childNodes[0];
	assert.equal(wrapper.className, 'mdp-table');
	assert.deepEqual(wrapper.childNodes.map((node) => node.className), ['mdp-table-scroll', 'mdp-enlarge mdp-table-expand']);
	assert.equal(wrapper.childNodes[0].childNodes[0], table);
	assert.equal(quote.querySelector('table'), nested);
	assert.equal(main.querySelectorAll('.mdp-table').length, 2);

	const button = wrapper.childNodes[1];
	assert.equal(button.type, 'button');
	assert.equal(button.getAttribute('aria-label'), 'Enlarge table');
	assert.equal(button.childNodes[0].getAttribute('aria-hidden'), 'true');
});

test('the table button shows a copy of the table, without ids, in a modal dialog', () => {
	const { MarkdownPages, body, main, table } = tablePage();
	MarkdownPages.wrapTables(main);
	main.querySelector('.mdp-table-expand').dispatch('click');

	const dialog = body.querySelector('dialog');
	assert.equal(dialog.className, 'mdp-enlarge-dialog');
	assert.equal(dialog.open, true);
	const content = dialog.querySelector('.mdp-enlarge-content');
	assert.equal(content.className, 'mdp-enlarge-content mdp-enlarge-table');
	const copy = content.childNodes[0];
	assert.equal(copy.tagName, 'TABLE');
	assert.notEqual(copy, table);
	assert.equal(copy.hasAttribute('id'), false);
	assert.equal(copy.querySelectorAll('[id]').length, 0);
	assert.equal(table.getAttribute('id'), 'versions');
	assert.equal(dialog.querySelector('.mdp-enlarge-close').focused, true);
});

test('the dialog closes with its button or a click on the backdrop and is reused', () => {
	const { MarkdownPages, body, main } = tablePage();
	MarkdownPages.wrapTables(main);
	const expand = main.querySelector('.mdp-table-expand');

	expand.dispatch('click');
	const dialog = body.querySelector('dialog');
	dialog.querySelector('.mdp-enlarge-close').dispatch('click');
	assert.equal(dialog.open, false);
	assert.equal(dialog.querySelector('.mdp-enlarge-content').childNodes.length, 0);

	expand.dispatch('click');
	// a click inside the box does not close it, one beside it does
	dialog.dispatch('click', { target: dialog.querySelector('.mdp-enlarge-box') });
	assert.equal(dialog.open, true);
	dialog.dispatch('click');
	assert.equal(dialog.open, false);
	assert.equal(body.querySelectorAll('dialog').length, 1);
});

// ---------------------------------------------------------------- images

test('enhanceImages adds a button after each image, after a link that holds only the image', () => {
	const { MarkdownPages, main } = load();
	const p = main.appendChild(new FakeElement('p'));
	const plain = p.appendChild(image('a.jpg'));
	p.appendChild(new FakeText(' text'));
	const link = p.appendChild(new FakeElement('a'));
	link.appendChild(new FakeText('\n  '));
	const linked = link.appendChild(image('b.jpg'));
	link.appendChild(new FakeText('\n'));
	MarkdownPages.enhanceImages(main);
	MarkdownPages.enhanceImages(main);

	assert.equal(plain.nextSibling.className, 'mdp-enlarge mdp-image-expand');
	assert.equal(plain.nextSibling.getAttribute('aria-label'), 'Enlarge image');
	// after the link: its link symbol, then the button
	assert.equal(link.nextSibling.className, 'mdp-image-link');
	assert.equal(link.nextSibling.nextSibling.className, 'mdp-enlarge mdp-image-expand');
	assert.equal(link.querySelector('button'), null);
	assert.equal(main.querySelectorAll('button').length, 2);
	assert.equal(plain.className, 'mdp-image mdp-image-large');
});

test('a button inside a link with more content stays next to the image', () => {
	const { MarkdownPages, main } = load();
	const link = main.appendChild(new FakeElement('a'));
	const img = link.appendChild(image('c.jpg'));
	link.appendChild(new FakeText('caption'));
	MarkdownPages.enhanceImages(main);
	assert.equal(img.nextSibling.className, 'mdp-image-link');
	const button = img.nextSibling.nextSibling;
	assert.equal(button.className, 'mdp-enlarge mdp-image-expand');
	// its click never follows the link
	assert.equal(button.dispatch('click').defaultPrevented, true);
});

test('small images and data-mdp-no-enlarge images get no visible button', () => {
	const { MarkdownPages, main } = load();
	const badge = main.appendChild(image('badge.svg', 90, 20));
	const logo = main.appendChild(image('logo.svg'));
	logo.setAttribute('data-mdp-no-enlarge', '');
	MarkdownPages.enhanceImages(main);
	assert.equal(badge.nextSibling.hidden, true);
	assert.equal(badge.className, 'mdp-image');
	assert.equal(main.querySelectorAll('button').length, 1);
	assert.equal(logo.className, '');
});

test('an image that is not loaded yet is checked again after loading', () => {
	const { MarkdownPages, main } = load();
	const img = main.appendChild(image('late.jpg', 0, 0));
	img.complete = false;
	MarkdownPages.enhanceImages(main);
	assert.equal(img.nextSibling.hidden, true);
	img.offsetWidth = 800;
	img.offsetHeight = 600;
	img.dispatch('load');
	assert.equal(img.nextSibling.hidden, false);
});

test('the image button appears on hover and stays while the pointer moves onto its icon', () => {
	const { MarkdownPages, main } = load();
	const img = main.appendChild(image('a.jpg'));
	MarkdownPages.enhanceImages(main);
	const button = img.nextSibling;
	const svg = button.childNodes[0];

	img.dispatch('mouseenter');
	assert.equal(button.classList.contains('mdp-enlarge-visible'), true);
	assert.equal(typeof button.style.top, 'string');
	img.dispatch('mouseleave', { relatedTarget: svg });
	assert.equal(button.classList.contains('mdp-enlarge-visible'), true);
	button.dispatch('mouseleave', { relatedTarget: main });
	assert.equal(button.classList.contains('mdp-enlarge-visible'), false);
});

test('the image button and a click on an image without link show the image enlarged', () => {
	const { MarkdownPages, body, main } = load();
	const img = main.appendChild(image('photo.jpg'));
	MarkdownPages.enhanceImages(main);

	img.dispatch('click');
	const dialog = body.querySelector('dialog');
	assert.equal(dialog.open, true);
	const content = dialog.querySelector('.mdp-enlarge-content');
	assert.equal(content.className, 'mdp-enlarge-content mdp-enlarge-image');
	const copy = content.childNodes[0];
	assert.equal(copy.tagName, 'IMG');
	assert.notEqual(copy, img);
	assert.equal(copy.src, 'photo.jpg');
	assert.equal(copy.alt, 'An image');

	dialog.close();
	img.nextSibling.dispatch('click');
	assert.equal(dialog.open, true);
});

test('enlargeLabels sets the accessible names of the buttons', () => {
	const { MarkdownPages, body, main } = tablePage();
	main.appendChild(image('a.jpg'));
	MarkdownPages.enlargeLabels = { table: 'Tabelle vergrößern', image: 'Bild vergrößern', close: 'Schließen' };
	MarkdownPages.wrapTables(main);
	MarkdownPages.enhanceImages(main);
	main.querySelector('.mdp-table-expand').dispatch('click');
	assert.equal(main.querySelector('.mdp-table-expand').getAttribute('title'), 'Tabelle vergrößern');
	assert.equal(main.querySelector('.mdp-image-expand').getAttribute('aria-label'), 'Bild vergrößern');
	assert.equal(body.querySelector('.mdp-enlarge-close').getAttribute('aria-label'), 'Schließen');
});

// ------------------------------------------------------- linked images

test('a linked image shows a link symbol; a link to an image file opens in a new tab', () => {
	const { MarkdownPages, main } = load();
	const toFile = main.appendChild(new FakeElement('a'));
	toFile.setAttribute('href', 'images/photo.PNG?v=2#top');
	const img = toFile.appendChild(image('photo.png'));
	const toPage = main.appendChild(new FakeElement('a'));
	toPage.setAttribute('href', '?page=gallery');
	toPage.appendChild(image('thumb.png'));
	const own = main.appendChild(new FakeElement('a'));
	own.setAttribute('href', 'big.jpg');
	own.setAttribute('target', '_self');
	own.appendChild(image('small.jpg'));
	MarkdownPages.enhanceImages(main);

	assert.equal(toFile.getAttribute('target'), '_blank');
	assert.equal(toFile.getAttribute('rel'), 'noopener noreferrer');
	assert.equal(toPage.hasAttribute('target'), false);
	assert.equal(own.getAttribute('target'), '_self');

	assert.equal(img.classList.contains('mdp-image-linked'), true);
	const badge = toFile.nextSibling;
	assert.equal(badge.className, 'mdp-image-link');
	assert.equal(badge.getAttribute('aria-hidden'), 'true');
	assert.equal(badge.nextSibling.className, 'mdp-enlarge mdp-image-expand');
	assert.equal(main.querySelectorAll('.mdp-image-link').length, 3);
});

test('the link symbol appears and disappears with the enlarge button', () => {
	const { MarkdownPages, main } = load();
	const link = main.appendChild(new FakeElement('a'));
	link.setAttribute('href', 'photo.jpg');
	link.appendChild(image('photo.jpg'));
	MarkdownPages.enhanceImages(main);
	const badge = link.nextSibling;

	link.dispatch('mouseenter');
	assert.equal(badge.classList.contains('mdp-enlarge-visible'), true);
	assert.equal(badge.style.top, badge.nextSibling.style.top);
	link.dispatch('mouseleave', { relatedTarget: main });
	assert.equal(badge.classList.contains('mdp-enlarge-visible'), false);
});

test('an image without link gets no link symbol', () => {
	const { MarkdownPages, main } = load();
	const img = main.appendChild(image('photo.jpg'));
	MarkdownPages.enhanceImages(main);
	assert.equal(main.querySelector('.mdp-image-link'), null);
	assert.equal(img.classList.contains('mdp-image-linked'), false);
});

test('the caption of a figure is enlarged with its image', () => {
	const { MarkdownPages, body, main } = load();
	const figure = main.appendChild(new FakeElement('figure'));
	const link = figure.appendChild(new FakeElement('a'));
	link.setAttribute('href', 'photo.jpg');
	link.appendChild(image('photo.jpg'));
	const figcaption = figure.appendChild(new FakeElement('figcaption'));
	figcaption.appendChild(new FakeText('The '));
	const em = figcaption.appendChild(new FakeElement('em'));
	em.setAttribute('id', 'note');
	em.appendChild(new FakeText('caption'));
	MarkdownPages.enhanceImages(main);
	main.querySelector('.mdp-image-expand').dispatch('click');

	const content = body.querySelector('dialog').querySelector('.mdp-enlarge-content');
	assert.deepEqual(content.childNodes.map((node) => node.tagName), ['IMG', 'P']);
	const caption = content.childNodes[1];
	assert.equal(caption.className, 'mdp-enlarge-caption');
	assert.equal(caption.textContent, 'The caption');
	assert.equal(caption.querySelectorAll('[id]').length, 0);
	assert.equal(em.getAttribute('id'), 'note');
});

// ----------------------------------------------------------- scroll area

test('a table wider than its scroll area can be focused and has a name', () => {
	const { MarkdownPages, main } = tablePage();
	const scroll = main.appendChild(new FakeElement('div'));
	scroll.querySelectorAll = () => [{ textContent: ' Option ' }, { textContent: '' }, { textContent: 'Default' }];
	Object.assign(scroll, { scrollWidth: 500, clientWidth: 300 });

	MarkdownPages.updateScrollArea(scroll);
	assert.equal(scroll.getAttribute('tabindex'), '0');
	assert.equal(scroll.getAttribute('role'), 'region');
	assert.equal(scroll.getAttribute('aria-label'), 'Scrollable table: Option, Default');

	scroll.querySelectorAll = () => [];
	MarkdownPages.updateScrollArea(scroll);
	assert.equal(scroll.getAttribute('aria-label'), 'Scrollable table');

	scroll.clientWidth = 500;
	MarkdownPages.updateScrollArea(scroll);
	assert.deepEqual(['tabindex', 'role', 'aria-label'].map((name) => scroll.getAttribute(name)), [null, null, null]);
});
