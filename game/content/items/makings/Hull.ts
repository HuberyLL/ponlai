// What one sits in and is carried by: a leaf that floats, a boat with an awning, a ship with a tower, a carriage.
//
// A hull is told as a shipwright's half model is: at places from its stern to its bow, half its breadth at the rim, how
// high the rim is and how deep the bottom. Everything else finds its place on that: the seams of its planks, the rails
// along its sides, thwarts across it or a deck in it, a railing round that, and whatever stands there. x is ahead, y up.
import { type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, type DrawnStroke as Stroke, laid, turnTo } from '../../../../packages/render/making.ts';
import { type Cabin, cabinOf, shifted } from './Cabin.ts';
import { type By, type Look, type Ornament, type Pieces, type Stuff, TAU, filling, made, put, twice } from './Kit.ts';

export interface Hull {
	of: Look;
	/** what its rim, its rails and its beams are of */
	trim: Look;
	long: number;
	/** from the stern, at shares of its length: half its breadth, the height of its rim and of its bottom */
	lines: ReadonlyArray<readonly [ share: number, half: number, rim: number, bottom: number ]>;
	/** how square its section is */
	square?: number;
	wall: number;
	rim: number;
	/** seams between so many planks a side; veins of a leaf instead */
	seams?: number;
	/** rails along its sides, so far down them, shares */
	rails?: readonly number[];
	/** ornament on its sides: from where to where along it, between which shares of its depth */
	sides?: ReadonlyArray<{ along: Point; down: Point; of: readonly Ornament[]; stuff?: Stuff; by?: By }>;
	/** beams one sits on: where along it, how far under the rim */
	thwarts?: ReadonlyArray<readonly [ share: number, under: number ]>;
	/** a deck at a height, between two places */
	deck?: { at: number; between: Point; of: Look };
	railing?: { high: number; between: Point; every: number };
	awning?: { between: Point; high: number; of: Stuff; hoops: Look };
	cabins?: ReadonlyArray<{ at: number; of: Cabin }>;
	oars?: ReadonlyArray<{ from: Vec; to: Vec; of: Look }>;
	/** a disc let into its stern, so large and so high under the rim */
	stern?: { of: Stuff; r: number; under: number; face: readonly Ornament[] };
	/** a stem that rises over its bow and its stern and rolls in, so high */
	stems?: { of: Look; ahead?: number; behind?: number };
	/** the net of what is large, metres */
	net: number;
}

/** A smooth line through the lines of a hull. */
const lineOf = ( lines: Hull[ 'lines' ] ) => ( t: number, k: 1 | 2 | 3 ): number => { const n = lines.length, i = Math.max( 0, Math.min( n - 2, lines.findIndex( ( l ) => l[ 0 ] > t ) < 0 ? n - 2 : lines.findIndex( ( l ) => l[ 0 ] > t ) - 1 ) ), q = ( j: number ) => lines[ Math.max( 0, Math.min( n - 1, j ) ) ], f = Math.max( 0, Math.min( 1, ( t - q( i )[ 0 ] ) / ( q( i + 1 )[ 0 ] - q( i )[ 0 ] ) ) ), [ a, b, c, d ] = [ q( i - 1 )[ k ], q( i )[ k ], q( i + 1 )[ k ], q( i + 2 )[ k ] ]; return 0.5 * ( 2 * b + ( c - a ) * f + ( 2 * a - 5 * b + 4 * c - d ) * f * f + ( 3 * b - a - 3 * c + d ) * f ** 3 ); };

export function hullOf( { of, trim, long: L, lines, square = 2.4, wall, rim, seams = 0, rails = [], sides = [], thwarts = [], deck, railing, awning, cabins = [], oars = [], stern, stems, net }: Hull ): Item {

	const at = lineOf( lines ), pieces: Pieces = {}, first = lines[ 0 ][ 0 ], last = lines[ lines.length - 1 ][ 0 ], places = ( n: number, a = first, b = last ) => Array.from( { length: n + 1 }, ( _, k ) => a + ( b - a ) * k / n ), broad = Math.max( ...lines.map( ( l ) => l[ 1 ] ) ), deep = Math.max( ...lines.map( ( l ) => l[ 2 ] - l[ 3 ] ) ), highest = Math.max( ...lines.map( ( l ) => l[ 2 ] ) );
	const depth = ( t: number ) => at( t, 2 ) - at( t, 3 ), side = ( t: number, f: number ) => at( t, 1 ) * Math.max( 0, 1 - f ** square ) ** ( 1 / square ), room: Vec = [ 1.05 * L, 1.2 * highest, 2.2 * broad ];
	const loft = ( by: number, under: number, a: number, b: number ): Placed => ( { form: { kind: 'lofted', side: [ 0, 0, 1 ], square, ends: [ 'cut', 'cut' ], line: places( 16, a, b ).map( ( t ) => [ t * L, at( t, 2 ), 0, Math.max( 0.0015, at( t, 1 ) - by ), 0.4 * deep, Math.max( 0.0015, depth( t ) - under ) ] ) } } );
	// ( over the line of its rim nothing is left )
	const over: Placed = { form: { kind: 'sawn', thick: 6 * broad, line: [ ...twice( [ - 0.2 * L, at( first, 2 ) ] ), ...places( 24 ).map( ( t ): Point => [ t * L, at( t, 2 ) ] ), ...twice( [ 1.2 * L, at( last, 2 ) ], [ 1.2 * L, highest + 2 * deep ], [ - 0.2 * L, highest + 2 * deep ] ) ] }, less: true, soft: 0.2 * wall }, ends = wall / L;
	const hollow: Placed = { form: { kind: 'joined', of: [ loft( wall, wall, first + ends, last - ends ), ...deck ? [ { form: { kind: 'box', size: [ 3 * L, 4 * highest, 6 * broad ] }, at: [ L / 2, deck.at - 0.02 - 2 * highest, 0 ], less: true } as Placed ] : [] ] }, less: true };
	const grooves: Stroke[] = Array.from( { length: Math.max( 0, seams - 1 ) }, ( _, k ) => { const f = ( ( k + 1 ) / seams ) ** 0.8 * 0.94; return { line: places( 20 ).map( ( t ): Point => [ t * L, at( t, 2 ) - f * depth( t ) ] ), wide: Math.max( 0.5 * net, 0.0022 ), high: Math.max( 0.5 * net, 0.0022 ), cut: true, swell: 'round' }; } ), worn = ( s: Stroke[] ) => ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: on === 'front' ? s : laid( s, { flip: true } ) } ) );
	const drawn = sides.map( ( { along: [ a, b ], down: [ c, d ], of: list, stuff, by = 'carved' } ) => { const m = ( a + b ) / 2, box: Point = [ ( b - a ) * L, ( d - c ) * depth( m ) ], s = stuff ?? ( typeof of === 'string' ? undefined : of ); return { by, s, strokes: s ? filling( s, list, box ).map( ( k ) => ( { ...k, line: k.line.map( ( [ x, y ] ): Point => { const t = m + x / L; return [ t * L, at( t, 2 ) - ( ( c + d ) / 2 - y / depth( m ) ) * depth( t ) ]; } ) } ) ) : [] }; } );
	pieces.hull = made( of, { kind: 'joined', of: [ { ...loft( 0, 0, first, last ), carved: [ ...seams ? worn( grooves ) : [], ...drawn.filter( ( d ) => d.by !== 'drawn' ).flatMap( ( d ) => ( [ 'front', 'back' ] as const ).flatMap( ( on ) => put( on === 'front' ? d.strokes : laid( d.strokes, { flip: true } ), d.by, on ) ) ) ] }, over, hollow ] }, { room, net, edge: Math.max( 1, 50 * wall ) } );
	// ---- along its sides
	const along = ( f: number, r: number, out: number, lift = 0, a = first, b = last ): Placed[] => [ 1, - 1 ].map( ( s ) => ( { form: { kind: 'limb', line: places( 18, a, b ).map( ( t ) => [ t * L, at( t, 2 ) - f * depth( t ) + lift, s * ( side( t, f ) + out ), r ] ) } } ) ), across = ( t: number ): Placed => ( { form: { kind: 'limb', line: [ - 1, 0, 1 ].map( ( u ) => [ t * L, at( t, 2 ), u * at( t, 1 ), rim ] ) } } );
	pieces.rim = made( trim, { kind: 'joined', soft: 0.3 * rim, of: [ ...along( 0, rim, - 0.4 * wall ), ...lines[ 0 ][ 1 ] > 3 * rim ? [ across( first ) ] : [], ...lines[ lines.length - 1 ][ 1 ] > 3 * rim ? [ across( last ) ] : [] ] }, { room: [ 1.05 * L, 2 * broad, 2 * broad ], net: Math.min( net, 0.4 * rim ) } );
	if ( rails.length ) pieces.rails = made( trim, { kind: 'joined', of: rails.flatMap( ( f ) => along( f, 0.8 * rim, 0.1 * rim ) ) }, { room: [ 1.05 * L, 2 * broad, 2 * broad ], net: Math.min( net, 0.4 * rim ) } );
	if ( stems ) { const roll = ( t: number, s: 1 | - 1, S: number ): Placed => ( { form: { kind: 'limb', flat: 1.4, line: [ [ - 0.35, - 0.3, 0.13 ], [ 0.02, 0.02, 0.12 ], [ 0.3, 0.42, 0.1 ], [ 0.42, 0.86, 0.085 ], [ 0.26, 1.12, 0.075 ], [ 0.05, 1.06, 0.065 ], [ 0.04, 0.88, 0.055 ], [ 0.17, 0.86, 0.045 ] ].map( ( [ x, y, r ] ) => [ t * L + s * x * S, at( t, 2 ) + y * S, 0, r * S ] ) } } ); pieces.stems = made( stems.of, { kind: 'joined', of: [ ...stems.ahead ? [ roll( last, 1, stems.ahead ) ] : [], ...stems.behind ? [ roll( first, - 1, stems.behind ) ] : [] ] }, { room, net: Math.min( net, 0.02 * ( stems.ahead ?? stems.behind ?? 1 ) + 0.001 ) } ); }
	// ( its end leans as the line of its rim asks )
	if ( stern ) { const { of: s, r, under, face } = stern, f = 0.5 * net + 0.02, step = ( last - first ) / 16, lean = Math.atan( ( at( first + step, 2 ) - at( first, 2 ) ) / step / L ); pieces.stern = { ...made( s, { kind: 'joined', of: [ { form: { kind: 'turned', line: [ [ - f, 0 ], ...twice( [ - f, r ], [ 0.7 * f, r ], [ f, 0.95 * r ], [ f, 0.88 * r ], [ 0.6 * f, 0.84 * r ] ), [ 0.6 * f, 0 ] ] }, turn: [ 0, - Math.PI / 2, 0 ] } ] }, { net: 0.4 * net, carved: put( filling( s, face, [ 1.5 * r, 1.5 * r ] ), 'carved', 'front' ) } ), at: [ first * L + under * Math.sin( lean ), at( first, 2 ) - under * Math.cos( lean ), 0 ], turn: turnTo( [ 0, 0, 1 ], [ - Math.sin( lean ), Math.cos( lean ), 0 ] ) }; }
	// ---- in it
	const within = ( t: number, y: number ) => { const f = ( at( t, 2 ) - y ) / depth( t ); return f >= 1 ? 0 : side( t, Math.max( 0, f ) ) - wall; };
	thwarts.forEach( ( [ t, under ], k ) => { const y = at( t, 2 ) - under, w = within( t, y ) + 0.5 * wall; pieces[ `thwart${ k }` ] = { ...made( trim, { kind: 'box', size: [ 2 * w, 0.028, 0.2 ] }, { room: [ 2.2 * w, 0.06, 0.24 ], net: Math.min( net, 0.005 ) } ), at: [ t * L, y, 0 ], turn: [ 0, Math.PI / 2, 0 ] }; } );
	if ( deck ) { const [ a, b ] = deck.between, row = places( 24, a, b ).map( ( t ): Point => [ t * L, Math.max( 0.01, within( t, deck.at ) + 0.4 * wall ) ] ), wide = Math.max( ...row.map( ( p ) => p[ 1 ] ) ), n = Math.round( wide / 0.11 ), planks: Stroke[] = Array.from( { length: 2 * n + 1 }, ( _, k ) => ( { line: [ [ a * L, ( k - n ) * wide / n ], [ b * L, ( k - n ) * wide / n ] ], wide: 0.35 * net, high: 0.4 * net, cut: true } ) ); pieces.deck = { ...made( deck.of, { kind: 'sawn', thick: 0.05, line: [ ...twice( row[ 0 ] ), ...row.slice( 1, - 1 ), ...twice( row[ row.length - 1 ], [ row[ row.length - 1 ][ 0 ], - row[ row.length - 1 ][ 1 ] ] ), ...row.slice( 1, - 1 ).map( ( [ x, z ] ): Point => [ x, - z ] ).reverse(), ...twice( [ row[ 0 ][ 0 ], - row[ 0 ][ 1 ] ] ) ] }, { room: [ 1.05 * L, 2.1 * wide, 0.1 ], net, carved: [ { on: 'front', of: planks } ] } ), at: [ 0, deck.at, 0 ], turn: [ - Math.PI / 2, 0, 0 ] }; }
	if ( railing ) {

		const { high, between: [ a, b ], every } = railing, n = Math.round( ( b - a ) * L / every ), r = 0.032 * high + 0.004, z = - 0.4 * wall;
		pieces.railing = made( trim, { kind: 'joined', of: [ ...along( 0, 1.15 * r, z, high, a, b ), ...along( 0, 0.8 * r, z, 0.74 * high, a, b ), ...along( 0, 0.8 * r, z, 0.24 * high, a, b ) ] }, { room: [ 1.05 * L, 2 * broad, 2 * broad ], net: Math.min( net, 0.5 * r ) } );
		pieces.balusters = { ...made( trim, { kind: 'turned', line: [ [ - 0.02 * high, 0 ], ...twice( [ - 0.02 * high, 1.7 * r ], [ 0.98 * high, 1.7 * r ] ), [ 1.03 * high, 1.2 * r ], [ 1.07 * high, 1.9 * r ], [ 1.17 * high, 2 * r ], [ 1.24 * high, 1.1 * r ], [ 1.27 * high, 0 ] ] }, { room: [ 1.4 * high, 5 * r, 5 * r ], net: Math.min( net, 0.5 * r ) } ), times: places( n, a, b ).flatMap( ( t ) => [ 1, - 1 ].map( ( s ) => ( { at: [ t * L, at( t, 2 ), s * ( at( t, 1 ) + z ) ] as const, turn: [ 0, 0, Math.PI / 2 ] as const } ) ) ) };

	}
	if ( awning ) {

		// ( a mat bent over hoops, from one side of the rim to the other )
		const { between: [ a, b ], high, of: mat, hoops } = awning, m = ( a + b ) / 2, l = ( b - a ) * L, R = at( m, 1 ) - 0.2 * wall, y = at( m, 2 ), t = 0.012, squash = high / R, bow = ( x: number, r: number, thick: number ): Placed => ( { form: { kind: 'limb', line: Array.from( { length: 15 }, ( _, k ) => { const q = Math.PI * k / 14; return [ x, squash * r * Math.sin( q ), r * Math.cos( q ), thick ]; } ) } } );
		pieces.awning = { ...made( mat, { kind: 'joined', of: [ { form: { kind: 'turned', hollow: true, line: twice( [ - l / 2, R - t ], [ - l / 2, R ], [ l / 2, R ], [ l / 2, R - t ] ), section: Array.from( { length: 48 }, ( _, k ): Point => { const q = TAU * k / 48; return [ Math.cos( q ), squash * Math.sin( q ) ]; } ) }, carved: put( filling( mat, [ { as: 'net', every: 0.03 } ], [ TAU * R, l ] ), 'carved', 'round' ) }, { form: { kind: 'box', size: [ 2 * l, 4 * high, 4 * R ] }, at: [ 0, - 2 * high, 0 ], less: true } ] }, { net: Math.min( net, 0.005 ) } ), at: [ m * L, y, 0 ] };
		pieces.hoops = { ...made( hoops, { kind: 'joined', of: [ bow( 0, R + 0.004, 0.011 ) ] }, { room: [ 0.1, 2 * high, 2 * R ], net: 0.004 } ), times: places( Math.max( 2, Math.round( l / 0.42 ) ), a, b ).map( ( u ) => ( { at: [ u * L, y, 0 ] as const } ) ) };

	}
	cabins.forEach( ( { at: t, of: c }, k ) => Object.assign( pieces, shifted( `cabin${ k }`, cabinOf( c ).pieces, [ t * L, deck?.at ?? 0, 0 ] ) ) );
	oars.forEach( ( { from, to, of: wood }, k ) => { const d = [ 0, 1, 2 ].map( ( e ) => to[ e ] - from[ e ] ), l = Math.hypot( ...d ), way = d.map( ( v ) => v / l ) as Vec, up: Vec = [ - way[ 1 ] * way[ 0 ], 1 - way[ 1 ] ** 2, - way[ 1 ] * way[ 2 ] ], q = Math.hypot( ...up ); pieces[ `oar${ k }` ] = { ...made( wood, { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'limb', line: [ [ 0, 0, 0, 0.017 ], [ 0.1 * l, 0, 0, 0.018 ], [ 0.4 * l, 0, 0, 0.021 ], [ 0.72 * l, 0, 0, 0.018 ] ] } }, { form: { kind: 'lofted', side: [ 0, 0, 1 ], square: 2.4, ends: [ 'round', 'round' ], line: [ [ 0.6 * l, 0, 0, 0.018, 0.017, 0.017 ], [ 0.72 * l, 0, 0, 0.045, 0.012, 0.012 ], [ 0.85 * l, 0, 0, 0.062, 0.009, 0.009 ], [ 0.98 * l, 0, 0, 0.066, 0.007, 0.007 ], [ l, 0, 0, 0.05, 0.003, 0.003 ] ] } } ] }, { room: [ 1.05 * l, 0.06, 0.16 ], net: 0.004 } ), at: from, turn: turnTo( way, [ up[ 0 ] / q, up[ 1 ] / q, up[ 2 ] / q ] ) }; } );
	return { pieces, down: [ 0, - 1, 0 ], grips: {} };

}

/** A cabin on a frame with two wheels, and two poles ahead for whatever draws it. */
export interface Carriage { cabin: Cabin; frame: Look; metal: Stuff; wheel: { r: number; spokes: number }; poles: number; net: number }
export function carriageOf( { cabin, frame, metal, wheel: { r: R, spokes }, poles, net }: Carriage ): Item {

	const [ a, b ] = [ cabin.size[ 0 ] / 2, cabin.size[ 1 ] / 2 ], floor = 1.12 * R, w = 0.055, out = b + 0.2, w2 = w / 2, hub: Point[] = [ [ - 0.13, 0 ], ...twice( [ - 0.13, 0.055 ] ), [ - 0.07, 0.075 ], [ 0, 0.095 ], [ 0.07, 0.075 ], ...twice( [ 0.13, 0.055 ] ), [ 0.13, 0 ] ], spoke = ( q: number ): Placed => ( { form: { kind: 'limb', line: [ [ 0.05, 0.022 ], [ 0.35 * R, 0.017 ], [ 0.7 * R, 0.0155 ], [ 0.93 * R, 0.02 ] ].map( ( [ r, k ] ) => [ 0, r * Math.cos( q ), r * Math.sin( q ), k ] ) } } );
	const pole = ( s: number ): Placed => ( { form: { kind: 'limb', line: [ [ - a, floor - 0.1, 0.034 ], [ 0.8 * a, floor - 0.1, 0.036 ], [ a + 0.35 * poles, floor - 0.06, 0.034 ], [ a + 0.8 * poles, floor + 0.12, 0.028 ], [ a + poles, floor + 0.13, 0.024 ] ].map( ( [ x, y, r ] ) => [ x, y, s * ( b - 0.1 ), r ] ) } } );
	const pieces: Pieces = {
		wheels: { ...made( frame, { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'turned', hollow: true, line: twice( [ - w2, 0.88 * R ], [ - w2, 0.985 * R ], [ w2, 0.985 * R ], [ w2, 0.88 * R ] ) } }, { form: { kind: 'turned', line: hub } }, ...Array.from( { length: spokes }, ( _, k ) => spoke( TAU * k / spokes ) ), { form: { kind: 'turned', line: twice( [ - 0.2, 0 ], [ - 0.2, 0.03 ], [ 0.2, 0.03 ], [ 0.2, 0 ] ) }, less: true } ] }, { room: [ 0.4, 2.1 * R, 2.1 * R ], net: 0.6 * net } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ 0, R, s * out ] as const, turn: [ 0, Math.PI / 2, 0 ] as const } ) ) },
		tyres: { ...made( metal, { kind: 'turned', hollow: true, line: twice( [ - 0.94 * w2, 0.98 * R ], [ - 0.94 * w2, R ], [ 0.94 * w2, R ], [ 0.94 * w2, 0.98 * R ] ) }, { net: 0.6 * net } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ 0, R, s * out ] as const, turn: [ 0, Math.PI / 2, 0 ] as const } ) ) },
		axle: { ...made( metal, { kind: 'turned', line: [ [ - out - 0.17, 0 ], ...twice( [ - out - 0.17, 0.045 ], [ - out - 0.12, 0.045 ], [ - out - 0.12, 0.031 ], [ out + 0.12, 0.031 ], [ out + 0.12, 0.045 ], [ out + 0.17, 0.045 ] ), [ out + 0.17, 0 ] ] }, { net: 0.6 * net } ), at: [ 0, R, 0 ], turn: [ 0, Math.PI / 2, 0 ] },
		poles: made( frame, { kind: 'joined', of: [ pole( 1 ), pole( - 1 ), { form: { kind: 'limb', line: [ - 1, 0, 1 ].map( ( u ) => [ a + 0.96 * poles, floor + 0.13, 1.05 * u * ( b - 0.1 ), 0.024 ] ) } } ] }, { room: [ 2 * a + 2 * poles, 0.3, 2 * b ], net: 0.6 * net } ),
		bed: { ...made( frame, { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'box', size: [ 2 * a + 0.34, 0.07, 2 * b + 0.16 ] } }, ...[ - 0.8, 0, 0.8 ].map( ( u ): Placed => ( { form: { kind: 'box', size: [ 0.09, 0.1, 2 * b + 0.06 ] }, at: [ u * a, - 0.07, 0 ] } ) ), { form: { kind: 'box', size: [ 0.16, 0.16, 0.12 ] }, at: [ 0, - 0.1, b - 0.12 ] }, { form: { kind: 'box', size: [ 0.16, 0.16, 0.12 ] }, at: [ 0, - 0.1, 0.12 - b ] } ] }, { room: [ 2.4 * a, 0.2, 2.4 * b ], net } ), at: [ 0, floor - 0.035, 0 ] },
		...shifted( 'cabin', cabinOf( cabin ).pieces, [ 0, floor, 0 ] ),
	};
	return { pieces, down: [ 0, - 1, 0 ], grips: {} };

}
