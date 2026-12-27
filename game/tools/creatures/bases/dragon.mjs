// A dragon's head as a Chinese one is: sculpted, its mouth open, a lion's nose, brows drawn down over its eyes in tufts, scales on its forehead, hair combed back over its cheeks.
// Its antlers and whiskers are cut off: a card gives it its own ( `of: 'dragon'`, told in these numbers ).
const X = - 1.54; // ( its middle )
const at = ( x, y, z ) => [ X + x, y, z ], along = ( from, to, n, r, end = r ) => Array.from( { length: n }, ( _, i ) => ( { at: from.map( ( v, c ) => v + ( to[ c ] - v ) * i / ( n - 1 ) ), r: r + ( end - r ) * i / ( n - 1 ) } ) );

/** A tooth: where it leaves the gum, how long and how thick it is, and how far its tip leans back. */
const tooth = ( of, x, y, z, long, r, back = 0.25 ) => { const down = of === 'jaw' ? - 1 : 1, go = ( t ) => at( x * ( 1 - 0.05 * t ), y - down * long * t, z - back * long * t * t ); return { of, path: [ - 0.5 / long, 0.1, 0.45, 0.8, 1 ].map( go ), r: [ r, r, 0.78 * r, 0.38 * r, 0.06 * r ] }; };

export default {
	file: 'thin/dragon-head.mesh', credit: '"Dragon Head Print" by Arrietty D Tran ( CC BY 4.0 )', turn: [ 0, 0, 0 ],
	whole: {
		middle: X, ground: 0, high: 1, as: 13, cell: 1.7, gapes: true, hollow: 0.5,
		keep: [ [ X - 9.9, - 30, - 12.6 ], [ X + 9.9, 30, 60 ] ],
		without: [ ...along( at( 3.6, 5.1, - 11 ), at( 5.9, 11, - 23.6 ), 12, 2.2, 2.6 ), ...along( at( 3.4, 5.6, - 10 ), at( 3.2, 7.4, - 11 ), 4, 1.5 ), ...along( at( 3.8, 3.8, - 11.4 ), at( 4.6, 5.4, - 15 ), 4, 1.6 ), ...along( at( 5, - 8.5, 11.5 ), at( 9.6, - 8.6, 8.8 ), 9, 0.9, 1.3 ) ],
		// ( it was hollow, and open behind: flesh in its neck, its stumps and its eye sockets closes it )
		plugs: [ { at: at( 0, - 2.4, - 12 ), r: 6 }, { at: at( 0, - 4.4, - 7 ), r: 4.4 }, { at: at( 3, - 5, - 7 ), r: 3 }, { at: at( 1.9, - 7.1, 12.6 ), r: 0.85 }, ...along( at( 0, - 13.2, 7.4 ), at( 0, - 11.6, 1 ), 5, 1.5, 1.9 ), { at: at( 3.4, 3, - 8.4 ), r: 2 }, { at: at( 4.4, - 8.5, 11.7 ), r: 0.55 }, { at: at( 2.75, - 2.35, 3.95 ), r: 1.55 } ],
		rest: [ [ - 2.4, - 11.5, 6 ], [ - 6.6, - 19, 6 ], [ - 12, - 29, 6 ], [ - 14, - 32.5, 5 ] ],
		bones: [
			[ null, [ 'pelvis' ], [ [ - 11.6, - 27.4 ], [ - 12.4, - 29 ] ] ], [ 'pelvis', [ 'loin', 'back', 'chest' ], [ [ - 11.6, - 27.4 ], [ - 6.9, - 19.4 ] ] ], [ 'chest', [ 'neck1', 'neck2' ], [ [ - 6.9, - 19.4 ], [ - 2.6, - 10.5 ] ] ],
			[ 'neck2', [ 'head' ], [ [ - 2.6, - 10.5 ], [ - 8, 15.4 ] ] ], [ 'head', [ 'jaw' ], [ [ - 7.4, - 2 ], [ - 14.4, 9.4 ] ] ], [ 'pelvis', [ 'tail1', 'tail2' ], [ [ - 12.4, - 29 ], [ - 14, - 32.5 ] ] ],
		],
		teeth: [
			...[ [ 0.55, - 10.8, 13.7, 1, 0.26 ], [ 1.45, - 10.9, 13.5, 1.1, 0.28 ], [ 2.75, - 10.9, 12.9, 3.3, 0.46 ], [ 3.2, - 10.6, 11.7, 1.3, 0.28 ], [ 3.2, - 10.1, 10.6, 1.6, 0.31 ], [ 3.2, - 9.4, 9.4, 2, 0.34 ], [ 3.3, - 8.7, 8.1, 1.6, 0.31 ], [ 3.3, - 8.2, 6.9, 1.4, 0.3 ], [ 3.4, - 7.9, 5.7, 1.3, 0.3 ], [ 3.8, - 7.6, 4.5, 1.2, 0.3 ], [ 4.4, - 7.3, 3.4, 1.1, 0.29 ] ].map( ( v ) => tooth( 'head', ...v ) ),
			...[ [ 0.45, - 12.9, 9.9, 0.8, 0.22 ], [ 1.1, - 12.8, 9.5, 0.9, 0.24 ], [ 1.85, - 12.8, 8.7, 2.7, 0.4 ], [ 2.2, - 12.7, 7.5, 1.1, 0.27 ], [ 2.3, - 12.5, 6.5, 1.3, 0.28 ], [ 2.35, - 12.2, 5.5, 1.3, 0.28 ], [ 2.5, - 11.8, 4.5, 1.1, 0.27 ], [ 2.8, - 11.2, 3.5, 0.9, 0.26 ] ].map( ( v ) => tooth( 'jaw', ...v ) ),
		],
		eye: { at: at( 3.05, - 2.75, 5.1 ), r: 0.92, long: 1.25, open: 0.66, proud: 0.3, slant: 8 },
		fine: [ { at: [ X, - 6, 3 ], reach: 15, cell: 2.4 } ],
		marks: { nose: [ - 7, 15.6 ], chin: [ - 16, 8.4 ], corner: at( 6.6, - 8.6, 1 ), head: [ 1.6, - 3 ], tail: [ - 14, - 32.5 ] },
	},
};
