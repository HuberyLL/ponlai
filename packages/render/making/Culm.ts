// A cane of bamboo, whole or split: a hollow stem with a skin like glass, shut at every node by a wall.
//
// A node shows two rings: below, the thin sharp scar where the sheath sat, and a finger's breadth above it the
// round ridge of the node itself. Under the scar lies a bloom of white wax. The stem turns a little at every
// node, now to one side and now to the other, and where it once had a branch a shallow furrow runs up from the
// bud. Its wall is all fibres, thick and dark ones close under the skin, few and pale ones inside, which is why
// it splits so straight and why its sawn end is full of dots.
//
// The same stem is grown whatever is made of it. A piece says which part of its round is left ( `arc` ), how
// far that was beaten or shaved flat, what became of the walls inside, and what line it was bent to, so that a
// pole, a half laid on a roof, a slat and the strip a mat is woven of are all one plant.
//
// The colours stand in the mesh, as those of stone and clay do (Solid.ts): `tone` what it reflects and how
// rough it is, `uv` how low a place lies and how much of its shining skin is gone.
import { mulberry32, noise3, smoothstep } from '../util/noise.ts';
import type { Rgb } from '../ground/Skin.ts';
import { type Vec, cross, gauss, mix, squareTo, unit } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';

/** A stain on the skin, or what the years have left where it has gone: its two colours, how much of the cane it takes and how well it covers, how long and how broad a patch is, metres. */
export interface CulmCoat {
	colour: readonly [ Rgb, Rgb ];
	share: number;
	cover: number;
	size: readonly [ long: number, wide: number ];
	/** above 1: with a sharper border */
	sharp?: number;
	/** how much sooner it takes the side that looks up */
	up?: number;
	/** 0 as thick everywhere, 1 crowded in one place and gone from the next */
	gather?: number;
	/** how far the shine is gone where it lies, 0 to 1, and how rough it is */
	worn: number;
	rough: number;
}

export interface Culm {
	surface: string;
	/** the share of its radius it loses on a metre; how far it is from round, a share */
	tapers: number;
	oval: number;
	/** how far apart its nodes are, metres; how far it turns at each, radians; how far it is bent as a whole, a share of its length */
	internode: Span;
	zigzag: number;
	bowed: number;
	/** how thick its wall is, a share of its diameter */
	wall: number;
	/** shares of its radius: how high the scar and the ridge stand, and how far one is above the other */
	node: { scar: number; ridge: number; apart: number };
	/** the furrow over a bud: how deep, a share of its radius, and how many of its nodes have one; how many show the stubs of cut branches */
	furrow: { deep: number; share: number };
	branched: number;
	/** what split as it dried: the share of its internodes, and how wide it gapes, metres */
	checks: { share: number; wide: Span };
	skin: {
		beds: readonly Rgb[];
		/** how unlike two internodes are, and two threads of it side by side */
		differ: number;
		streaks: number;
		/** what lies between its two rings and on the scar */
		ring: Rgb;
		/** the wax under a node: how much there is and how far down it reaches, metres */
		bloom: { colour: Rgb; share: number; reach: number };
		/** the pale length under a node that the next sheath kept from the sun, on a fresh cane: its colour, how long, metres, and how well it covers */
		shaded?: { colour: Rgb; long: Span; cover: number };
		coats: readonly CulmCoat[];
		rough: number;
	};
	/** what splitting and sawing lays bare: the wall just under its skin and at its inner side, the thin skin inside the hollow, the bundles of fibres; how strongly the fibres show */
	wood: { outer: Rgb; inner: Rgb; lining: Rgb; dots: Rgb; fibres: number };
	/** metres between two points of the mesh along it and round it; at the nodes it is seven times as fine along */
	fine: Span;
}

export interface CulmPiece {
	/** metres; what is bent to a line is as long as that */
	long: number;
	radius: number;
	/** how much of its round is left, radians: 3.14 a half. None: whole. Its middle looks up */
	arc?: number;
	/** 0 as round as it grew, 1 flat. A piece that says so lies about the middle of its own wall, and any other about the middle of the hollow */
	flat?: number;
	/** shaved to so many metres under the skin; `flayed`: without the skin too */
	thin?: number;
	flayed?: boolean;
	/** where its nodes are, metres from its foot; else by chance */
	nodes?: readonly number[];
	/** what is left of the walls inside a split piece: all, a broken rim, or a scar */
	inside?: 'whole' | 'broken' | 'trimmed';
	/** hollowed at its foot and at its head to sit on a round of that radius that runs along its z, metres; 0: sawn across */
	mouths?: Span;
	/** the line it is bent to, and at each place of that the way its skin looks */
	line?: readonly Vec[];
	faces?: readonly Vec[];
	/** beaten flat: how far apart the cracks are that opened, metres, and how far its strips lie up and down */
	beaten?: { apart: number; high: number };
}

const ROUND = 2 * Math.PI, wrapped = ( a: number ) => a - ROUND * Math.round( a / ROUND ), bell = ( x: number ) => Math.exp( - x * x );
/** Leans a colour toward another. */
const lean = ( to: number[], c: Rgb, k: number ) => {

	for ( let e = 0; e < 3; e ++ ) to[ e ] += ( c[ e ] - to[ e ] ) * k;

};
const dim = ( to: number[], k: number ) => {

	for ( let e = 0; e < 3; e ++ ) to[ e ] *= k;

};

/** Places from one end to the other, `step` apart and closer where `dense` says so. */
function places( from: number, to: number, step: number, dense: ( at: number ) => number ): number[] {

	const run: number[] = [ from ];
	for ( let s = from; s < to; ) run.push( s += step * dense( s ) );
	const over = ( to - from ) / ( run[ run.length - 1 ] - from );
	return run.map( ( s, i ) => i === run.length - 1 ? to : from + ( s - from ) * over );

}

interface Frame { p: Vec; t: Vec; n: Vec; b: Vec }

/** The frames of a line at so many metres along it. */
function framesOf( line: readonly Vec[], faces: readonly Vec[] | undefined ): { long: number; at: ( s: number ) => Frame } {

	const n = line.length, far = [ 0 ], minus = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], ways = line.map( ( _, i ) => unit( minus( line[ Math.min( n - 1, i + 1 ) ], line[ Math.max( 0, i - 1 ) ] ) ) ), ups: Vec[] = [];
	let up: Readonly<Vec> = [ 0, 1, 0 ], at = 1;
	for ( let i = 0; i < n; i ++ ) {

		if ( i ) far.push( far[ i - 1 ] + Math.hypot( ...minus( line[ i ], line[ i - 1 ] ) ) );
		up = squareTo( faces ? faces[ i ] : up, ways[ i ] );
		ups.push( up as Vec );

	}
	const between = ( a: Vec, b: Vec, f: number ): Vec => [ mix( a[ 0 ], b[ 0 ], f ), mix( a[ 1 ], b[ 1 ], f ), mix( a[ 2 ], b[ 2 ], f ) ];
	return { long: far[ n - 1 ], at: ( s ) => {

		while ( at > 1 && far[ at - 1 ] > s ) at --;
		while ( at < n - 1 && far[ at ] < s ) at ++;
		const f = Math.max( 0, Math.min( 1, ( s - far[ at - 1 ] ) / ( far[ at ] - far[ at - 1 ] || 1 ) ) ), t = unit( between( ways[ at - 1 ], ways[ at ], f ) ), up = squareTo( between( ups[ at - 1 ], ups[ at ], f ), t );
		return { p: between( line[ at - 1 ], line[ at ], f ), t, n: up, b: cross( t, up ) };

	} };

}

/** Grows a cane, or what was split from one, along x. */
export function growCulm( mesh: GrownMesh, n: Culm, piece: CulmPiece, seed: number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, { radius: R, thin, flat, beaten } = piece, { skin, wood } = n, out = mesh.surface( n.surface );
	const bent = piece.line && framesOf( piece.line, piece.faces ), long = bent ? bent.long : piece.long, whole = piece.arc === undefined, half = whole ? Math.PI : 0.5 * piece.arc!;
	const apart = n.node.apart * R + 0.0015, high = n.node.ridge * R, scar = n.node.scar * R + 0.0002, wall = Math.min( thin ?? Infinity, n.wall * 2 * R * ( 0.92 + 0.16 * rng() ) );

	// ---- its nodes: each with the side its bud was on, by turns

	const at: number[] = [];
	if ( piece.nodes ) at.push( ...piece.nodes );
	else {

		const usual = mix( ...n.internode, 0.2 + 0.6 * rng() );
		for ( let s = usual * ( 0.12 + 0.8 * rng() ); s < long; s += usual * ( 0.93 + 0.14 * rng() ) ) if ( s > 0.012 && s < long - 0.018 ) at.push( s );

	}
	const first = rng() * ROUND, nodes = at.map( ( s, k ) => ( { s, bud: first + ( k % 2 ) * Math.PI + 0.2 * gauss( rng ), furrow: rng() < n.furrow.share ? n.furrow.deep * R * ( 0.6 + 0.8 * rng() ) : 0, stub: rng() < n.branched, proud: 0.85 + 0.3 * rng(), pale: skin.shaded ? mix( ...skin.shaded.long, rng() ) : 0 } ) );
	const tones = Array.from( { length: nodes.length + 1 }, () => 1 + skin.differ * Math.max( - 2, Math.min( 2, gauss( rng ) ) ) ), bed = Math.floor( rng() * skin.beds.length ), other = Math.floor( rng() * skin.beds.length ), blend = 0.5 * rng(), base = [ 0, 1, 2 ].map( ( e ) => mix( skin.beds[ bed ][ e ], skin.beds[ other ][ e ], blend ) );
	const bow = n.bowed * long * gauss( rng ) * 0.6, bowed = rng() * ROUND, turns = nodes.map( ( { s, bud } ) => ( { s, y: n.zigzag * Math.cos( bud ), z: n.zigzag * Math.sin( bud ) } ) );

	// ---- the cracks: a dry cane has one here and there from node to node, a beaten one is all strips

	const cracks: Array<{ a: number; from: number; to: number; wide: number }> = [];
	for ( let k = 0; k <= nodes.length; k ++ ) {

		const from = k ? nodes[ k - 1 ].s : - 0.2, to = k < nodes.length ? nodes[ k ].s : long + 0.2;
		if ( beaten ) for ( let a = - half + beaten.apart / R * rng(); a < half; a += beaten.apart / R * ( 0.4 + 1.2 * rng() ) ) {

			// (some stop short of the node and some run on through it)
			const l = to - from, wide = 0.001 + 0.0055 * rng() ** 2;
			cracks.push( { a, from: from - ( 0.35 * rng() - 0.12 ) * l, to: to + ( 0.35 * rng() - 0.12 ) * l, wide } );

		} else if ( rng() < n.checks.share ) cracks.push( { a: wrapped( rng() * ROUND ), from: from + apart * ( 0.5 + rng() ), to: to - 0.004 - ( rng() < 0.5 ? 0.5 * rng() * ( to - from ) : 0 ), wide: mix( ...n.checks.wide, rng() ) } );

	}

	// ---- the rows along it and the columns round it

	const rows = places( 0, long, n.fine[ 0 ], ( s ) => nodes.some( ( q ) => s > q.s - 0.9 * apart - 0.002 && s < q.s + 1.9 * apart + 0.002 ) ? 1 / 7 : 1 ), steps = rows.length - 1;
	const round = places( - half, half, n.fine[ 1 ] / R, ( a ) => ! beaten && cracks.some( ( c ) => Math.abs( wrapped( a - c.a ) ) * R < 0.9 * c.wide + 0.0007 ) ? 0.22 : 1 ), columns = round.length - 1;
	const ways = rows.map( ( s ): Frame => {

		if ( bent ) return bent.at( s );
		let y = 0, z = 0;
		// (it turns within half its thickness, and its two ends lie on x)
		for ( const q of turns ) {

			const d = s - q.s, soft = 0.5 * ( d + Math.hypot( d, 0.5 * R ) ), chord = s / long * ( long - q.s );
			y += q.y * ( soft - chord );
			z += q.z * ( soft - chord );

		}
		const b = 4 * bow * ( s / long ) * ( 1 - s / long );
		return { p: [ s - long / 2, y + b * Math.cos( bowed ), z + b * Math.sin( bowed ) ], t: [ 1, 0, 0 ], n: [ 0, 1, 0 ], b: [ 0, 0, 1 ] };

	} );
	/** the node nearest to a row, and the one its internode begins at */
	const near = rows.map( ( s ) => nodes.reduce( ( best, q, k ) => Math.abs( s - q.s - 0.5 * apart ) < Math.abs( s - nodes[ best ].s - 0.5 * apart ) ? k : best, 0 ) ), under = rows.map( ( s ) => nodes.filter( ( q ) => q.s <= s ).length - 1 );
	const ends = [ 0, steps ] as const, last = steps;

	// ---- its form: how far its skin and its inner side are from its middle

	/** How deep a crack goes at a place, 0 to 1. */
	const cracked = ( i: number, a: number ): number => {

		let deep = 0;
		for ( const c of cracks ) {

			const t = ( rows[ i ] - c.from ) / ( c.to - c.from );
			if ( t <= 0 || t >= 1 ) continue;
			const w = 0.5 * c.wide * Math.sin( Math.PI * t ) ** 0.6, x = Math.abs( wrapped( a - c.a ) * R + 0.0005 * noise3( rows[ i ] / 0.05, c.a * 9 + own, 3.3 ) );
			deep = Math.max( deep, 1 - smoothstep( 0.6 * w, w + 0.0002, x ) );

		}
		return deep;

	};
	/** How a node lifts the skin at a place, metres: its scar, its ridge, the furrow over the bud, a stub. */
	const lifted = ( i: number, a: number ): number => {

		let h = 0;
		if ( nodes.length ) {

			const q = nodes[ near[ i ] ], c = Math.cos( a - q.bud ), d = rows[ i ] - q.s + 0.045 * R * c + 0.0004 * noise3( a * 5, q.s * 40, own ), up = rows[ i ] - q.s - apart * ( 1 + 0.1 * c );
			// (the scar rises slowly from below and breaks off sharp: there the sheath was torn away)
			h += scar * q.proud * ( d < 0 ? bell( d / ( 0.05 * R + 0.0007 ) ) : bell( d / 0.00055 ) ) * ( 1 + 0.35 * noise3( a * 11, own, q.s * 30 ) );
			h += high * q.proud * ( 1 + 0.3 * c ) * bell( up / ( up < 0 ? 0.3 * apart + 0.0006 : 0.4 * apart + 0.001 ) ) - 0.25 * high * bell( ( d - 0.45 * apart ) / ( 0.3 * apart ) );
			if ( q.stub ) for ( const e of [ - 1, 1 ] ) h += 0.055 * R * ( 1 - smoothstep( 0.07 * R, 0.13 * R, Math.hypot( wrapped( a - q.bud ) * R + e * 0.13 * R, up - 0.05 * R ) ) );

		}
		const k = under[ i ];
		if ( k >= 0 && nodes[ k ].furrow ) {

			const t = ( rows[ i ] - nodes[ k ].s - apart ) / ( ( nodes[ k + 1 ]?.s ?? nodes[ k ].s + mix( ...n.internode, 0.5 ) ) - nodes[ k ].s );
			h -= nodes[ k ].furrow * bell( wrapped( a - nodes[ k ].bud ) / 0.42 ) * smoothstep( 0, 0.05, t ) * ( 1 - smoothstep( 0.2, 0.85, t ) );

		}
		return h;

	};
	const body = ( i: number, a: number ) => {

		const s = rows[ i ], c = Math.cos( a ), d = Math.sin( a );
		return R * ( 1 - n.tapers * ( s - long / 2 ) ) * ( 1 + n.oval * Math.cos( 2 * a + own ) + 0.006 * noise3( s / 0.12, own, c ) ) + 0.00006 * noise3( s / 0.5 + own, c * R / 0.0032, d * R / 0.0032 ) + 0.00025 * noise3( s / 0.2, c * R / 0.016 + own, d * R / 0.016 );

	};
	const rippled = ( i: number, a: number ) => beaten ? beaten.high * ( noise3( a * R / 0.021 + own, rows[ i ] / 0.3, 4.4 ) + 0.4 * noise3( a * R / 0.008, rows[ i ] / 0.2 + own, 7.1 ) ) : 0;
	const outer = ( i: number, a: number ) => body( i, a ) + lifted( i, a ) - 0.46 * wall * cracked( i, a ) * ( beaten ? 1 : 1.9 ) + rippled( i, a );
	const rim = 0.32 + 0.2 * rng();
	const inner = ( i: number, a: number ): number => {

		const r = body( i, a ) - wall + rippled( i, a );
		if ( thin !== undefined ) return r + 0.75 * lifted( i, a );
		if ( ! nodes.length ) return r;
		// (the wall across the hollow stands a little above the scar, dished toward the foot)
		const q = nodes[ near[ i ] ], d = rows[ i ] - q.s - 0.55 * apart, shut = Math.exp( - ( ( d / ( 0.0011 + 0.02 * R ) ) ** 4 ) );
		// (beaten flat, it stands up in torn rows)
		if ( piece.inside === 'broken' && beaten ) return r - shut * R * 0.2 * Math.max( 0.06, 0.35 + 0.9 * noise3( a * R / 0.011, own, q.s * 9 ) + 0.6 * noise3( a * R / 0.004, own, q.s * 9 ) ) + 0.46 * wall * cracked( i, a );
		if ( piece.inside === 'broken' ) return r - shut * R * rim * Math.max( 0.05, 0.6 + 0.9 * noise3( a * 1.7 + own, 2.1, q.s * 9 ) + 0.3 * noise3( a * 6, own, q.s * 9 ) );
		if ( piece.inside === 'trimmed' ) return r - shut * ( 0.0012 + 0.0012 * noise3( a * 9, own, q.s * 20 ) ) + 0.46 * wall * cracked( i, a );
		return mix( r, 0.02 * R, shut );

	};
	const mouths = piece.mouths ?? [ 0, 0 ];
	/** Where a place of the wall comes to lie, so far from its middle. */
	const lies = ( i: number, a: number, r: number ): Vec => {

		const { p, t, n: up, b } = ways[ i ];
		let y: number, z: number, x = 0;
		if ( flat === undefined ) {

			y = r * Math.cos( a );
			z = r * Math.sin( a );
			// (a mouth reaches round what it sits on)
			for ( const e of [ 0, 1 ] ) if ( mouths[ e ] ) x += ( e ? 1 : - 1 ) * ( mouths[ e ] - Math.sqrt( Math.max( 0.02 * R * R, mouths[ e ] ** 2 - y * y ) ) ) * Math.max( 0, 1 - ( e ? long - rows[ i ] : rows[ i ] ) / ( 2.4 * R ) );

		} else if ( flat > 0.999 ) {

			y = r - R + wall / 2;
			z = a * R;
			if ( beaten ) for ( const e of [ 0, 1 ] ) x += reaches( e, a ) * Math.max( 0, 1 - ( e ? long - rows[ i ] : rows[ i ] ) / 0.05 );

		} else {

			const B = R / ( 1 - flat ), g = a * ( 1 - flat ), q = B + r - R;
			y = q * Math.cos( g ) - B + wall / 2;
			z = q * Math.sin( g );

		}
		return [ 0, 1, 2 ].map( ( e ) => p[ e ] + x * t[ e ] + y * up[ e ] + z * b[ e ] ) as Vec;

	};
	/** how much farther than the next a beaten strip reaches at an end */
	const reaches = ( e: number, a: number ) => {

		let strip = 0;
		for ( const c of cracks ) if ( c.a < a && ( e ? c.to > long : c.from < 0 ) ) strip ++;
		return 0.014 * noise3( strip * 0.77 + own, e * 5.3, 1.9 );

	};
	/** the ragged line a split runs along: how far a side has gone off, radians */
	const strays = ( i: number, e: number ) => whole ? 0 : ( 0.0005 + 0.004 * wall ) / R * ( noise3( rows[ i ] / 0.16 + own, e * 9, 2 ) + 0.4 * noise3( rows[ i ] / 0.03, e * 9 + own, 5 ) ), angle = ( i: number, j: number ) => {

		const u = ( round[ j ] + half ) / ( 2 * half );
		return round[ j ] + ( 1 - u ) * strays( i, 0 ) + u * strays( i, 1 );

	};

	// ---- its colours: each writes red, green, blue, how rough, how low, how much of the shine is gone

	const c = [ 0, 0, 0, 0, 0, 0 ], whitened = rng();
	const woody = ( s: number, u: number, a: number ) => {

		// (u: 0 under the skin, 1 at the inner side)
		for ( let e = 0; e < 3; e ++ ) c[ e ] = mix( wood.outer[ e ], wood.inner[ e ], Math.min( 1, 1.25 * u ) );
		dim( c, ( 1 + wood.fibres * ( 0.75 * noise3( s / 0.14 + own, u * wall / 0.00042, a * R / 0.00075 ) + 0.5 * noise3( s / 0.05, u * wall / 0.0011 + own, a * R / 0.0022 ) ) ) * ( 1 + 0.12 * noise3( s / 0.2, a * R / 0.02, own ) ) );
		c[ 3 ] = 0.78;
		c[ 4 ] = 0.5;
		c[ 5 ] = 1;

	};
	const skinned = ( i: number, a: number ) => {

		const s = rows[ i ], x = Math.cos( a ) * R, y = Math.sin( a ) * R, k = under[ i ] + 1, q = nodes[ near[ i ] ], d = q ? s - q.s + 0.045 * R * Math.cos( a - q.bud ) : 9;
		if ( piece.flayed ) return woody( s, 0.3, a );
		for ( let e = 0; e < 3; e ++ ) c[ e ] = base[ e ];
		const thread = 0.6 * noise3( s / 0.24 + own, x / 0.0019, y / 0.0019 ) + 0.5 * noise3( s / 0.09, x / 0.0008 + own, y / 0.0008 );
		dim( c, tones[ k ] * ( 1 + skin.streaks * thread ) * ( 1 + 0.09 * noise3( s / 0.12, x / 0.03, y / 0.03 + own ) ) );
		c[ 3 ] = skin.rough;
		c[ 4 ] = 0.5;
		c[ 5 ] = 0;
		for ( const [ l, o ] of skin.coats.entries() ) {

			const [ L, W ] = o.size, v = noise3( s / L + own, x / W + 7 * l, y / W ) + 0.5 * noise3( s / L * 2.6, x / W * 2.3 + own, y / W * 2.3 + 7 * l ) + 0.28 * noise3( s / L * 6.1 + own, x / W * 5.3, y / W * 5.3 + 5 * l ) + 0.15 * thread, line = 1.05 * ( 0.5 - o.share ) - 0.42 * ( o.up ?? 0 ) * Math.cos( a ) - ( o.gather ?? 0 ) * 0.9 * noise3( s / ( 5 * L ) + own, x / 0.07 + 3 * l, y / 0.07 ), soft = 0.24 / ( o.sharp ?? 1 ), on = o.cover * smoothstep( line - soft, line + soft, v );
			if ( on <= 0 ) continue;
			const f = Math.max( 0, Math.min( 1, 0.5 + 0.9 * noise3( s / L * 1.7, x / W * 1.7, y / W * 1.7 + own + 3 * l ) + 0.6 * thread ) );
			lean( c, [ mix( o.colour[ 0 ][ 0 ], o.colour[ 1 ][ 0 ], f ), mix( o.colour[ 0 ][ 1 ], o.colour[ 1 ][ 1 ], f ), mix( o.colour[ 0 ][ 2 ], o.colour[ 1 ][ 2 ], f ) ], on );
			c[ 3 ] = mix( c[ 3 ], o.rough, on );
			c[ 5 ] = mix( c[ 5 ], o.worn, on );

		}
		const over = nodes[ under[ i ] + 1 ];
		if ( skin.shaded && over ) {

			// (it ends in a level line below, and is wiped thin here and there)
			const w = skin.shaded.cover * smoothstep( over.pale + 0.002, over.pale - 0.004, over.s - s + 0.03 * noise3( x / 0.03, y / 0.03, over.s * 9 ) + 0.012 * noise3( x / 0.006, y / 0.006, over.s * 9 ) ) * Math.max( 0.05, Math.min( 1, 0.6 + 1.2 * noise3( s / 0.09, x / 0.014 + own, y / 0.014 ) + 0.5 * thread ) );
			lean( c, skin.shaded.colour, w );
			c[ 3 ] = mix( c[ 3 ], 0.6, w );
			c[ 5 ] = Math.max( c[ 5 ], 0.6 * w );

		}
		if ( q ) {

			if ( d < 0 && skin.bloom.share > 0 ) {

				const w = skin.bloom.share * Math.exp( d / skin.bloom.reach ) * Math.max( 0, Math.min( 1, 0.85 + 0.6 * noise3( s / 0.02, x / 0.007 + own, y / 0.007 ) + 0.3 * thread ) );
				lean( c, skin.bloom.colour, w );
				c[ 3 ] = mix( c[ 3 ], 0.85, w );
				c[ 5 ] = Math.max( c[ 5 ], 0.9 * w );

			}
			// (the scar is a pale thread, the dead tissue of the sheath a dark one right over it; brown between the rings, clean again on the ridge)
			lean( c, wood.inner, 0.6 * bell( ( d + 0.0007 ) / 0.0008 ) );
			const on = Math.max( 0.8 * bell( ( d - 0.0009 ) / 0.0009 ), 0.34 * bell( ( d - 0.4 * apart ) / ( 0.45 * apart ) ) ) * Math.max( 0.2, 0.85 + 0.8 * noise3( a * 5, own, q.s * 50 ) );
			lean( c, skin.ring, Math.max( 0, Math.min( 1, on ) ) );
			c[ 3 ] = mix( c[ 3 ], 0.75, 0.8 * on );
			c[ 5 ] = Math.max( c[ 5 ], Math.min( 1, on ) );
			c[ 4 ] = 0.5 + 0.12 * bell( ( d - 0.0016 ) / 0.0014 );
			if ( q.stub ) {

				const e = Math.min( ...[ - 1, 1 ].map( ( e ) => Math.hypot( wrapped( a - q.bud ) * R + e * 0.13 * R, s - q.s - apart * ( 1 + 0.1 * Math.cos( a - q.bud ) ) - 0.05 * R ) ) ) / R, cut = 1 - smoothstep( 0.07, 0.09, e );
				lean( c, wood.inner, 0.8 * cut );
				lean( c, wood.dots, 0.6 * bell( ( e - 0.1 ) / 0.025 ) );
				c[ 5 ] = Math.max( c[ 5 ], cut );

			}

		}
		const gap = cracked( i, a );
		if ( gap > 0 ) {

			lean( c, [ 0.05 * wood.inner[ 0 ], 0.045 * wood.inner[ 1 ], 0.04 * wood.inner[ 2 ] ], smoothstep( 0.1, 0.8, gap ) );
			c[ 3 ] = mix( c[ 3 ], 0.9, gap );
			c[ 5 ] = Math.max( c[ 5 ], gap );

		}

	};
	/** the inner side: of a thin piece the bare fibres, of any other the papery skin of the hollow */
	const lined = ( i: number, a: number ) => {

		const s = rows[ i ];
		if ( thin !== undefined ) return woody( s, 0.75, a );
		for ( let e = 0; e < 3; e ++ ) c[ e ] = wood.lining[ e ];
		dim( c, ( 0.9 + 0.2 * whitened ) * ( 1 + 0.17 * noise3( s / 0.13 + own, a * R / 0.0013, 1 ) + 0.16 * noise3( s / 0.09, a * R / 0.009 + own, 2 ) ) );
		lean( c, wood.inner, 0.6 * smoothstep( 0.05, 0.3, noise3( s / 0.13, a * R / 0.012, own + 9 ) ) );
		c[ 3 ] = 0.72;
		c[ 4 ] = 0.54;
		c[ 5 ] = 1;
		if ( ! nodes.length ) return;
		const q = nodes[ near[ i ] ], d = Math.abs( s - q.s - 0.55 * apart );
		lean( c, wood.dots, 0.35 * bell( d / ( 0.004 + 0.04 * R ) ) * ( 0.8 + 0.6 * noise3( a * R / 0.004, s / 0.004, own ) ) );
		const gap = piece.inside === 'trimmed' ? cracked( i, a ) : 0;
		if ( gap > 0 ) lean( c, [ 0.012, 0.009, 0.006 ], smoothstep( 0.1, 0.8, gap ) );

	};
	/** a sawn end: the bundles, small and crowded under the skin, large and far apart inside */
	const sawn = ( a: number, u: number, e: number ) => {

		woody( e * 9, u, a );
		const deep = 0.00075 + 0.0009 * u, wide = 0.0009 + 0.0009 * u, ring = Math.floor( u * wall / deep ), cell = a * R / wide + 0.5 * ( ring % 2 ), k = Math.floor( cell );
		const jogged = ( v: number ) => 0.28 * noise3( k * 1.37 + 0.31, ring * 2.11 + 0.17, v + own ), dx = ( cell - k - 0.5 + jogged( 3.1 ) ) * wide, dy = ( u * wall / deep - ring - 0.5 + jogged( 9.7 ) ) * deep;
		lean( c, wood.dots, 0.8 * ( 1 - smoothstep( 0.5, 1, Math.hypot( dx, dy ) / ( 0.00034 + 0.0001 * u ) ) ) );
		// (a dark hard line right under the skin)
		lean( c, wood.dots, 0.5 * bell( u * wall / 0.0003 ) );
		dim( c, 0.94 + 0.07 * noise3( a * R / 0.006, u * wall / 0.003, own + e ) );
		c[ 3 ] = 0.85;

	};

	// ---- its faces, each a grid; together they close it

	/** A grid of points whose columns, crossed with its rows, look outward; returns the number of its first. */
	const grid = ( down: number, across: number, at: ( i: number, j: number ) => Vec, paint: ( i: number, j: number ) => void, turned = false, closed = false, looks?: Vec ): number => {

		const points: Vec[] = [];
		for ( let i = 0; i <= down; i ++ ) for ( let j = 0; j <= across; j ++ ) points.push( at( i, j ) );
		const normals = looks ? undefined : gridNormals( points, down, across, closed ), first = out.count;
		points.forEach( ( p, k ) => {

			paint( Math.floor( k / ( across + 1 ) ), k % ( across + 1 ) );
			put( p, looks ?? ( turned ? [ - normals![ k ][ 0 ], - normals![ k ][ 1 ], - normals![ k ][ 2 ] ] : normals![ k ] ) );

		} );
		if ( ! turned ) out.grid( first, down, across );
		else for ( let i = 0; i < down; i ++ ) for ( let j = 0; j < across; j ++ ) {

			const a = first + i * ( across + 1 ) + j, b = a + across + 1;
			out.index.push( a, b + 1, a + 1, a, b, b + 1 );

		}
		return first;

	};
	const put = ( p: Vec, look: Vec ) => out.vertex( p, look, c[ 4 ], c[ 5 ], [ c[ 0 ], c[ 1 ], c[ 2 ], Math.max( 0.06, c[ 3 ] ) ], 0, 0, 0 );

	grid( steps, columns, ( i, j ) => { const a = angle( i, whole && j === columns ? 0 : j ); return lies( i, a, outer( i, a ) ); }, ( i, j ) => skinned( i, angle( i, j ) ), false, whole );
	const K = Math.max( 2, Math.round( wall / 0.0008 ) );
	if ( whole ) {

		// (in from each end to the wall that shuts it, and that wall; one without a node is open right through)
		const inside = ( a: number, b: number ) => grid( b - a, columns, ( i, j ) => { const q = angle( a + i, j === columns ? 0 : j ); return lies( a + i, q, inner( a + i, q ) ); }, ( i, j ) => {

			lined( a + i, angle( a + i, j ) );
			c[ 4 ] = 0.54 + 0.3 * smoothstep( 0, 3 * R, Math.min( rows[ a + i ], long - rows[ a + i ] ) );

		}, true, true );
		if ( ! nodes.length ) inside( 0, steps );
		else for ( const e of [ 0, 1 ] ) {

			// (`inner` closes to a hundredth of its breadth there: a point shuts the rest)
			const q = nodes[ e ? nodes.length - 1 : 0 ].s + 0.55 * apart, i = rows.reduce( ( best, s, k ) => Math.abs( s - q ) < Math.abs( rows[ best ] - q ) ? k : best, 0 ), first = e ? inside( i, steps ) : inside( 0, i ), row = first + ( e ? 0 : i ) * ( columns + 1 ), middle = out.count;
			lined( i, 0 );
			put( lies( i, 0, 0 ), e ? [ 1, 0, 0 ] : [ - 1, 0, 0 ] );
			for ( let j = 0; j < columns; j ++ ) out.index.push( middle, ...( e ? [ row + j, row + j + 1 ] : [ row + j + 1, row + j ] ) );

		}

	} else {

		grid( steps, columns, ( i, j ) => { const a = angle( i, j ); return lies( i, a, inner( i, a ) ); }, ( i, j ) => lined( i, angle( i, j ) ), true );
		for ( const e of [ 0, 1 ] ) grid( steps, K, ( i, j ) => { const a = angle( i, e * columns ), o = outer( i, a ), r = inner( i, a ); return lies( i, a, j === 0 ? o : j === K ? r : mix( o, r, j / K ) ); }, ( i, j ) => {

			woody( rows[ i ], j / K, e * 50 + j / K );
			c[ 4 ] = 0.48;

		}, e === 0 );

	}
	for ( const e of [ 0, 1 ] ) sawnEnd( e );

	/** One end: a fine grid of its own within the wall, and round it a narrow strip that joins it to the faces that end there. */
	function sawnEnd( e: number ): void {

		const i = ends[ e ], { t } = ways[ i === 0 ? 0 : last ], look: Vec = e ? [ ...t ] : [ - t[ 0 ], - t[ 1 ], - t[ 2 ] ], place = ( a: number, u: number ) => { const o = outer( i, a ), r = inner( i, a ); return lies( i, a, u === 0 ? o : u === 1 ? r : mix( o, r, u ) ); };
		if ( thin !== undefined ) {

			grid( K, columns, ( k, j ) => place( angle( i, j ), k / K ), ( k, j ) => sawn( angle( i, j ), k / K, e ), e === 0, false, look );
			return;

		}
		const from = angle( i, 0 ), to = angle( i, columns ), rim = whole ? 0 : 0.0004 / R, deep = 0.0004 / wall, U = Math.max( 3, Math.round( wall / 0.00042 ) ), A = Math.max( 4, Math.round( ( to - from ) * R / 0.00046 ) ), fineAt = ( j: number ) => mix( from + rim, to - rim, whole && j === A ? 0 : j / A );
		const first = grid( U, A, ( k, j ) => place( fineAt( j ), mix( deep, 1 - deep, k / U ) ), ( k, j ) => sawn( fineAt( j ), mix( deep, 1 - deep, k / U ), e ), e === 0, false, look ), inFine = ( k: number, j: number ) => first + k * ( A + 1 ) + j;
		const bound = ( a: number, u: number ) => {

			sawn( a, u, e );
			dim( c, 0.85 );
			put( place( a, u ), look );
			return out.count - 1;

		};
		// (its border, side by side: under the skin, one split side, the hollow, the other split side)
		const sides = [ round.map( ( _, j ) => bound( angle( i, whole && j === columns ? 0 : j ), 0 ) ), round.map( ( _, j ) => bound( angle( i, whole && j === columns ? 0 : j ), 1 ) ) ];
		const zip = ( a: readonly number[], b: readonly number[], turned: boolean ) => {

			for ( let p = 0, q = 0; p < a.length - 1 || q < b.length - 1; ) {

				const next = q === b.length - 1 || p < a.length - 1 && ( p + 1 ) / ( a.length - 1 ) <= ( q + 1 ) / ( b.length - 1 ), three = next ? [ a[ p ], a[ p + 1 ], b[ q ] ] : [ a[ p ], b[ q + 1 ], b[ q ] ];
				out.index.push( three[ 0 ], ...( turned ? [ three[ 2 ], three[ 1 ] ] : [ three[ 1 ], three[ 2 ] ] ) );
				if ( next ) p ++;
				else q ++;

			}

		}, list = ( count: number, of: ( k: number ) => number ) => Array.from( { length: count + 1 }, ( _, k ) => of( k ) ), flip = e === 0;
		zip( sides[ 0 ], list( A, ( j ) => inFine( 0, j ) ), flip );
		zip( sides[ 1 ], list( A, ( j ) => inFine( U, j ) ), ! flip );
		if ( whole ) return;
		zip( list( K, ( k ) => bound( from, k / K ) ), list( U, ( k ) => inFine( k, 0 ) ), ! flip );
		zip( list( K, ( k ) => bound( to, k / K ) ), list( U, ( k ) => inFine( k, A ) ), flip );

	}

}
