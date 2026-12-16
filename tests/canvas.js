// The tests run without a browser: this stands in for the canvas, and draws nothing.

const context = new Proxy({}, {
  get: (target, name) => {
    if (name === 'measureText') return (text) => ({ width: text.length * 10 });
    if (name === 'createRadialGradient') return () => ({ addColorStop() {} });
    return name in target ? target[name] : () => {};
  },
  set: (target, name, value) => {
    target[name] = value;
    return true;
  },
});

globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => context }),
};
