// The page around the canvas. The buttons are on the table, so here there are only the caption,
// which is the text of the parchment for small screens and for screen readers, the menu for
// small screens, and the keyboard.

import { plain } from '../stage/canvas.js';

const find = (id) => document.getElementById(id);

function element(tag, properties, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export class Page {
  constructor(director) {
    this.director = director;
    /** On these screens the parchment would be too small: its words go in the caption. */
    this.compact = window.matchMedia('(max-width: 760px), (max-height: 480px)');

    find('back').onclick = () => director.back();
    find('next').onclick = () => director.next();
    find('menu').onclick = () => director.toggleMenu();
    find('close').onclick = () => find('chapters').close();
    find('chapters').addEventListener('click', (event) => {
      if (event.target === find('chapters')) find('chapters').close();
    });

    this.#listen();
  }

  /** The words of a new step. */
  show({
    chapter, title, stamp, lines, figures,
  }) {
    find('chapter').textContent = stamp ? `${chapter} · ${stamp}` : chapter;
    find('title').textContent = title;
    find('lines').replaceChildren(
      ...figures.map(({ value, label }) => element('p', {}, element('strong', { textContent: value }), ` ${label}`)),
      ...lines.map((line) => element('p', { textContent: plain(line) })),
    );
  }

  /** The menu as a window of the page. Returns true: the parchment has nothing to show. */
  openMenu() {
    const {
      title, note, chapters, extra,
    } = this.director.menu();
    const go = (stop) => () => {
      find('chapters').close();
      this.director.goTo(...stop);
    };
    find('chapters-title').textContent = title;
    find('note').textContent = note;
    find('extra').hidden = !extra;
    if (extra) {
      find('extra').textContent = extra.text;
      find('extra').onclick = () => {
        extra.act();
        find('extra').textContent = this.director.menu().extra.text;
      };
    }
    find('list').replaceChildren(...chapters.map((chapter) => {
      const name = element('button', { className: 'chapter', onclick: go(chapter.stop), textContent: chapter.title });
      if (chapter.current) name.setAttribute('aria-current', 'step');
      return element('li', {}, name, ...chapter.topics.map((topic) => (
        element('button', { className: 'topic', onclick: go(topic.stop), textContent: topic.title })
      )));
    }));
    find('chapters').showModal();
    return true;
  }

  #listen() {
    window.addEventListener('keydown', (event) => {
      if (find('chapters').open || event.metaKey || event.ctrlKey || event.altKey) return;
      const onButton = event.target instanceof HTMLButtonElement;
      if (event.key === 'ArrowRight' || (!onButton && (event.key === ' ' || event.key === 'Enter'))) this.director.next();
      else if (event.key === 'ArrowLeft' || event.key === 'Backspace') this.director.back();
      else if (event.key === 'm' || event.key === 'M') this.director.toggleMenu();
      else return;
      event.preventDefault();
    });
  }
}
