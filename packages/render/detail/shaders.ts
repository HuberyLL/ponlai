// The detail system's shaders for whoever lights what it has drawn.
import ask from './ask.wgsl?raw';
import carried from './carried.wgsl?raw';
import format from './format.wgsl?raw';
import packed from './packed.wgsl?raw';
import paint from './paint.wgsl?raw';
import spread from './spread.wgsl?raw';
import wind from './wind.wgsl?raw';
/** what a pixel's triangle is ( `ask` ) and what its surface is like ( `paint` ), with what those two need */
export const WGSL = { ask: packed + ask, packed, carried, format, paint, spread, wind };
