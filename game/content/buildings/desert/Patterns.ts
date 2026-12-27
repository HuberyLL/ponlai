// Patterns as inlays: stars and bands cut in tile, the same drawing in brick, in plaster and as a net of glazed
// bricks; scrolls with leaves and flowers; plain courses of brick and of stone; sheets of lead; paving.
//
// One drawing of stars and bands ( render/making/Stars.ts ) serves all of them. What differs is what the
// maker does with it: a tile cutter fills its fields with colours, a plasterer raises its bands, a bricklayer asks
// which of his bricks its lines go through, a joiner keeps the lines and leaves the fields open ( Fillings.ts ).
import { type Colour, type Inlay, type InlayPiece, type InlayTint, type Point, type StarPlan, insetRing, onGrid, starsOf } from '../../../../packages/render/making.ts';
import { mulberry32 } from '../../../../packages/render/data.ts';
import { BUFF, CHALK, COBALT, CREAM, DARK, GREEN, LAPIS, LEADEN, MARBLE, RED, SANDSTONE, TAN, TURQUOISE, WHITE, YELLOW } from './Stuffs.ts';

const LIME: Colour = [ 0.52, 0.45, 0.35 ], TILE_BED: Inlay[ 'bed' ] = { surface: 'gypsum', colour: LIME, deep: 0.003 };
const glaze = ( colours: readonly Colour[], lost = 0 ): InlayTint => ( { colours, rough: 0.12, lost } ), bare = ( colours: readonly Colour[], rough = 0.93 ): InlayTint => ( { colours, rough, gone: 1 } );
/** A tile cutter's colours, by their numbers. */
export const TILES = { cobalt: 0, turquoise: 1, white: 2, yellow: 3, dark: 4, buff: 5, green: 6, lapis: 7 } as const;
const TILE_TINTS: readonly InlayTint[] = [ glaze( COBALT, 0.002 ), glaze( TURQUOISE, 0.002 ), glaze( WHITE, 0.002 ), glaze( YELLOW, 0.002 ), glaze( DARK ), bare( BUFF ), glaze( GREEN ), glaze( LAPIS, 0.002 ) ];
const TILED = { surface: 'dryGlaze', tints: TILE_TINTS, bed: TILE_BED, joint: 0.0009, edge: [ 0.0014, 0.0007 ], leans: 0.006, differ: 0.16 } as const satisfies Omit<Inlay, 'size' | 'pieces'>;

const middleOf = ( line: readonly Point[] ): Point => [ line.reduce( ( s, p ) => s + p[ 0 ], 0 ) / line.length, line.reduce( ( s, p ) => s + p[ 1 ], 0 ) / line.length ];
const ringed = ( n: number, r: number, [ x, y ]: Point = [ 0, 0 ], turn = 0 ): Point[] => Array.from( { length: n }, ( _, k ): Point => { const a = turn + 2 * Math.PI * k / n; return [ x + r * Math.cos( a ), y + r * Math.sin( a ) ]; } );
/** A flower seen from above: leaves round a middle. */
const flower = ( at: Point, r: number, leaves: number, tint: number, heart: number, over: number, turn = 0 ): InlayPiece[] => [ ...Array.from( { length: leaves }, ( _, k ): InlayPiece => { const a = turn + 2 * Math.PI * k / leaves, w = 0.92 * Math.PI / leaves, p = ( q: number, b: number ): Point => [ at[ 0 ] + q * r * Math.cos( a + b * w ), at[ 1 ] + q * r * Math.sin( a + b * w ) ]; return { line: [ p( 0.2, 0 ), p( 0.62, - 0.82 ), p( 0.9, - 0.72 ), p( 1, 0 ), p( 0.9, 0.72 ), p( 0.62, 0.82 ) ], tint, over }; } ), { line: ringed( 8, 0.27 * r, at ), tint: heart, over: over + 1 } ];
/** A leaf with a point at both ends, its foot at a place. */
const leaf = ( [ x, y ]: Point, a: number, l: number, w: number, tint: number, over: number, bend = 0.12 ): InlayPiece => { const c = Math.cos( a ), s = Math.sin( a ), p = ( u: number, v: number ): Point => [ x + l * ( u * c - v * s ), y + l * ( u * s + v * c ) ]; return { line: [ p( 0, 0 ), p( 0.3, - w + bend * 0.4 ), p( 0.62, - 0.8 * w + bend ), p( 1, bend * 1.6 ), p( 0.6, 0.75 * w + bend ), p( 0.28, w * 0.8 + 0.4 * bend ) ], tint, over }; };
/** A stem along places. */
const stem = ( line: readonly Point[], wide: number, tint: number, over: number ): InlayPiece[] => { const n = line.length, sides = line.map( ( p, i ): readonly [ Point, Point ] => { const a = line[ Math.max( 0, i - 1 ) ], b = line[ Math.min( n - 1, i + 1 ) ], l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) || 1, x = - ( b[ 1 ] - a[ 1 ] ) / l * wide / 2, y = ( b[ 0 ] - a[ 0 ] ) / l * wide / 2; return [ [ p[ 0 ] + x, p[ 1 ] + y ], [ p[ 0 ] - x, p[ 1 ] - y ] ]; } ); return sides.slice( 1 ).map( ( q, i ): InlayPiece => ( { line: [ sides[ i ][ 1 ], q[ 1 ], q[ 0 ], sides[ i ][ 0 ] ], tint, over } ) ); };

/** Tile cut to a pattern of stars. `fields`: the tint of each kind of field, the largest first; `band`: that of the bands; `heart`: a flower or a smaller star in the great stars, its tint and that of its middle. */
export function starTile( plan: StarPlan, { fields, band = TILES.white, heart }: { fields: readonly number[]; band?: number; heart?: readonly [ number, number ] } ): Inlay {

	const { size, pieces } = starsOf( plan ), one: InlayPiece[] = [];
	for ( const { line, kind, star } of pieces ) {

		one.push( { line, tint: kind < 0 ? band : fields[ kind % fields.length ] } );
		if ( ! star || ! heart || kind > 1 ) continue;
		const at = middleOf( line ), r = Math.min( ...line.map( ( p ) => Math.hypot( p[ 0 ] - at[ 0 ], p[ 1 ] - at[ 1 ] ) ) ), near = line[ 0 ];
		if ( r > 0.02 ) one.push( ...flower( at, 0.8 * r, Math.max( 5, line.length / 2 ), heart[ 0 ], heart[ 1 ], 1, Math.atan2( near[ 1 ] - at[ 1 ], near[ 0 ] - at[ 0 ] ) ) );

	}
	return { ...TILED, size, pieces: one };

}

/** A spiral from its rim inward. */
const spiral = ( [ x, y ]: Point, r: number, hand: 1 | - 1, from: number, turns: number, n: number ): Point[] => Array.from( { length: n + 1 }, ( _, k ): Point => { const t = k / n, a = from + hand * t * turns * 2 * Math.PI, q = r * ( 1 - 0.86 * t ); return [ x + q * Math.cos( a ), y + q * Math.sin( a ) ]; } );
/** A field of scrolls: spirals that turn one against the next, leaves along them, a flower in each. `ground`: laid in square tiles. */
export function scrolls( { wide, ground, vine, leaves, blossom, heart = TILES.yellow }: { wide: number; ground: number; vine: number; leaves: readonly number[]; blossom: readonly number[]; heart?: number } ): Inlay {

	const W = wide, r = 0.262 * W, pieces: InlayPiece[] = [], n = Math.round( W / 0.24 ) || 1, q = W / n, rng = mulberry32( 11 );
	for ( let i = 0; i < n; i ++ ) for ( let j = 0; j < n; j ++ ) { const x = ( i - n / 2 ) * q, y = ( j - n / 2 ) * q; pieces.push( { line: [ [ x, y ], [ x + q, y ], [ x + q, y + q ], [ x, y + q ] ], tint: ground } ); }
	for ( const [ i, j ] of [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ] ) {

		const at: Point = [ ( i - 0.5 ) * W / 2, ( j - 0.5 ) * W / 2 ], hand = ( i + j ) % 2 ? 1 : - 1, line = spiral( at, r, hand, ( i ? Math.PI : 0 ) + 0.4 * j, 1.35, 30 );
		pieces.push( ...stem( line, 0.011 * W, vine, 1 ) );
		for ( let k = 2; k < 27; k += 2 ) { const [ a, b ] = [ line[ k ], line[ k + 1 ] ], w = Math.atan2( b[ 1 ] - a[ 1 ], b[ 0 ] - a[ 0 ] ), side = k % 4 ? 1 : - 1; pieces.push( leaf( a, w + side * ( 0.7 + 0.25 * rng() ), 0.075 * W * ( 1 - k / 60 ), 0.24, leaves[ ( k / 2 ) % leaves.length ], 2, side * - 0.14 ) ); if ( k % 6 === 2 ) pieces.push( ...flower( [ a[ 0 ] - side * 0.03 * W * Math.sin( w ), a[ 1 ] + side * 0.03 * W * Math.cos( w ) ], 0.026 * W, 5, blossom[ k % blossom.length ], heart, 3, k ) ); }
		pieces.push( ...flower( at, 0.085 * W, 8, blossom[ ( i + j ) % blossom.length ], heart, 3, 0.3 ) );

	}
	// (what stays free between four spirals: a flower with four leaves)
	for ( const at of [ [ 0, 0 ], [ W / 2, 0 ], [ 0, W / 2 ], [ W / 2, W / 2 ] ] as Point[] ) { const x = at[ 0 ] === W / 2 ? - W / 2 : at[ 0 ], y = at[ 1 ] === W / 2 ? - W / 2 : at[ 1 ]; for ( const [ dx, dy ] of [ [ 0, 0 ], ...x ? [ [ W, 0 ] ] : [], ...y ? [ [ 0, W ] ] : [], ...x && y ? [ [ W, W ] ] : [] ] ) { const here: Point = [ x + dx, y + dy ]; if ( Math.abs( here[ 0 ] ) > W / 2 - 1e-6 && here[ 0 ] > 0 || Math.abs( here[ 1 ] ) > W / 2 - 1e-6 && here[ 1 ] > 0 ) continue; pieces.push( ...flower( here, 0.05 * W, 6, blossom[ 1 % blossom.length ], heart, 3 ), ...[ 0, 1, 2, 3 ].map( ( k ) => leaf( here, Math.PI / 4 + k * Math.PI / 2, 0.11 * W, 0.2, leaves[ 0 ], 2, 0 ) ) ); } }
	return { ...TILED, size: [ W, W ], pieces };

}

/** A band of leaves that goes up a frame: a stem that swings from side to side, a great flower in every bend, a finer stem against it, a line of another colour along both edges. No word is written in it. */
export function garland( { wide, long = 1.25 * wide, ground, vine, fine, leaves, blossom, edge }: { wide: number; long?: number; ground: number; vine: number; fine: number; leaves: readonly number[]; blossom: readonly number[]; edge: readonly number[] } ): Inlay {

	const W = wide, L = long, e = 0.055 * W, m = 32, pieces: InlayPiece[] = [], rows = Math.max( 2, Math.round( L / 0.3 ) ), w = W / 2 - edge.length * e;
	for ( let j = 0; j < rows; j ++ ) { const y = ( j / rows - 0.5 ) * L, h = L / rows; for ( const s of [ - 1, 1 ] ) { const x0 = s < 0 ? - w : 0; pieces.push( { line: [ [ x0, y ], [ x0 + w, y ], [ x0 + w, y + h ], [ x0, y + h ] ], tint: ground } ); edge.forEach( ( tint, k ) => { const a = s * ( W / 2 - k * e ), b = s * ( W / 2 - ( k + 1 ) * e ); pieces.push( { line: [ [ Math.min( a, b ), y ], [ Math.max( a, b ), y ], [ Math.max( a, b ), y + h ], [ Math.min( a, b ), y + h ] ], tint } ); } ); } }
	const swing = ( a: number, hand: number, turns: number ): Point[] => Array.from( { length: m + 1 }, ( _, k ): Point => [ hand * a * Math.sin( 2 * Math.PI * turns * k / m ), ( k / m - 0.5 ) * L ] );
	// (two stems against each other, so that they close round a great flower and cross under a small one; behind them a finer one that turns twice as often)
	for ( const [ a, hand, turns, tint, thick ] of [ [ 0.86 * w, 1, 2, fine, 0.012 ], [ 0.86 * w, - 1, 2, fine, 0.012 ], [ 0.56 * w, - 1, 1, vine, 0.022 ], [ 0.56 * w, 1, 1, vine, 0.022 ] ] as const ) {

		const line = swing( a, hand, turns ), great = tint === vine, over = great ? 2 : 1;
		pieces.push( ...stem( line, thick * W, tint, over ) );
		for ( let k = 1; k < m; k += great ? 3 : 4 ) { const p = line[ k ], q = line[ k + 1 ], t = Math.atan2( q[ 1 ] - p[ 1 ], q[ 0 ] - p[ 0 ] ); for ( const side of [ 1, - 1 ] ) pieces.push( leaf( p, t + 0.8 * side, ( great ? 0.13 : 0.085 ) * W, 0.27, leaves[ ( k + ( side > 0 ? 1 : 0 ) ) % leaves.length ], over, - 0.14 * side ) ); }

	}
	for ( const y of [ - L / 4, L / 4 ] ) pieces.push( ...flower( [ 0, y ], 0.34 * w, 12, blossom[ 0 ], blossom[ 1 ], 3 ), ...flower( [ 0, y ], 0.17 * w, 6, ground, blossom[ 1 ], 5 ) );
	for ( const y of [ 0, L / 2 - 1e-3 ] ) pieces.push( ...flower( [ 0, y ], 0.17 * w, 8, blossom[ 1 ], blossom[ 0 ], 3 ) );
	for ( const y of [ - 3 * L / 8, - L / 8, L / 8, 3 * L / 8 ] ) for ( const s of [ - 1, 1 ] ) pieces.push( ...flower( [ s * 0.84 * w, y ], 0.1 * w, 6, blossom[ 1 ], blossom[ 0 ], 3 ) );
	return { ...TILED, size: [ W, L ], pieces };

}
/** A narrow band: lozenges between triangles, a line along both edges. */
export function lozenges( wide: number, [ diamond, ground, line, heart ]: readonly [ number, number, number, number ], of: Omit<Inlay, 'size' | 'pieces'> = TILED ): Inlay {

	const W = wide, L = 0.9 * wide, e = 0.13 * W, x = W / 2 - e, y = L / 2;
	return { ...of, size: [ W, L ], pieces: [ { line: [ [ - W / 2, - y ], [ - x, - y ], [ - x, y ], [ - W / 2, y ] ], tint: line }, { line: [ [ x, - y ], [ W / 2, - y ], [ W / 2, y ], [ x, y ] ], tint: line }, { line: [ [ 0, - y ], [ x, 0 ], [ 0, y ], [ - x, 0 ] ], tint: diamond }, ...( [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] as const ).map( ( [ a, b ] ): InlayPiece => ( { line: a * b > 0 ? [ [ 0, b * y ], [ a * x, b * y ], [ a * x, 0 ] ] : [ [ a * x, 0 ], [ a * x, b * y ], [ 0, b * y ] ], tint: ground } ) ), ...flower( [ 0, 0 ], 0.2 * W, 6, heart, line, 1 ) ] };

}
/** A twisted cord drawn flat: slanting pieces of two colours by turns. */
export const corded = ( wide: number, tints: readonly number[] ): Inlay => { const W = wide, L = 0.5 * W * tints.length, h = L / tints.length; return { ...TILED, size: [ W, L ], pieces: tints.map( ( tint, k ): InlayPiece => { const y = - L / 2 + k * h; return { line: [ [ - W / 2, y - 0.3 * W ], [ W / 2, y + 0.3 * W ], [ W / 2, y + h + 0.3 * W ], [ - W / 2, y + h - 0.3 * W ] ], tint }; } ) }; };
/** Square tiles of a few colours, corner to corner: a dado. */
export const chequered = ( side: number, tints: readonly number[], of: Omit<Inlay, 'size' | 'pieces'> = TILED ): Inlay => { const n = tints.length, d = side * Math.SQRT2, L = n * d; return { ...of, size: [ L, d ], pieces: Array.from( { length: n }, ( _, i ) => [ 0, 1 ].map( ( j ): InlayPiece => { const x = ( i + 0.5 + j / 2 ) * d - L / 2, y = ( j - 1 ) * d / 2 + d / 4; return { line: [ [ x, y - d / 2 ], [ x + d / 2, y ], [ x, y + d / 2 ], [ x - d / 2, y ] ], tint: tints[ ( i + j * Math.ceil( n / 2 ) ) % n ] }; } ) ).flat() }; };

// ---- brick
const BRICKED = { surface: 'dryClay', bed: { surface: 'gypsum', colour: LIME, deep: 0.007 }, joint: 0.0045, edge: [ 0.004, 0.0016 ], leans: 0.012, differ: 0.2 } as const satisfies Omit<Inlay, 'size' | 'pieces' | 'tints'>;
/** Courses of a wall: how long and how high one is with its joint, how much each goes on from the one below; so many long and so many courses to a repeat. `odd`: a share of them are of the second tint. */
export function coursed( [ l, h ]: readonly [ number, number ], tints: readonly InlayTint[], { across = 6, up = 20, shift = 0.5, odd = 0.12, of = BRICKED, lengths, seed = 3 }: { across?: number; up?: number; shift?: number; odd?: number; of?: Omit<Inlay, 'size' | 'pieces' | 'tints'>; lengths?: readonly number[]; seed?: number } = {} ): Inlay {

	const W = across * l, H = up * h, rng = mulberry32( seed ), pieces: InlayPiece[] = [];
	for ( let j = 0; j < up; j ++ ) {

		// (every course closes on itself, so that the repeats meet without a seam)
		const own = lengths ? Array.from( { length: across }, () => lengths[ Math.floor( rng() * lengths.length ) ] ) : Array.from( { length: across }, () => 1 ), all = own.reduce( ( a, b ) => a + b, 0 ), y = ( j - up / 2 ) * h;
		let x = - W / 2 + ( j % 2 ? shift * l : 0 ) - ( lengths ? rng() * l : 0 );
		for ( const q of own ) { const w = q / all * W; pieces.push( { line: [ [ x, y ], [ x + w, y ], [ x + w, y + h ], [ x, y + h ] ], tint: rng() < odd ? 1 % tints.length : 0 } ); x += w; }

	}
	return { ...of, tints, size: [ W, H ], pieces };

}
/** Bricks some of whose ends are glazed: a picture on a grid of so many across and up, each cell a tint, neighbours of the bare one joined to whole bricks. */
export function netted( cell: readonly [ number, number ], across: number, up: number, at: ( i: number, j: number ) => number, tints: readonly InlayTint[] = NET_TINTS ): Inlay {

	const [ u, v ] = cell, W = across * u, H = up * v, pieces: InlayPiece[] = [];
	for ( let j = 0; j < up; j ++ ) for ( let i = 0; i < across; ) { const tint = at( i, j ); let n = 1; const most = tint ? 1 : i === 0 && j % 2 ? 2 : 4; while ( n < most && i + n < across && at( i + n, j ) === tint ) n ++; const x = ( i - across / 2 ) * u, y = ( j - up / 2 ) * v; pieces.push( { line: [ [ x, y ], [ x + n * u, y ], [ x + n * u, y + v ], [ x, y + v ] ], tint } ); i += n; }
	return { ...BRICKED, tints, size: [ W, H ], pieces, joint: 0.0035 };

}
const NET_TINTS: readonly InlayTint[] = [ bare( BUFF ), glaze( COBALT ), glaze( TURQUOISE ), glaze( WHITE ) ];
/** A pattern of stars whose lines are glazed bricks. */
export const starNet = ( plan: StarPlan, across: number, line = 2, near = 0.62 ): Inlay => { const stars = starsOf( plan ), up = Math.round( across * stars.size[ 1 ] / stars.size[ 0 ] ), on = onGrid( stars, across, up, near ); return netted( [ stars.size[ 0 ] / across, stars.size[ 1 ] / up ], across, up, ( i, j ) => on[ j ][ i ] ? line : 0 ); };
/** Great lozenges of two blues with a smaller one in each. */
export const lozengeNet = ( n = 24, cell = 0.055 ): Inlay => netted( [ cell, cell ], n, n, ( i, j ) => { const a = Math.abs( ( ( i + j ) % n + n ) % n ), b = Math.abs( ( ( i - j ) % n + n ) % n ), x = Math.min( a, n - a ), y = Math.min( b, n - b ), far = Math.max( x, y ); return x === 0 || y === 0 ? 1 : x === 1 || y === 1 ? 2 : Math.min( x, y ) >= n / 4 && Math.min( x, y ) <= n / 4 + 1 && far <= n / 2 ? 2 : Math.min( x, y ) > n / 2 - 2 ? 3 : 0; } );
/** Brick with patterns that stand out of it and are washed with gypsum: `picture` in rows from above, `#` for what is white. */
export function whitened( picture: readonly string[], cell: number, brick: readonly Colour[] = TAN ): Inlay {

	const up = picture.length, across = picture[ 0 ].length, at = ( i: number, j: number ) => picture[ up - 1 - j ][ i ] === '#' ? 1 : 0, { pieces, size } = netted( [ cell, cell ], across, up, at );
	// (bricks side by side under one wash are one piece)
	const own = pieces.filter( ( p ) => ! p.tint ), white: InlayPiece[] = [];
	for ( let j = 0; j < up; j ++ ) for ( let i = 0; i < across; ) { if ( ! at( i, j ) ) { i ++; continue; } let n = 1; while ( i + n < across && at( i + n, j ) ) n ++; const x = ( i - across / 2 ) * cell, y = ( j - up / 2 ) * cell; white.push( { line: [ [ x, y ], [ x + n * cell, y ], [ x + n * cell, y + cell ], [ x, y + cell ] ], tint: 1, lies: 0.022 } ); i += n; }
	return { ...BRICKED, joint: 0.002, tints: [ bare( brick ), bare( CHALK ) ], size, pieces: [ ...own, ...white ] };

}

// ---- stone, plaster, lead
const DRESSED = { surface: 'desertStone', bed: { surface: 'gypsum', colour: [ 0.5, 0.43, 0.32 ] as Colour, deep: 0.004 }, joint: 0.003, edge: [ 0.006, 0.002 ], leans: 0.004, differ: 0.16 } as const satisfies Omit<Inlay, 'size' | 'pieces' | 'tints'>;
export const BRICKWORK = { buff: coursed( [ 0.235, 0.062 ], [ bare( BUFF ), bare( [ [ 0.4, 0.25, 0.14 ], [ 0.56, 0.44, 0.3 ] ] ) ] ), tan: coursed( [ 0.215, 0.058 ], [ bare( TAN ), bare( RED ) ], { odd: 0.2, seed: 5 } ), mud: coursed( [ 0.33, 0.105 ], [ bare( [ [ 0.38, 0.24, 0.14 ], [ 0.34, 0.21, 0.12 ] ] ) ], { across: 4, up: 12, seed: 7 } ) }, STONEWORK = { squared: coursed( [ 0.66, 0.36 ], [ bare( SANDSTONE, 0.88 ), bare( [ [ 0.4, 0.33, 0.23 ], [ 0.58, 0.5, 0.37 ] ], 0.88 ) ], { across: 4, up: 6, odd: 0.2, of: DRESSED, lengths: [ 0.7, 0.9, 1, 1.2, 1.35 ], seed: 9 } ), grey: coursed( [ 0.7, 0.38 ], [ bare( [ [ 0.4, 0.36, 0.29 ], [ 0.36, 0.325, 0.265 ], [ 0.44, 0.4, 0.33 ] ], 0.88 ), bare( [ [ 0.32, 0.29, 0.24 ] ], 0.9 ) ], { across: 4, up: 6, odd: 0.15, of: DRESSED, lengths: [ 0.7, 0.9, 1, 1.2, 1.35 ], seed: 13 } ), rough: coursed( [ 0.42, 0.21 ], [ bare( [ [ 0.3, 0.24, 0.17 ], [ 0.25, 0.2, 0.145 ], [ 0.35, 0.285, 0.21 ] ], 0.92 ), bare( [ [ 0.2, 0.165, 0.13 ] ], 0.92 ) ], { across: 5, up: 8, odd: 0.25, of: { ...DRESSED, bed: { ...DRESSED.bed, deep: 0.012 }, joint: 0.009, edge: [ 0.02, 0.009 ], leans: 0.03 }, lengths: [ 0.6, 0.8, 1, 1.3, 1.6 ], seed: 17 } ) } as const;
/** Slabs of marble, square, and bricks laid on their side in a floor. */
export const PAVINGS = { marble: coursed( [ 0.62, 0.62 ], [ bare( MARBLE, 0.42 ), bare( [ [ 0.52, 0.5, 0.46 ] ], 0.45 ) ], { across: 3, up: 3, shift: 0, odd: 0.2, of: { ...DRESSED, surface: 'dryMarble', joint: 0.002, edge: [ 0.003, 0.0012 ] }, seed: 21 } ), brick: coursed( [ 0.26, 0.26 ], [ bare( BUFF ), bare( TAN ) ], { across: 5, up: 5, shift: 0, odd: 0.25, of: { ...BRICKED, joint: 0.005 }, seed: 23 } ), stone: coursed( [ 0.52, 0.34 ], [ bare( SANDSTONE, 0.85 ), bare( [ [ 0.38, 0.32, 0.23 ] ], 0.85 ) ], { across: 4, up: 6, odd: 0.25, of: DRESSED, lengths: [ 0.75, 1, 1.3 ], seed: 27 } ) } as const;
/** Bands of stars raised in plaster over a sunk ground, a flower in each star: carved while it is soft. */
export function stucco( plan: StarPlan, colours: readonly Colour[] = CREAM, deep = 0.014 ): Inlay {

	const { size, pieces } = starsOf( plan ), dim = colours.map( ( [ r, g, b ] ): Colour => [ 0.62 * r, 0.55 * g, 0.46 * b ] ), own: InlayPiece[] = [];
	for ( const { line, kind, star } of pieces ) {

		if ( kind < 0 ) { own.push( { line, tint: 0, lies: deep } ); continue; }
		const at = middleOf( line ), r = Math.min( ...line.map( ( p ) => Math.hypot( p[ 0 ] - at[ 0 ], p[ 1 ] - at[ 1 ] ) ) );
		if ( r < 0.012 ) continue;
		if ( star ) own.push( ...flower( at, 0.86 * r, Math.max( 5, Math.round( line.length / 2 ) ), 0, 1, 0, 0.2 ).map( ( p ): InlayPiece => ( { ...p, over: 0, lies: 0.6 * deep } ) ) );
		else { const inner = insetRing( line, 0.22 * r ); own.push( { line: inner, tint: 0, lies: 0.5 * deep } ); }

	}
	return { surface: 'gypsum', size, pieces: own, tints: [ bare( colours ), bare( dim ) ], bed: { surface: 'gypsum', colour: dim[ 0 ], deep: 0.001 }, joint: 0.0006, edge: [ 0.002, 0.001 ], leans: 0.004, differ: 0.06 };

}
/** A net of bricks that stands out of a wall, tiles in its meshes: the bands of a drawing raised so far, each kind of field a tint, a smaller star in the great ones. */
export function meshed( plan: StarPlan, fields: readonly number[], heart: number, deep = 0.045 ): Inlay {

	const { size, pieces } = starsOf( plan ), one: InlayPiece[] = [], brick = TILE_TINTS.length;
	for ( const { line, kind } of pieces ) {

		if ( kind < 0 ) { one.push( { line, tint: brick, lies: deep } ); continue; }
		const at = middleOf( line ), r = Math.min( ...line.map( ( p ) => Math.hypot( p[ 0 ] - at[ 0 ], p[ 1 ] - at[ 1 ] ) ) );
		one.push( { line, tint: fields[ kind % fields.length ] } );
		if ( r > 0.05 ) one.push( ...flower( at, 0.72 * r, 8, heart, fields[ ( kind + 1 ) % fields.length ], 1 ) );

	}
	return { ...TILED, tints: [ ...TILE_TINTS, bare( [ [ 0.5, 0.35, 0.2 ], [ 0.45, 0.31, 0.175 ], [ 0.55, 0.4, 0.24 ] ] ) ], size, pieces: one, joint: 0.002 };

}
/** The same drawing with what lies on its ground cut so high out of it. */
export const raised = ( of: Inlay, deep: number ): Inlay => ( { ...of, pieces: of.pieces.map( ( p ): InlayPiece => p.over ? { ...p, lies: deep + 0.002 * p.over } : p ) } );
/** Sheets of lead, each beaten over the next on a roll. */
export const LEADS: Inlay = ( () => { const W = 0.62, H = 1.7, r = 0.026; return { surface: 'dullLead', size: [ W, H ] as const, tints: [ { colours: LEADEN, rough: 0.6 } ], bed: { surface: 'dullLead', colour: [ 0.1, 0.11, 0.12 ] as Colour, deep: 0.012 }, joint: 0.001, edge: [ 0.012, 0.009 ] as const, leans: 0.004, differ: 0.12, pieces: [ { line: [ [ - W / 2, - H / 2 ], [ W / 2, - H / 2 ], [ W / 2, H / 2 ], [ - W / 2, H / 2 ] ] as Point[], tint: 0 }, { line: [ [ - W / 2 - r, - H / 2 ], [ - W / 2 + r, - H / 2 ], [ - W / 2 + r, H / 2 ], [ - W / 2 - r, H / 2 ] ] as Point[], tint: 0, lies: 0.034 } ] }; } )();
/** Water that stands still, dark over tiles. */
export const STILL: Inlay = { surface: 'dryGlaze', size: [ 1, 1 ], tints: [ { colours: [ [ 0.012, 0.055, 0.06 ] ], rough: 0.03 } ], bed: { surface: 'dryGlaze', colour: [ 0.01, 0.04, 0.045 ], deep: 0.01 }, joint: 0, edge: [ 0, 0 ], leans: 0, differ: 0, pieces: [ { line: [ [ - 0.5, - 0.5 ], [ 0.5, - 0.5 ], [ 0.5, 0.5 ], [ - 0.5, 0.5 ] ], tint: 0 } ] };
/** Boards of a flat ceiling with a painted net of stars, dark between: cedar. */
export const boarded = ( plan: StarPlan ): Inlay => ( { ...stucco( plan, [ [ 0.2, 0.115, 0.06 ], [ 0.17, 0.095, 0.05 ] ], 0.02 ), tints: [ bare( [ [ 0.22, 0.125, 0.065 ], [ 0.19, 0.105, 0.055 ] ], 0.7 ), bare( [ [ 0.34, 0.1, 0.05 ], [ 0.05, 0.11, 0.1 ] ], 0.75 ) ] } );
