// Shapes to lay the ground and the rock faces on, for looking at them alone: export.mjs --on <name>.
//
// A land is what a scene kneads: heights, the water, where people walk, where the wood stands, and rough rocks
// that stand on it, each with the kind of rock it is made of; `bed` is the kind that shows where the land is
// too steep for loose ground. x goes to the right, z toward the viewer.
const { noise3, smoothstep } = await import( new URL( '../../../packages/render/util/noise.ts', import.meta.url ) );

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
		box: [ - 13, 13, - 12.5, 8.5 ], bed: 'mossy-ledges',
		land: { height, water: 0, waves: 0.12, walked: way( [ [ 0.5, 3 ], [ - 0.6, - 0.5 ], [ - 2.6, - 3.6 ], [ - 6.4, - 6.6 ], [ - 9.5, - 12 ] ], 0.62 ), wood: ( x, z ) => smoothstep( 6.6, 10.5, inland( x, z ) + roll( [ [ 3.1, 1.6 ] ], x, z, 5 ) ) },
		rocks: [ rock( 'reef-shelf', 3, [ - 4.6, 0.12, 2.4 ], [ 1.5, 0.5, 0.95 ], 0.35, 0.5 ), rock( 'mossy-ledges', 5, [ 5.4, 1.1, - 2.6 ], [ 1, 0.62, 0.8 ], 0.4, 1.1 ) ],
	};

} )();

/** The four simple shapes every rock face has to look good on, one set of numbers for all: a boulder, a low step, an upright
 * wall and a pillar, in a row on even ground; in the `shallows` they stand in water. */
const row = ( water ) => {

	const height = ( x, z ) => roll( [ [ 3.1, 0.07 ], [ 1.1, 0.03 ] ], x, z, 5 );
	return {
		box: [ - 8.4, 8.4, - 3.4, 3.6 ], land: water === undefined ? { height, wood: () => 0.55 } : { height, water, waves: 0.06 },
		rocks: [
			{ body: block( [ - 6, 0.62, 0.2 ], [ 1.25, 0.85, 1 ], 0.62, 0.3 ), box: [ - 7.7, - 4.3, - 0.5, 1.9, - 1.6, 1.9 ] },
			{ body: block( [ - 2.4, 0.02, - 0.9 ], [ 1.5, 0.62, 1.3 ], 0.16, 0.1, 0.16 ), box: [ - 4.3, - 0.5, - 0.5, 1.1, - 2.6, 0.8 ] },
			{ body: block( [ 1.9, 1, - 1.1 ], [ 1.75, 2.1, 0.8 ], 0.2, - 0.1, 0.16 ), box: [ - 0.2, 4, - 0.5, 3.5, - 2.3, 0.1 ] },
			{ body: block( [ 5.8, 1.1, 0 ], [ 0.72, 2.2, 0.66 ], 0.42, 0.4 ), box: [ 4.6, 7, - 0.5, 3.7, - 1.2, 1.2 ] },
		],
	};

};

export const LANDS = { cove, plain: row(), shallows: row( 0.24 ) };
