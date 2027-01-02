// Shapes to lay the ground and the rock faces on, for looking at them alone: export.mjs --on <name>.
//
// A land is what a scene kneads: heights, the water, where people walk, where the wood stands, and rough rocks
// that stand on it, each with the kind of rock it is made of; `bed` is the kind that shows where the land is
// too steep for loose ground; `ground` names the surfaces it has, if they are not the common ones ( game/content/ground/Loose.ts ). x goes to the right, z
// toward the viewer.
const { noise3, smoothstep } = await import( new URL( '../../../packages/render/util/noise.ts', import.meta.url ) ), { LOOSE_GROUND } = await import( new URL( '../../content/ground/index.ts', import.meta.url ) );

const roll = ( list, x, z, s = 0 ) => list.reduce( ( y, [ length, high ] ) => y + high * noise3( x / length + s, 0.7 + s, z / length - s ), 0 );
/** How far a point is from a line of points [ x, z ]. */
const off = ( line, x, z ) => {

	let d = Infinity;
	for ( let i = 1; i < line.length; i ++ ) {

		const [ a, b ] = line[ i - 1 ], [ c, e ] = line[ i ], t = Math.max( 0, Math.min( 1, ( ( x - a ) * ( c - a ) + ( z - b ) * ( e - b ) ) / ( ( c - a ) ** 2 + ( e - b ) ** 2 ) ) );
		d = Math.min( d, Math.hypot( x - a - t * ( c - a ), z - b - t * ( e - b ) ) );

	}
	return d;

};
/** A trodden way along a line, `half` metres to each side. */
const way = ( line, half, s = 0 ) => ( x, z ) => 1 - smoothstep( 0.55 * half, 1.35 * half, off( line, x, z ) + roll( [ [ 1.1, 0.25 ], [ 0.4, 0.12 ] ], x, z, s ) );
/** A rough block round a place: half its length, height and breadth, how round its corners are, metres, and how it is turned. */
const block = ( [ X, Y, Z ], half, round, turn = 0, lumps = 0.12 ) => {

	const c = Math.cos( turn ), t = Math.sin( turn );
	return ( x, y, z ) => {

		const p = [ ( x - X ) * c - ( z - Z ) * t, y - Y, ( x - X ) * t + ( z - Z ) * c ], q = p.map( ( v, k ) => Math.abs( v ) - half[ k ] + round );
		return Math.hypot( ...q.map( ( v ) => Math.max( v, 0 ) ) ) + Math.min( Math.max( ...q ), 0 ) - round + lumps * noise3( x / half[ 0 ] + X, y / half[ 0 ], z / half[ 0 ] + Z );

	};

};
const around = ( [ X, Y, Z ], half, by = 0.35 ) => { const r = Math.max( half[ 0 ], half[ 2 ] ) + by; return [ X - r, X + r, Y - half[ 1 ] - by, Y + half[ 1 ] + by, Z - r, Z + r ]; };
const rock = ( kind, seed, at, half, round, turn, lumps ) => ( { kind, seed, body: block( at, half, round, turn, lumps ), box: around( at, half ) } );

const cove = ( () => {

	const inland = ( x, z ) => 3.2 + 0.42 * x - 0.9 * z + roll( [ [ 7, 1.9 ], [ 2.6, 0.5 ] ], x, z, 3 );
	const height = ( x, z ) => {

		const s = inland( x, z ), wall = 2.3 * smoothstep( 11.3, 12.5, s + roll( [ [ 3.4, 1.3 ], [ 1.1, 0.35 ] ], x, z, 11 ) ) * smoothstep( - 7, - 3.5, x );
		return ( s < 0 ? - 1.1 * ( 1 - Math.exp( s / 7 ) ) : 0.62 * smoothstep( 0, 9, s ) * 1.5 + 0.03 * Math.max( 0, s - 6 ) ) + wall + roll( [ [ 4.6, 0.16 ], [ 1.8, 0.05 ] ], x, z, 7 ) * smoothstep( - 2, 4, s );

	};
	return {
		box: [ - 13, 13, - 12.5, 8.5 ], bed: 'limestone',
		land: { height, water: 0, waves: 0.12, walked: way( [ [ 0.5, 3 ], [ - 0.6, - 0.5 ], [ - 2.6, - 3.6 ], [ - 6.4, - 6.6 ], [ - 9.5, - 12 ] ], 0.62 ), wood: ( x, z ) => smoothstep( 6.6, 10.5, inland( x, z ) + roll( [ [ 3.1, 1.6 ] ], x, z, 5 ) ) },
		rocks: [ rock( 'reef', 3, [ - 4.6, 0.12, 2.4 ], [ 1.5, 0.5, 0.95 ], 0.35, 0.5 ), rock( 'limestone', 5, [ 5.4, 1.1, - 2.6 ], [ 1, 0.62, 0.8 ], 0.4, 1.1 ) ],
	};

} )();

/** Where a brook runs into the sea, past a yard of hard gravel. */
const mouth = ( () => {

	const run = [ [ - 5.2, - 14 ], [ - 3.4, - 9 ], [ - 0.2, - 5.4 ], [ 1.4, - 2 ], [ 4.6, 0.6 ], [ 8.6, 2.2 ], [ 14, 3.4 ] ], bed = ( x, z ) => off( run, x, z ) + roll( [ [ 2.3, 0.5 ], [ 0.8, 0.16 ] ], x, z, 21 );
	const inland = ( x, z ) => 3 - 0.78 * x - 0.42 * z + roll( [ [ 7.5, 2 ], [ 2.4, 0.5 ] ], x, z, 13 );
	const height = ( x, z ) => {

		const s = inland( x, z ), wall = 2.7 * smoothstep( 13.2, 14.3, s + roll( [ [ 3, 1.2 ], [ 1, 0.3 ] ], x, z, 17 ) ) * ( 1 - smoothstep( - 5.4, - 3.4, x - 0.25 * z ) );
		const y = ( s < 0 ? - 1 * ( 1 - Math.exp( s / 6 ) ) : 0.85 * smoothstep( 0, 10, s ) + 0.03 * Math.max( 0, s - 6 ) ) + roll( [ [ 4.2, 0.18 ], [ 1.6, 0.05 ] ], x, z, 27 ) * smoothstep( - 2, 4, s ), t = 1 - smoothstep( 0.55, 2.3, bed( x, z ) );
		return y + ( Math.min( y, - 0.2 - 0.12 * noise3( x / 1.7, 3.1, z / 1.7 ) ) - y ) * t + wall;

	};
	return {
		box: [ - 13, 13, - 12.5, 8.5 ], bed: 'limestone',
		land: {
			height, water: 0, waves: 0.12, walked: way( [ [ - 13, - 1.4 ], [ - 7, - 0.8 ], [ - 2.2, - 2.6 ], [ 0.6, - 3.6 ], [ 4, - 6.6 ], [ 8.4, - 12 ] ], 0.62, 3 ),
			washed: ( x, z ) => ( 1 - smoothstep( 1.1, 2.7, bed( x, z ) ) ) * smoothstep( - 2.4, 0.4, inland( x, z ) ),
			wood: ( x, z ) => smoothstep( 6.4, 10, inland( x, z ) + roll( [ [ 3.1, 1.8 ] ], x, z, 15 ) ) * smoothstep( 2.6, 4.2, Math.hypot( x + 7.4, z - 4 ) ),
			asked: { gravel: ( x, z ) => 1 - smoothstep( 1.5, 3.8, Math.hypot( x + 7.4, z - 4 ) + roll( [ [ 1.6, 0.7 ], [ 0.5, 0.25 ] ], x, z, 33 ) ) },
		},
		rocks: [
			rock( 'stream-rock', 1, [ 0.6, 0.02, - 5.4 ], [ 0.6, 0.42, 0.45 ], 0.36, 0.4 ), rock( 'stream-rock', 2, [ - 2.6, 0.02, - 8.2 ], [ 0.8, 0.5, 0.6 ], 0.44, 1.3 ), rock( 'stream-rock', 3, [ 3, - 0.08, - 1.3 ], [ 0.45, 0.32, 0.34 ], 0.28, 2.2 ),
			rock( 'limestone', 7, [ 3.4, 0.75, - 8.2 ], [ 1.1, 0.7, 0.8 ], 0.35, 0.5 ), rock( 'reef', 4, [ 7.4, 0.06, - 1.6 ], [ 1.2, 0.5, 0.85 ], 0.3, 2.5 ),
		],
	};

} )();

/** A point between two shallows, with old reef round it and a high wall behind. */
const point = ( () => {

	const inland = ( x, z ) => 6.4 - 0.85 * Math.hypot( ( x - 2.4 ) * 0.9, Math.max( 0, z + 5 ) * 0.72 ) + roll( [ [ 6, 1.7 ], [ 2.2, 0.5 ] ], x, z, 43 );
	const height = ( x, z ) => {

		const s = inland( x, z ), wall = 6.5 * smoothstep( 8.2, 10.6, - z + roll( [ [ 5, 1.9 ], [ 1.7, 0.5 ] ], x, z, 47 ) );
		return ( s < 0 ? - 2.4 * ( 1 - Math.exp( s / 4.4 ) ) : 0.95 * smoothstep( 0, 8, s ) ) + roll( [ [ 4, 0.16 ], [ 1.5, 0.05 ] ], x, z, 37 ) * smoothstep( - 2, 3, s ) + wall;

	};
	return {
		box: [ - 13, 13, - 12.5, 8.5 ], bed: 'cliff',
		land: {
			height, water: 0, waves: 0.12, walked: way( [ [ - 1.2, 1.2 ], [ 0.6, - 2 ], [ 1.4, - 4.4 ], [ 5, - 6.6 ], [ 13, - 7.6 ] ], 0.6, 7 ), wood: ( x, z ) => Math.max( smoothstep( 4.4, 6.4, inland( x, z ) + roll( [ [ 2.8, 1.2 ] ], x, z, 35 ) ), smoothstep( 9.8, 11, - z ) ),
			asked: { 'reef-rubble': ( x, z ) => 2.6 - 2.6 * smoothstep( 0.2, 1.5, Math.hypot( ( x - 5.2 ) * 0.7, z + 0.6 ) + roll( [ [ 0.9, 0.5 ] ], x, z, 39 ) ) },
		},
		rocks: [
			rock( 'reef', 6, [ 7.6, 0.1, 2.2 ], [ 1.7, 0.6, 1.1 ], 0.3, 0.7 ), rock( 'dry-reef', 2, [ - 2.6, 0.5, - 1.6 ], [ 1.1, 0.5, 0.75 ], 0.35, 0.3 ),
			rock( 'reef', 9, [ - 9.4, - 0.25, - 2.6 ], [ 1.5, 0.75, 1 ], 0.3, 2.9 ),
		],
	};

} )();

/** The four simple shapes every rock face has to look good on, one set of numbers for all: a boulder, a low step, an upright
 * wall and a pillar, in a row on even ground; in the `shallows` they stand in water, in the `deep` under it, and the `cliffs` are `k` times as large; so are the `crags`, on
 * a mountain's bare earth. */
const row = ( water, k = 1, ground ) => {

	const height = ( x, z ) => k * roll( [ [ 3.1, 0.07 ], [ 1.1, 0.03 ] ], x / k, z / k, 5 ), sized = ( v ) => v.map( ( a ) => a * k );
	const shape = ( at, half, round, turn, box, lumps = 0.12 ) => ( { body: block( sized( at ), sized( half ), round * k, turn, lumps * k ), box: sized( box ) } );
	return {
		box: sized( [ - 8.4, 8.4, - 3.4, 3.6 ] ), ...( ground && { ground } ), land: water === undefined ? { height, wood: () => 0.55 } : { height, water, waves: 0.06 * k },
		rocks: [
			shape( [ - 6, 0.62, 0.2 ], [ 1.25, 0.85, 1 ], 0.62, 0.3, [ - 7.7, - 4.3, - 0.5, 1.9, - 1.6, 1.9 ] ),
			shape( [ - 2.4, 0.02, - 0.9 ], [ 1.5, 0.62, 1.3 ], 0.16, 0.1, [ - 4.3, - 0.5, - 0.5, 1.1, - 2.6, 0.8 ], 0.16 ),
			shape( [ 1.9, 1, - 1.1 ], [ 1.75, 2.1, 0.8 ], 0.2, - 0.1, [ - 0.2, 4, - 0.5, 3.9, - 2.3, 0.1 ], 0.16 ),
			shape( [ 5.8, 1.1, 0 ], [ 0.72, 2.2, 0.66 ], 0.42, 0.4, [ 4.6, 7, - 0.5, 4, - 1.2, 1.2 ] ),
		],
	};

};

/** Even ground with one surface on all of it, to look at that alone: `only-<surface>`. What the sea or a stream has laid lies in
 * some water, soil under trees, and what is trodden is walked on. Of a rubble, a low heap in the middle. */
const only = ( name ) => {

	const water = { 'sea-bed': 0.45, 'wet-sand': - 0.05, pebbles: - 0.05 }[ name ], under = { 'reef-rubble': 'dry-sand', 'limestone-rubble': 'soil' }[ name ], all = ( k ) => () => name === k ? 1 : 0;
	// (the common ones, or another's: then it has that surface alone)
	const known = [ ...LOOSE_GROUND.surfaces.map( ( s ) => s.name ), ...LOOSE_GROUND.stones.map( ( s ) => s.kind ) ].includes( name );
	const heap = ( x, z, from, to ) => 1 - smoothstep( from, to, Math.hypot( 0.4 * x, 0.8 * z ) + roll( [ [ 1.6, 0.7 ], [ 0.6, 0.25 ] ], x, z, 29 ) );
	return {
		box: [ - 11, 11, - 9, 9 ], ...( known ? {} : { ground: [ name ] } ),
		land: {
			height: ( x, z ) => roll( [ [ 6, 0.3 ], [ 2.2, 0.07 ], [ 0.7, 0.02 ] ], x, z, 9 ) + ( under ? 0.3 * heap( x, z, 0.1, 2.3 ) : 0 ), ...( water === undefined ? {} : { water, waves: name === 'pebbles' ? 0.02 : 0.12 } ),
			wood: all( 'wood-soil' ), walked: all( 'trodden-soil' ), washed: all( 'pebbles' ), asked: under ? { [ under ]: () => 1, [ name ]: ( x, z ) => 2.3 * heap( x, z, - 0.5, 3.8 ) } : { [ name ]: () => 1 },
		},
		rocks: [],
	};

};

/** A way of a surface that winds through others, `way:<surface>[:<beside it>…]`, or up a slope, `stair:<surface>…`. */
const winding = ( name, beside, slope ) => {

	const half = 1.25, line = ( z ) => 0.5 * z + 1.5 * Math.sin( z / 5.5 ), lean = ( z ) => 0.5 + 1.5 / 5.5 * Math.cos( z / 5.5 ), long = [ 0 ], FROM = - 24, STEP = 0.1;
	for ( let z = FROM; z < 24; z += STEP ) long.push( long.at( - 1 ) + STEP * Math.hypot( 1, lean( z + STEP / 2 ) ) );
	const along = ( z ) => { const t = ( z - FROM ) / STEP, i = Math.max( 0, Math.min( long.length - 2, Math.floor( t ) ) ); return long[ i ] + ( long[ i + 1 ] - long[ i ] ) * ( t - i ); }, middle = along( 0 );
	// (a place's own two measures there: how far along the way it is, away from the viewer, and how far aside)
	const way = ( x, z, out ) => { const l = lean( z ), d = Math.hypot( 1, l ), off = x - line( z ); out[ 0 ] = middle - along( z ) - off * l / d; out[ 1 ] = off / d; }, at = new Float64Array( 2 );
	const aside = ( x, z ) => { way( x, z, at ); return Math.abs( at[ 1 ] ); };
	return {
		box: [ - 11, 11, - 9, 9 ], ground: [ name, ...beside ],
		land: {
			way, asked: { [ name ]: ( x, z ) => 1 - smoothstep( half - 0.25, half + 0.25, aside( x, z ) + roll( [ [ 1.3, 0.12 ], [ 0.4, 0.06 ] ], x, z, 3 ) ), ...( beside.length > 1 ? { [ beside[ 0 ] ]: ( x, z ) => ( 1 - smoothstep( half + 0.1, half + 1.3, aside( x, z ) + roll( [ [ 1.6, 0.5 ], [ 0.5, 0.25 ] ], x, z, 23 ) ) ) } : {} ) },
			height: ( x, z ) => { way( x, z, at ); const off = smoothstep( half, half + 1.6, Math.abs( at[ 1 ] ) ), own = slope * at[ 0 ]; return own + off * ( roll( [ [ 6, 0.5 ], [ 2.2, 0.14 ] ], x, z, 9 ) + 0.1 * ( slope ? 1 : 0.3 ) ); },
		},
		rocks: [],
	};

};

/** The way up to a gate that stands level round the origin and looks toward the viewer: two flights of steps and the landings under them, `approach`; the same with old steps in moss, `approach-mossy`; and one that bends, along a bank with rocks on the left and with nothing on its right, `approach-bent`. */
const approach = ( bent, mossy ) => {

	const half = 2.9, centre = bent ? ( z ) => 5.2 * smoothstep( 14, 44, z ) - 2.2 * smoothstep( 40, 54, z ) : () => 0;
	const climb = ( z ) => - 0.4 * ( Math.max( 0, Math.min( 13, z - 9 ) ) + Math.max( 0, Math.min( 13, z - 25 ) ) );
	const FROM = - 30, STEP = 0.1, long = [ 0 ], lean = ( z ) => ( centre( z + 0.05 ) - centre( z - 0.05 ) ) / 0.1;
	for ( let z = FROM; z < 64; z += STEP ) long.push( long.at( - 1 ) + STEP * Math.hypot( 1, lean( z + STEP / 2 ) ) );
	const along = ( z ) => { const t = ( z - FROM ) / STEP, i = Math.max( 0, Math.min( long.length - 2, Math.floor( t ) ) ); return long[ i ] + ( long[ i + 1 ] - long[ i ] ) * ( t - i ); }, middle = along( 0 );
	const way = ( x, z, out ) => { const l = lean( z ), d = Math.hypot( 1, l ), off = x - centre( z ); out[ 0 ] = middle - along( z ) - off * l / d; out[ 1 ] = off / d; }, at = new Float64Array( 2 );
	// (a step is level from side to side of the way, so where the way turns the slope turns with it)
	const level = ( x, z ) => { const l = lean( z ); return z + 4.5 * Math.tanh( ( x - centre( z ) ) / 4.5 ) * l / ( 1 + l * l ); };
	const aside = ( x, z ) => { way( x, z, at ); return at[ 1 ]; }, open = ( z ) => smoothstep( 6, 11, z );      // (the gate has a terrace of its own)
	const on = ( x, z ) => open( z ) * ( 1 - smoothstep( half - 0.12, half + 0.12, Math.abs( aside( x, z ) ) + roll( [ [ 1.3, 0.1 ], [ 0.4, 0.05 ] ], x, z, 3 ) ) );
	const bank = ( x, z ) => {

		const a = aside( x, z ), off = open( z ) * smoothstep( half, half + 1.8, Math.abs( a ) ), wild = roll( [ [ 9, 0.7 ], [ 3.2, 0.24 ], [ 1.1, 0.06 ] ], x, z, 9 );
		if ( ! bent ) return off * ( wild + 0.15 );
		// (it falls away beside the way, and further off where the gate's terrace needs the room)
		const edge = half + 3.4 + 19 * ( 1 - smoothstep( 9, 25, z ) );
		return off * ( wild + ( a < 0 ? 2.3 * smoothstep( half + 0.5, half + 7.5, - a + roll( [ [ 4, 1.1 ], [ 1.4, 0.35 ] ], x, z, 14 ) ) + 0.1 * Math.max( 0, - a - 7 ) : - 0.1 - 9 * smoothstep( edge, edge + 7.6, a + roll( [ [ 5, 2 ], [ 1.7, 0.6 ] ], x, z, 19 ) ) ) );

	};
	return {
		box: [ - 26, 26, - 12, 54 ], ground: mossy ? [ 'wild-steps', 'moss-ground', 'turf-earth' ] : [ 'stone-steps', 'turf-earth' ],
		land: {
			way, height: ( x, z ) => climb( level( x, z ) ) + bank( x, z ),
			asked: { [ mossy ? 'wild-steps' : 'stone-steps' ]: on, ...( mossy ? { 'moss-ground': ( x, z ) => smoothstep( 0.36, 0.6, 0.5 + roll( [ [ 4.2, 0.5 ], [ 1.3, 0.2 ], [ 0.4, 0.08 ] ], x, z, 31 ) + 0.5 * ( 1 - smoothstep( half, half + 2.6, Math.abs( aside( x, z ) ) ) ) ) } : {} ) },
		},
		rocks: bent ? [
			rock( 'shelf-rock', 3, [ - 5.6, - 9.3, 35.5 ], [ 1.9, 2.1, 1.5 ], 0.5, 0.35, 0.3 ), rock( 'shelf-rock', 5, [ 9.9, - 9.6, 32.5 ], [ 2.5, 2.7, 2.1 ], 0.55, 0.7, 0.35 ),
			rock( 'shelf-rock', 7, [ - 6.4, - 4.6, 23.5 ], [ 2.2, 2.4, 1.6 ], 0.5, 0.2, 0.3 ), rock( 'shelf-rock', 9, [ 9.8, - 6, 21.5 ], [ 2.4, 3, 1.9 ], 0.5, 0.8, 0.3 ), rock( 'shelf-rock', 11, [ 25.4, - 4.4, 14 ], [ 3.8, 3.7, 2.8 ], 0.6, 0.5, 0.4 ),
		] : [],
	};

};

const LANDS = { cove, mouth, point, plain: row(), shallows: row( 0.24 ), deep: row( 3.6 ), cliffs: row( 1.4, 7 ), crags: row( undefined, 7, [ 'summit-earth' ] ), approach: approach( false, false ), 'approach-mossy': approach( false, true ), 'approach-bent': approach( true, true ) };

/** A land by its name. */
export function landOf( name ) {

	const [ kind, what, ...beside ] = name.split( ':' );
	const land = LANDS[ name ] ?? ( name.startsWith( 'only-' ) ? only( name.slice( 5 ) ) : kind === 'way' || kind === 'stair' ? winding( what, beside.length ? beside : [ 'turf-earth' ], kind === 'stair' ? 0.44 : 0 ) : null );
	if ( ! land ) throw new Error( `no land '${ name }' (${ Object.keys( LANDS ).join( ', ' ) }, only-<surface>, way:<surface>[:<beside it>…], stair:<surface>[:…])` );
	return land;

}
