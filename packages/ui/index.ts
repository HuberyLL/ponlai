// The interface system's entry point: what draws sentences (sentences.ts) over any picture by WebGPU, in
// a style (styles/). It knows neither the render pipeline nor the game; the page gives it its fonts and
// a graphics card.
export { Interface } from './Interface.ts';
export { Letters } from './Letters.ts';
export { Pen } from './Pen.ts';
export { Sheet as InterfaceSheet, type Device as InterfaceDevice } from './Sheet.ts';
export { ink } from './styles/ink.ts';
