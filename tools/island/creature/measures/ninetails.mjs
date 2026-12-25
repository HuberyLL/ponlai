// The nine-tailed fox: the red fox's body, its own tail for the middle one and four more to each side, grown
// out of the skin of its rump on an arch round the end of the pelvis.
import { add } from '../../../../packages/render/creature/Vec.ts';
import { LINKS, TAILS } from '../../../../packages/island/creature/NineTailedFox.ts';
import fox from './fox.mjs';

const R = [ 6.4, 6, 5.7, 5.3, 4.9, 4.4, 3.9, 3.3, 2.3 ], [ middle ] = TAILS, path = Array.from( { length: LINKS + 1 }, ( _, k ) => add( middle.root, middle.rest, middle.long * k / LINKS ) );

export default {
	...fox, name: 'ninetails',
	bones: [ ...fox.bones.filter( ( b ) => ! b.name.startsWith( 'tail' ) ), ...path.slice( 1 ).map( ( to, k ) => ( { name: `${ middle.name }${ k + 1 }`, parent: k ? `${ middle.name }${ k }` : 'pelvis', from: path[ k ], to } ) ) ],
	marks: { ...fox.marks, tail: [ '', ...path[ LINKS ] ] },
	parts: { ...fox.parts, tail: {
		...fox.parts.tail, onto: path, high: R.map( ( r, i ) => [ i, 2 * r ] ), form: { ...fox.parts.tail.form, line: path.map( ( _, i ) => [ 0, 313.5 - i, - 200 - i * 28.8 ] ) },
		bones: path.slice( 1 ).map( ( _, i ) => [ i, `${ middle.name }${ i + 1 }` ] ),
	} },
	// ( each begins where the way out from the pelvis' end leaves the skin: a palm's breadth of rump, evenly shared )
	limbs: TAILS.slice( 1 ).map( ( { name, rest, long }, i ) => { const a = [ 18, 36, 59, 88 ][ i ] * Math.PI / 180; return { name, parent: 'pelvis', from: [ 0, 305, - 190 ], way: [ Math.sin( a ), 0.75 * Math.cos( a ), - 0.8 ], rest, long, links: LINKS, r: R, hole: 5.2 }; } ),
};
