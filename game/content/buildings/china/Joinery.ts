// What fills the opening between two posts: a frame, leaves with a lattice above and panels below, windows
// over a low wall, a bench with a hanging lattice for a pavilion.
//
// One rule fits them into any opening. The frame's timbers go by the post's thickness; what is left is
// shared among so many leaves that each comes out about three and a half times as high as it is wide; a
// leaf's stiles are a tenth of its breadth, six tenths of its height are lattice, and the rest is panels
// between rails. ( the Qing rules: 清式营造则例 )
import type { StructureBuild as Build, Carved, Structure, ThinSheet, Timber, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bay, type Skeleton, frameOf } from '../../../../packages/render/building.ts';
import { type Line, type Plane, type Sample, Y, block, carved, framed, from, jog, sheet, spot, timber, way } from '../Laying.ts';
import { type Masonry, masoned } from '../Masonry.ts';
import { courtHouse, turned } from './Houses.ts';
import { MASONRIES } from './Masonries.ts';
import { METALS } from './Metals.ts';
import { PAPERS } from './Papers.ts';
import { PIECE, WOODS, beamOf, cracked, lantern, sixPetals, stepped, tortoise } from './Woods.ts';

/** How the sticks of a lattice of any size run. */
export const LATTICES = {
	steps: ( w: number, h: number ): Line[] => stepped( w, h, Math.max( 1, Math.min( 4, Math.floor( ( Math.min( w, h ) - 0.02 ) / 0.055 ) ) ), 0.055 ),
	ice: ( w: number, h: number, rng: () => number ): Line[] => cracked( w, h, rng, 0.0105 ),
	tortoise: ( w: number, h: number ): Line[] => tortoise( w, h, 0.062 ),
	lantern: ( w: number, h: number ): Line[] => lantern( w, h ),
	bars: ( w: number, h: number ): Line[] => { const n = Math.max( 2, Math.round( 2 * w / 0.075 ) ); return Array.from( { length: n - 1 }, ( _, k ): Line => { const x = - w + 2 * w * ( k + 1 ) / n; return [ [ x, - h ], [ x, h ] ]; } ); },
	grid: ( w: number, h: number ): Line[] => { const lines = ( far: number ) => { const n = Math.max( 2, Math.round( 2 * far / 0.085 ) ); return Array.from( { length: n - 1 }, ( _, k ) => - far + 2 * far * ( k + 1 ) / n ); }; return [ ...lines( w ).map( ( x ): Line => [ [ x, - h ], [ x, h ] ] ), ...lines( h ).map( ( y ): Line => [ [ - w, y ], [ w, y ] ] ) ]; },
	// panes broader than high, as on a sliding door of paper; slats a finger apart, two rails behind them, as before a room on the street
	panes: ( w: number, h: number ): Line[] => { const lines = ( far: number, by: number ) => { const n = Math.max( 2, Math.round( 2 * far / by ) ); return Array.from( { length: n - 1 }, ( _, k ) => - far + 2 * far * ( k + 1 ) / n ); }; return [ ...lines( w, 0.27 ).map( ( x ): Line => [ [ x, - h ], [ x, h ] ] ), ...lines( h, 0.165 ).map( ( y ): Line => [ [ - w, y ], [ w, y ] ] ) ]; },
	slats: ( w: number, h: number ): Line[] => { const n = Math.max( 2, Math.round( 2 * w / 0.052 ) ); return [ ...Array.from( { length: n - 1 }, ( _, k ): Line => { const x = - w + 2 * w * ( k + 1 ) / n; return [ [ x, - h ], [ x, h ] ]; } ), ...[ - 0.4, 0.4 ].map( ( k ): Line => [ [ - w, k * h ], [ w, k * h ] ] ) ]; },
} as const;
export type Lattice = keyof typeof LATTICES;
export interface Joinery {
	/** the timber of the frame and of the leaves, bare or painted, and the lattice's sticks */
	frame: Timber;
	stile: Timber;
	stick: Timber;
	/** the lattice of the leaves, and that of the frame which hangs under a tie; `petals`: no sticks, but one board cut through in stars of six petals */
	lattice: keyof typeof LATTICES | 'petals';
	/** under the tie of an opening nobody shuts, if anything */
	hanging?: keyof typeof LATTICES;
	/** a leaf is so many times as high as it is wide, or as near to that as an even number of them comes; a window's */
	leaf: number;
	/** how much of a door's leaf is panels under its lattice, a share of its height; 0.4 if not said */
	skirt?: number;
	pane: number;
	/** a window is one frame that does not open */
	fixed?: boolean;
	/** what is pasted on the back of the lattice */
	paper?: ThinSheet;
	/** how high a door may be before the rest of the opening is closed by a row of fixed lattices */
	most: number;
	/** a door of boards: one of its planks, the studs on it, the ring one knocks with */
	plank: Timber;
	stud?: Carved;
	knocker?: typeof METALS.knocker;
	/** the seat between two posts: its board, its rails, the ribs of its back */
	bench: typeof WOODS.bench;
}

const tidy = ( v: number ) => Math.round( v * 1000 ) / 1000;
/** A panel with a raised field in it and a line cut round that. */
function panelOf( w: number, h: number, n: Timber ): Timber {

	const x = w / 2 - 0.045, y = h / 2 - Math.min( 0.045, 0.24 * h ), field = ( k: number ) => [ [ - x + k, - y + k ], [ x - k, - y + k ], [ x - k, y - k ], [ - x + k, y - k ] ] as Array<[ number, number ]>, inner = field( Math.min( 0.03, 0.3 * y ) );
	return { ...n, form: { kind: 'box', size: [ w, h, 0.022 ] }, heart: { up: [ - 0.05, 0.05 ], across: [ - 0.16, - 0.1 ] }, carved: [ { on: 'front', of: [ { line: field( 0 ), straight: true, filled: true, high: 0.009, over: 0.006, swell: 'flat' }, { line: [ ...inner, inner[ 0 ] ], straight: true, wide: 0.0035, high: 0.004, cut: true, swell: 'crest' } ] } ], fine: [ 0.0026, 0.0014 ] };

}

const PETALS = new Map<string, Timber>();
function petalsOf( w: number, h: number, n: Timber ): Timber {

	const key = `${ w } ${ h } ${ JSON.stringify( n ) }`;
	let one = PETALS.get( key );
	if ( ! one ) PETALS.set( key, one = { ...n, form: { kind: 'pierced', thick: 0.016, of: sixPetals( w, h, 0.083 ) }, edge: [ 0.0008, 0.0022 ], bowed: 0, wound: 0, fine: WOODS.flowers.fine } );
	return one;

}

/** One leaf, its lower edge's middle at the plane's place. `skirt`: how much of its height is panels. */
function leaf( s: Structure, p: Plane, w: number, h: number, skirt: number, { stile, stick, lattice, paper }: Joinery ): void {

	const b = tidy( Math.max( 0.042, Math.min( 0.075, w / 10 ) ) ), d = tidy( 1.15 * b ), inside = w - 2 * b, bar = { ...stile, size: [ 1, b, d ] as Vec };
	const rail = ( y: number ) => s.place( timber( s, 'rail', bar, 3, tidy( inside + 0.004 ) ), spot( p, 0, y + b / 2, jog( s, 0.0003 ) ), p.along, way( p, 0, 1 ), { older: jog( s, 0.08 ) } ), fill = ( low: number, high: number ) => s.place( timber( s, 'panel', panelOf( tidy( inside + 0.01 ), tidy( high - low + 0.01 ), stile ), 2 ), spot( p, 0, ( low + high ) / 2, - 0.1 * d ), p.along, p.up, { older: jog( s, 0.08 ) } );
	for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'stile', bar, 3, tidy( h ) ), spot( p, e * ( w - b ) / 2, h / 2 ), p.up, way( p, - e, 0 ), { older: jog( s, 0.08 ) } );
	rail( 0 );
	rail( h - b );
	let low = b;
	if ( skirt > 0 ) {

		// (under the lattice a narrow panel, under that a tall one)
		const top = skirt * h - b, waist = top - 3 * b;
		rail( top );
		if ( waist > 4 * b ) { rail( waist - b ); fill( b, waist - b ); fill( waist, top ); } else fill( b, top );
		low = skirt * h;

	}
	const slim = tidy( 0.55 * b ), W = inside / 2 - slim, H = ( h - b - low ) / 2 - slim, middle = ( h - b + low ) / 2, q: Plane = { ...p, at: spot( p, 0, middle, 0.3 * d ) };
	framed( s, q, tidy( W ), tidy( H ), lattice === 'petals' ? [] : LATTICES[ lattice ]( tidy( W ), tidy( H ), s.rng ), { stile: { ...stile, size: [ 1, slim, tidy( 0.6 * d ) ] }, stick } );
	if ( lattice === 'petals' ) s.place( timber( s, 'petals', petalsOf( tidy( W ), tidy( H ), stick ), 2 ), spot( q, 0, 0, - 0.02 ), p.along, p.up );
	if ( paper ) s.place( sheet( s, 'paper', paper, 4, [ tidy( 2 * H + 0.03 ), tidy( 2 * W + 0.03 ) ], ( u, v ) => [ u, 0, v ] ), spot( q, 0, 0, - 0.0335 ), p.up, p.out );

}

/** Fills one bay. `open`: how far each leaf stands open, radians, from the left. */
export function filled( s: Structure, bay: Bay, kit: Joinery, open: readonly number[] = [] ): void {

	if ( bay.fill === 'open' || bay.fill === 'seat' ) return seated( s, bay, kit );

	if ( bay.fill === 'moon' ) return rounded( s, bay, kit );

	const { from: a, to: b, out, high, post, sill } = bay, long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), D = 2 * post, along: Vec = [ out[ 2 ], 0, - out[ 0 ] ], p: Plane = { at: [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ], along, up: Y, out }, wide = long - 1.94 * post, thick = tidy( Math.max( 0.07, 0.3 * D ) );
	const lying = ( name: string, y: number, h: number, w: number, deep = thick, z = 0 ) => s.place( timber( s, name, beamOf( w, tidy( h ), tidy( deep ), kit.frame ), 2 ), spot( p, 0, y + h / 2, z ), along, Y, { older: jog( s, 0.06 ) } ), window = bay.fill === 'window', foot = window ? sill : 0;
	const great = Math.min( 0.24, 0.8 * D ), lower = window ? 0.4 * great : great, upper = 0.53 * great, jamb = tidy( 0.6 * great ), transom = high - foot > kit.most + lower + upper + 0.45, top = transom ? foot + lower + kit.most : high - upper;
	if ( window ) lying( 'window board', foot - 0.28 * D, 0.28 * D, wide, 1.5 * D );
	lying( 'threshold', foot, lower, wide );
	lying( 'head of the frame', high - upper, upper, wide );
	for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'jamb', beamOf( high - upper - foot - lower, jamb, thick, kit.frame ), 2 ), spot( p, e * ( wide - jamb ) / 2, ( high - upper + foot + lower ) / 2 ), Y, way( p, - e, 0 ), { older: jog( s, 0.06 ) } );
	const room = wide - 2 * jamb, low = foot + lower, tall = top - low - 0.006;
	const share = ( n: number, y: number, h: number, skirt: number, turned: readonly number[] ) => {

		const w = room / n;
		for ( let k = 0; k < n; k ++ ) {

			// (a leaf hangs by the edge that is further from the middle, and opens inward)
			const x = - room / 2 + ( k + 0.5 ) * w, left = k < n / 2, angle = ( left ? 1 : - 1 ) * ( turned[ k ] ?? 0 ), hinge = spot( p, x + ( left ? - w / 2 : w / 2 ), y ), c = Math.cos( angle ), i = Math.sin( angle ), turn: Vec = [ along[ 0 ] * c - out[ 0 ] * i, 0, along[ 2 ] * c - out[ 2 ] * i ], away: Vec = [ out[ 0 ] * c + along[ 0 ] * i, 0, out[ 2 ] * c + along[ 2 ] * i ];
			leaf( s, { at: from( hinge, turn, left ? w / 2 : - w / 2 ), along: turn, up: Y, out: away }, tidy( w - 0.004 ), tidy( h ), skirt, kit );

		}

	};
	if ( bay.fill === 'boards' ) return planked( s, p, room, low + 0.003, high - upper - low - 0.006, kit );
	share( window && kit.fixed ? 1 : Math.max( 2, 2 * Math.round( room / tall * ( window ? kit.pane : kit.leaf ) / 2 ) ), low + 0.003, tall, window ? 0 : kit.skirt ?? 0.4, open );
	if ( transom ) { lying( 'middle rail', top, 0.8 * great, wide ); share( Math.max( 2, Math.round( room / 1.1 ) ), top + 0.8 * great, high - upper - top - 0.8 * great, 0, [] ); }

}

/** Two leaves of boards on a wide opening, the studs in rows on them, a ring on each. */
function planked( s: Structure, p: Plane, room: number, y: number, h: number, { plank, stud, knocker }: Joinery ): void {

	const w = room / 2 - 0.003, n = Math.max( 2, Math.round( w / 0.21 ) ), one: Timber = { ...plank, size: [ 1, 0.045, tidy( w / n - 0.001 ) ] };
	for ( const e of [ - 1, 1 ] ) {

		for ( let i = 0; i < n; i ++ ) s.place( timber( s, 'door board', one, 5, tidy( h ) ), spot( p, e * ( 0.003 + ( i + 0.5 ) * w / n ), y + h / 2, - 0.0225 + jog( s, 0.0006 ) ), p.up, p.out, { older: jog( s, 0.1 ) } );
		const across = Math.max( 3, Math.round( w / 0.19 ) ), rows = Math.max( 4, Math.round( h / 0.36 ) );
		if ( stud ) for ( let j = 0; j < rows; j ++ ) for ( let i = 0; i < across; i ++ ) s.place( carved( s, 'stud', stud, 7 ), spot( p, e * ( i + 0.5 ) * w / across + jog( s, 0.0012 ), y + ( j + 0.5 ) * h / rows + jog( s, 0.0012 ), 0 ), way( p, jog( s, 0.02 ), jog( s, 0.02 ), 1 ), p.up, { older: jog( s, 0.12 ) } );
		if ( ! knocker ) continue;
		const x = e * 0.13, k = y + 0.47 * h;
		s.place( carved( s, 'face', knocker.face, 1 ), spot( p, x, k ), p.along, p.up );
		s.place( carved( s, 'ring', knocker.ring, 1 ), spot( p, x, k - 0.11, 0.05 ), p.along, way( p, 0, 1, 0.42 ) );
		s.place( carved( s, 'boss', knocker.boss, 1 ), spot( p, x, k - 0.168, 0.002 ), p.out, p.up );

	}

}

/** A screen across a room, or behind a gate of a garden: a lattice from post to post, and through it a round way in a ring of wood. */
function rounded( s: Structure, { from: a, to: b, out, high, post }: Bay, { stile, stick, lattice }: Joinery ): void {

	const BAR = 0.06, long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), w = tidy( long / 2 - 0.98 * post - BAR ), h = tidy( high / 2 - BAR ), r = tidy( Math.min( w, h ) - 0.05 ), p: Plane = { at: [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ] + high / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], along: [ out[ 2 ], 0, - out[ 0 ] ], up: Y, out }, T = 0.035;
	// (a stick ends at the ring; one that runs across it is two)
	const lines = LATTICES[ lattice === 'petals' ? 'tortoise' : lattice ]( w, h, s.rng ).flatMap( ( [ [ x, y ], [ u, v ] ] ): Line[] => {

		const dx = u - x, dy = v - y, A = dx * dx + dy * dy, B = x * dx + y * dy, D = B * B - A * ( x * x + y * y - ( r + 0.02 ) ** 2 ), at = ( t: number ) => [ x + dx * t, y + dy * t ] as const;
		if ( D <= 0 ) return [ [ [ x, y ], [ u, v ] ] ];
		const [ from, to ] = [ ( - B - Math.sqrt( D ) ) / A, ( - B + Math.sqrt( D ) ) / A ].map( ( t ) => Math.max( 0, Math.min( 1, t ) ) ), l = Math.sqrt( A );
		return [ ...from * l > 0.015 ? [ [ [ x, y ], at( from ) ] as Line ] : [], ...( 1 - to ) * l > 0.015 ? [ [ at( to ), [ u, v ] ] as Line ] : [] ];

	} );
	framed( s, { ...p, at: spot( p, 0, 0, T ) }, w, h, lines, { stile: { ...stile, size: [ 1, BAR, 2 * T ] }, stick } );
	s.place( timber( s, 'ring of the screen', { ...stile, form: { kind: 'turned', line: ( [ [ - T, r ], [ - T, r + BAR ], [ T, r + BAR ], [ T, r ], [ - T, r ] ] as const ).flatMap( ( q ) => [ [ ...q ], [ ...q ] ] as Array<[ number, number ]> ) } }, 1 ), p.at, out, Y );

}

/** An opening nobody shuts: a lattice hangs under the tie, and below there is a seat with a back, or nothing. */
function seated( s: Structure, { fill, from: a, to: b, out, high, post }: Bay, { stile, stick, hanging, bench }: Joinery ): void {

	const long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), p: Plane = { at: [ ( a[ 0 ] + b[ 0 ] ) / 2, a[ 1 ], ( a[ 2 ] + b[ 2 ] ) / 2 ], along: [ out[ 2 ], 0, - out[ 0 ] ], up: Y, out }, half = tidy( long / 2 - 0.98 * post ), bar = 0.045, frame = { stile: { ...stile, size: [ 1, bar, 0.055 ] as Vec }, stick }, band = ( y: number, h: number ) => framed( s, { ...p, at: spot( p, 0, y, 0.027 ) }, half - bar, tidy( h / 2 - bar ), LATTICES[ hanging ?? 'steps' ]( half - bar, tidy( h / 2 - bar ), s.rng ), frame );
	const drop = Math.min( 0.42, 0.17 * high );
	if ( hanging ) band( high - drop / 2 - 0.02, drop );
	if ( fill !== 'seat' ) return;
	const seat = 0.45, broad = 1.7 * post + 0.14;
	band( seat / 2 - 0.02, seat - 0.05 );
	s.place( timber( s, 'seat', { ...bench.seat, size: [ 1, 0.045, tidy( broad ) ] }, 2, tidy( 2 * half ) ), spot( p, 0, seat ), p.along, Y );
	const n = Math.max( 3, Math.round( 2 * half / 0.115 ) ), at = broad / 2 - 0.05;
	for ( let i = 0; i < n; i ++ ) s.place( timber( s, 'rib', bench.rib, 5 ), spot( p, ( i + 0.5 - n / 2 ) * 2 * half / n + jog( s, 0.0015 ), seat + 0.02, at ), way( p, jog( s, 0.01 ), 0, 1 ), Y, { older: jog( s, 0.12 ) } );
	s.place( timber( s, 'top rail', bench.rail, 2, tidy( 2 * half + 0.1 ) ), spot( p, 0, seat + 0.495, at + 0.205 ), p.along, way( p, 0, 0.8, 0.6 ) );
	s.place( timber( s, 'low tie', { ...bench.rail, size: [ 1, 0.026, 0.02 ] }, 2, tidy( 2 * half ) ), spot( p, 0, seat + 0.22, at + 0.036 ), p.along, Y );

}

const PLAIN: Joinery = { frame: PIECE, stile: WOODS.stile, stick: WOODS.stick, lattice: 'steps', hanging: 'steps', leaf: 2.9, pane: 2, paper: PAPERS.paper, most: 2.5, plank: WOODS.sheet, stud: METALS.stud, knocker: METALS.knocker, bench: WOODS.bench };
export const JOINERIES = { materials: { ...MASONRIES.materials, ...PAPERS.materials, ...METALS.materials, ...WOODS.materials }, plain: PLAIN, wall: MASONRIES.plain };

/** One side of a house from the ground to the ties, a dark room behind it: so much of the front as has the bays from `first` on. */
function fronted( s: Structure, house: Skeleton, first: number, count: number, kit: Joinery, wall: Masonry, open: ReadonlyArray<readonly number[]> ): void {

	const bays = house.bays.slice( first, first + count ), { out } = bays[ 0 ], along: Vec = [ out[ 2 ], 0, - out[ 0 ] ], start = bays[ 0 ].from, end = bays[ count - 1 ].to, long = Math.hypot( end[ 0 ] - start[ 0 ], end[ 2 ] - start[ 2 ] ), p: Plane = { at: [ ( start[ 0 ] + end[ 0 ] ) / 2, start[ 1 ], ( start[ 2 ] + end[ 2 ] ) / 2 ], along, up: Y, out }, on = ( v: Vec ) => { const a = ( v[ 0 ] - p.at[ 0 ] ) * along[ 0 ] + ( v[ 2 ] - p.at[ 2 ] ) * along[ 2 ], c = ( v[ 0 ] - p.at[ 0 ] ) * out[ 0 ] + ( v[ 2 ] - p.at[ 2 ] ) * out[ 2 ]; return Math.abs( c ) < 0.1 && Math.abs( a ) < long / 2 + 0.05; };
	bays.forEach( ( bay, k ) => {

		filled( s, bay, kit, open[ k ] );
		if ( bay.fill === 'window' ) masoned( s, [ { from: from( bay.from, along, 0.8 * bay.post ), to: from( bay.to, along, - 0.8 * bay.post ), thick: 0.28, head: [ [ 0, bay.sill - 0.56 * bay.post ], [ 9, bay.sill - 0.56 * bay.post ] ] } ], wall );

	} );
	for ( const { foot, head, radius } of house.posts ) if ( on( head ) ) { const tall = head[ 1 ] - foot[ 1 ]; s.place( timber( s, 'post', { ...WOODS.column, form: { kind: 'turned', straight: true, line: [ [ - tall / 2, radius ], [ tall / 2, radius ] ] } }, 2 ), [ ( foot[ 0 ] + head[ 0 ] ) / 2, ( foot[ 1 ] + head[ 1 ] ) / 2, ( foot[ 2 ] + head[ 2 ] ) / 2 ], [ head[ 0 ] - foot[ 0 ], tall, head[ 2 ] - foot[ 2 ] ], out ); }
	for ( const { as, from: a, to: b, high, wide } of house.bars ) if ( as === 'tie' && on( a ) && on( b ) ) s.place( timber( s, 'tie', beamOf( Math.hypot( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ), high, wide ), 2 ), [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2 ], [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], Y );
	// (behind a bay that stands open there is no room)
	const shut = bays.filter( ( { fill } ) => fill !== 'seat' && fill !== 'moon' && fill !== 'open' ), wide = shut.length ? Math.hypot( shut[ shut.length - 1 ].to[ 0 ] - shut[ 0 ].from[ 0 ], shut[ shut.length - 1 ].to[ 2 ] - shut[ 0 ].from[ 2 ] ) : 0, mid = shut.length ? ( ( shut[ 0 ].from[ 0 ] + shut[ shut.length - 1 ].to[ 0 ] ) / 2 - p.at[ 0 ] ) * along[ 0 ] + ( ( shut[ 0 ].from[ 2 ] + shut[ shut.length - 1 ].to[ 2 ] ) / 2 - p.at[ 2 ] ) * along[ 2 ] : 0;
	if ( ! shut.length ) return;
	const high = bays[ 0 ].high + 0.05, dark = ( size: Vec, a: number, b: number, c: number ) => s.place( block( s, 'room', { ...MASONRIES.plain.bands[ 0 ].block, size, fine: 0.02, chips: { ...MASONRIES.plain.bands[ 0 ].block.chips, per: 0 } }, 1 ), spot( p, a, b, c ), along, Y );
	dark( [ wide, high, 0.1 ], mid, high / 2, - 2.6 );
	dark( [ wide, 0.1, 2.6 ], mid, high + 0.05, - 1.36 );
	for ( const e of [ - 1, 1 ] ) dark( [ 0.1, high, 2.4 ], mid + e * ( wide / 2 - 0.05 ), high / 2, - 1.4 );

}

export const JOINERY_SAMPLES: Readonly<Record<string, Sample<typeof JOINERIES>>> = {
	// two bays of a house's front: doors, one ajar, and a window over a low wall
	latticefront: ( build: Build, { plain, wall }, seed ) => fronted( build.structure( { age: 0.4, damp: 0.03, coarse: 1.5 }, seed ), frameOf( courtHouse( [ 2.8, 3.2, 2.8 ] ), - 0.4 ), 1, 2, plain, wall, [ [ 0, 0.5 ] ] ),
	// other widths, looking elsewhere: a barred window that does not open, a door of boards, a seat
	frontturned: ( build: Build, { plain, wall }, seed ) => { const plan = turned( courtHouse( [ 2.2, 2.7, 3 ] ), 0.5 ); fronted( build.structure( { age: 0.7, damp: 0.1, coarse: 1.5 }, seed ), frameOf( { ...plan, fills: [ [ 'window', 'boards', 'seat' ], ...plan.fills.slice( 1 ) ] }, - 0.4 ), 0, 3, { ...plain, lattice: 'bars', hanging: 'lantern', fixed: true, paper: undefined, stud: undefined }, wall, [] ); },
};
