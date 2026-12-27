// The dijiang: a sack of a body, moulded and not pulled, for no animal is like it: broad, a little fuller behind, its
// front end drawn together where another beast has a face. Six stumps of legs with a bear cub's paws, and two pairs of
// wings out of its back. Its hair goes out from its crown and hangs down over its front. Millimetres.
import { quillsOf } from '../joints.mjs';

const TRUNK = [ 'pelvis', 'loin', 'back', 'chest', 'neck1', 'head' ], SPINE = [ [ 0, 238, - 318 ], [ 0, 264, - 170 ], [ 0, 270, - 50 ], [ 0, 270, 60 ], [ 0, 268, 158 ], [ 0, 268, 212 ], [ 0, 266, 358 ] ];

/** Each pair of legs: how far aside and ahead it stands, what it hangs on, and its bones' names. */
const LEGS = [ [ 112, - 176, 'pelvis', [ 'femur', 'tibia', 'foot', 'toes' ] ], [ 126, - 2, 'back', [ 'thigh', 'shin', 'sole', 'digits' ] ], [ 108, 168, 'chest', [ 'humerus', 'radius', 'hand', 'fingers' ] ] ].map( ( [ x, z, on, names ] ) => ( { x, z, on, names, joints: [ [ 0.86 * x, 208, z - 6 ], [ x, 138, z + 30 ], [ x + 3, 64, z - 10 ], [ x + 4, 27, z + 24 ], [ x + 5, 9, z + 78 ] ] } ) );

/** Each pair of wings: the shoulder, the elbow, the wrist, the hand's tip; `size` against the front pair. */
const WINGS = [ { tag: '', on: 'chest', size: 1.18, arm: [ [ 122, 344, 92 ], [ 214, 380, 36 ], [ 316, 382, 106 ], [ 396, 378, 99 ] ] }, { tag: 'B', on: 'loin', size: 1.04, arm: [ [ 118, 342, - 88 ], [ 203, 376, - 144 ], [ 293, 378, - 78 ], [ 364, 374, - 85 ] ] } ];

const TOES = [ - 33, - 11, 12, 34 ];
const volumes = [
	{ kind: 'loft', name: 'sack', bone: 'pelvis', melt: 40, soft: 40, ends: [ 14, 16 ], sections: [
		[ - 308, 236, 34, 34, 30 ], [ - 290, 238, 72, 70, 62 ], [ - 250, 242, 112, 108, 96 ], [ - 180, 248, 154, 145, 130 ], [ - 80, 254, 177, 160, 144 ], [ 40, 254, 178, 158, 144 ], [ 150, 256, 160, 148, 136 ], [ 232, 262, 138, 133, 126 ], [ 296, 266, 106, 105, 102 ], [ 332, 268, 70, 70, 68 ], [ 350, 268, 32, 32, 31 ],
	].map( ( [ z, y, wide, up, down ] ) => ( { at: [ 0, y, z ], wide, up, down, full: 2.15 } ) ) },
	...LEGS.flatMap( ( { x, z, names, joints: [ hip, knee, heel, ball ] } ) => [
		{ kind: 'cord', name: `${ names[ 0 ] }`, bone: names[ 0 ], melt: 46, points: [ hip, knee ], r: [ 66, 55 ] },
		{ kind: 'cord', name: `${ names[ 1 ] }`, bone: names[ 1 ], melt: 30, points: [ knee, heel ], r: [ 54, 44 ] },
		{ kind: 'cord', name: `${ names[ 2 ] }`, bone: names[ 2 ], melt: 26, points: [ heel, ball ], r: [ 43, 36 ] },
		{ kind: 'ball', name: `${ names[ 3 ] }`, bone: names[ 3 ], melt: 24, at: [ x + 4, 27, z + 42 ], r: [ 49, 27, 44 ], soft: 9 },
		...TOES.map( ( dx, k ) => ( { kind: 'ball', name: `${ names[ 3 ] }${ k }`, bone: names[ 3 ], melt: 9, at: [ x + 4 + dx, 18, z + 82 - 0.012 * dx * dx ], r: [ 12.6, 16, 21 ], soft: 6 } ) ),
	] ),
	...WINGS.flatMap( ( { tag, arm, size } ) => [ [ 34, 18 ], [ 16, 12 ], [ 11, 6 ] ].map( ( r, k ) => ( { kind: 'cord', name: `wing${ tag }${ k + 1 }`, bone: `wing${ tag }${ k + 1 }`, melt: k ? 20 : 46, points: [ arm[ k ], arm[ k + 1 ] ], r: r.map( ( q ) => q * size ) } ) ) ),
];

const chain = ( names, points, on ) => names.map( ( name, k ) => ( { name, parent: k ? names[ k - 1 ] : on, from: points[ k ], to: points[ k + 1 ] } ) );
/** The long feathers of a pair of wings, laid from the bones that they stand on. */
const fans = WINGS.flatMap( ( { tag, arm: [ , elbow, wrist, tip ], size } ) => {

	const behind = ( p, by ) => [ p[ 0 ], p[ 1 ] + 1, p[ 2 ] - by * size ], part = ( a, b, t ) => a.map( ( v, c ) => v + ( b[ c ] - v ) * t );
	return [
		{ quill: `primary${ tag }`, on: `wing${ tag }3`, many: 9, root: [ behind( part( wrist, tip, 0.9 ), 4 ), behind( part( wrist, tip, 0.5 ), 9 ), behind( part( wrist, tip, 0.08 ), 14 ) ], turn: [ [ 0, 6 ], [ 0.33, 20 ], [ 0.66, 38 ], [ 1, 58 ] ], long: [ [ 0, 250 * size ], [ 0.2, 318 * size ], [ 0.45, 342 * size ], [ 1, 286 * size ] ], droop: [ [ 0, 6 ], [ 1, 7 ] ] },
		{ quill: `secondary${ tag }`, on: `wing${ tag }2`, many: 9, root: [ behind( part( wrist, elbow, 0.04 ), 16 ), behind( part( wrist, elbow, 0.94 ), 15 ) ], turn: [ [ 0, 63 ], [ 1, 86 ] ], long: [ [ 0, 280 * size ], [ 1, 246 * size ] ], droop: [ [ 0, 7 ], [ 1, 10 ] ] },
		{ quill: `tertial${ tag }`, on: `wing${ tag }1`, many: 3, root: [ behind( part( elbow, WINGS[ tag ? 1 : 0 ].arm[ 0 ], 0.08 ), 14 ), behind( part( elbow, WINGS[ tag ? 1 : 0 ].arm[ 0 ], 0.5 ), 16 ) ], turn: [ [ 0, 88 ], [ 1, 92 ] ], long: [ [ 0, 232 * size ], [ 1, 200 * size ] ], droop: [ [ 0, 10 ], [ 1, 13 ] ] },
	];

} );

const pads = LEGS.flatMap( ( { x, z } ) => [ { kind: 'ball', name: 'palm', at: [ x + 4, 1, z + 40 ], r: [ 32, 8, 24 ], base: true }, ...TOES.map( ( dx, k ) => ( { kind: 'ball', name: `toe${ k }`, at: [ x + 4 + dx, 1, z + 84 - 0.012 * dx * dx ], r: [ 9, 7, 12 ], base: true } ) ) ] );

export default {
	name: 'dijiang', base: 'base', frames: {},
	scans: { base: { volumes, cell: 5, melt: 24, loose: 3, chains: [ { bones: TRUNK, path: SPINE } ], credit: 'moulded' } },
	bones: [
		{ name: 'pelvis', from: SPINE[ 1 ], to: SPINE[ 0 ] }, ...TRUNK.slice( 1 ).map( ( name, k ) => ( { name, parent: TRUNK[ k ], from: SPINE[ k + 1 ], to: SPINE[ k + 2 ] } ) ),
		...LEGS.flatMap( ( { names, joints, on } ) => chain( names, joints, on ) ),
		...WINGS.flatMap( ( { tag, arm, on } ) => chain( [ 1, 2, 3 ].map( ( k ) => `wing${ tag }${ k }` ), arm, on ) ),
		...fans.flatMap( quillsOf ),
	],
	marks: { nose: [ '', 0, 390, 248 ], face: [ '', 0, 306, 345 ], head: [ '', 0, 268, 296 ], tail: [ '', 0, 236, - 322 ] },
	cell: 5, fine: [ ...LEGS.map( ( { x, z } ) => ( { at: [ x + 4, 16, z + 60 ], reach: 74, cell: 2 } ) ), ...WINGS.flatMap( ( { arm } ) => [ { at: arm[ 2 ], reach: 80, cell: 3 } ] ) ],
	bare: { pad: pads }, soft: { pad: 2.4 },
	horns: LEGS.map( ( { x, z, names } ) => ( { stuff: 'claw', bone: names[ 3 ], cell: 0.9, furrow: 0.02, beams: TOES.map( ( dx ) => { const at = z + 82 - 0.012 * dx * dx; return { path: [ [ x + 4 + dx, 21, at + 12 ], [ x + 4 + dx, 20, at + 24 ], [ x + 4 + dx, 13, at + 33 ], [ x + 4 + dx, 4, at + 36 ] ], r: [ 4.4, 4, 2.6, 0.4 ] }; } ) } ) ),
};
