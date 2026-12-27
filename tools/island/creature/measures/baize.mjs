// The baize: a white lion as tall as a man's chest, with a goat's horns laid back over its neck in one bow.
import cat from '../bases/cat.mjs';
import { standing } from '../joints.mjs';
import { BUILD, EYE, face } from './bigcat.mjs';

// Mild: the upper lid lower over the eye than a tiger's
const MILD = { ...EYE, edge: EYE.edge.map( ( e, i, all ) => i && i < all.length - 1 ? { ...e, top: e.top - 1.3 } : e ) };

export default standing( cat, {
	name: 'baize', eye: MILD,
	horns: [ { stuff: 'horn', bone: 'head', beams: [ { path: [ [ 23, 520, 398 ], [ 29, 550, 378 ], [ 37, 574, 342 ], [ 45, 580, 296 ], [ 52, 566, 252 ], [ 56, 538, 222 ], [ 57, 508, 212 ] ], r: [ 12.6, 12, 10.6, 8.8, 6.6, 4, 0.9 ] } ], cell: 1.8, furrow: 0.12, many: 9, long: 5 } ],
	build: { even: 60, swells: face( { muzzle: 9, eyes: 0.72 } ), ...BUILD },
} );
