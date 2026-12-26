// A recipe's ground as the surfaces are laid on it: where the bare rock is, and where loose ground lies, and how high.
//
// The rock is a function, how far a place is from it ( packages/render/ground/Mass.ts `Body` ): the
// generator's own shape. Loose ground is a map of heights ( packages/render/ground/Land.ts `Land` ), one
// for what lies open to the sky and one for the floors under roofs.
//
// It lies where the rock is level and wide enough, and not at a rim. There the rock ends some metres
// deeper, so that no block of it stands up through the sand, and everywhere else it is as it was: so
// wherever one of the two ends, the other is there. The map goes on past that edge, level under a wall
// that rises from it, whose blocks may have fallen, and down into the rock at a rim. Where the generator
// itself has laid grains metres deep, as in a dune, all of it is loose ground, slopes and crests too.
import { hollowsIn, POINT } from '../../../packages/terrain/kernel/hollow.ts';
import { linearAt, smoothAt } from '../../../packages/terrain/kernel/chart.ts';
import { solidAt, spanAt } from '../../../packages/terrain/kernel/ground.ts';

/** how far under loose ground the rock lies, metres: at least so far, and `ASIDE` cells where it is grown from cells so wide that they would miss it ( Rock.ts asks a body every fourth ), but no more than `BACKED` times as far as it is from there to where the ground ends: a wall that goes down from that edge would else be a sheet so thin that such cells miss it too */
const SUNK = 5, ASIDE = 9, BACKED = 1;
/** how closely the generator is asked, metres: so that it tells what has worn the walls of hollows, but opens no cracks between its blocks; and so far off that it adds nothing of its last level */
const ASKED = 1.7, PLAIN = 6;
/** places so far apart, metres, tell whether there is a face between them, if each is told distances up to PLAIN: beyond FAR there is none near it */
const LOOK = 5, FAR = 5.6;
/** a stream's bed: how deep it is cut against how wide it is, at most how deep, and how far under its banks the water stands, metres */
const BED = { share: 0.25, deep: 0.075, most: 1.3, down: 0.3 };
/** loose ground: how high a step it buries, and the slope it does that at, metres and metres a metre; how far from a rim it ends, which is where small blocks may have fallen from it, and how wide it has to be, and how deep it dips beyond its edge, metres; and how steep the bank is that it ends in at a rim, seen wherever the rock there has fallen deeper still */
const STEP = 1.6, LAID = 0.55, RIM = 3, WIDE = 2.5, DIP = 1.4, BANK = 1.6;
/** beyond its edge it goes on level with what lies next, but so far out, metres, no steeper than this, metres a metre: at the edge of a terrace the way down to the next would be a wall */
const ROUND = 3, ENDS = 1;
/** a wall so high shows how high the blocks stand that it is made of, and blocks that end so far below the ground, at most, are its rim and no part of the wall, metres */
const HIGH = 4, SHORT = 4;
/** the widest crack in the ground that is full of what fell into it, metres, and how many times as long as wide it has to be to be one */
const GAP = 3, LONG = 6;
/** a floor that is found from above and from inside a hollow is one and the same if the two are no further apart, metres; how far off the hollow's own floor one in a pit may lie; and over how wide a strip two storeys that share a floor both have it */
const SAME = 1.5, PIT = 14, SHARED = 4;

const clamp = ( v, a, b ) => Math.min( b, Math.max( a, v ) );
const ramp = ( a, b, v ) => { const t = clamp( ( v - a ) / ( b - a ), 0, 1 ); return t * t * ( 3 - 2 * t ); };

/** The hollow whose middle a place of the map is nearest to, against its width: how far off that is, half the width, its floor and its height there, and whether it is open to the sky. */
export function axisAt( hollows, x, z, most = 1 ) {

	let best = null, near = most;
	for ( const { line } of hollows ) for ( let p = 0; p < line.length - POINT; p += POINT ) {

		const o = p + POINT;
		if ( ! line[ p + 3 ] || ! line[ o + 3 ] ) continue;
		const dx = line[ o ] - line[ p ], dz = line[ o + 2 ] - line[ p + 2 ], l = dx * dx + dz * dz, t = l > 0 ? clamp( ( ( x - line[ p ] ) * dx + ( z - line[ p + 2 ] ) * dz ) / l, 0, 1 ) : 0;
		const d = Math.hypot( x - line[ p ] - t * dx, z - line[ p + 2 ] - t * dz ), mix = ( k ) => line[ p + k ] + ( line[ o + k ] - line[ p + k ] ) * t, w = mix( 3 );
		if ( d >= near * w ) continue;
		near = d / w;
		best = { d, w, floor: mix( 1 ), tall: mix( 4 ), open: line[ p + 5 ] >= 0 && line[ o + 5 ] >= 0 };

	}
	return best;

}

/** The generator's shape, with what those processes of its last level add that `g.close` holds. */
export const plainBody = ( g ) => ( x, y, z ) => solidAt( g, x, y, z, g.close.length ? ASKED : PLAIN );

/** The hollows of the ground alone, as if the rock round them had no end. */
export const hollowsOf = ( g ) => { const above = new Float64Array( g.chart.low.length ).fill( 1e6 ); return { ...g, heaps: [], pieces: [], chart: { ...g.chart, low: above, rock: above, blocks: null } }; };

/** how far the bare rock is sunk under loose ground, metres, for cells of `h` metres, `within` metres from the ground's edge */
const sunkBy = ( h, within = Infinity ) => Math.max( SUNK, Math.min( ASIDE * h, BACKED * within ) );

/** loose ground and what is this far over it are clear of rock, metres */
const CLEAR = 0.6;

/**
 * The bare rock for cells of `h` metres: the shape without what lies close under loose ground. `out` tells whether
 * blocks stand out of it. One that is held below would come up through that ground if a place over it took itself for
 * near to rock: so wherever nothing but that ground is near, it is told how far down the rock is.
 */
export const bareBody = ( plain, maps, h, out = false ) => ( x, y, z ) => {

	let d = plain( x, y, z );
	for ( const m of maps ) {

		const edge = linearAt( m, m.edge, x, z );
		if ( edge > PLAIN ) continue;
		const ground = smoothAt( m, m.height, x, z ), over = y - ground, down = Math.min( - edge, over + sunkBy( h, - edge ) );
		// (what stands up where the ground came to lie lower, on the blocks at a rim, goes with it: cut off at CLEAR it would hang over it)
		const clear = CLEAR + Math.max( 0, smoothAt( m, m.shape, x, z ) - ground || 0 );
		if ( ! out ) d = Math.max( d, Math.min( down, clear - over ) );
		else if ( down > d ) d += ( down - d ) * clamp( Math.max( 2 * ( 1 - over / clear ), 1 + ( d - over / 2 ) / CLEAR ), 0, 1 );

	}
	return d;

};

/** Makes the distances of a lattice ( light.mjs `Room` ) those to the bare rock wherever they are below `from`; `h( x, y, z )` is how wide its cells are at a place. */
export function barelyRock( { x0, y0, z0, cell, nx, ny, data }, maps, h, from ) {

	for ( let n = 0; n < data.length; n ++ ) {

		const d = data[ n ];
		if ( d > from ) continue;
		const x = x0 + n % nx * cell, y = y0 + Math.floor( n / nx ) % ny * cell, z = z0 + Math.floor( n / nx / ny ) * cell, wide = h( x, y, z );
		if ( d > from - sunkBy( wide ) ) data[ n ] = bareBody( () => d, maps, wide )( x, y, z );

	}

}

/** A body read from a lattice `step` metres apart, which is filled where it is asked for: a hundred times quicker, and its edges rounder by a part of a step. `within( x0, z0, x1, z1 )` gives the body itself for a box of the map. */
export function latticed( within, step ) {

	const T = 16, N = T + 1, MOST = 2000, tiles = new Map();
	let last = NaN, tile = null;
	return ( x, y, z ) => {

		const u = x / step, v = y / step, w = z / step, i = Math.floor( u ), j = Math.floor( v ), k = Math.floor( w ), I = Math.floor( i / T ), J = Math.floor( j / T ), K = Math.floor( k / T ), key = ( ( I + 65536 ) * 131072 + J + 65536 ) * 131072 + K + 65536;
		if ( key !== last ) {

			last = key;
			tile = tiles.get( key );
			if ( ! tile ) {

				if ( tiles.size >= MOST ) tiles.clear();
				// (looked over first, at places so close that no face passes between them unseen: most of the world is air or rock)
				const side = T * step, body = within( I * side, K * side, ( I + 1 ) * side, ( K + 1 ) * side ), m = Math.ceil( side / LOOK ), e = side / m;
				let least = Infinity, most = - Infinity;
				for ( let n = 0; n < m * m * m && ! ( least < FAR && most > - FAR ); n ++ ) {

					const d = body( I * side + ( n % m + 0.5 ) * e, J * side + ( Math.floor( n / m ) % m + 0.5 ) * e, K * side + ( Math.floor( n / m / m ) + 0.5 ) * e );
					least = Math.min( least, d );
					most = Math.max( most, d );

				}
				if ( least >= FAR || most <= - FAR ) tiles.set( key, tile = new Float32Array( N * N * N ).fill( least >= FAR ? PLAIN : - PLAIN ) );
				else tiles.set( key, tile = new Float32Array( N * N * N ) );
				if ( least < FAR && most > - FAR ) for ( let c = 0, n = 0; c < N; c ++ ) for ( let b = 0; b < N; b ++ ) for ( let a = 0; a < N; a ++, n ++ ) tile[ n ] = body( ( I * T + a ) * step, ( J * T + b ) * step, ( K * T + c ) * step );

			}

		}
		const a = u - i, b = v - j, c = w - k, n = ( ( k - K * T ) * N + j - J * T ) * N + i - I * T, t = tile, M = N * N;
		const p = t[ n ] + ( t[ n + 1 ] - t[ n ] ) * a, q = t[ n + N ] + ( t[ n + N + 1 ] - t[ n + N ] ) * a, r = t[ n + M ] + ( t[ n + M + 1 ] - t[ n + M ] ) * a, o = t[ n + M + N ] + ( t[ n + M + N + 1 ] - t[ n + M + N ] ) * a, e = p + ( q - p ) * b;
		return e + ( r + ( o - r ) * b - e ) * c;

	};

}

/** The ground for asking many places in a box: only the hollows that come within `pad` metres of it. */
export const near = ( g, x0, z0, x1, z1, pad = 40 ) => ( { ...g, hollows: hollowsIn( g.hollows, x0, z0, x1, z1, pad ) } );

/** Heights over a box of the map, `cell` apart ( NaN where there is no floor ), the level of the water there ( NaN where there is none ), how much
 * of a place is a stream's bed, how thick grains lie on it, metres, whether it lies open to the sky, and whether it belongs to this storey: a floor
 * that a hollow runs over is one of those under roofs, also where its roof is down. Grains more than `thick` metres deep lie evenly from one of the
 * generator's cells to the next, so that a crest is a line and no stairs. */
export function floorTile( g, storey, { i0, j0, w, h, cell }, thick = Infinity ) {

	const body = plainBody( g ), height = new Float32Array( w * h ).fill( NaN ), level = new Float32Array( w * h ).fill( NaN ), bed = new Float32Array( w * h ), deep = new Float32Array( w * h ), open = new Uint8Array( w * h ), own = new Uint8Array( w * h ), { chart } = g, roofed = storey === 'roofed';
	/** a height no rock at a place stands over */
	const span = new Float64Array( 2 ), over = ( x, z ) => { spanAt( g, x, z, ASKED, span ); return span[ 1 ] + 1; };
	/** the floor straight below a place in the air */
	const below = ( x, y, z ) => {

		let d = body( x, y, z );
		if ( d < 0.02 ) return NaN;
		for ( let n = 0; n < 400 && d >= 0.02; n ++, d = body( x, y, z ) ) y -= Math.max( 0.03, 0.7 * d );
		return y;

	};
	for ( let k = 0; k < w * h; k ++ ) {

		const x = ( i0 + k % w + 0.5 ) * cell, z = ( j0 + Math.floor( k / w ) + 0.5 ) * cell, a = axisAt( g.hollows, x, z, 1.6 ), within = a !== null && a.d < a.w;
		if ( roofed && ! a ) continue;
		const inside = within ? below( x, a.floor + 0.38 * a.tall, z ) : NaN, top = roofed && ! a.open && inside === inside ? NaN : below( x, over( x, z ), z ), pit = a?.open === true && Math.abs( top - a.floor ) < PIT;
		const seen = Math.abs( top - inside ) < SAME;
		let y = roofed ? inside : top;
		if ( roofed && y !== y && pit ) y = top;
		own[ k ] = roofed ? inside === inside ? 1 : 0 : seen ? 0 : 1;
		open[ k ] = roofed ? seen || ( inside !== inside && pit ) ? 1 : 0 : 1;
		if ( ! roofed ) deep[ k ] = linearAt( chart, chart.loose, x, z );
		if ( deep[ k ] > thick ) {

			// (what lies loose cannot stand so steep that the two are far apart: there the chart goes on over an edge)
			const even = smoothAt( chart, chart.rock, x, z );
			if ( y === y ) y = even + ( y - even ) * ramp( 0.12 * chart.cell, 0.3 * chart.cell, Math.abs( y - even ) );

		}
		height[ k ] = y;
		if ( y !== y || ! a || ! ( roofed || seen || pit ) ) continue;
		// the stream has cut its bed into that
		const wide = BED.share * a.w, down = Math.min( BED.most, BED.deep * a.w );
		bed[ k ] = 1 - ramp( 0.75 * wide, 1.35 * wide, a.d );
		height[ k ] -= down * bed[ k ];
		level[ k ] = a.floor - BED.down * Math.min( 1, down );

	}
	return { height, level, bed, deep, open, own };

}

/** A pit's floor is that of the hollows which run over it, out to its walls: what lies open to the sky and goes on from a floor under a
 * roof becomes part of that storey, up to PIT metres higher than where the two met. So neither ends at a roof's edge, which is no wall
 * down there. Higher up the other has it, and both know how it lies, so that nothing shows where one takes over. */
export function oneFloor( roofed, sky ) {

	const { w, h, cell } = roofed, n = w * h, from = new Float32Array( n ).fill( NaN ), beyond = new Uint8Array( n ), next = [];
	for ( let k = 0; k < n; k ++ ) if ( roofed.own[ k ] && Math.abs( sky.height[ k ] - roofed.height[ k ] ) < SAME ) { from[ k ] = roofed.height[ k ]; roofed.open[ k ] = 1; next.push( k ); }
	for ( const k of next ) for ( const o of [ k % w > 0 ? k - 1 : - 1, k % w < w - 1 ? k + 1 : - 1, k - w, k + w ] ) {

		if ( ! ( sky.own[ o ] && from[ o ] !== from[ o ] && ! roofed.own[ o ] && Math.abs( sky.height[ o ] - roofed.height[ k ] ) < cell ) ) continue;
		from[ o ] = from[ k ];
		for ( const key of [ 'height', 'level', 'bed', 'open' ] ) roofed[ key ][ o ] = sky[ key ][ o ];
		if ( sky.height[ o ] > from[ o ] + PIT ) beyond[ o ] = 1;
		next.push( o );

	}
	const far = awayFrom( beyond, w, h );
	sky.others = new Uint8Array( n );
	for ( let k = 0; k < n; k ++ ) {

		if ( from[ k ] !== from[ k ] || beyond[ k ] ) continue;
		roofed.own[ k ] = 1;
		sky.own[ k ] = 0;
		if ( far[ k ] * cell > SHARED ) sky.others[ k ] = 1;

	}

}

/**
 * Fills the cracks that have opened in the ground behind a rim, up to the lower of their two sides. They are deep
 * and narrow, so the generator has their floor far down, but what falls about has long filled them, and rock that
 * is grown from cells as wide as they are would not show their walls. A narrow corner of a pit is none: it is no
 * longer than it is wide.
 */
export function chokedCracks( { height, w, h, cell } ) {

	const n = w * h, low = height.map( ( y ) => y === y ? y : - 1e9 ), full = low.slice();
	for ( const [ a, b ] of [ [ 1, 0 ], [ 0, 1 ], [ 1, 1 ], [ 1, - 1 ] ] ) {

		// along a line: the least of what is highest in each stretch as long as a crack is wide that holds the place
		const o = b * w + a, long = Math.max( 2, Math.round( GAP / ( cell * Math.hypot( a, b ) ) ) + 1 ), most = new Float32Array( n ).fill( Infinity ), rows = [ b < 0 ? long : 0, b > 0 ? h - long : h ];
		for ( let j = rows[ 0 ]; j < rows[ 1 ]; j ++ ) for ( let i = 0; i <= w - 1 - a * ( long - 1 ); i ++ ) { const k = j * w + i; let v = - Infinity; for ( let q = 0; q < long; q ++ ) v = Math.max( v, low[ k + q * o ] ); most[ k ] = v; }
		for ( let j = rows[ 0 ]; j < rows[ 1 ]; j ++ ) for ( let i = a * ( long - 1 ); i <= w - 1 - a * ( long - 1 ); i ++ ) { const k = j * w + i; let v = Infinity; for ( let q = 0; q < long; q ++ ) v = Math.min( v, most[ k - q * o ] ?? Infinity ); if ( v < Infinity ) full[ k ] = Math.max( full[ k ], v ); }

	}
	const open = Uint8Array.from( full, ( y, k ) => y > low[ k ] + STEP && y > - 1e8 ? 1 : 0 );
	for ( let k = 0; k < n; k ++ ) if ( open[ k ] === 1 ) {

		const all = [ k ], box = [ w, h, 0, 0 ];
		open[ k ] = 2;
		for ( const c of all ) {

			const i = c % w, j = Math.floor( c / w );
			box[ 0 ] = Math.min( box[ 0 ], i ); box[ 1 ] = Math.min( box[ 1 ], j ); box[ 2 ] = Math.max( box[ 2 ], i ); box[ 3 ] = Math.max( box[ 3 ], j );
			for ( let b = - 1; b < 2; b ++ ) for ( let a = - 1; a < 2; a ++ ) { const o = c + b * w + a; if ( open[ o ] === 1 && i + a >= 0 && i + a < w ) { open[ o ] = 2; all.push( o ); } }

		}
		if ( ( box[ 2 ] - box[ 0 ] + 1 ) ** 2 + ( box[ 3 ] - box[ 1 ] + 1 ) ** 2 > LONG * all.length ) for ( const c of all ) height[ c ] = full[ c ];

	}

}

/** The heights of a storey's floors as loose ground lies on them, up to a slope of `holds` and wherever grains lie more than `thick` metres deep; where those are a wall's; and what lies less than `near` metres from a place that is `drop` metres lower and a wall's, or from one where the block that would bear it has fallen. */
function rimsOf( { height, w, h, cell, deep, fallen }, holds, thick, drop, near ) {

	const n = w * h, was = buried( height, w, h, cell ), steep = wallsIn( was, w, h, holds * cell ), rim = new Uint8Array( n ), r = Math.round( near / cell );
	if ( thick < Infinity ) for ( let k = 0; k < n; k ++ ) if ( deep[ k ] > thick ) { was[ k ] = height[ k ]; steep[ k ] = 0; }
	for ( let k = 0; k < n; k ++ ) if ( fallen?.[ k ] || steep[ k ] && was[ k ] === was[ k ] ) for ( let b = - r; b <= r; b ++ ) for ( let a = - r; a <= r; a ++ ) {

		const o = k + b * w + a;
		if ( a * a + b * b <= r * r && ( fallen?.[ k ] || was[ o ] > was[ k ] + drop ) ) rim[ o ] = 1;

	}
	return { was, steep, rim };

}

/** How far each place of a map comes to lie lower where those marked do by `by` metres: less by LAID for every metre of the way there, which leads down no wall. */
function lowered( was, { w, cell }, marks, by, most ) {

	const low = Float32Array.from( marks, ( v, k ) => v ? by[ k ] : 0 ), ways = [ - 1, 1, - w, w, - w - 1, - w + 1, w - 1, w + 1 ];
	let edge = new Set();
	for ( let k = 0; k < low.length; k ++ ) if ( low[ k ] > 0 ) edge.add( k );
	while ( edge.size ) {

		const next = new Set();
		for ( const k of edge ) for ( let q = 0; q < 8; q ++ ) {

			const o = k + ways[ q ], v = low[ k ] - LAID * cell * ( q < 4 ? 1 : Math.SQRT2 );
			if ( v > low[ o ] + 1e-3 && was[ o ] > was[ k ] - most ) { low[ o ] = v; next.add( o ); }

		}
		edge = next;

	}
	return low;

}

/**
 * The rims of high walls, as far in as loose ground begins, and what lies near enough to one to come to lie lower with
 * it. The blocks that a wall is made of end at their own beds, some metres lower than the generator has the ground:
 * what lies on them hides that, but at the rim it would hang in the air.
 */
export function highRims( m, holds, thick = Infinity ) {

	const { was, rim } = rimsOf( m, holds, thick, HIGH, 2 * RIM ), most = 1.5 * holds * m.cell;
	return { was, rim, most, near: lowered( was, m, rim, new Float32Array( rim.length ).fill( SHORT ), most ) };

}

/** Marks where blocks have fallen out of a high wall, from the wall itself on: wherever the next one that stands is more than SHORT metres `down`. ( A gap that is closed all round is full of what fell into it. ) */
function gapsIn( { height, w }, down ) {

	const gap = new Uint8Array( down.length ), ways = [ - 1, 1, - w, w ];
	let edge = [];
	const open = ( k ) => { if ( down[ k ] > SHORT && ! gap[ k ] ) { gap[ k ] = 1; edge.push( k ); } };
	for ( let k = 0; k < down.length; k ++ ) if ( ways.some( ( o ) => height[ k + o ] < height[ k ] - SHORT ) ) open( k );
	while ( edge.length ) {

		const from = edge;
		edge = [];
		for ( const k of from ) for ( const o of ways ) open( k + o );

	}
	return gap;

}

/** Lays the ground at those rims on the lowest of the blocks that stand there, which end `down` metres lower; from there it rises to where it was as steeply as it lies, with no step at a block that ends higher. Where one has fallen out of the wall, nothing bears any ground. */
export function laidOnBlocks( m, { was, rim, most }, down ) {

	m.fallen = gapsIn( m, down );
	const low = lowered( was, m, rim, down.map( ( v ) => v > SHORT ? 0 : v ), most );
	for ( let k = 0; k < low.length; k ++ ) m.height[ k ] -= low[ k ];

}

/** Works out where loose ground lies on a storey's floors, up to a slope of `holds` and wherever grains lie more than `thick` metres deep, and changes the heights to its own: `edge` is how far a place is outside of it ( below 0: inside ), and `wall` how far from rock that rises over it, metres; `rim` marks what lies at the rim of a high wall. What is `others` is another storey's: no more than a depth beside it. */
export function laidOn( m, holds, thick = Infinity ) {

	// (a wall goes down from a rim: what is lower there is told by the wall's own heights)
	const { w, h, cell } = m, n = w * h, { was, steep, rim } = rimsOf( m, holds, thick, 0.6, RIM ), lies = new Uint8Array( n );
	m.rim = rimsOf( m, holds, thick, HIGH, RIM ).rim;
	for ( let k = 0; k < n; k ++ ) lies[ k ] = was[ k ] === was[ k ] && ! steep[ k ] && ! rim[ k ] && ! m.others?.[ k ] ? 1 : 0;
	// what is too narrow to hold any is bare
	const inner = awayFrom( lies.map( ( v ) => 1 - v ), w, h ), core = Uint8Array.from( inner, ( d ) => d * cell > WIDE / 2 ? 1 : 0 ), near = awayFrom( core, w, h );
	for ( let k = 0; k < n; k ++ ) if ( near[ k ] * cell > WIDE / 2 + cell ) lies[ k ] = 0;
	const on = carriedOn( Float32Array.from( was, ( y, k ) => lies[ k ] ? y : NaN ), w, h );
	// it goes up to the wall itself, whose foot is a slope for a step or two
	for ( let round = 0; round < 3; round ++ ) {

		const from = lies.slice();
		for ( let k = w; k < n - w; k ++ ) if ( ! from[ k ] && ! rim[ k ] && was[ k ] < on[ k ] + 0.6 && ( from[ k - 1 ] || from[ k + 1 ] || from[ k - w ] || from[ k + w ] ) ) lies[ k ] = 1;

	}
	const out = awayFrom( lies, w, h ), within = awayFrom( lies.map( ( v ) => 1 - v ), w, h ), rises = new Uint8Array( n );
	m.edge = Float32Array.from( out, ( d, k ) => cell * ( lies[ k ] ? 0.5 - within[ k ] : d - 0.5 ) );
	endedAt( on, lies, m );
	for ( let k = 0; k < n; k ++ ) {

		if ( lies[ k ] ) continue;
		if ( ! ( was[ k ] < on[ k ] + 0.8 ) ) rises[ k ] = 1;
		if ( was[ k ] < on[ k ] + 0.5 ) on[ k ] = Math.min( on[ k ], was[ k ] ) - DIP * Math.min( 1, m.edge[ k ] / 1.5 ) - ( rim[ k ] ? BANK * Math.max( 0, m.edge[ k ] - 1.5 ) : 0 );

	}
	m.wall = awayFrom( rises, w, h ).map( ( d ) => d * cell );
	m.height = on;
	m.lies = lies;

}

/** Holds the heights beyond the edge of loose ground to those it ends at, the less the further out ( ROUND, ENDS ). */
function endedAt( on, lies, { edge, w, h, cell } ) {

	const r = Math.ceil( ROUND / cell );
	for ( let k = 0; k < on.length; k ++ ) {

		if ( lies[ k ] || edge[ k ] > ROUND ) continue;
		const i = k % w, j = Math.floor( k / w );
		let least = Infinity, y = 0;
		for ( let b = Math.max( - r, - j ); b <= Math.min( r, h - 1 - j ); b ++ ) for ( let a = Math.max( - r, - i ); a <= Math.min( r, w - 1 - i ); a ++ ) {

			const o = k + b * w + a, d = a * a + b * b;
			if ( d < least && lies[ o ] ) { least = d; y = on[ o ]; }

		}
		const by = ENDS * cell * Math.sqrt( least );
		on[ k ] = clamp( on[ k ], y - by, y + by );

	}

}

/** The heights with every step no higher than STEP under a slope. */
function buried( v, w, h, cell ) {

	const R = Math.ceil( STEP / LAID / cell ), to = v.slice();
	for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < w; i ++ ) {

		const own = v[ j * w + i ];
		if ( own !== own ) continue;
		let most = own, high = own;
		for ( let b = Math.max( 0, j - R ); b <= Math.min( h - 1, j + R ); b ++ ) for ( let a = Math.max( 0, i - R ); a <= Math.min( w - 1, i + R ); a ++ ) {

			const o = v[ b * w + a ];
			if ( ! ( o > own ) ) continue;
			most = Math.max( most, o );
			high = Math.max( high, o - LAID * cell * Math.hypot( a - i, b - j ) );

		}
		to[ j * w + i ] = own + ( high - own ) * ramp( 1.6 * STEP, STEP, most - own );

	}
	return to;

}

/** Marks the heights that are a wall's and not a floor's, which rise more than `most` from one to the next, and those beside them. */
function wallsIn( v, w, h, most ) {

	const wall = new Uint8Array( v.length );
	for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < w; i ++ ) {

		const k = j * w + i, own = v[ k ];
		if ( own !== own ) continue;
		for ( const o of [ i > 0 ? k - 1 : k, i < w - 1 ? k + 1 : k, j > 0 ? k - w : k, j < h - 1 ? k + w : k ] ) if ( Math.abs( v[ o ] - own ) > most ) wall[ k ] = 1;

	}
	return widened( wall, w, h, 1 );

}

/** How many cells each place of a map is from the nearest marked one, near enough. */
export function awayFrom( marks, w, h ) {

	const d = Float32Array.from( marks, ( v ) => v ? 0 : 1e6 ), S = Math.SQRT2;
	for ( let k = 0; k < d.length; k ++ ) {

		const i = k % w;
		if ( i > 0 ) d[ k ] = Math.min( d[ k ], d[ k - 1 ] + 1 );
		if ( k >= w ) d[ k ] = Math.min( d[ k ], d[ k - w ] + 1, i > 0 ? d[ k - w - 1 ] + S : 1e6, i < w - 1 ? d[ k - w + 1 ] + S : 1e6 );

	}
	for ( let k = d.length - 1; k >= 0; k -- ) {

		const i = k % w;
		if ( i < w - 1 ) d[ k ] = Math.min( d[ k ], d[ k + 1 ] + 1 );
		if ( k + w < d.length ) d[ k ] = Math.min( d[ k ], d[ k + w ] + 1, i < w - 1 ? d[ k + w + 1 ] + S : 1e6, i > 0 ? d[ k + w - 1 ] + S : 1e6 );

	}
	return d;

}

/** Evens a map out over `r` cells to each side. */
export function evened( v, w, h, r ) {

	for ( const [ stride, n, m, across ] of [ [ 1, w, h, w ], [ w, h, w, 1 ] ] ) for ( let q = 0; q < m; q ++ ) {

		const from = q * across, line = new Float64Array( n + 1 );
		for ( let i = 0; i < n; i ++ ) line[ i + 1 ] = line[ i ] + v[ from + i * stride ];
		for ( let i = 0; i < n; i ++ ) { const a = Math.max( 0, i - r ), b = Math.min( n, i + r + 1 ); v[ from + i * stride ] = ( line[ b ] - line[ a ] ) / ( b - a ); }

	}
	return v;

}

/** A map's marks, `rounds` cells wider on every side. */
export function widened( v, w, h, rounds ) {

	for ( let r = 0; r < rounds; r ++ ) {

		const from = v.slice();
		for ( let k = 0; k < v.length; k ++ ) if ( ! from[ k ] && ( ( k % w > 0 && from[ k - 1 ] ) || ( k % w < w - 1 && from[ k + 1 ] ) || from[ k - w ] || from[ k + w ] ) ) v[ k ] = 1;

	}
	return v;

}

/** How often a place that has been given a value moves to the mean of its neighbours', at every width of the squares it came from. */
const EASED = 12;

/** Carries the values of a map on into the places that have none, as a skin stretched between those would lie, found from wide squares to narrow ones. (Each taking the nearest value instead makes a step where two of them meet, as in the bend of a river.) */
export function carriedOn( v, w, h ) {

	const squares = [ { v, w, h } ];
	while ( squares.at( - 1 ).w * squares.at( - 1 ).h > 1 ) {

		const a = squares.at( - 1 ), W = Math.ceil( a.w / 2 ), H = Math.ceil( a.h / 2 ), mean = new Float32Array( W * H );
		for ( let j = 0; j < H; j ++ ) for ( let i = 0; i < W; i ++ ) {

			let sum = 0, n = 0;
			for ( let c = 0; c < 4; c ++ ) { const x = 2 * i + ( c & 1 ), y = 2 * j + ( c >> 1 ), m = x < a.w && y < a.h ? a.v[ y * a.w + x ] : NaN; if ( m === m ) { sum += m; n ++; } }
			mean[ j * W + i ] = n ? sum / n : NaN;

		}
		squares.push( { v: mean, w: W, h: H } );

	}
	for ( let l = squares.length - 2; l >= 0; l -- ) {

		const { v: to, w: W } = squares[ l ], { v: from, w: M, h: N } = squares[ l + 1 ], empty = [];
		for ( let k = 0; k < to.length; k ++ ) if ( to[ k ] !== to[ k ] ) empty.push( k );
		for ( const k of empty ) {

			const x = clamp( ( k % W ) / 2 - 0.25, 0, M - 1 ), y = clamp( Math.floor( k / W ) / 2 - 0.25, 0, N - 1 ), i = Math.min( Math.floor( x ), Math.max( 0, M - 2 ) ), j = Math.min( Math.floor( y ), Math.max( 0, N - 2 ) ), c = M > 1 ? 1 : 0, d = N > 1 ? M : 0, o = j * M + i, f = x - i, g = y - j;
			to[ k ] = ( from[ o ] * ( 1 - f ) + from[ o + c ] * f ) * ( 1 - g ) + ( from[ o + d ] * ( 1 - f ) + from[ o + d + c ] * f ) * g;

		}
		for ( let r = 0; r < EASED; r ++ ) for ( const k of empty ) {

			const i = k % W;
			to[ k ] = ( to[ i > 0 ? k - 1 : k ] + to[ i < W - 1 ? k + 1 : k ] + to[ k >= W ? k - W : k ] + to[ k + W < to.length ? k + W : k ] ) / 4;

		}

	}
	return v;

}
