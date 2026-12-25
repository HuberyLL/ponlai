// The sheets the building's parts are read from, beside those of the plants (vegetation/grown/Paint.ts):
// the grain of weathered wood, the year rings of a cut end, a dry blade of grass, a strip for
// weaving, the yarns of a rope.
//
// Each has the plants' four channels, 0 to 1: the relief, what lies darker (veins, cracks, seams),
// the spots (an older or a younger place than the rest, 0.5 neither) and the cover. No sheet holds a
// colour: the surface's own are laid over it by age.
import { mulberry32, smoothstep } from '../util/noise.ts';
import type { Painting } from '../vegetation/grown/Paint.ts';
import { stretched, tiledCells, tiledFbm } from '../vegetation/grown/Tiled.ts';

/** The side of a log without its bark: fibres along `v`, fine cracks between them, the short dark pores of a hardwood. */
export interface GrainPaint {
	kind: 'grain';
	/** fibres across the tile, and how far they run against their width */
	fibres: number;
	long: number;
	/** fine cracks across it, and how dark they are */
	cracks: number;
	dark: number;
	/** how unlike one streak is to the next, 0 to 1 */
	streaks: number;
	/** holes of beetles on the tile */
	holes: number;
	size: number;
}

/** The cut end of a log, the pith in the middle: `tiles` by `tiles` ends side by side. */
export interface RingPaint {
	kind: 'rings';
	/** year rings from the pith to the bark, which lies at `rim` of the tile's half */
	rings: number;
	rim: number;
	/** the share of the radius that is dark heartwood, and how much darker */
	heart: number;
	depth: number;
	/** rays, and fine cracks along them */
	rays: number;
	cracks: number;
	tiles: number;
	size: number;
}

/** A dry blade of grass or a strip split for weaving: lines along `v`; `tiles` of them side by side. */
export interface StrawPaint {
	kind: 'straw';
	/** lines across it */
	lines: number;
	/** how much the lines stand out, how strongly it is streaked, how spotted with mould, 0 to 1 */
	ribbed: number;
	streaks: number;
	spots: number;
	/** splits along it, how many across, and how dark they are (0 none): cane splits as it dries */
	cracks: number;
	dark: number;
	/** the middle rib's width, a share of the blade's (0 none) */
	rib: number;
	tiles: number;
	size: number;
}

/** A strand of a rope: fibres that lie along its yarns, `v` along the yarn. */
export interface FibrePaint {
	kind: 'fibre';
	fibres: number;
	long: number;
	/** how far single fibres stand off, 0 to 1 */
	loose: number;
	size: number;
}

export type PartPaint = GrainPaint | RingPaint | StrawPaint | FibrePaint;

const clamp = ( x: number ) => Math.max( 0, Math.min( 1, x ) );

function painted( width: number, height: number, at: ( x: number, y: number, out: number[] ) => void ): Painting {

	const data = new Float32Array( width * height * 4 ), it = [ 0, 0, 0, 1 ];
	for ( let py = 0; py < height; py ++ ) for ( let px = 0; px < width; px ++ ) {

		it[ 3 ] = 1;
		at( ( px + 0.5 ) / width, ( py + 0.5 ) / height, it );
		const i = ( py * width + px ) * 4;
		for ( let c = 0; c < 4; c ++ ) data[ i + c ] = clamp( it[ c ] );

	}
	return { width, height, data };

}

function paintGrain( p: GrainPaint, seed: number ): Painting {

	const down = Math.max( 1, Math.round( p.fibres / p.long ) ), broad = Math.max( 3, Math.round( p.fibres / 14 ) ), rng = mulberry32( seed ), pores = p.fibres * 2, run = Math.max( 6, Math.round( pores / 26 ) );
	const holes = Array.from( { length: p.holes }, () => ( { x: rng(), y: rng(), r: 0.0035 + 0.003 * rng() } ) );
	return painted( p.size, p.size, ( x, y, out ) => {

		const warp = tiledFbm( x * 3, y * 3, 3, 3, seed ), bend = tiledFbm( x * 8, y * 8, 8, 3, seed + 3 ), X = x + 0.02 * warp + 0.006 * bend;
		const fibre = stretched( X, y, p.fibres, down, seed + 5 ), fine = stretched( X, y, p.fibres * 3, down * 4, seed + 7 ), hairs = stretched( X, y, p.fibres * 5, down * 9, seed + 8 ), wide = stretched( X, y, broad, 1, seed + 9 );
		// a crack runs where a noise drawn out along the grain passes through nothing; only here and there is it open
		const a = Math.abs( stretched( X, y + 0.05 * warp, p.cracks, Math.max( 1, Math.round( p.cracks / 12 ) ), seed + 11 ) ), open = smoothstep( 0.02, 0.3, tiledFbm( x * 9, y * 2, 1, 3, seed + 13 ) ), cut = open * ( 1 - smoothstep( 0.012, 0.06, a ) );
		const b = Math.abs( stretched( X, y, p.cracks * 3, Math.max( 1, Math.round( p.cracks / 3 ) ), seed + 15 ) ), part = smoothstep( 0.05, 0.4, tiledFbm( x * 14, y * 5, 1, 3, seed + 17 ) ), hair = 0.75 * part * ( 1 - smoothstep( 0.01, 0.1, b ) );
		const pore = smoothstep( 0.4, 0.62, stretched( X, y + 0.3 * stretched( x, 0.5, pores, 1, seed + 19 ), pores, run, seed + 21 ) );
		// (where the outermost fibres have been rubbed up they stand in a pale nap, elsewhere the wood is bare)
		const nap = smoothstep( - 0.1, 0.45, tiledFbm( x * 5, y * 3, 1, 3, seed + 25 ) ) * Math.max( 0, hairs );
		let dark = Math.max( cut, hair, 0.55 * pore, 0.5 * smoothstep( 0.25, 0.6, - fine ) ) * p.dark, high = 0.5 + 0.24 * fibre + 0.16 * fine + 0.1 * hairs + 0.12 * wide + 0.25 * nap - 0.5 * cut - 0.25 * hair - 0.12 * pore;
		for ( const h of holes ) {

			const dx = x - h.x - Math.round( x - h.x ), dy = y - h.y - Math.round( y - h.y ), d = Math.hypot( dx, dy ) / h.r;
			if ( d < 1.4 ) {

				dark = Math.max( dark, 1 - smoothstep( 0.7, 1.1, d ) );
				high -= 0.5 * ( 1 - smoothstep( 0.6, 1.1, d ) );

			}

		}
		out[ 0 ] = high;
		out[ 1 ] = dark;
		out[ 2 ] = 0.5 + p.streaks * ( 0.8 * wide + 0.6 * fibre + 0.45 * fine ) - 0.35 * nap + 0.3 * tiledFbm( x * 4, y * 2, 2, 4, seed + 23 );

	} );

}

function paintRings( p: RingPaint, seed: number ): Painting {

	const { tiles } = p, ends = Array.from( { length: tiles * tiles }, ( _, t ) => {

		const rng = mulberry32( seed * 7919 + t * 104729 ), edges = [ 0 ];
		// (good years and bad ones, the rings closer toward the bark)
		for ( let k = 0, w = 1; k < p.rings; k ++ ) {

			w = 0.7 * w + 0.3 * ( 0.35 + 1.3 * rng() );
			edges.push( edges[ k ] + w * ( 1.25 - 0.5 * k / p.rings ) );

		}
		const last = edges[ p.rings ];
		return { seed: Math.floor( rng() * 1e6 ), edges: edges.map( ( e ) => e / last ), y: 0.1 * ( rng() - 0.5 ), z: 0.1 * ( rng() - 0.5 ), cracks: Array.from( { length: p.cracks }, () => ( { a: rng() * 6.283, from: 0.08 + 0.5 * rng(), to: 0.75 + 0.3 * rng(), wide: 0.004 + 0.008 * rng() } ) ) };

	} );
	return painted( p.size, p.size, ( x, y, out ) => {

		const tx = Math.min( tiles - 1, Math.floor( x * tiles ) ), ty = Math.min( tiles - 1, Math.floor( y * tiles ) ), end = ends[ ty * tiles + tx ], lx = ( x * tiles - tx ) * 2 - 1, ly = ( y * tiles - ty ) * 2 - 1, s = end.seed;
		const X = lx / p.rim - end.y, Y = ly / p.rim - end.z, a = Math.atan2( Y, X ), c = Math.cos( a ), d = Math.sin( a );
		// (the rings swell and shrink together on one side of the stem, and waver by themselves)
		const own = Math.hypot( X, Y ), r = own * ( 1 + 0.09 * tiledFbm( ( c + 2 ) * 1.4, ( d + 2 ) * 1.4 + own * 0.5, 64, 2, s ) ) + 0.012 * tiledFbm( ( c + 2 ) * 5, ( d + 2 ) * 5 + own * 3, 64, 3, s + 3 );
		let k = 0;
		while ( k < p.rings - 1 && end.edges[ k + 1 ] < r ) k ++;
		const f = clamp( ( r - end.edges[ k ] ) / ( end.edges[ k + 1 ] - end.edges[ k ] ) ), late = f ** 3 * ( 1 - smoothstep( 0.94, 1, f ) ), year = 0.6 + 0.8 * ( ( Math.imul( k + s, 0x9E3779B1 ) >>> 20 ) / 4096 );
		const ray = stretched( ( a / 6.2832 + 1 ) % 1, 0.5 + 0.4 * r, p.rays, 3, s + 5 ), pores = tiledFbm( X * 60 + 90, Y * 60 + 90, 4096, 2, s + 7 );
		// (torn by the blade, clogged with dirt: a ring shows clearly only here and there)
		const shows = 0.35 + 0.65 * smoothstep( - 0.2, 0.3, tiledFbm( X * 3 + 90, Y * 3 + 90, 256, 3, s + 17 ) );
		let dark = 0.34 * late * year * shows + 0.3 * smoothstep( 0.2, 0.5, pores );
		for ( const q of end.cracks ) {

			const off = Math.abs( Math.sin( ( a - q.a - 0.07 * tiledFbm( r * 5 + 7, q.a + 7, 64, 2, s + 9 ) ) / 2 ) ) * 2 * own, w = q.wide * smoothstep( q.from, q.from + 0.3, r ) * ( 1 - smoothstep( q.to - 0.1, q.to, r ) );
			if ( w > 0 ) dark = Math.max( dark, 1 - smoothstep( 0.5 * w, w, off ) );

		}
		const heart = 1 - smoothstep( p.heart - 0.05, p.heart + 0.05, r + 0.05 * tiledFbm( ( c + 2 ) * 3, ( d + 2 ) * 3, 64, 3, s + 11 ) ), stain = tiledFbm( X * 2 + 60, Y * 2 + 60, 256, 4, s + 13 );
		out[ 0 ] = 0.45 + 0.3 * late * year * shows + 0.06 * ray - 0.3 * smoothstep( 0.5, 1, dark ) + 0.3 * pores;
		out[ 1 ] = dark;
		out[ 2 ] = 0.5 + 0.26 * p.depth * ( heart - 0.4 ) + 0.1 * ( f - 0.5 ) * year * shows + 0.05 * ray + 0.5 * stain + 0.25 * pores;

	} );

}

function paintStraw( p: StrawPaint, seed: number ): Painting {

	return painted( p.size, p.size, ( x, y, out ) => {

		const tile = Math.min( p.tiles - 1, Math.floor( x * p.tiles ) ), l = x * p.tiles - tile, s = seed + 97 * tile, half = Math.abs( l - 0.5 );
		const q = l * p.lines + 0.25 * stretched( l, y, 3, 2, s ), d = Math.abs( q - Math.round( q ) ), great = Math.round( q ) % 4 === 0 ? 1 : 0.55;
		const line = ( 1 - smoothstep( 0.12, 0.34, d ) ) * great, fine = stretched( l, y, p.lines * 3, 14, s + 3 ), streak = stretched( l, y, Math.max( 3, Math.round( p.lines * 0.5 ) ), 2, s + 5 ), long = stretched( 0.5, y, 1, 7, s + 7 );
		const rib = p.rib > 0 ? 1 - smoothstep( 0.35 * p.rib, 0.6 * p.rib, half ) : 0, mould = tiledFbm( ( tile + l ) * 7, y * 30, 210, 4, s + 9 );
		// (a split opens for a finger's length and closes again)
		const cut = p.cracks > 0 ? smoothstep( - 0.02, 0.3, tiledFbm( ( tile + l ) * 3, y * 12, 60, 3, s + 13 ) ) * ( 1 - smoothstep( 0.02, 0.1, Math.abs( stretched( l, y, p.cracks, 4, s + 11 ) ) ) ) : 0;
		out[ 0 ] = 0.5 + 0.34 * p.ribbed * ( 0.5 - line ) + 0.1 * fine + 0.3 * rib - 0.06 * smoothstep( 0.4, 0.5, half ) - 0.45 * cut;
		out[ 1 ] = Math.max( 0.4 * p.ribbed * line + 0.7 * p.spots * smoothstep( 0.24, 0.5, mould ), p.dark * cut );
		out[ 2 ] = 0.5 + p.streaks * ( 0.55 * streak + 0.3 * long + 0.2 * fine ) + 0.35 * p.spots * Math.max( 0, mould );

	} );

}

function paintFibre( p: FibrePaint, seed: number ): Painting {

	const down = Math.max( 2, Math.round( p.fibres / p.long ) ), cell = [ 0, 0, 0, 0, 0 ];
	return painted( p.size, p.size, ( x, y, out ) => {

		const warp = tiledFbm( x * 4, y * 4, 4, 3, seed ), bend = tiledFbm( x * 11, y * 11, 11, 2, seed + 3 );
		let high = 0.3, own = 0, best = 9;
		// (three coats of fibres that lie a little across one another; the uppermost at a place is what one sees)
		for ( let k = 0; k < 3; k ++ ) {

			const X = x + 0.02 * warp + p.loose * ( 0.012 * k * bend + 0.03 * ( k - 1 ) * Math.sin( 6.2832 * y ) ), n = Math.round( p.fibres * ( 1 - 0.3 * k ) );
			tiledCells( X * n, y * down, n, down, seed + 11 * k, cell );
			const over = Math.max( 0, 1 - Math.abs( stretched( X, y, n, down, seed + 5 + 17 * k ) ) * 2.2 ), top = over * ( 0.55 + 0.22 * k );
			if ( top > high ) {

				high = top;
				own = cell[ 2 ] - 0.5;

			}
			best = Math.min( best, 1 - over );

		}
		out[ 0 ] = 0.1 + 0.85 * high;
		out[ 1 ] = 0.9 * smoothstep( 0.4, 0.95, best );
		out[ 2 ] = 0.5 + 0.8 * own + 0.35 * tiledFbm( x * 5, y * 3, 1, 3, seed + 23 );

	} );

}

export function paintPart( p: PartPaint, seed: number ): Painting {

	switch ( p.kind ) {

		case 'grain': return paintGrain( p, seed );
		case 'rings': return paintRings( p, seed );
		case 'straw': return paintStraw( p, seed );
		case 'fibre': return paintFibre( p, seed );

	}

}
