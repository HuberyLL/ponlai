// Stretches of sea floor to try the reef on: the shape of the rock and the lie of the sand, nothing
// else. What grows there, and where, is the generator's.
const packages = new URL( '../../../packages/', import.meta.url ).pathname;
const { mulberry32, noise3, smoothstep } = await import( `${ packages }render/util/noise.ts` );
const { whaleForm } = await import( `${ packages }render/reef/Bones.ts` );
const { bones, whale } = await import( `${ packages }island/reef/Whale.ts` );

/** A body of round masses grown into one another; each: its middle, its half axes, how far it is turned about the upright. */
function masses( list, blend = 0.09 ) {

	const all = list.map( ( [ at, half, turn = 0 ] ) => ( { at, half, c: Math.cos( turn ), s: Math.sin( turn ), least: Math.min( ...half ), most: Math.max( ...half ) } ) ), known = new Map(), wide = 0.5;
	// (what lies far behind the nearest adds nothing to it: each cell of the water knows which count there)
	const near = ( x, y, z ) => {

		const i = Math.floor( x / wide ), j = Math.floor( y / wide ), k = Math.floor( z / wide ), key = ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512;
		let some = known.get( key );
		if ( some === undefined ) {

			const away = all.map( ( { at } ) => Math.hypot( ( i + 0.5 ) * wide - at[ 0 ], ( j + 0.5 ) * wide - at[ 1 ], ( k + 0.5 ) * wide - at[ 2 ] ) ), least = Math.min( ...away );
			known.set( key, some = all.filter( ( { most }, q ) => away[ q ] - most < least + 14 * blend + 1.74 * wide ) );

		}
		return some;

	};
	return ( x, y, z ) => {

		let sum = 0;
		for ( const { at, half, c, s, least } of near( x, y, z ) ) {

			const dx = x - at[ 0 ], dy = y - at[ 1 ], dz = z - at[ 2 ], a = ( dx * c + dz * s ) / half[ 0 ], b = dy / half[ 1 ], d = ( dz * c - dx * s ) / half[ 2 ];
			const k = Math.sqrt( a * a + b * b + d * d ), u = a / half[ 0 ], v = b / half[ 1 ], w = d / half[ 2 ], g = Math.sqrt( u * u + v * v + w * w ) || 1e-6;
			sum += Math.exp( - Math.max( - 20 * blend, k < 0.3 ? - least * ( 1 - k ) : k * ( k - 1 ) / g ) / blend );

		}
		return - blend * Math.log( sum + 1e-12 );

	};

}

/** What is left of a body once others are cut out of it, the rim rounded over so many metres. */
const carved = ( body, cut, soft ) => ( x, y, z ) => {

	const d = body( x, y, z ), h = - cut( x, y, z );
	return Math.max( d, h ) + soft * Math.log1p( Math.exp( - Math.abs( d - h ) / soft ) );

};

/** Masses strewn over a stretch of floor, now and then with a shelf out to one side near the top. `room( x, z )`: how wide one may be there, metres, 0 for none. */
function strewn( seed, low, high, tries, room, tall = [ 0.5, 1 ] ) {

	const rng = mulberry32( seed ), out = [], stand = [];
	for ( let k = 0; k < tries; k ++ ) {

		const x = low[ 0 ] + rng() * ( high[ 0 ] - low[ 0 ] ), z = low[ 1 ] + rng() * ( high[ 1 ] - low[ 1 ] ), r = room( x, z ) * ( 0.55 + 0.45 * rng() ), h = r * ( tall[ 0 ] + ( tall[ 1 ] - tall[ 0 ] ) * rng() ), turn = rng() * 6.283, shelf = rng();
		if ( r < 0.22 || stand.some( ( s ) => Math.hypot( s.x - x, s.z - z ) < 0.72 * ( s.r + r ) ) ) continue;
		stand.push( { x, z, r } );
		out.push( [ [ x, 0.2 * h, z ], [ r, h, r * ( 0.65 + 0.3 * rng() ) ], turn ] );
		if ( r > 0.45 && shelf < 0.7 ) out.push( [ [ x + 0.5 * r * Math.cos( turn ), 0.95 * h, z + 0.5 * r * Math.sin( turn ) ], [ 0.75 * r, 0.1 + 0.05 * rng(), 0.55 * r ], - turn ] );

	}
	return out;

}

/** How fine a large place's rock need be: as its own numbers ask near `eye`, and wider the further off, metres. */
const seenFrom = ( ...eyes ) => ( { cell: 0.016, fine: ( x, y, z ) => Math.min( 0.034, Math.max( 0.009, 0.0032 * Math.min( ...eyes.map( ( e ) => Math.hypot( x - e[ 0 ], y - e[ 1 ], z - e[ 2 ] ) ) ) ) ) } );

const patch = masses( [
	[ [ - 0.4, 0.05, - 0.7 ], [ 1.2, 0.66, 0.62 ], 0.1 ], [ [ - 1.35, 0.25, - 0.95 ], [ 0.75, 0.82, 0.6 ], - 0.3 ], [ [ 0.75, 0, - 0.75 ], [ 0.62, 0.44, 0.45 ], 0.4 ],
	[ [ - 0.35, 0.5, - 0.2 ], [ 0.5, 0.11, 0.36 ], 0.2 ], [ [ 0.98, 0, 0.3 ], [ 0.24, 0.2, 0.2 ], 0.5 ],
] );

// (a wall with a roof over its left half, a shelf on its right, and a root as thick as a man that comes down beside it)
const wall = masses( [
	[ [ - 0.3, 0.9, - 1.25 ], [ 1.75, 1.75, 0.8 ] ], [ [ - 0.85, 1.75, - 0.5 ], [ 0.95, 0.34, 0.78 ], 0.15 ], [ [ 0.62, 0.95, - 0.5 ], [ 0.55, 0.13, 0.36 ], - 0.2 ], [ [ - 0.2, 0, - 0.55 ], [ 1.45, 0.3, 0.42 ] ], [ [ 0.35, 1.55, - 0.75 ], [ 0.6, 0.24, 0.4 ], 0.3 ],
	[ [ 1.5, 1.1, - 0.15 ], [ 0.17, 2.3, 0.17 ], 0.4 ], [ [ 1.62, 0.1, - 0.2 ], [ 0.3, 0.34, 0.28 ] ],
], 0.07 );

// (a low stone to stand one coral on)
const stage = masses( [ [ [ 0, - 0.06, 0 ], [ 0.42, 0.17, 0.36 ], 0.3 ], [ [ 0.24, - 0.05, 0.14 ], [ 0.2, 0.12, 0.17 ] ] ], 0.05 );

const block = masses( [ [ [ 0, 0.3, - 0.5 ], [ 0.62, 0.56, 0.44 ] ], [ [ - 0.12, 0.66, - 0.14 ], [ 0.42, 0.12, 0.34 ], 0.15 ], [ [ 0.3, 0.04, 0 ], [ 0.24, 0.14, 0.2 ] ] ], 0.05 );

// (a channel of sand that winds between the tufts of a reef, with an arm to the right)
const winds = ( z ) => 0.75 * Math.sin( 0.62 * z + 0.9 ) + 0.3 * Math.sin( 1.7 * z ), beside = ( x, z ) => Math.min( Math.abs( x - winds( z ) ) - 0.62 - 0.2 * Math.sin( 0.9 * z + 1 ), x > winds( - 1.6 ) ? Math.abs( z + 1.6 - 0.35 * ( x - 1 ) ) - 0.38 : 9 );
const channels = masses( strewn( 11, [ - 5.4, - 6 ], [ 5.4, 3.4 ], 900, ( x, z ) => Math.min( 1.25, 1.1 * beside( x, z ) ) * smoothstep( - 0.55, 0.1, noise3( x * 0.42, 3, z * 0.42 ) ) ), 0.08 );

// (a wall as high as two men with ledges and a cave at its foot; at its end an arch that a boat could pass, the open water behind it)
const cliff = carved( masses( [
	[ [ - 4.3, 0.9, - 2.7 ], [ 1.7, 2.1, 1.35 ], 0.1 ], [ [ - 2.2, 1.1, - 3 ], [ 1.7, 2.35, 1.4 ], - 0.15 ], [ [ - 0.2, 0.9, - 2.7 ], [ 1.45, 2.15, 1.15 ], 0.2 ], [ [ - 3.3, 2.55, - 1.9 ], [ 1.25, 0.24, 0.95 ], 0.2 ], [ [ - 1.2, 1.75, - 1.75 ], [ 1.1, 0.2, 0.75 ], - 0.25 ], [ [ - 4.6, 1.35, - 1.5 ], [ 0.75, 0.17, 0.6 ], 0.1 ], [ [ 0.55, 2.3, - 1.8 ], [ 0.95, 0.22, 0.75 ], 0.3 ],
	[ [ 1.5, 2.55, - 2.05 ], [ 1.05, 0.55, 0.72 ], 0.25 ], [ [ 2.75, 2.75, - 1.8 ], [ 1.1, 0.46, 0.66 ], - 0.1 ], [ [ 3.8, 1.9, - 1.6 ], [ 0.72, 1.2, 0.68 ], 0.3 ], [ [ 4.05, 0.4, - 1.45 ], [ 0.85, 1.35, 0.8 ], - 0.2 ], [ [ 3.5, 0, - 0.75 ], [ 0.6, 0.42, 0.45 ], 0.4 ],
	[ [ - 2.9, 0, - 1 ], [ 1.1, 0.42, 0.55 ], 0.1 ], [ [ - 0.7, 0, - 1.15 ], [ 0.75, 0.5, 0.5 ], - 0.3 ], [ [ 1.7, - 0.05, - 0.2 ], [ 0.55, 0.38, 0.42 ], 0.5 ], [ [ - 4.6, 0, 0.35 ], [ 0.6, 0.45, 0.5 ] ],
], 0.09 ), masses( [ [ [ - 1.75, 0.55, - 1.35 ], [ 0.75, 0.6, 1.0 ], 0.2 ], [ [ - 3.7, 1.75, - 1.45 ], [ 0.6, 0.4, 0.55 ] ], [ [ 0.35, 1.35, - 1.55 ], [ 0.5, 0.45, 0.55 ], - 0.2 ] ], 0.05 ), 0.05 );

// (a wood of great weeds on low stones where the floor has fallen away, a winding edge to it; before that sand, and two tufts of the reef)
const falls = ( x, z ) => 0.85 * smoothstep( - 3.4, 3.6, z ) + 0.09 * noise3( x * 0.4, 4.2, z * 0.4 ), woodEdge = ( x ) => - 1.2 + 0.8 * Math.sin( 0.65 * x + 0.8 ) + 0.35 * Math.sin( 1.9 * x );
const wood = masses( [
	[ [ - 3.2, 0.62, 1.1 ], [ 1.15, 0.66, 0.85 ], 0.3 ], [ [ - 2.6, 1.12, 1.45 ], [ 0.75, 0.12, 0.55 ], - 0.2 ], [ [ - 4.4, 0.5, 0.5 ], [ 0.7, 0.75, 0.6 ] ], [ [ 3.7, 0.42, 0.1 ], [ 0.95, 0.55, 0.7 ], - 0.3 ], [ [ 4.5, 0.6, - 0.4 ], [ 0.7, 0.8, 0.6 ] ],
	...strewn( 23, [ - 5.4, - 6 ], [ 5.4, 0 ], 700, ( x, z ) => Math.min( 0.95, 0.9 * ( woodEdge( x ) - z ) + 0.15 ) * smoothstep( - 0.75, 0, noise3( x * 0.5, 7, z * 0.5 ) ), [ 0.35, 0.65 ] ),
], 0.08 );

// The wonders ( `weeds: false`: they stand far out, where none of the meadow or of the great weeds comes ).

/** A stone as the old gardens prized them: narrow at its foot and heavy at its head, bent, worn through with holes; `high` metres from end to end. */
function gardenStone( rng, at, high ) {

	const solid = [], holes = [], n = 6, bend = rng() * 6.283, lean = ( rng() - 0.5 ) * 0.5;
	for ( let i = 0; i < n; i ++ ) {

		const t = i / ( n - 1 ), r = high * ( 0.11 + 0.17 * smoothstep( 0.05, 0.75, t ) ) * ( 0.85 + 0.3 * rng() ), x = at[ 0 ] + high * ( 0.13 * Math.sin( bend + 3.6 * t ) + lean * ( t - 0.5 ) ), y = at[ 1 ] + high * ( t - 0.5 ), z = at[ 2 ] + 0.08 * high * Math.sin( bend * 1.7 + 4.2 * t );
		solid.push( [ [ x, y, z ], [ r * ( 0.85 + 0.3 * rng() ), high * ( 0.17 + 0.07 * rng() ), r * ( 0.55 + 0.25 * rng() ) ], rng() * 0.8 - 0.4 ] );
		// (an arm out to one side, that comes round a hole)
		if ( i > 1 ) solid.push( [ [ x + ( i % 2 ? 1 : - 1 ) * r * 0.95, y + ( 0.02 + 0.08 * rng() ) * high, z + 0.1 * r ], [ r * ( 0.4 + 0.3 * rng() ), high * ( 0.05 + 0.09 * rng() ), r * 0.42 ], rng() * 0.6 - 0.3 ] );
		if ( i > 0 ) holes.push( [ [ x + ( i % 2 ? 1 : - 1 ) * r * ( 0.4 + 0.3 * rng() ), y - 0.05 * high * rng(), z ], [ r * ( 0.26 + 0.2 * rng() ), high * ( 0.045 + 0.05 * rng() ), r * 1.6 ], rng() * 0.9 - 0.45 ] );
		if ( rng() < 0.6 ) holes.push( [ [ x + ( rng() - 0.5 ) * r, y + ( rng() - 0.5 ) * 0.12 * high, z + 0.75 * r ], [ r * 0.3, high * 0.05, r * 0.45 ], rng() ] );

	}
	return { solid, holes };

}

// (stones that hang in deep water, one behind another up toward the light; the one overhead shows its dark side)
const hung = ( () => {

	const rng = mulberry32( 5 ), stones = [ [ [ 1.75, 2.75, - 2.3 ], 3.3 ], [ [ - 1.5, 2.1, - 4.6 ], 2.5 ], [ [ 4.9, 3.9, - 6.2 ], 2.7 ], [ [ - 4.7, 3.7, - 7.2 ], 3 ] ].map( ( [ at, high ] ) => gardenStone( rng, at, high ) );
	return carved( masses( [
		...stones.flatMap( ( s ) => s.solid ),
		[ [ - 3.6, 4.75, - 0.4 ], [ 1.9, 0.62, 1.35 ], 0.2 ], [ [ - 2.5, 4.35, - 0.1 ], [ 0.9, 0.5, 0.75 ], - 0.3 ], [ [ - 4.3, 4.15, - 0.9 ], [ 0.95, 0.7, 0.8 ] ],
		[ [ - 0.35, 0.75, - 1.7 ], [ 0.42, 0.24, 0.34 ], 0.4 ], [ [ 0.35, 3.95, - 4.2 ], [ 0.5, 0.3, 0.4 ], - 0.4 ], [ [ 3.9, 1.35, - 4.4 ], [ 0.7, 0.42, 0.5 ], 0.3 ], [ [ - 3.2, 0.9, - 3.6 ], [ 0.55, 0.3, 0.42 ], - 0.2 ],
	], 0.07 ), masses( [ ...stones.flatMap( ( s ) => s.holes ), [ [ - 3.1, 4.3, - 0.3 ], [ 0.42, 1.2, 0.36 ], 0.3 ] ], 0.04 ), 0.05 );

} )();

/** Round masses along an arch from one foot over a crown to the other. */
const arch = ( from, over, to, wide, thick, seed ) => Array.from( { length: 9 }, ( _, i ) => {

	const t = i / 8, a = ( 1 - t ) ** 2, b = 2 * t * ( 1 - t ), c = t * t, at = [ 0, 1, 2 ].map( ( k ) => a * from[ k ] + b * ( 2 * over[ k ] - 0.5 * ( from[ k ] + to[ k ] ) ) + c * to[ k ] + 0.13 * Math.sin( seed * 7.7 + i * 2.4 + k * 1.9 ) );
	return [ at, [ wide * ( 0.85 + 0.3 * Math.abs( Math.sin( seed + i * 1.7 ) ) ), thick * ( 0.85 + 0.35 * Math.abs( Math.sin( seed * 2 + i * 2.3 ) ) ), thick * 1.05 ], 0.3 * Math.sin( seed + i ) ];

} );
// (a hall whose roof has fallen in between its arches: the sun comes down through what is left)
const hall = masses( [
	[ [ - 4.5, 0.9, 0.3 ], [ 1.4, 2.2, 1.7 ], 0.1 ], [ [ - 4.3, 1, - 2.4 ], [ 1.3, 2.4, 1.7 ], - 0.15 ], [ [ - 4, 0.9, - 5 ], [ 1.4, 2.3, 1.6 ], 0.2 ], [ [ - 3, 0.1, - 1.1 ], [ 0.8, 0.5, 0.9 ] ], [ [ - 2.9, 0.1, - 3.8 ], [ 0.9, 0.62, 0.8 ], 0.4 ], [ [ - 3.4, 1.5, - 0.9 ], [ 0.75, 0.2, 0.8 ], 0.2 ],
	[ [ 3.7, 0.8, - 1.5 ], [ 0.75, 1.9, 0.72 ], 0.2 ], [ [ 3.9, 0.7, - 4.4 ], [ 0.9, 2, 0.85 ], - 0.1 ], [ [ 3.4, 0, - 0.9 ], [ 0.8, 0.45, 0.6 ], 0.3 ], [ [ 3.2, 0, - 3.7 ], [ 0.9, 0.5, 0.7 ] ],
	...arch( [ - 4, 2.4, - 0.5 ], [ - 0.2, 3.75, - 0.9 ], [ 3.7, 2.2, - 1.5 ], 0.72, 0.36, 1 ), ...arch( [ - 4.1, 2.5, - 2.5 ], [ 0.1, 3.85, - 2.6 ], [ 3.8, 2.3, - 2.9 ], 0.7, 0.33, 2.2 ), ...arch( [ - 3.8, 2.4, - 4.7 ], [ 0, 3.6, - 4.4 ], [ 3.9, 2.2, - 4.4 ], 0.72, 0.38, 3.1 ),
	// (what still lies across from one arch to the next)
	[ [ - 2.4, 3.3, - 1.7 ], [ 0.42, 0.28, 1 ], 0.3 ], [ [ - 0.55, 3.78, - 1.6 ], [ 0.3, 0.24, 0.95 ], - 0.25 ], [ [ 1.35, 3.6, - 2 ], [ 0.5, 0.26, 0.95 ], 0.35 ], [ [ 2.75, 2.95, - 2.1 ], [ 0.36, 0.26, 0.9 ], - 0.2 ], [ [ - 1.5, 3.55, - 3.6 ], [ 0.4, 0.26, 1 ], 0.2 ], [ [ 0.9, 3.68, - 3.5 ], [ 0.34, 0.25, 1 ], - 0.35 ], [ [ 2.6, 3, - 3.7 ], [ 0.45, 0.28, 0.9 ], 0.15 ],
	...strewn( 31, [ - 3.4, - 4.8 ], [ 3.4, 2 ], 160, ( x, z ) => 0.62 * smoothstep( 0.8, 2.6, Math.abs( x + 0.3 * Math.sin( z ) ) ), [ 0.45, 0.8 ] ),
], 0.08 );

// (the court where the red coral stands: a low stone for it, the reef in a half ring behind)
const court = masses( [
	[ [ 0, 0, - 0.9 ], [ 0.75, 0.3, 0.6 ], 0.2 ], [ [ - 0.5, - 0.02, - 0.5 ], [ 0.4, 0.2, 0.32 ] ], [ [ - 2.9, 0.2, - 1.7 ], [ 1, 0.9, 0.8 ], 0.4 ], [ [ - 1.9, 0.3, - 3.1 ], [ 1.15, 1.05, 0.8 ], 0.1 ], [ [ 0.3, 0.2, - 3.7 ], [ 1.3, 0.8, 0.75 ] ], [ [ 2.3, 0.35, - 3 ], [ 1.05, 1.15, 0.8 ], - 0.3 ], [ [ 3.1, 0.15, - 1.5 ], [ 0.9, 0.75, 0.75 ], 0.3 ],
	[ [ - 2.4, 1, - 2.4 ], [ 0.75, 0.14, 0.55 ], - 0.3 ], [ [ 2.6, 1.15, - 2.4 ], [ 0.8, 0.15, 0.6 ], 0.2 ], [ [ - 3.5, 0, - 0.5 ], [ 0.6, 0.4, 0.5 ] ], [ [ 3.7, 0, - 0.3 ], [ 0.6, 0.45, 0.5 ], 0.4 ],
], 0.08 );

const grave = ( x, z ) => 0.12 * noise3( x * 0.25, 1.4, z * 0.25 ) + 0.02 * z, sunk = whaleForm( whale, [ 1.2, - 2.9 ], 0.42, grave, 3 );

/** What passes through the water by night, for its sparks: along a line of points, metres, in so many seconds; `radius`: how thick it is, metres. */
const swum = ( points, took, radius ) => points.slice( 1 ).map( ( to, i ) => ( { from: points[ i ], to, since: took * i / ( points.length - 1 ), took: took / ( points.length - 1 ), radius } ) );

/** The water where a place says nothing of it: three metres of it, running away from who looks. */
export const WATER = { flow: [ 0.45, 0, - 0.893 ], level: 3 };

export const PLACES = {
	/** a low stone on sand, for one coral at a time */
	stage: { form: { low: [ - 0.65, - 0.3, - 0.6 ], high: [ 0.65, 0.4, 0.6 ], distance: stage }, ground: { low: [ - 1.6, - 1.6 ], high: [ 1.6, 1.6 ], height: ( x, z ) => 0.03 * noise3( x * 0.7, 8.2, z * 0.7 ), rock: stage }, bare: true, clear: [ { at: [ 0, 0.14, 0 ], round: 0.24, foot: 0.24 } ] },
	/** a piece of wall under a ledge, to try the rock's cover on */
	block: {
		form: { low: [ - 0.6, - 0.25, - 0.5 ], high: [ 0.6, 0.85, 0.4 ], distance: block, seen: ( x, y, z ) => z > - 0.36 }, bare: true,
		ground: { low: [ - 0.9, - 0.5 ], high: [ 0.9, 1.1 ], height: ( x, z ) => 0.03 * noise3( x * 0.7, 3.2, z * 0.7 ), rock: block },
	},
	/** what covers a wall: a roof, a shelf, holes, a root */
	wall: {
		form: { low: [ - 1.85, - 0.4, - 1.0 ], high: [ 2.0, 2.3, 0.5 ], distance: wall, seen: ( x, y, z ) => z > - 0.86 && y < 2.2 && x > - 1.75 },
		ground: { low: [ - 2.2, - 0.9 ], high: [ 2.2, 1.9 ], height: ( x, z ) => 0.04 * noise3( x * 0.5, 5.2, z * 0.5 ) - 0.02 * z, rock: wall },
	},
	/** ten metres of sand channels between the tufts of a reef */
	channels: {
		form: { low: [ - 5.6, - 0.55, - 6.2 ], high: [ 5.6, 1.9, 3.6 ], distance: channels, skin: seenFrom( [ 0.1, 0.75, 4.4 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 6.4 ], high: [ 5.8, 5 ], height: ( x, z ) => 0.09 * noise3( x * 0.4, 6.2, z * 0.4 ) + 0.05 * Math.min( 1, Math.max( 0, beside( x, z ) ) ), rock: channels },
	},
	/** ten metres of overgrown wall, its ledges, and an arch at its end */
	cliff: {
		form: { low: [ - 5.9, - 0.6, - 4.3 ], high: [ 5.1, 3.7, 1.1 ], distance: cliff, seen: ( x, y, z ) => z > - 3.4 || y > 2.6, skin: seenFrom( [ 0.4, 1.35, 4.2 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 4.4 ], high: [ 5.8, 4.8 ], height: ( x, z ) => 0.1 * noise3( x * 0.4, 9.2, z * 0.4 ) - 0.03 * z, rock: cliff }, water: { flow: [ 0.2, 0, - 0.98 ], level: 4.4 },
	},
	/** ten metres at the edge of a wood of kelp, whose floor lies deeper than the reef before it */
	kelp: {
		form: { low: [ - 5.9, - 0.6, - 6.3 ], high: [ 5.9, 1.9, 2.4 ], distance: wood, skin: seenFrom( [ 0.3, 1.75, 4.7 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 6.4 ], high: [ 5.8, 5.4 ], height: falls, rock: wood }, water: { flow: [ 0.45, 0, - 0.893 ], level: 6.6 },
	},
	/** a whale's bones on open sand */
	whale: {
		rock: bones, weeds: false, form: { ...sunk, skin: { cell: 0.018, fine: seenFrom( [ 4.4, 1.5, 4.4 ] ).fine } },
		ground: { cell: 0.013, low: [ - 13.5, - 11.5 ], high: [ 9.5, 6 ], height: grave, rock: sunk.distance }, water: { flow: [ 0.45, 0, - 0.893 ], level: 5.6 },
	},
	/** a tree of red coral in the middle of a court of the reef */
	treasure: {
		weeds: false, form: { low: [ - 4.3, - 0.6, - 4.7 ], high: [ 4.5, 1.8, 0.4 ], distance: court, skin: seenFrom( [ 0.3, 1.2, 3.4 ] ) },
		ground: { cell: 0.011, low: [ - 4.8, - 5 ], high: [ 4.8, 4 ], height: ( x, z ) => 0.07 * noise3( x * 0.4, 12.2, z * 0.4 ) - 0.02 * z, rock: court }, water: { flow: [ 0.45, 0, - 0.893 ], level: 4.2 },
		clear: [ { at: [ 0, 0.28, - 0.9 ], round: 0.6, foot: 0.17 } ], set: [ { coral: 'redcoral', seed: 7, at: [ 0, 0.24, - 0.9 ], up: [ 0, 1, 0 ], front: [ 1, 0, 0 ], size: 1, open: 1, lit: 1 } ],
	},
	/** a hall in the reef whose roof has holes */
	hall: {
		weeds: false, form: { low: [ - 6.1, - 0.6, - 6.9 ], high: [ 5.1, 4.6, 2.3 ], distance: hall, seen: ( x ) => x > - 5.4, skin: seenFrom( [ 0.3, 1.1, 4 ] ) },
		ground: { cell: 0.011, low: [ - 5.8, - 7 ], high: [ 5.8, 4.8 ], height: ( x, z ) => 0.1 * noise3( x * 0.4, 14.2, z * 0.4 ), rock: hall }, water: { flow: [ 0.2, 0, - 0.98 ], level: 5.2 },
	},
	/** stones that hang in the water, grown over on every side */
	hung: {
		weeds: false, form: { low: [ - 6.4, - 0.1, - 8.7 ], high: [ 6.6, 6, 1.2 ], distance: hung, skin: seenFrom( [ 0.2, 2.1, 4 ] ) },
		ground: { cell: 0.014, low: [ - 6.5, - 9 ], high: [ 6.5, 5 ], height: ( x, z ) => - 3.4 + 0.25 * noise3( x * 0.25, 16.2, z * 0.25 ), rock: hung }, water: { flow: [ 0.45, 0, - 0.893 ], level: 6.4 },
	},
	/** the first look: an outcrop three metres wide with a ledge, a boulder before it, sand to the right */
	patch: {
		form: { low: [ - 2.3, - 0.55, - 1.75 ], high: [ 1.65, 1.35, 0.75 ], distance: patch },
		ground: { low: [ - 2.6, - 2.2 ], high: [ 2.6, 2.2 ], height: ( x, z ) => 0.05 * noise3( x * 0.5, 2.2, z * 0.5 ) - 0.04 * x + 0.03 * z, rock: patch }, clear: [ { at: [ 0.25, 0, 2.15 ], round: 1.25, foot: 0 } ],
		// (a fish as long as a forearm that comes round the reef and turns away over the sand)
		sparks: {
			low: [ - 2.2, 0.05, - 0.2 ], high: [ 1.4, 1.4, 1.7 ], now: 3.4,
			stirs: swum( Array.from( { length: 33 }, ( _, i ) => [ - 2 + 2.9 * i / 32, 0.92 - 0.5 * Math.sin( i / 32 * 3.3 ) + 0.02 * Math.sin( i * 1.4 ), 0.2 + 1.05 * Math.sin( i / 32 * 2.3 ) + 0.03 * Math.sin( i * 1.4 + 1 ) ] ), 3.4, 0.055 ),
		},
	},
};
