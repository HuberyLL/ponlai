// The skin of nine tails ( game/content/creatures/Tails.ts ), for the table of a beast that wears them: the line and the bones of the middle one,
// which takes the place of the beast's own tail; the four of each side, which grow out of the skin of its rump on an arch round the end
// of the pelvis; and how thick their flesh is. Millimetres of a fox whose rump ends at [ 0, 305, - 190 ].
import { add } from '../../../packages/render/creature/Vec.ts';
import { LINKS, TAILS } from '../../content/creatures/Tails.ts';

const [ middle ] = TAILS;

/** How thick each is at its joints, from the root to the tip, before its flesh swells. */
export const R = [ 6.4, 6, 5.7, 5.4, 5.1, 4.7, 4.2, 3.7, 3.1, 2.2 ];
// ( thin at the root, where nine have to stand side by side; then the flesh of it swells to two thirds of its length, and thins to a point: a brush )
const PLUME = [ 1.05, 1.8, 2.9, 4.1, 5.4, 6.6, 7.2, 5.6, 2.2 ];

/** The joints of the middle one, and its bones. */
export const PATH = Array.from( { length: LINKS + 1 }, ( _, k ) => add( [ 0, 330, - 236 ], middle.rest, middle.long * k / LINKS ) );
export const BONES = PATH.slice( 1 ).map( ( to, k ) => ( { name: `${ middle.name }${ k + 1 }`, parent: k ? `${ middle.name }${ k }` : 'pelvis', from: PATH[ k ], to } ) );

/** The four of the left side ( `limbs`, sprout.mjs ): each begins where the way out from the pelvis' end leaves the skin, a palm's breadth of rump evenly shared. */
export const LIMBS = TAILS.slice( 1 ).map( ( { name, rest, long }, i ) => { const a = [ 18, 36, 59, 88 ][ i ] * Math.PI / 180; return { name, parent: 'pelvis', from: [ 0, 305, - 190 ], way: [ Math.sin( a ), 0.75 * Math.cos( a ), - 0.8 ], rest, long, links: LINKS, r: R, hole: 5.2, step: 4 }; } );

/** How much thicker their flesh gets, by bone ( `build.girth`, build.mjs ). */
export const GIRTH = Object.fromEntries( TAILS.flatMap( ( t ) => PLUME.map( ( g, k ) => [ `${ t.name }${ k + 1 }`, g ] ) ) );
