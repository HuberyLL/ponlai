/*!
 * Adapted from squirrel-view by Zambrini (https://github.com/Zambrini/squirrel-view-opus-5-6),
 * src/meshlib.py.
 * SPDX-FileCopyrightText: Copyright (c) 2026 Zambrini
 * SPDX-License-Identifier: MIT
 */

// One blade from its numbers: a leaf, a leaflet, a strap, a grass blade, a petal or a scale.
//
// A blade is a grid laid along its midrib (Axis.ts). Its margin is cut in the mesh, lobes and teeth
// included, so it holds up close by and casts its own shadow; its veins and spots come from its
// surface's paint, which reads the same outline (`u` runs over the widest place, `v` from the foot
// to the tip).
//
// The bending of a leaf's sheet is that of its `leaf`: folded at the midrib, rolled to a true arc,
// curled along its length, its margin waved. Between its side veins it may swell, and once dead it
// shrinks and creases. Other parts may stand on its upper side: a sundew's tentacles.
import { mulberry32, type Rng, noise3 } from '../../util/noise.ts';
import { type Axis, type Bend, type Vec, along, axisAt, cross, gauss, growAxis, mix, squareTo, unit, vary } from './Axis.ts';
import { type GrownMesh, type SurfaceMesh, type Tone, gridNormals } from './GrownMesh.ts';
import { type Part, addMember } from './Shoot.ts';
import { addStem } from './Stem.ts';

/** A leaf's outline, a frond's or a crown's: the half width along its length, 1 at the widest. */
export interface Outline {
	/** where it is widest, from 0 the foot to 1 the tip */
	widest: number;
	/** how it closes to the foot and to the tip: 0.35 blunt, 0.5 an ellipse, 1 a parabola, 2 drawn out */
	base: number;
	tip: number;
	/** the half width left at the very foot and at the very tip */
	foot?: number;
	end?: number;
}

export function outline( o: Outline, t: number ): number {

	const low = t < o.widest, x = low ? t / o.widest : ( 1 - t ) / ( 1 - o.widest ), least = ( low ? o.foot : o.end ) ?? 0;
	return least + ( 1 - least ) * Math.max( 0, 1 - ( 1 - Math.min( x, 1 ) ) ** 2 ) ** ( low ? o.base : o.tip );

}

export interface Margin {
	/** round lobes with sharp cuts between them, or teeth that point to the tip */
	kind: 'round' | 'teeth';
	/** on one side */
	count: number;
	/** how deep a cut goes, as a share of the half width */
	depth: number;
	/** how unlike one cut is to the next: 0 all alike; 1 from none to a tear of twice the depth, the lobes drawn apart and together, and stretches of the margin that lie calm */
	uneven?: number;
	/** how slender teeth are: 1 straight-sided, 2 drawn out to a point */
	keen?: number;
	/** how far teeth curl up out of the blade, as a share of their length; down below 0 */
	curl?: number;
	/** the share of the length below which the margin is whole */
	from?: number;
}

/** What stands on a blade's upper side, as many on one patch of it as on the next. */
export interface Standing {
	member: Part;
	count: number;
	/** the shares of the blade's length between which it stands */
	from: number;
	to: number;
	/** how far it leans from the blade's upright away from the middle of that stretch, radians: in the middle, and at the margin */
	lean: readonly [ number, number ];
	/** its size there */
	size?: readonly [ number, number ];
	/** the share of them that stand in a row along the margin */
	rim?: number;
	vary?: number;
}

export interface Blade {
	kind: 'blade';
	surface: string;
	/** metres */
	length: number;
	width: number;
	outline: Outline;
	/** the grid: along, and across (even) */
	rows: number;
	columns: number;
	bend?: Bend;
	/** how the halves rise from the midrib, radians: a trough above 0, a ridge below */
	fold?: number;
	/** each half's own curve out to its margin, radians: upward above 0 */
	cup?: number;
	/** the margin's waves on a side, and their height as a share of the half width */
	wave?: { count: number; height: number };
	margin?: Margin;
	/** the sheet's swellings between its side veins: how many on a side, their height, and how far a vein runs ahead on its way out, both as shares of the half width */
	pucker?: { count: number; height: number; climb?: number };
	/** dried and shrunk: how far its creases throw it about and how far apart they lie, both as shares of the half width; `from` is where that sets in along a blade whose tip alone has dried */
	crumple?: { height: number; size: number; from?: number };
	/** slits the wind and the rain have torn from the margin toward the midrib: their usual number on a side, and how deep the deepest goes, as a share of the half width; what lies between two of them hangs by itself */
	torn?: { count: number; depth: number };
	/** how far the margin runs ahead of the midrib toward the tip, as a share of the half width */
	lean?: number;
	/** an ear at the foot, on the side toward its bearer's tip, as a share of the half width */
	ear?: number;
	/** how much older than its middle its tip, its margin, its very foot and the points of its margin's teeth are; the tip's age sets in at `from` (0), sooner on one blade than on another; `keen` is how narrow a line the margin's is: 2 a soft band, 8 a fine one */
	ages?: { tip?: number; edge?: number; from?: number; foot?: number; teeth?: number; keen?: number };
	stalk?: { length: number; radius: number; surface: string };
	/** the midrib's own thickness under the blade, metres at the foot */
	rib?: { radius: number; surface: string };
	/** a fleshy blade: how thick it is at the midrib near the foot, metres; its under side bulges by that, and closes to the margin and the tip */
	thick?: number;
	/** a fleshy blade's under side, where it is not like its face: a bracket's pores */
	under?: string;
	/** how many paintings of the blade lie side by side on its surface's sheet */
	tiles?: number;
	bears?: Standing[];
	/** how much one differs from the next: 0.2 for a tidy plant */
	vary?: number;
}

/** What a part passes on to those it bears. */
export interface Bearing {
	/** 0 just unfolded, 0.5 full grown, 0.75 old, 1 dead */
	age: number;
	lightness: number;
	warmth: number;
	/** metres from the plant's root along it */
	reach: number;
	phase: number;
	/** its length's and its width's factors */
	size: number;
	broad: number;
	/** its bearer's tip lies toward this */
	ahead?: Readonly<Vec>;
}

const smooth = ( a: number, b: number, x: number ) => { const t = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };

/** The share of the half width that a margin's cuts leave at `t`; `cuts` are the depths' factors, one for the cut at each lobe's foot; `drawn` is the share of the length by which the lobes there are drawn toward the tip. */
export function marginAt( m: Margin | undefined, t: number, cuts?: readonly number[], drawn = 0 ): number {

	if ( ! m ) return 1;
	const q = Math.max( 0, t + drawn ) * m.count, f = q - Math.floor( q );
	const cut = m.kind === 'round' ? ( 1 - Math.sin( Math.PI * f ) ) ** 1.6 : 1 - ( f < 0.78 ? f / 0.78 : ( 1 - f ) / 0.22 ) ** ( m.keen ?? 1 );
	// (the cuts close up at the foot and the tip, where a lobe has no room)
	return 1 - Math.min( 0.92, m.depth * ( cuts?.[ Math.round( q ) ] ?? 1 ) ) * cut * Math.min( 1, t * 8, ( 1 - t ) * 6 ) * ( m.from ? smooth( m.from, m.from + 0.22, t ) : 1 );

}

/** Lays a sheet on the ground where a part of it would go under: that part is pressed flat within `soft` over it, the rest stays. */
function lay( sheets: Vec[][], ground: number, soft: number ): void {

	if ( sheets.every( ( points ) => points.every( ( p ) => p[ 1 ] >= ground - 0.02 * soft ) ) ) return;
	for ( const points of sheets ) for ( const p of points ) if ( p[ 1 ] < ground + soft ) p[ 1 ] = ground + soft * ( 0.3 + 0.7 * Math.exp( ( ( p[ 1 ] - ground ) / soft - 1 ) / 0.7 ) );

}

/** One blade standing at `foot`, growing toward `toward`, its upper face toward `face`. */
export function addBlade( mesh: GrownMesh, blade: Blade, foot: Readonly<Vec>, toward: Readonly<Vec>, face: Readonly<Vec>, bearing: Bearing, rng: Rng ): void {

	const v = blade.vary ?? 0.2, size = bearing.size * vary( rng, v * 0.5 ), broad = bearing.broad * vary( rng, v * 0.4 );
	const length = blade.length * size, half = blade.width / 2 * broad;
	if ( length < 1e-4 || half < 5e-5 ) return;
	let from: Vec = [ foot[ 0 ], foot[ 1 ], foot[ 2 ] ], dir = unit( toward ), n = squareTo( face, dir );
	const tone: Tone = [ bearing.age, bearing.lightness * vary( rng, 0.35 * v ), bearing.warmth + gauss( rng ) * v * 0.5, rng() ];
	if ( blade.stalk ) {

		const s = blade.stalk, axis = growAxis( from, dir, n, s.length * size, 4, { weight: 0.25, arc: gauss( rng ) * v * 0.5, wander: 0.06 }, rng, mesh.floor( length, s.radius, bearing.phase ) );
		addStem( mesh.surface( s.surface ), axis, ( u ) => s.radius * size ** 0.5 * mix( 1.15, 0.8, u ), 5, { tone: ( u ) => [ mix( 0.55, 0.4, u ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ], reach: bearing.reach, phase: bearing.phase } );
		( { p: from, t: dir, n } = axisAt( axis, 1 ) );

	}

	// which side of the blade lies toward the bearer's tip, and so which way it sickles
	const side0 = cross( dir, n ), lead = bearing.ahead && side0[ 0 ] * bearing.ahead[ 0 ] + side0[ 1 ] * bearing.ahead[ 1 ] + side0[ 2 ] * bearing.ahead[ 2 ] < 0 ? - 1 : 1;
	const b = blade.bend ?? {}, bend: Bend = {
		...b,
		arc: ( b.arc ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.5,
		sweep: - lead * ( b.sweep ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.2,
		twist: ( b.twist ?? 0 ) * ( rng() < 0.5 ? - 1 : 1 ) * vary( rng, v ) + gauss( rng ) * v * 0.7,
	};
	const { rows, columns } = blade;
	const axis: Axis = growAxis( from, dir, n, length, b.coil ? rows : Math.min( rows, 14 ), bend, rng, mesh.floor( length, ( ( blade.thick ?? 0 ) + ( blade.rib?.radius ?? 0 ) ) * size, bearing.phase ) );
	const fold = ( blade.fold ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.15, cup = ( blade.cup ?? 0 ) * vary( rng, v ) + gauss( rng ) * v * 0.25;
	const wave = blade.wave, waveOf = [ rng() * 6.283, rng() * 6.283, vary( rng, 0.4 ), vary( rng, 0.4 ) ];
	const { margin } = blade, uneven = margin?.uneven ?? 0, cuts = uneven > 0 ? [ 0, 1 ].map( () => Array.from( { length: margin!.count + 2 }, () => 1 - uneven + 2 * uneven * rng() ** 1.6 ) ) : undefined;
	// (each side has its own slow run: where its lobes draw apart, and where it lies calm)
	const drift = tone[ 3 ] * 173, drawn = ( t: number, k: number ) => 0.055 * uneven * noise3( t * 4.5, drift, 7.3 * k ), ruffled = ( t: number, k: number ) => mix( 1, smooth( - 0.45, 0.25, noise3( t * 3.2, drift + 40, 7.3 * k ) ), 0.65 * uneven );
	const { pucker, crumple, torn } = blade, swells = pucker && [ 0, 1 ].map( () => ( { from: rng(), by: Array.from( { length: pucker.count + 3 }, () => vary( rng, 0.5 ) ) } ) ), own = crumple ? rng() * 200 : 0;
	const crease = ( x: number, y: number, z: number ) => 0.6 - 2.2 * Math.abs( noise3( x, y, z ) );
	const points: Vec[] = [], under: Vec[] = [], uv: number[] = [], tones: Tone[] = [], stations: { t: number; w: number }[] = [], tile = Math.floor( rng() * ( blade.tiles ?? 1 ) ), tiles = blade.tiles ?? 1;
	// (no two dry back alike: the blade's own number says how far)
	const agedTip = ( blade.ages?.tip ?? 0 ) * mix( 1, 0.35 + 1.3 * tone[ 3 ], Math.min( 1, 3 * v ) ), agedEdge = blade.ages?.edge ?? 0, agedFoot = blade.ages?.foot ?? 0, agedTeeth = margin ? blade.ages?.teeth ?? 0 : 0, keen = blade.ages?.keen ?? 2, sooner = blade.ages?.from ? ( tone[ 3 ] * 7.31 % 1 - 0.62 ) * v * 0.9 : 0, agedFrom = blade.ages?.from ? Math.min( 0.96, blade.ages.from + sooner ) : 0;
	const dried = ( t: number ) => crumple?.from ? smooth( crumple.from + sooner, crumple.from + sooner + 0.12, t ) : Math.min( 1, t * 5 );
	const slits = [ 0, 1 ].map( ( k ) => {

		if ( ! torn ) return [];
		const by = mulberry32( Math.floor( ( tone[ 3 ] * 0.5 + k * 0.5 ) * 4294967295 ) );
		return Array.from( { length: Math.round( torn.count * 2 * by() ) }, () => ( { at: 0.08 + 0.88 * by(), deep: torn.depth * ( 1 - by() ** 2 * 0.8 ), wide: 0.004 + 0.012 * by() ** 2, hangs: ( by() - 0.6 ) * 0.5 } ) ).sort( ( a, b ) => a.at - b.at );

	} );
	const ripe = ( t: number, a: number, point = 0 ) => Math.max( 0, Math.min( 1, tone[ 0 ] + agedTip * Math.max( 0, ( t - agedFrom ) / ( 1 - agedFrom ) ) ** 2 + agedEdge * a ** keen + agedFoot * Math.max( 0, 1 - t / 0.3 ) ** 2 + agedTeeth * point * a ** 3 ) );
	for ( let i = 0; i <= rows; i ++ ) {

		// rows closer at the foot and the tip, where an outline turns; even ones where the margin's cuts need them
		const q = i / rows, t = margin ? q : mix( q, 0.5 - 0.5 * Math.cos( Math.PI * q ), 0.55 );
		// (a tip that dried on a green blade has shrunk)
		const shrunk = ( 1 - 0.5 * smooth( 0.2, 0.55, ripe( t, 0 ) - tone[ 0 ] ) ) * ( crumple ? 1 - 0.55 * dried( t ) * smooth( - 0.1, 0.4, noise3( t * length / half / crumple.size * 0.3, 0.5, own ) ) : 1 );
		const at = axisAt( axis, t ), side = cross( at.t, at.n ), w = half * shrunk * outline( blade.outline, t ), cut = [ 0, 1 ].map( ( k ) => mix( 1, marginAt( margin, t, cuts?.[ k ], drawn( t, k ) ), ruffled( t, k ) ) );
		// (how near a tooth's point each side is here)
		const sharp = cut.map( ( c, k ) => agedTeeth === 0 ? 0 : Math.max( 0, 1 - ( 1 - c ) / ( margin!.depth * 0.8 ) ) ** 2 * ruffled( t, k ) * Math.min( 1, t * 8, ( 1 - t ) * 6 ) );
		stations.push( { t, w } );
		const slit = slits.map( ( all ) => all.reduce( ( left, one ) => Math.min( left, 1 - one.deep * Math.max( 0, 1 - Math.abs( t - one.at ) / one.wide ) ), 1 ) ), hung = slits.map( ( all ) => all.reduce( ( h, one ) => t > one.at ? one.hangs : h, 0 ) );
		for ( let j = 0; j <= columns; j ++ ) {

			const s = j / columns * 2 - 1, a = Math.abs( s ), sign = s < 0 ? - 1 : 1, k = s < 0 ? 0 : 1;
			let h = w * mix( 1, cut[ k ], a ) * mix( 1, slit[ k ], Math.min( 1, a * 3 ) );
			if ( blade.ear && sign === lead ) h += half * blade.ear * Math.exp( - ( ( ( t - 0.07 ) / 0.08 ) ** 2 ) ) * Math.min( 1, t * 40 );
			// the arc from the midrib out to the margin: its angle grows from `fold` by `cup`
			let across: number, up: number;
			if ( Math.abs( cup ) > 1e-3 ) {

				across = h * ( Math.sin( fold + cup * a ) - Math.sin( fold ) ) / cup;
				up = h * ( Math.cos( fold ) - Math.cos( fold + cup * a ) ) / cup;

			} else {

				across = h * a * Math.cos( fold );
				up = h * a * Math.sin( fold );

			}
			if ( wave ) up += h * wave.height * waveOf[ 2 + k ] * a ** 1.6 * ( Math.sin( 6.283 * wave.count * t + waveOf[ k ] ) + 0.45 * Math.sin( 6.283 * wave.count * 2.3 * t + 2 * waveOf[ 1 - k ] ) );
			if ( pucker && swells ) {

				const of = swells[ k ], q = Math.max( 0, pucker.count * ( t + drawn( t, k ) - ( pucker.climb ?? 0.5 ) * a * w / length ) + of.from ), f = q - Math.floor( q );
				up += w * pucker.height * ruffled( t, k ) * ( of.by[ Math.floor( q ) ] ?? 1 ) * 4 * f * ( 1 - f ) * Math.min( 1, a * 4 ) * ( 1 - 0.3 * a );

			}

			if ( margin?.curl ) up += margin.curl * Math.max( 0, h * a - w * ( 1 - margin.depth ) ) ** 2 / ( w * margin.depth + 1e-6 );
			if ( hung[ k ] !== 0 ) up += h * a * hung[ k ];
			let ahead = ( blade.lean ?? 0 ) * h * a ** 1.2 * ( 1 - t ** 4 ), aside = 0;
			if ( crumple ) {

				const x = s * h / half / crumple.size, y = t * length / half / crumple.size, e = half * crumple.height * dried( t );
				up += e * ( crease( x * 0.45, y * 0.45, own ) + 0.5 * crease( x, y, own + 9 ) );
				aside = e * noise3( x * 0.5, y * 0.5, own + 31 );
				ahead += e * noise3( x * 0.5, y * 0.5, own + 57 );

			}

			let p = along( at.p, side, across * sign + aside );
			p = along( p, at.n, up );
			p = along( p, at.t, ahead );
			points.push( p );
			if ( blade.thick ) under.push( along( p, at.n, - blade.thick * size * Math.sqrt( Math.max( 0, 1 - a * a ) ) * mix( 1, 0.3, t ) * Math.min( 1, outline( blade.outline, t ) * 1.6 ) ) );
			uv.push( ( tile + 0.5 + 0.49 * s * h / half / ( 1 + ( blade.ear ?? 0 ) ) ) / tiles, t );
			tones.push( [ ripe( t, a, sharp[ k ] ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ] );

		}

	}
	if ( mesh.ground !== undefined && foot[ 1 ] >= mesh.ground && ! b.roots ) lay( [ points, under ], mesh.ground, Math.min( 0.03, 0.003 + 0.1 * half ) );
	const normals = gridNormals( points, rows, columns );
	put( mesh.surface( blade.surface ), points, normals, uv, tones, rows, columns, bearing );
	if ( blade.thick ) {

		// (each row counted from the other margin, so that it faces down)
		const other = under.map( ( _, i ) => i + columns - 2 * ( i % ( columns + 1 ) ) ), points = other.map( ( k ) => under[ k ] );
		put( mesh.surface( blade.under ?? blade.surface ), points, gridNormals( points, rows, columns ), other.flatMap( ( k ) => [ uv[ 2 * k ], uv[ 2 * k + 1 ] ] ), other.map( ( k ) => tones[ k ] ), rows, columns, bearing );

	}
	if ( blade.rib ) {

		// (under the sheet: the midrib of a real leaf stands out from its back)
		const { radius, surface } = blade.rib, r = radius * size;
		const lower: Axis = { ...axis, p: axis.p.map( ( p, i ) => along( p, axis.n[ i ], - r * 0.55 * ( 1 - i / axis.steps ) ) ) };
		addStem( mesh.surface( surface ), lower, ( u ) => r * ( 1 - u ) ** 0.8 + 1e-5, 5, { tone: ( u ) => [ ripe( u, 0 ), tone[ 1 ], tone[ 2 ], tone[ 3 ] ], reach: bearing.reach, phase: bearing.phase } );

	}
	( blade.bears ?? [] ).forEach( ( standing, k ) => addStanding( mesh, standing, { points, normals, tones, stations, columns, length }, bearing, size, mulberry32( ( Math.floor( tone[ 3 ] * 4294967295 ) ^ Math.imul( k + 1, 0x9E3779B1 ) ) >>> 0 ) ) );

}

/** A blade as it was laid out: its grid, and where along it each row lies and how wide it is there, metres. */
interface Laid { points: Vec[]; normals: Vec[]; tones: Tone[]; stations: { t: number; w: number }[]; columns: number; length: number }

function addStanding( mesh: GrownMesh, standing: Standing, laid: Laid, bearing: Bearing, scale: number, rng: Rng ): void {

	const { points, normals, tones, stations, columns, length } = laid, { from, to, lean, size = [ 1, 1 ] } = standing, v = standing.vary ?? 0.2, m = columns + 1, middle = ( from + to ) / 2;
	const inside = stations.map( ( { t }, i ) => ( { t, i } ) ).filter( ( { t } ) => t >= from && t <= to ).map( ( { i } ) => i );
	if ( inside.length < 2 ) return;
	/** the row, and how far past it, at a share of what `per` adds up to from row to row */
	const spread = ( per: ( a: number, b: number ) => number ) => {

		const sum = [ 0 ];
		for ( let k = 1; k < inside.length; k ++ ) sum.push( sum[ k - 1 ] + per( inside[ k - 1 ], inside[ k ] ) );
		return ( share: number ) => {

			const want = share * sum[ sum.length - 1 ], k = Math.max( 1, sum.findIndex( ( x ) => x >= want ) );
			return inside[ k - 1 ] + ( want - sum[ k - 1 ] ) / ( sum[ k ] - sum[ k - 1 ] || 1 );

		};

	};
	const over = spread( ( a, b ) => ( stations[ a ].w + stations[ b ].w ) * ( stations[ b ].t - stations[ a ].t ) ), round = spread( ( a, b ) => Math.hypot( stations[ b ].w - stations[ a ].w, ( stations[ b ].t - stations[ a ].t ) * length ) );
	const rim = Math.round( standing.count * ( standing.rim ?? 0 ) / 2 ) * 2, rest = standing.count - rim, start = rng();
	for ( let i = 0; i < standing.count; i ++ ) {

		// (in a row along both sides of the margin; the others a golden cut of the width on from the one before)
		const row = i < rim, q = row ? ( Math.floor( i / 2 ) + 0.5 + ( rng() - 0.5 ) * v * 2 ) / ( rim / 2 ) : ( i - rim + 0.5 + ( rng() - 0.5 ) * v * 4 ) / rest;
		const r = ( row ? round : over )( Math.max( 0, Math.min( 1, q ) ) ), across = row ? ( i % 2 ) * 2 - 1 : ( ( start + ( i - rim ) * 0.618034 + ( rng() - 0.5 ) * v * 0.3 ) % 1 + 1 ) % 1 * 1.88 - 0.94;
		const a = Math.min( Math.floor( r ), stations.length - 2 ), f = r - a, c = ( across + 1 ) / 2 * columns, b = Math.min( Math.floor( c ), columns - 1 ), g = c - b;
		const at = ( all: readonly ( readonly number[] )[] ): Vec => [ 0, 1, 2 ].map( ( k ) => mix( mix( all[ a * m + b ][ k ], all[ a * m + b + 1 ][ k ], g ), mix( all[ ( a + 1 ) * m + b ][ k ], all[ ( a + 1 ) * m + b + 1 ][ k ], g ), f ) ) as unknown as Vec;
		const p = at( points ), up = unit( at( normals ) ), t = mix( stations[ a ].t, stations[ a + 1 ].t, f ), w = mix( stations[ a ].w, stations[ a + 1 ].w, f );
		// (out from the middle of the stretch, in the blade's own plane)
		const ahead = squareTo( along( points[ ( a + 1 ) * m + b ], points[ a * m + b ], - 1 ), up ), side = cross( ahead, up ), far = Math.min( 1, Math.hypot( across, 2 * ( t - middle ) / ( to - from ) ) );
		const out = unit( along( [ side[ 0 ] * across * w, side[ 1 ] * across * w, side[ 2 ] * across * w ], ahead, ( t - middle ) * length ) );
		const angle = mix( lean[ 0 ], lean[ 1 ], far ** 1.5 ) + gauss( rng ) * v * 0.5, dir = unit( along( [ up[ 0 ] * Math.cos( angle ), up[ 1 ] * Math.cos( angle ), up[ 2 ] * Math.cos( angle ) ], out, Math.sin( angle ) ) );
		const tone = at( tones ), one = mix( size[ 0 ], size[ 1 ], far ** 1.5 ) * vary( rng, v * 0.6 ) * scale;
		// (its face looks back over the blade)
		addMember( mesh, standing.member, p, dir, squareTo( along( [ up[ 0 ] * 0.3, up[ 1 ] * 0.3, up[ 2 ] * 0.3 ], out, - 1 ), dir ), { age: tone[ 0 ], lightness: tone[ 1 ] * vary( rng, 0.3 * v ), warmth: tone[ 2 ], reach: bearing.reach, phase: rng(), size: one, broad: one }, rng );

	}

}

function put( out: SurfaceMesh, points: Vec[], normals: Vec[], uv: number[], tones: Tone[], rows: number, columns: number, bearing: Bearing ): void {

	const first = out.count, m = columns + 1;
	for ( let i = 0; i < points.length; i ++ ) out.vertex( points[ i ], normals[ i ], uv[ i * 2 ], uv[ i * 2 + 1 ], tones[ i ], bearing.reach, Math.floor( i / m ) / rows, bearing.phase );
	out.grid( first, rows, columns );

}
