// A small house that something carries: the tower of a ship, the box of a carriage.
//
// It is told by its plan, its storeys and what they are made of. Each storey is posts with panels between them, a
// lattice over a boarded foot, and one bay left open to go in by; over each goes a skirt of roof with its corners
// drawn up, and over the last a gabled roof on that. x is along it, y up, and it stands on y = 0.
import { type MadeVec as Vec, type Placed, type Point } from '../../../../packages/render/making.ts';
import { type Look, type Ornament, type Pieces, type Stuff, filling, made, put, twice } from './Kit.ts';

export interface Cabin {
	/** its lowest storey along x and z, and how high each storey is */
	size: Point;
	storeys: readonly number[];
	/** how much smaller each storey is than the one under it, metres on every side */
	less?: number;
	/** posts along x and along z */
	bays: readonly [ number, number ];
	posts: Look;
	panels: Look;
	/** what the lattice is filled with behind it: paper, silk */
	behind: Look;
	/** which end one goes in by */
	door?: 'ahead' | 'behind';
	roof: { of: Stuff; ridge: Stuff; gable: Look; /** how far it stands out, how high its skirt and its gable rise, how far its corners are drawn up */ over: number; skirt: number; high: number; lift: number; row: number };
	/** what is set over the door */
	board?: { of: Stuff; signs: readonly Ornament[] };
	net: number;
}

/** A skirt of roof round a rectangle: a slope on each side, its corners drawn up, rows of round tiles, ridges down its corners. */
function skirtOf( name: string, [ a, b ]: Point, deep: number, high: number, y: number, { of, ridge, lift, row }: Cabin[ 'roof' ], net: number ): Pieces {

	const up = ( t: number ) => high * t * ( 0.62 + 0.38 * t ), wide = Math.min( 2.2 * deep, 0.8 * b ), raised = ( p: number, q: number ) => lift * Math.max( 0, 1 - ( p + q ) / Math.SQRT2 / wide ) ** 2, thick = 0.4 * row, tile = 0.3 * row;
	const slope: Placed = { form: { kind: 'lofted', side: [ 0, 0, 1 ], square: 12, ends: [ 'cut', 'cut' ], line: [ [ - thick, 0 ], [ 0, 0 ], ...[ 0.25, 0.5, 0.75, 1 ].map( ( t ): Point => [ up( t ), t ] ) ].map( ( [ h, t ] ) => [ 0, h, 0, b - deep * t, a - deep * t, a - deep * t ] ) } };
	const hip = ( x: 1 | - 1, z: 1 | - 1 ): Placed => ( { form: { kind: 'limb', line: [ - 0.05, 0, 0.2, 0.5, 1 ].map( ( t ) => { const i = t * deep; return [ x * ( a - i ), up( Math.max( 0, t ) ) + raised( i, i ) + ( t < 0 ? 0.35 * lift : 0 ) + 0.3 * row, z * ( b - i ), ( t < 0 ? 0.16 : 0.34 ) * row ]; } ) } } ), four = ( [ 1, - 1 ] as const ).flatMap( ( x ) => ( [ 1, - 1 ] as const ).map( ( z ) => [ x, z ] as const ) );
	const pieces: Pieces = { [ `${ name }Slope` ]: { ...made( of, { kind: 'joined', of: [ slope ] }, { net: 1.5 * net, weighs: 'fir' } ), at: [ 0, y, 0 ] }, [ `${ name }Hips` ]: { ...made( ridge, { kind: 'joined', of: four.map( ( [ x, z ] ) => hip( x, z ) ) }, { net, weighs: 'fir' } ), at: [ 0, y, 0 ] } };
	// ( a row ends where it meets the corner's ridge; four are alike, one toward each corner )
	const rows = ( half: number, out: number, turned: boolean ) => { const n = Math.floor( ( half - 0.4 * row ) / row ); return Array.from( { length: 2 * n + 1 }, ( _, k ) => k - n ).map( ( k ) => ( { u: k * row, half, out, turned } ) ); }, all: Placed[] = [], beds: Placed[] = [];
	for ( const { u, half, out, turned } of [ ...rows( a, b, false ), ...rows( b, a, true ) ] ) {

		const p = half - Math.abs( u ), end = Math.min( 1, ( p - 0.15 * row ) / deep );
		if ( end * deep < 0.6 * row ) continue;
		for ( const s of [ 1, - 1 ] ) { const line = [ - 0.03, 0.15, 0.4, 0.7, 1 ].map( ( f ) => { const t = Math.max( - 0.03, f * end ), i = t * deep, v = s * ( out - i ), h = up( Math.max( 0, t ) ) + raised( p, Math.max( 0, i ) ) + 0.12 * row; return ( turned ? [ v, h, u, tile ] : [ u, h, v, tile ] ) as [ number, number, number, number ]; } ); all.push( { form: { kind: 'limb', line } } ); }
		// ( toward the corners, where the rows rise off the slope, each has a bed of its own that comes up with it )
		const q = p - 0.5 * row, till = Math.min( 1, q / deep );
		if ( q / Math.SQRT2 < wide && till * deep > 0.4 * row ) for ( const s of [ 1, - 1 ] ) beds.push( { form: { kind: 'lofted', square: 6, ends: [ 'cut', 'cut' ], side: turned ? [ 0, 0, 1 ] : [ 1, 0, 0 ], line: [ 0, 0.3, 0.65, 1 ].map( ( f ) => { const t = f * till, i = t * deep, v = s * ( out - i ), h = up( t ) + raised( p, i ); return [ turned ? v : u, h, turned ? u : v, 0.54 * row, 0.07 * row, 0.07 * row + 0.75 * raised( p, i ) + 0.1 * row ]; } ) } } );

	}
	if ( beds.length ) pieces[ `${ name }Corners` ] = { ...made( of, { kind: 'joined', of: beds }, { net: 1.2 * net, weighs: 'fir' } ), at: [ 0, y, 0 ] };
	const third = Math.ceil( all.length / 4 );
	for ( let k = 0; k * third < all.length; k ++ ) pieces[ `${ name }Rows${ k }` ] = { ...made( of, { kind: 'joined', of: all.slice( k * third, ( k + 1 ) * third ) }, { net: 0.8 * net, weighs: 'fir' } ), at: [ 0, y, 0 ] };
	// ( the rafters under its eaves )
	const rafters: Array<{ at: Vec; turn: Vec }> = [], step = 1.6 * row, l = 0.75 * deep;
	for ( const [ half, out, turned ] of [ [ a - 0.4 * deep, b, false ], [ b - 0.4 * deep, a, true ] ] as const ) { const n = Math.floor( half / step ); for ( let k = - n; k <= n; k ++ ) for ( const s of [ 1, - 1 ] ) rafters.push( turned ? { at: [ s * ( out - 0.05 * deep - l / 2 ), y - thick - 0.16 * row, k * step ], turn: [ 0, 0, 0 ] } : { at: [ k * step, y - thick - 0.16 * row, s * ( out - 0.05 * deep - l / 2 ) ], turn: [ 0, Math.PI / 2, 0 ] } ); }
	pieces[ `${ name }Rafters` ] = { ...made( ridge, { kind: 'box', size: [ l, 0.36 * row, 0.36 * row ] }, { net, weighs: 'fir' } ), times: rafters };
	return pieces;

}
/** A gabled roof on a rectangle, its slopes hollow, its ridge drawn up at both ends. */
function gabled( name: string, [ a, b ]: Point, high: number, y: number, { of, ridge, gable, row }: Cabin[ 'roof' ], net: number ): Pieces {

	const up = ( t: number ) => high * t * ( 0.7 + 0.3 * t ), slope = [ 0, 0.2, 0.4, 0.6, 0.8, 1 ].map( ( t ): Point => [ b * ( 1 - t ), up( t ) ] ), line: Point[] = [ ...twice( [ - b, - 0.3 * row ], [ b, - 0.3 * row ] ), ...slope.slice( 0, - 1 ), [ 0.02 * b, high ], ...slope.slice( 0, - 1 ).map( ( [ z, h ] ): Point => [ - z, h ] ).reverse() ], n = Math.floor( ( a - 0.5 * row ) / row );
	const down = ( x: number, r: number, over: number ): Placed[] => [ 1, - 1 ].map( ( s ) => ( { form: { kind: 'limb', line: slope.map( ( [ z, h ] ) => [ x, h + over, s * z, r ] ) } } ) );
	return {
		[ `${ name }Top` ]: { ...made( of, { kind: 'run', line, long: 2 * a }, { net: 1.4 * net, weighs: 'fir' } ), at: [ 0, y, 0 ] },
		[ `${ name }TopRows` ]: { ...made( of, { kind: 'joined', of: down( 0, 0.3 * row, 0.12 * row ) }, { net: 0.8 * net, weighs: 'fir' } ), times: Array.from( { length: 2 * n + 1 }, ( _, k ) => ( { at: [ ( k - n ) * row, y, 0 ] as const } ) ) },
		[ `${ name }Verges` ]: { ...made( ridge, { kind: 'joined', of: down( 0, 0.36 * row, 0.3 * row ) }, { net, weighs: 'fir' } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ s * ( a - 0.1 * row ), y, 0 ] as const } ) ) },
		[ `${ name }Ridge` ]: { ...made( ridge, { kind: 'joined', soft: 0.1 * row, of: [ { form: { kind: 'box', size: [ 2.02 * a, 0.85 * row, 0.5 * row ] }, at: [ 0, high + 0.25 * row, 0 ] }, { form: { kind: 'limb', line: [ [ - a, 0.7 * row ], [ - 0.6 * a, 0.68 * row ], [ 0.6 * a, 0.68 * row ], [ a, 0.7 * row ] ].map( ( [ x, h ] ) => [ x, high + h, 0, 0.32 * row ] ) } }, ...[ 1, - 1 ].map( ( s ): Placed => ( { form: { kind: 'limb', line: [ [ 0.92 * a, 0.5, 0.42 ], [ a, 0.95, 0.5 ], [ 1.02 * a, 1.7, 0.4 ], [ 0.97 * a, 2.2, 0.24 ], [ 0.9 * a, 2.15, 0.08 ] ].map( ( [ x, h, r ] ) => [ s * x, high + h * row, 0, r * row ] ) } } ) ) ] }, { net, weighs: 'fir' } ), at: [ 0, y, 0 ] },
		[ `${ name }Gables` ]: { ...made( gable, { kind: 'run', line: line.map( ( [ z, h ] ): Point => [ 0.9 * z, 0.88 * h ] ), long: 0.02 * a + 0.01 }, { net } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ s * a, y, 0 ] as const } ) ) },
	};

}

/** Its pieces, and how high its ridge is. */
export function cabinOf( { size, storeys, less = 0, bays: [ nx, nz ], posts, panels, behind, door = 'ahead', roof, board, net }: Cabin ): { pieces: Pieces; high: number } {

	const pieces: Pieces = {};
	let y = 0;
	storeys.forEach( ( h, k ) => {

		const a = size[ 0 ] / 2 - k * less, b = size[ 1 ] / 2 - k * less, r = 0.038 * h, n = `storey${ k }`, bx = 2 * a / nx, bz = 2 * b / nz, last = k === storeys.length - 1, foot = 0.3 * h, top = 0.93 * h, stick = 0.24 * r;
		const post = made( posts, { kind: 'turned', line: [ [ 0, 0 ], ...twice( [ 0, 1.5 * r ], [ 0.05 * h, 1.45 * r ], [ 0.06 * h, r ] ), ...twice( [ h, 0.94 * r ] ), [ h, 0 ] ] }, { room: [ h, 3 * r, 3 * r ], net } ), stand = [ 0, 0, Math.PI / 2 ] as const;
		pieces[ `${ n }Posts` ] = { ...post, times: [ ...Array.from( { length: nx + 1 }, ( _, i ) => [ 1, - 1 ].map( ( s ) => [ - a + i * bx, s * b ] ) ).flat(), ...Array.from( { length: nz - 1 }, ( _, i ) => [ 1, - 1 ].map( ( s ) => [ s * a, - b + ( i + 1 ) * bz ] ) ).flat() ].map( ( [ x, z ] ) => ( { at: [ x, y, z ] as const, turn: stand } ) ) };
		// ( a beam round over the posts, boards under them )
		const ring = ( at: number, tall: number, deep: number, out = 0 ): Placed[] => [ ...[ 1, - 1 ].map( ( s ): Placed => ( { form: { kind: 'box', size: [ 2 * a + deep + 2 * out, tall, deep ] }, at: [ 0, at, s * ( b + out ) ] } ) ), ...[ 1, - 1 ].map( ( s ): Placed => ( { form: { kind: 'box', size: [ deep, tall, 2 * b + deep + 2 * out ] }, at: [ s * ( a + out ), at, 0 ] } ) ) ];
		pieces[ `${ n }Beams` ] = { ...made( posts, { kind: 'joined', of: [ ...ring( h - 0.035 * h, 0.075 * h, 1.7 * r ), ...ring( h - 0.15 * h, 0.03 * h, 1.2 * r ), ...ring( 0.02 * h, 0.05 * h, 1.4 * r ) ] }, { room: [ 2.2 * a, 0.1, 0.1 ], net: 1.2 * net } ), at: [ 0, y, 0 ] };
		pieces[ `${ n }Floor` ] = { ...made( posts, { kind: 'box', size: [ 2 * a, 0.03 * h, 2 * b ] }, { room: [ 2.1 * a, 0.1, 2.1 * b ], net: 2 * net } ), at: [ 0, y + 0.012 * h, 0 ] };
		// ( one panel for the long sides, one for the short; the bay one goes in by has none )
		const panel = ( w: number ): Pieces[ string ] => { const W = w - 1.7 * r, tall = top - 0.06 * h, nv = Math.max( 3, Math.round( W / ( 0.075 * h ) ) ), nh = Math.max( 4, Math.round( ( top - foot ) / ( 0.13 * h ) ) ), bar = ( x: number, at: number, wide: number, long: number, thick = 1 ): Placed => ( { form: { kind: 'box', size: [ wide, long, thick * r ] }, at: [ x, at, 0 ] } );
			return made( panels, { kind: 'joined', of: [ bar( 0, foot - 0.02 * h, W, 0.045 * h, 0.9 ), bar( 0, top - 0.17 * h, W, 0.035 * h, 0.9 ), bar( 0, 0.07 * h, W, 0.05 * h, 0.9 ), ...[ 1, - 1 ].map( ( s ) => bar( s * ( W / 2 - 0.4 * r ), 0.05 * h + ( tall - 0.1 * h ) / 2, 0.9 * r, tall - 0.1 * h, 0.9 ) ), bar( 0, ( 0.07 * h + foot ) / 2, W, foot - 0.07 * h, 0.4 ), bar( 0, ( 0.07 * h + foot ) / 2, 0.66 * W, 0.5 * ( foot - 0.07 * h ), 0.7 ),
				...Array.from( { length: nv - 1 }, ( _, i ) => bar( W * ( ( i + 1 ) / nv - 0.5 ), ( foot + top - 0.17 * h ) / 2, 2 * stick, top - 0.17 * h - foot, 0.5 ) ), ...Array.from( { length: nh - 1 }, ( _, i ) => bar( 0, foot + ( top - 0.17 * h - foot ) * ( i + 1 ) / nh, W, 2 * stick, 0.5 ) ) ] }, { room: [ 1.1 * w, h, 0.1 ], net: Math.min( net, 0.8 * stick ), edge: 0.5 } ); };
		const paper = ( w: number ) => made( behind, { kind: 'box', size: [ w - 1.6 * r, top - 0.15 * h - foot + 0.02 * h, Math.max( 0.12 * r, 2.8 * net ) ] }, { net, edge: 0.1 } ), long = Array.from( { length: nx }, ( _, i ) => [ 1, - 1 ].map( ( s ) => ( { at: [ - a + ( i + 0.5 ) * bx, y, s * b ] as Vec, turn: [ 0, 0, 0 ] as Vec } ) ) ).flat(), middle = Math.floor( nz / 2 ), into = door === 'ahead' ? 1 : - 1, short = Array.from( { length: nz }, ( _, i ) => [ 1, - 1 ].filter( ( s ) => ! ( s === into && ( i === middle || nz % 2 === 0 && i === middle - 1 ) ) ).map( ( s ) => ( { at: [ s * a, y, - b + ( i + 0.5 ) * bz ] as Vec, turn: [ 0, Math.PI / 2, 0 ] as Vec } ) ) ).flat();
		const lifted = ( of: typeof long ) => of.map( ( t ) => ( { ...t, at: [ t.at[ 0 ], y + ( foot + top - 0.17 * h ) / 2, t.at[ 2 ] ] as Vec } ) );
		pieces[ `${ n }Long` ] = { ...panel( bx ), times: long }; pieces[ `${ n }LongPaper` ] = { ...paper( bx ), times: lifted( long ) };
		if ( short.length ) { pieces[ `${ n }Short` ] = { ...panel( bz ), times: short }; pieces[ `${ n }ShortPaper` ] = { ...paper( bz ), times: lifted( short ) }; }
		if ( board && last ) { const W = 0.62 * bz * ( nz % 2 ? 1 : 1.4 ), H = 0.16 * h; pieces.board = { ...made( board.of, { kind: 'box', size: [ W, H, 0.5 * r ] }, { net: 0.5 * net, carved: put( filling( board.of, board.signs, [ 0.82 * W, 0.72 * H ] ), 'carved', 'front' ) } ), at: [ into * ( a + 1.05 * r ), y + 0.86 * h, 0 ], turn: [ 0, into * Math.PI / 2, 0 ] }; }
		y += h;
		const { over, skirt } = roof, deep = last ? over + 0.26 * b : over + less, eaves: Point = [ a + over, b + over ];
		Object.assign( pieces, skirtOf( `roof${ k }`, eaves, deep, skirt, y + 0.4 * roof.row, roof, net ) );
		if ( last ) Object.assign( pieces, gabled( 'roof', [ eaves[ 0 ] - deep, eaves[ 1 ] - deep ], roof.high, y + skirt + 0.4 * roof.row, roof, net ) );
		else y += 0.55 * skirt;

	} );
	return { pieces, high: y + roof.skirt + roof.high };

}
/** The pieces of something set down elsewhere, each named after what it belongs to. */
export const shifted = ( name: string, pieces: Pieces, by: Vec ): Pieces => Object.fromEntries( Object.entries( pieces ).map( ( [ k, p ] ) => { const to = ( q: Vec ): Vec => [ q[ 0 ] + by[ 0 ], q[ 1 ] + by[ 1 ], q[ 2 ] + by[ 2 ] ]; return [ `${ name }.${ k }`, { ...p, ...p.times ? { times: p.times.map( ( t ) => ( { ...t, at: to( t.at as Vec ) } ) ) } : { at: to( ( p.at ?? [ 0, 0, 0 ] ) as Vec ) } } ]; } ) );
