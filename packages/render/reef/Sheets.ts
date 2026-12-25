// What spreads in upright sheets whose rims grow faster than their feet, so that they fold: rose
// coral, thick striped lips, a ribbon that winds over a mound.
//
// Each sheet is laid out as a surface without thickness, from its foot up to its rim, folded more and
// finer the nearer the rim; then it is given its two sides and a rounded rim.
import { type Rng, mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, gauss, mix, unit, vary } from '../vegetation/grown/Axis.ts';
import { gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony } from './Colony.ts';
import { type Dress, dress } from './Dress.ts';
import { Hull } from './Hull.ts';
import { meander } from './Meander.ts';

/** One run of folds: metres from one to the next along the rim, how high, metres, and how late up the sheet they begin ( 1 from the foot, 6 only at the rim ). */
export interface Fold { over: number; high: number; late: number }

/** Sheets round one another, the inner ones upright and the outer ones lying open. */
export interface Rose {
	kind: 'rose';
	sheets: Span;
	/** the angle each goes round, radians; the radius the innermost stands on and how much further out each next one */
	sector: Span;
	foot: number;
	gap: number;
	/** metres from foot to rim, and how far they lean out, radians: the innermost and the outermost */
	reach: Span;
	lean: Span;
}

/** Lips side by side, each a short fold of thick flesh. */
export interface Lips { kind: 'lips'; lips: Span; long: Span; high: Span; apart: number; lean: number }

/** One ribbon that winds over a mound until it is full, a groove along its top. */
export interface Ribbon {
	kind: 'ribbon';
	/** the mound's radius and height; how far apart the turns keep; how high and how wide the ribbon is; how deep its groove */
	round: Span;
	mound: number;
	apart: number;
	high: number;
	wide: number;
	groove: number;
}

export interface Sheets {
	form: 'sheets';
	surface: string;
	layout: Rose | Lips | Ribbon;
	/** the grid over a sheet: how far apart its points are, metres */
	cell: number;
	/** how thick it is at its foot and under its rim, and how wide the rim swells, metres */
	thick: readonly [ number, number ];
	rim: number;
	folds: Fold[];
	/** its rim's unevenness: over how many metres and how deep, metres */
	ragged: readonly { over: number; deep: number }[];
	/** metres from the rim over which it is still pale, and past which it is dead */
	pale: number;
	alive: number;
	/** ribs that run from the foot to the rim: how wide, how far they wander, what share of the skin they take, how near the rim each parts in two, metres, how high they stand, metres, and the ages of a rib and of the furrow between two */
	stripes?: { over: number; wander: number; share: number; parts: number; high: number; ages: readonly [ number, number ] };
	/** fine ridges the way it grew ( the surface's `lines` draws them ): metres from one to the next where the sheet starts; twice as many wherever they have drawn twice as far apart */
	ridges?: number;
	lumps?: readonly { over: number; high: number }[];
	dress?: Dress[];
}

interface Laid {
	rows: number;
	columns: number;
	/** the middle of the sheet, row by row from the foot */
	points: Vec[];
	/** metres to the rim, of each point */
	left: number[];
	/** where it lies along the rim, metres, and in which octave of its ridges */
	uv: [ number, number ][];
	/** how much of its thickness it has there, 0 to 1 */
	full: number[];
}

/** Gives a sheet its two sides and its rim. */
function skinned( { rows, columns, points, left, uv, full }: Laid, { thick: [ foot, under ], rim }: Sheets, n: number, light: number ): Skin {

	const m = columns + 1, normals = gridNormals( points, rows, columns ), curve = 5, all = 2 * ( rows + 1 ) + curve, position = new Float32Array( all * m * 3 ), index: number[] = [], to = new Float32Array( all * m ), uvs: [ number, number ][] = [], where = new Float32Array( all * m );
	for ( let j = 0; j <= columns; j ++ ) for ( let i = 0; i < all; i ++ ) {

		// (up the one side, round the rim, down the other)
		const side = i <= rows ? 1 : i <= rows + curve ? 0 : - 1, r = side > 0 ? i : side === 0 ? rows : 2 * rows + curve + 1 - i, at = r * m + j, u = r / rows, half = 0.5 * full[ at ] * ( mix( foot, under, u ) + ( rim - under ) * Math.exp( - left[ at ] / ( 0.9 * rim ) ) );
		const p = points[ at ], face = normals[ at ], d = unit( along( points[ rows * m + j ], points[ ( rows - 1 ) * m + j ], - 1 ) ), a = side === 0 ? Math.PI * ( i - rows ) / ( curve + 1 ) : side > 0 ? 0 : Math.PI, q = along( along( p, face, half * Math.cos( a ) ), d, half * 0.9 * Math.sin( a ) ), o = i * m + j;
		position.set( q, o * 3 );
		to[ o ] = left[ at ];
		uvs[ o ] = uv[ at ];
		where[ o ] = side;

	}
	for ( let i = 0; i < all - 1; i ++ ) for ( let j = 0; j < columns; j ++ ) {

		const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
		index.push( a, d, b, a, c, d );

	}
	return { hull: new Hull( position, Uint32Array.from( index ), new Float32Array( all * m ), new Float32Array( all * m ).fill( 1 ) ), left: to, uv: uvs, side: where, ages: false, n, light };

}

/** The folds' height at a place: `s` metres along the rim, `v` 0 at the foot to 1 at the rim. */
function folded( folds: readonly Fold[], s: number, v: number, phase: readonly number[], n: number ): number {

	let h = 0;
	folds.forEach( ( f, k ) => {

		// (no fold is as wide as the next: the way along it runs fast and slow)
		const run = s / f.over + 0.55 * noise3( s / f.over * 0.35 + n, k * 7.3, v * 0.8 );
		h += f.high * v ** f.late * Math.sin( 6.283 * run + phase[ k ] ) * ( 0.75 + 0.5 * noise3( s / f.over * 0.6, k * 3.1, n ) );

	} );
	return h;

}

/** A skin before its colours: its hull, and for each point how far it is from the rim, where it lies along it, and on which side. `ages`: given, they are the skin's own. */
interface Skin { hull: Hull; left: Float32Array; uv: [ number, number ][]; side: Float32Array; ages: boolean; n: number; light: number }

export function growSheets( t: Sheets, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), out = colony.mesh.surface( t.surface ), { layout } = t;
	for ( const { hull, left, uv, side, ages, n, light } of layout.kind === 'rose' ? rose( t, layout, rng ) : layout.kind === 'lips' ? lips( t, layout, rng ) : ribbon( t, layout, rng ) ) {

		const p = hull.position, raised = new Float32Array( hull.count );
		for ( let i = 0; i < hull.count; i ++ ) {

			const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], s = uv[ i ][ 0 ], edge = t.alive * ( 0.3 * noise3( x * 16 + n, y * 16, z * 16 ) + 0.15 * noise3( x * 60, y * 60 + n, z * 60 ) );
			let age = ages ? hull.age[ i ] : 0.5 * ( 1 - Math.exp( - left[ i ] / t.pale ) ) + 0.12 * Math.min( 1, left[ i ] / t.alive );
			if ( t.stripes ) {

				const { over, wander, share, parts, high, ages: [ one, other ] } = t.stripes, run = s / over + wander * noise3( s / over * 0.3 + n, left[ i ] / over * 0.22, side[ i ] * 0.2 ) + 0.4 * wander * noise3( s / over * 0.9, left[ i ] / over * 0.5 + n, 2 );
				const wave = mix( Math.sin( 6.283 * run ), Math.sin( 12.566 * run + 1.6 ), smoothstep( 1.25 * parts, 0.75 * parts, left[ i ] + 0.5 * parts * noise3( run, n, 7 ) ) );
				const furrow = Math.max( 0, Math.min( 1, 0.5 + 1.5 * ( wave + 1.6 * ( 0.5 - share ) ) - 0.95 * Math.exp( - left[ i ] / t.pale ) ) );
				age = mix( one, other, furrow );
				raised[ i ] = high * ( 1 - furrow );

			}
			hull.age[ i ] = left[ i ] + edge > t.alive ? 0.93 : Math.max( 0, age + 0.06 * noise3( x * 30, y * 30, z * 30 + n ) );
			hull.light[ i ] *= light * ( 1 + 0.12 * noise3( x * 24, y * 24 + n, z * 24 ) );

		}
		if ( t.stripes ) hull.lift( ( i ) => raised[ i ] );
		for ( const { over, high } of t.lumps ?? [] ) hull.lift( ( _, x, y, z ) => high * noise3( x / over + n, y / over, z / over ) );
		hull.write( out, { own, uv: ( i ) => uv[ i ] } );
		for ( const d of t.dress ?? [] ) dress( colony, hull, null, d, own, rng );

	}
	return colony;

}

/** how far its rim falls short at a place along it, metres */
const torn = ( t: Sheets, s: number, n: number ) => t.ragged.reduce( ( sum, r ) => sum + r.deep * ( 0.5 + 0.9 * noise3( s / r.over + n, 4.4, n ) ), 0 );

function rose( t: Sheets, l: Rose, rng: Rng ): Skin[] {

	const count = Math.round( mix( l.sheets[ 0 ], l.sheets[ 1 ], rng() ) ), tilt = [ 0.1 * gauss( rng ), 0.1 * gauss( rng ) ], out: Skin[] = [];
	let turn = rng() * 6.283;
	for ( let k = 0; k < count; k ++ ) {

		const u = count > 1 ? k / ( count - 1 ) : 0, r0 = l.foot + l.gap * k, reach = mix( l.reach[ 0 ], l.reach[ 1 ], u ** 0.85 ) * vary( rng, 0.07 ), lean = mix( l.lean[ 0 ], l.lean[ 1 ], u ** 1.1 ) + 0.08 * gauss( rng ), sector = mix( l.sector[ 0 ], l.sector[ 1 ], rng() ), n = rng() * 60, phase = t.folds.map( () => rng() * 6.283 );
		const wide = r0 + reach * Math.sin( 0.6 * lean ), rows = Math.max( 8, Math.round( reach / t.cell ) ), columns = Math.max( 16, Math.round( sector * wide / t.cell ) ), points: Vec[] = [], left: number[] = [], uv: [ number, number ][] = [], full: number[] = [];
		for ( let i = 0; i <= rows; i ++ ) {

			// (its outline from the foot: upright at first, then opening; a rim that curls back a little)
			let r = r0, y = - 0.012;
			const v = i / rows;
			for ( let q = 0; q < 24; q ++ ) {

				const w = v * ( q + 0.5 ) / 24, a = lean * ( 0.2 + 0.8 * w ** 0.8 ) + 0.35 * u * w ** 5;
				r += reach * v / 24 * Math.sin( a );
				y += reach * v / 24 * Math.cos( a );

			}
			const a = lean * ( 0.2 + 0.8 * v ** 0.8 ) + 0.35 * u * v ** 5;
			for ( let j = 0; j <= columns; j ++ ) {

				const q = ( j / columns - 0.5 ) * sector, s = q * wide, end = Math.abs( 2 * j / columns - 1 ), short = Math.min( 0.75, 0.55 * end ** 5 + torn( t, s, n ) / reach );
				// (what falls short is drawn back along the sheet, so its rows stay even)
				const k1 = 1 - short * v, rr = mix( r0, r, k1 ), yy = mix( - 0.012, y, k1 ), h = folded( t.folds, s, v, phase, n ), w = turn + q, c = Math.cos( w ), z = Math.sin( w ), nr = Math.cos( a ), ny = - Math.sin( a );
				const x0 = ( rr + h * nr ), y0 = yy + h * ny + 0.05 * reach * end ** 2 * v;
				points.push( [ x0 * c + y0 * tilt[ 0 ], y0, x0 * z + y0 * tilt[ 1 ] ] );
				left.push( ( 1 - v ) * reach * ( 1 - short ) );
				uv.push( [ q * r0 / ( t.ridges ?? 1 ), Math.log2( Math.max( 1, rr / r0 ) ) ] );
				full.push( Math.min( 1, ( 1 - end ) * 14 ) );

			}

		}
		out.push( skinned( { rows, columns, points, left, uv, full }, t, n, vary( rng, 0.07 ) ) );
		turn += 2.39996 + 0.5 * gauss( rng );

	}
	return out;

}

function lips( t: Sheets, l: Lips, rng: Rng ): Skin[] {

	const count = Math.round( mix( l.lips[ 0 ], l.lips[ 1 ], rng() ) ), out: Skin[] = [];
	for ( let k = 0; k < count; k ++ ) {

		const long = mix( l.long[ 0 ], l.long[ 1 ], rng() ), high = mix( l.high[ 0 ], l.high[ 1 ], rng() ), n = rng() * 60, phase = t.folds.map( () => rng() * 6.283 ), rows = Math.max( 10, Math.round( high / t.cell ) ), rim = long * 1.5, columns = Math.round( rim / t.cell ), turn = 0.35 * gauss( rng ), lean = l.lean * ( count > 1 ? 2 * k / ( count - 1 ) - 1 : 0.4 ) + 0.12 * gauss( rng ), bow = 0.9 + 0.4 * gauss( rng );
		const off = ( k - ( count - 1 ) / 2 ) * l.apart, shift = 0.25 * long * gauss( rng ), points: Vec[] = [], left: number[] = [], uv: [ number, number ][] = [], full: number[] = [];
		for ( let i = 0; i <= rows; i ++ ) for ( let j = 0; j <= columns; j ++ ) {

			const v = i / rows, e = 2 * j / columns - 1, s = e * rim / 2, short = Math.min( 0.9, 0.62 * Math.abs( e ) ** 3 + torn( t, s, n ) / high ), h = high * v * ( 1 - short ), a = lean * v + bow * v ** 2.5 * ( lean >= 0 ? 0.9 : - 0.9 ), f = folded( t.folds, s, v, phase, n );
			// (a foot along a bent line, wider at the rim than at the rock)
			const x = e * long / 2 * mix( 0.8, 1.12, v ), across = off + 0.12 * long * Math.sin( e * 1.7 + phase[ 0 ] ) + f + h * Math.sin( a ), y = h * Math.cos( a ) - 0.015;
			points.push( [ ( x + shift ) * Math.cos( turn ) - across * Math.sin( turn ), y, ( x + shift ) * Math.sin( turn ) + across * Math.cos( turn ) ] );
			left.push( high * ( 1 - short ) - h );
			uv.push( [ s, 0 ] );
			full.push( Math.min( 1, ( 1 - Math.abs( e ) ) * 9 ) ** 0.5 );

		}
		out.push( skinned( { rows, columns, points, left, uv, full }, t, n, vary( rng, 0.07 ) ) );

	}
	return out;

}

function ribbon( t: Sheets, l: Ribbon, rng: Rng ): Skin[] {

	const round = mix( l.round[ 0 ], l.round[ 1 ], rng() ), line = meander( round, l.apart, t.cell * 1.5, rng ), n = rng() * 60, columns = line.length, half = l.wide / 2, dome = ( x: number, z: number ) => l.mound * ( 1 - ( x * x + z * z ) / ( round * round ) ) + 0.12 * l.mound * noise3( x / round * 2.4 + n, z / round * 2.4, 0 );
	// (its section from one foot over its two lips and the groove between to the other foot: across and up, shares of the half width and of the height)
	const section: readonly ( readonly [ number, number, number ] )[] = [ [ - 0.8, - 0.35, 0.8 ], [ - 0.86, 0.1, 0.7 ], [ - 0.94, 0.45, 0.6 ], [ - 1.04, 0.72, 0.5 ], [ - 1.12, 0.88, 0.32 ], [ - 1.02, 0.98, 0.14 ], [ - 0.82, 1.02, 0.05 ], [ - 0.62, 0.98, 0.12 ], [ - 0.46, 0.86, 0.36 ], [ - 0.32, 0.68, 0.55 ], [ - 0.14, 0.58, 0.68 ], [ 0, 0.56, 0.72 ] ];
	const rows: [ number, number, number ][] = [ ...section.map( ( q ) => [ ...q ] as [ number, number, number ] ), ...section.slice( 0, - 1 ).reverse().map( ( [ x, y, a ] ) => [ - x, y, a ] as [ number, number, number ] ) ];
	const position: number[] = [], index: number[] = [], age: number[] = [], light: number[] = [], uv: [ number, number ][] = [], m = columns + 1;
	let run = 0;
	const lengths: number[] = [];
	for ( let j = 0; j <= columns; j ++ ) {

		lengths.push( run );
		const a = line[ j % columns ], b = line[ ( j + 1 ) % columns ];
		run += Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );

	}
	rows.forEach( ( [ across, up, old ], i ) => {

		for ( let j = 0; j <= columns; j ++ ) {

			const a = line[ ( j + columns - 1 ) % columns ], c = line[ j % columns ], b = line[ ( j + 1 ) % columns ], tx = b[ 0 ] - a[ 0 ], tz = b[ 1 ] - a[ 1 ], d = Math.hypot( tx, tz ) || 1, nx = - tz / d, nz = tx / d, s = lengths[ j % columns ], y0 = dome( c[ 0 ], c[ 1 ] );
			// (the mound's own slope leans it outward; its lips waver)
			const slope = 2 * l.mound / ( round * round ), high = l.high * ( 0.88 + 0.3 * noise3( s / 0.05 + n, 3, 0 ) ), lip = Math.max( 0, up - 0.5 ) * 2, sway = lip * ( 0.0035 * Math.sin( 6.283 * s / 0.021 + 3 * noise3( s / 0.06, n, across > 0 ? 5 : 1 ) ) + t.folds.reduce( ( sum, f ) => sum + f.high * noise3( s / f.over * 2, n, across > 0 ? 3 : 9 ), 0 ) ), w = across * half * ( 1 + 0.14 * noise3( s / 0.04, n + 7, 0 ) ) + Math.sign( across || 1 ) * Math.max( 0, sway * 0.6 );
			const groove = up < 1 && Math.abs( across ) < 0.7 ? 1 - ( 1 - up ) * l.groove / 0.44 : up, h = groove * high;
			position.push( c[ 0 ] + nx * w + c[ 0 ] * slope * h * 0.8, y0 + h, c[ 1 ] + nz * w + c[ 1 ] * slope * h * 0.8 );
			age.push( Math.max( 0, old + 0.08 * noise3( s / 0.02, across * 2 + n, up * 3 ) ) );
			light.push( 1 + 0.12 * noise3( s / 0.03, n, across ) );
			uv.push( [ s / ( t.ridges ?? 1 ), 0 ] );
			if ( i > 0 && j > 0 ) {

				const q = i * m + j;
				index.push( q - m - 1, q - m, q, q - m - 1, q, q - 1 );

			}

		}

	} );
	const count = age.length, rings = 40, sides = 150, w = sides + 1, under: number[] = [], faces: number[] = [];
	// (the dead mound itself, seen between the turns)
	for ( let i = 0; i <= rings; i ++ ) for ( let j = 0; j <= sides; j ++ ) {

		const a = ( j % sides ) / sides * 6.283185, r = i / rings * round * 1.16, x = r * Math.cos( a ), z = r * Math.sin( a );
		under.push( x, dome( x, z ) - 0.1 * l.high - 0.05 * Math.max( 0, i / rings - 0.86 ) / 0.14, z );
		if ( i > 0 && j > 0 ) {

			const q = i * w + j;
			faces.push( q - w - 1, q, q - 1, q - w - 1, q - w, q );

		}

	}
	const many = under.length / 3, mound: Skin = { hull: new Hull( Float32Array.from( under ), Uint32Array.from( faces ), new Float32Array( many ).fill( 0.93 ), new Float32Array( many ).fill( 1 ) ), left: new Float32Array( many ).fill( 9 ), uv: Array.from( { length: many }, () => [ 0, 0 ] ), side: new Float32Array( many ), ages: true, n, light: 0.8 };
	return [ mound, { hull: new Hull( Float32Array.from( position ), Uint32Array.from( index ), Float32Array.from( age ), Float32Array.from( light ) ), left: new Float32Array( count ), uv, side: new Float32Array( count ), ages: true, n, light: 1 } ];

}
