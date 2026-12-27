// The signs of the crowded city: boxes with lamps in them, letters bent from tubes of light, painted boards with a
// lamp over them, and, the one thing nobody can make yet, a sheet as thin as cloth that shines all over and lies
// round corners. A sign is as large as its wall gives it and says one of the made-up names on the list; no two are
// alike, so each is grown once.
import { type Colour, type Point, type Structure, type BuildingVec as Vec, bentAt, growPipe, touched, wayOf } from '../../../../packages/render/building.ts';
import { mulberry32, noise3, smoothstep } from '../../../../packages/render/data.ts';
import { type Look, coarseOf, oblong } from '../Drawn.ts';
import { X, Y } from '../Laying.ts';
import type { Mesh } from '../city/Glass.ts';
import { ALLOY, COLOURS, OLD_ALLOY, RUBBER, paint } from '../city/Looks.ts';
import type { Shown, Sign } from './Added.ts';
import { NAMES, nameFor, written } from './Glyphs.ts';
import { type Grow, bar, body, box, growing, pane, rod } from './Shapes.ts';
import { boxLight, lampLight, tubeLight } from './Stuffs.ts';

/** Gases and powders by what they shine like. */
const TUBES: Readonly<Record<string, Colour>> = { red: [ 1, 0.05, 0.025 ], orange: [ 1, 0.2, 0.03 ], pink: [ 1, 0.1, 0.3 ], yellow: [ 1, 0.5, 0.07 ], green: [ 0.07, 1, 0.3 ], cyan: [ 0.08, 0.7, 1 ], blue: [ 0.05, 0.14, 1 ], white: [ 1, 0.86, 0.68 ], violet: [ 0.42, 0.08, 1 ] };
/** letters, border and the ground they stand on */
const BENT: ReadonlyArray<readonly [ keyof typeof TUBES, keyof typeof TUBES, Colour ]> = [ [ 'red', 'yellow', [ 0.02, 0.05, 0.13 ] ], [ 'red', 'green', COLOURS.black ], [ 'yellow', 'red', [ 0.12, 0.012, 0.012 ] ], [ 'cyan', 'pink', COLOURS.black ], [ 'pink', 'blue', COLOURS.black ], [ 'green', 'red', [ 0.015, 0.05, 0.03 ] ], [ 'white', 'cyan', [ 0.02, 0.05, 0.13 ] ], [ 'orange', 'white', COLOURS.dark ], [ 'yellow', 'green', [ 0.01, 0.06, 0.04 ] ], [ 'violet', 'cyan', COLOURS.black ] ];
/** a box's own colour and that of its letters */
const BOXED: ReadonlyArray<readonly [ Colour, Colour ]> = [ [ [ 1, 0.9, 0.7 ], [ 0.62, 0.015, 0.01 ] ], [ [ 1, 0.64, 0.12 ], [ 0.5, 0.01, 0.01 ] ], [ [ 0.95, 0.95, 0.88 ], [ 0.012, 0.07, 0.5 ] ], [ [ 0.85, 0.03, 0.02 ], [ 1, 0.86, 0.6 ] ], [ [ 0.02, 0.4, 0.17 ], [ 1, 0.95, 0.8 ] ], [ [ 1, 0.9, 0.7 ], [ 0.02, 0.02, 0.022 ] ], [ [ 0.02, 0.13, 0.62 ], [ 1, 0.95, 0.85 ] ], [ [ 0.55, 0.95, 0.9 ], [ 0.02, 0.05, 0.25 ] ], [ [ 1, 0.42, 0.5 ], [ 0.9, 0.95, 1 ] ], [ [ 1, 0.8, 0.12 ], [ 0.015, 0.015, 0.018 ] ] ];
const PAINTED: ReadonlyArray<readonly [ Colour, Colour ]> = [ [ [ 0.6, 0.57, 0.5 ], [ 0.4, 0.03, 0.02 ] ], [ [ 0.35, 0.03, 0.02 ], [ 0.66, 0.6, 0.45 ] ], [ [ 0.04, 0.14, 0.1 ], [ 0.66, 0.55, 0.3 ] ], [ [ 0.05, 0.12, 0.3 ], [ 0.68, 0.67, 0.62 ] ], [ [ 0.6, 0.4, 0.06 ], [ 0.03, 0.03, 0.03 ] ], [ [ 0.05, 0.045, 0.04 ], [ 0.7, 0.55, 0.25 ] ] ];

/** A stroke as a flat ribbon on a face at height `z`. */
function ribbon( g: Grow, look: Look, line: readonly Point[], wide: number, put: ( x: number, y: number, z: number ) => Vec, z: number ): void {

	const m = g.mesh.surface( look.surface ), c = look.skin.beds[ 0 ], h = wide / 2, n = put( 0, 0, 1 ).map( ( v, e ) => v - put( 0, 0, 0 )[ e ] ) as Vec;
	line.slice( 1 ).forEach( ( [ x1, y1 ], k ) => {

		const [ x0, y0 ] = line[ k ], l = Math.hypot( x1 - x0, y1 - y0 ) || 1, u = ( x1 - x0 ) / l * h, v = ( y1 - y0 ) / l * h, first = m.count, up = z + 0.0001 * ( k % 3 );
		// ( each piece reaches half its breadth past its ends, which fills the corner )
		for ( const [ x, y ] of [ [ x0 - u + v, y0 - v - u ], [ x1 + u + v, y1 + v - u ], [ x1 + u - v, y1 + v + u ], [ x0 - u - v, y0 - v + u ] ] ) m.vertex( put( x, y, up ), n, 0.5, 0, [ c[ 0 ], c[ 1 ], c[ 2 ], 0.35 ], 0, 0, 0 );
		m.index.push( first, first + 1, first + 2, first, first + 2, first + 3 );

	} );

}
/** The same stroke moved sideways, its corners kept. */
const aside = ( line: readonly Point[], far: number ): Point[] => line.map( ( p, k ) => { const a = line[ Math.max( 0, k - 1 ) ], b = line[ Math.min( line.length - 1, k + 1 ) ], way = ( q: Point, r: Point ): Point => { const l = Math.hypot( r[ 0 ] - q[ 0 ], r[ 1 ] - q[ 1 ] ) || 1; return [ - ( r[ 1 ] - q[ 1 ] ) / l, ( r[ 0 ] - q[ 0 ] ) / l ]; }, u = way( a, k ? p : b ), v = way( k < line.length - 1 ? p : a, b ), m: Point = [ u[ 0 ] + v[ 0 ], u[ 1 ] + v[ 1 ] ], s = Math.max( 0.8, m[ 0 ] ** 2 + m[ 1 ] ** 2 ); return [ p[ 0 ] + 2 * far * m[ 0 ] / s, p[ 1 ] + 2 * far * m[ 1 ] / s ]; } );
/** A tube of light along a stroke: its ends turn in through the ground behind it. */
function tubed( g: Grow, look: Look, line: readonly Point[], r: number, put: ( x: number, y: number, z: number ) => Vec, z: number, bend: number, shut = false ): void {

	const [ a, b ] = [ line[ 0 ], line[ line.length - 1 ] ], all = [ ...shut ? [] : [ put( a[ 0 ], a[ 1 ], z - 3 * r ) ], ...line.map( ( [ x, y ] ) => put( x, y, z ) ), ...shut ? [] : [ put( b[ 0 ], b[ 1 ], z - 3 * r ) ] ];
	growPipe( g.mesh, { face: {}, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.39 ], share: 0 }, thick: 0, waves: [], ...look, fine: 2 * Math.PI * r / 7, along: Math.max( 0.012, 0.8 * g.cell ) }, wayOf( bentAt( all, bend, 4 ) ), r, 1 + g.own % 1000 );

}

const cased = ( g: Grow, w: number, h: number, d: number, look: Look, frame: Look ): void => {

	// ( a tray of folded sheet all round, its rim over the edge of both faces )
	const y = h / 2, rim = Math.min( 0.035, 0.09 * Math.min( w, h ) );
	for ( const [ a, b, out ] of [ [ [ - w / 2, 0, 0 ], [ w / 2, 0, 0 ], [ 0, - 1, 0 ] ], [ [ w / 2, 0, 0 ], [ w / 2, h, 0 ], X ], [ [ w / 2, h, 0 ], [ - w / 2, h, 0 ], Y ], [ [ - w / 2, h, 0 ], [ - w / 2, 0, 0 ], [ - 1, 0, 0 ] ] ] as const ) bar( g, look, a as unknown as Vec, b as unknown as Vec, oblong( - 0.003, 0, - d / 2, d / 2 ), out as unknown as Vec, { wear: { rain: 0.5, rust: 0.15, dust: 0.4 } } );
	for ( const e of [ 1, - 1 ] ) for ( const [ x, yy, l, up ] of [ [ 0, rim / 2, w, false ], [ 0, h - rim / 2, w, false ], [ - w / 2 + rim / 2, y, h, true ], [ w / 2 - rim / 2, y, h, true ] ] as const ) box( g, frame, up ? [ rim, l, 0.006 ] : [ l, rim, 0.006 ], [ x, yy, e * ( d / 2 + 0.001 ) ], { wear: { rain: 0.4, dust: 0.3 } } );

};

/** One sign, the middle of its foot at 0, read from where z points, and from behind as well if it has two faces. */
function growSign( mesh: Mesh, own: number, n: Pick<Sign, 'as' | 'faces' | 'down' | 'older' | 'text'>, [ w, h, d ]: Readonly<Vec>, coarse: number ): void {

	const lot = mulberry32( own ), least = Math.min( w, h ), g = growing( mesh, own, Math.max( 0.012, 0.03 * coarse, Math.max( w, h ) / 70 ) ), name = nameFor( n.text, w, h, n.down ), bent = n.as === 'tubes', room = bent ? 0.6 : 0.76, most = bent ? 0.74 : 0.88, { strokes, cell } = written( name, [ w * ( n.down ? room : most ), h * ( n.down ? most : room ) ], n.down );
	const sides = n.faces === 2 ? [ 1, - 1 ] : [ 1 ], put = ( e: number ) => ( x: number, y: number, z: number ): Vec => [ e * x, h / 2 + y, e * z ], out = d / 2;
	if ( n.as === 'box' ) {

		const [ ground, ink ] = BOXED[ Math.floor( lot() * BOXED.length ) ], dead = lot() < 0.05 + 0.12 * n.older, dim = ( 0.55 + 0.45 * lot() ) * ( 1 - 0.3 * n.older ), tubes = Math.max( 1, Math.round( least / 0.22 ) ), upright = h > w, off: Look = { ...boxLight( ground ), surface: 'plastic' };
		cased( g, w, h, d, paint( COLOURS.grey, 0.06 ), OLD_ALLOY );
		for ( const e of sides ) {

			const face = boxLight( ground.map( ( v ) => v * dim ) as unknown as Colour ), p = put( e ), first = mesh.surface( face.surface ).count;
			pane( g, dead ? off : face, [ w - 0.012, h - 0.012 ], ( u, v ) => p( u, v, out - 0.003 ), { fine: Math.max( 0.03, least / 14 ), along: Math.max( 0.03, least / 14 ) } );
			// ( the lamps behind it stand one beside another: a little brighter before each, darker at the rim, and dirt gathers at the foot )
			if ( ! dead ) touched( mesh, face.surface, ( q ) => { const u = upright ? q.x / w : ( q.y - h / 2 ) / h, rim = Math.min( w / 2 - Math.abs( q.x ), h / 2 - Math.abs( q.y - h / 2 ) ), k = ( 0.82 + 0.26 * Math.cos( u * tubes * 2 * Math.PI ) ** 2 ) * ( 0.62 + 0.38 * smoothstep( 0, 0.12 * least + 0.02, rim ) ) * ( 1 - 0.25 * smoothstep( 0.12 * h, 0, q.y ) * ( 0.5 + noise3( q.x / 0.05, 1, own % 91 ) ) ); q.r *= k; q.g *= k; q.b *= k; }, first );
			const inked = dead ? { ...boxLight( ink.map( ( v ) => 0.7 * v ) as unknown as Colour ), surface: 'plastic' } : boxLight( ink.map( ( v ) => v * dim ) as unknown as Colour );
			for ( const s of strokes ) ribbon( g, inked, s, 1.5 * cell, p, out );
			if ( least > 0.3 && lot() < 0.6 ) { const x = w / 2 - 0.08 * least - 0.02, y = h / 2 - 0.08 * least - 0.02; ribbon( g, inked, [ [ - x, - y ], [ x, - y ], [ x, y ], [ - x, y ], [ - x, - y ] ], 0.035 * least, p, out ); }

		}

	} else if ( n.as === 'board' ) {

		const [ ground, ink ] = PAINTED[ Math.floor( lot() * PAINTED.length ) ], back = paint( ground, 0.05 + 0.2 * n.older, 0.55 ), letters: Look = paint( ink, 0.03 + 0.12 * n.older, 0.5 ), thin = Math.min( d, 0.05 );
		box( g, back, [ w, h, thin ], [ 0, h / 2, 0 ], { wear: { rain: 0.7, rust: 0.2, dust: 0.4 } } );
		for ( const e of sides ) for ( const s of strokes ) ribbon( g, letters, s, 1.55 * cell, put( e ), thin / 2 + 0.0015 );
		for ( const y of [ 0, h ] ) box( g, paint( COLOURS.grey, 0.2 ), [ w + 0.02, 0.022, thin + 0.012 ], [ 0, y, 0 ], { wear: { rust: 0.3, dust: 0.5 } } );
		// ( a lamp on an arm over each half-metre of it )
		if ( w > 0.6 ) for ( const e of sides ) for ( let k = 0, m = Math.max( 1, Math.round( w / 1.1 ) ); k < m; k ++ ) { const x = w * ( ( k + 0.5 ) / m - 0.5 ), arm = paint( COLOURS.dark, 0.1 ); rod( g, arm, bentAt( [ [ x, h - 0.02, 0 ], [ x, h + 0.16, 0 ], [ x, h + 0.16, e * 0.3 ], [ x, h + 0.05, e * 0.36 ] ], 0.05, 4 ), 0.008 ); body( g, arm, [ [ 0.02, 0.06 ], [ 0.03, 0.05 ], [ 0.07, 0 ], [ 0.066, 0 ], [ 0.027, 0.047 ] ], [ x, h + 0.005, e * 0.36 ] ); body( g, lampLight( [ 1, 0.72, 0.4 ] ), [ [ 0.002, 0.002 ], [ 0.022, 0.012 ], [ 0.024, 0.028 ], [ 0.012, 0.045 ] ], [ x, h - 0.002, e * 0.36 ] ); }

	} else {

		const [ ink, line, ground ] = BENT[ Math.floor( lot() * BENT.length ) ], back = paint( ground, 0.04 + 0.1 * n.older, 0.45 ), broken = lot() < 0.25 * n.older ? Math.floor( lot() * strokes.length ) : - 1, dull: Look = { ...tubeLight( [ 0.55, 0.53, 0.48 ] ), surface: 'plastic' }, r = Math.max( 0.004, Math.min( 0.012, 0.16 * cell ) ), z = out + 0.022 + r, bend = Math.max( 1.2 * r, Math.min( 0.03, 0.5 * cell ) );
		cased( g, w, h, d, back, paint( ground.map( ( v ) => 1.6 * v + 0.01 ) as unknown as Colour, 0.05 ) );
		for ( const e of sides ) {

			const p = put( e );
			pane( g, back, [ w - 0.01, h - 0.01 ], ( u, v ) => p( u, v, out - 0.002 ), { fine: 0.08, wear: { rain: 0.5 } } );
			strokes.forEach( ( s, k ) => {

				const look = k === broken ? dull : tubeLight( TUBES[ ink ] ), rows = cell > 0.075 ? [ - 0.62, 0, 0.62 ] : cell > 0.028 ? [ - 0.42, 0.42 ] : [ 0 ];
				for ( const q of rows ) tubed( g, look, q ? aside( s, q * cell ) : s, r, p, z, bend );
				// ( posts of clear glass hold it off the ground )
				const [ x, y ] = s[ 0 ]; if ( cell > 0.02 ) rod( g, RUBBER, [ p( x, y, out ), p( x, y, z - r ) ], 0.004 );

			} );
			if ( least > 0.24 ) for ( let k = 0, m = least > 0.8 ? 2 : 1; k < m; k ++ ) { const off = 0.045 * least + 0.02 + k * 3.4 * r, x = w / 2 - off, y = h / 2 - off, c = 0.3 * least * ( w > 1 ? 0.4 : 0.6 ); tubed( g, tubeLight( TUBES[ k ? ink : line ] ), [ [ - x + c, - y ], [ x, - y ], [ x, y ], [ - x, y ], [ - x, - y ], [ - x + c - 0.02, - y ] ], r, p, z, 0.12 * least ); }

		}

	}

}
/** Puts up a sign. */
export function signed( s: Structure, n: Sign ): void {

	const size = [ n.wide, n.high, n.deep ].map( ( v ) => Math.round( v * 100 ) / 100 ) as Vec, coarse = coarseOf( s );
	s.place( s.kind( `sign ${ n.as }`, [ ...size, n.faces, n.text, n.down ? 1 : 0, Math.round( 4 * n.older ), n.seed % 9, coarse ], 1, ( mesh, own ) => growSign( mesh, own, n, size, coarse ) ), n.at, n.along, n.up, { older: n.older } );

}

// ---- the sheet that shines all over

const mixed = ( a: Colour, b: Colour, t: number ): Colour => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t ], over = ( v: number, w: number ) => smoothstep( w, - w, v );
/** How far a place lies from the nearest stroke. */
const offStrokes = ( strokes: readonly Point[][], x: number, y: number ): number => { let d = 1e9; for ( const s of strokes ) for ( let k = 1; k < s.length; k ++ ) { const [ ax, ay ] = s[ k - 1 ], bx = s[ k ][ 0 ] - ax, by = s[ k ][ 1 ] - ay, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * bx + ( y - ay ) * by ) / ( bx * bx + by * by || 1 ) ) ); d = Math.min( d, Math.hypot( x - ax - t * bx, y - ay - t * by ) ); } return d; };
/** What such a sheet shows, by the place on it: x from its left end and y from its foot, metres, on a sheet so long and so high. Each is a few flat shapes, as large as the sheet, for whoever looks up from the street. */
type Picture = ( long: number, high: number ) => ( x: number, y: number, fine: number ) => Colour;
const PICTURES: readonly Picture[] = [
	// a cup in the evening, steam over it, the days of the ninth month
	( W, H ) => { const { strokes, cell } = written( NAMES[ 6 ], [ W * 0.42, H * 0.5 ] ), cx = 0.76 * W, r = 0.26 * H; return ( x, y, e ) => { let c = mixed( [ 0.9, 0.2, 0.06 ], [ 0.12, 0.02, 0.2 ], smoothstep( 0, 1, y / H ) ); const u = ( x - cx ) / r, v = ( y - 0.3 * H ) / r; c = mixed( c, [ 1, 0.55, 0.15 ], 0.8 * Math.exp( - 1.6 * ( u * u + ( v - 0.3 ) ** 2 ) ) ); for ( const k of [ - 0.35, 0.05, 0.45 ] ) c = mixed( c, [ 1, 0.85, 0.7 ], 0.6 * Math.exp( - ( ( ( u - k - 0.12 * Math.sin( 3 * v + 9 * k ) ) / 0.07 ) ** 2 ) ) * smoothstep( 0.1, 0.4, v ) * smoothstep( 2.1, 0.9, v ) ); const cup = Math.max( Math.abs( u ) - ( 0.62 + 0.38 * smoothstep( - 0.75, 0, v ) ), - v - 0.75, v ); c = mixed( c, mixed( [ 0.75, 0.95, 0.9 ], [ 0.2, 0.5, 0.5 ], 0.5 + 0.5 * u ), over( cup, e / r ) ); c = mixed( c, [ 0.3, 0.12, 0.02 ], over( Math.hypot( u, v * 5 ) - 0.93, 2 * e / r ) ); return mixed( c, [ 1, 0.95, 0.85 ], over( offStrokes( strokes, x - 0.29 * W, y - 0.52 * H ) - 0.75 * cell, e ) ); }; },
	// fish in deep water
	( W, H ) => { const all = Array.from( { length: Math.max( 3, Math.round( W / H * 2.2 ) ) }, ( _, k ) => { const f = Math.sin( 12.99 * k + 4.1 ) * 43758.5, t = f - Math.floor( f ); return { x: ( k + 0.2 + 0.6 * t ) / Math.max( 3, Math.round( W / H * 2.2 ) ) * W, y: H * ( 0.2 + 0.6 * ( ( k * 0.618 ) % 1 ) ), a: ( k % 2 ? Math.PI : 0 ) + 0.7 * ( t - 0.5 ), l: H * ( 0.2 + 0.16 * t ), c: ( [ [ 1, 0.2, 0.02 ], [ 1, 0.75, 0.5 ], [ 1, 0.45, 0.03 ] ] as const )[ k % 3 ] }; } ); return ( x, y, e ) => { let c = mixed( [ 0.005, 0.06, 0.3 ], [ 0.02, 0.45, 0.7 ], smoothstep( 0, 1.1, y / H ) + 0.16 * noise3( x / 0.8, y / 0.25, 3 ) ); c = mixed( c, [ 0.4, 0.95, 1 ], 0.5 * smoothstep( 0.72, 0.95, 1 - Math.abs( noise3( x / 0.7, y / 0.5 + 0.2 * Math.sin( x ), 7 ) ) ) * y / H ); for ( const f of all ) { const u = ( ( x - f.x ) * Math.cos( f.a ) + ( y - f.y ) * Math.sin( f.a ) ) / f.l, v = ( - ( x - f.x ) * Math.sin( f.a ) + ( y - f.y ) * Math.cos( f.a ) ) / f.l + 0.12 * Math.sin( 2.4 * u ); const bodyOf = u > - 0.75 ? Math.abs( v ) - 0.3 * Math.sqrt( Math.max( 0, 1 - u * u ) ) * ( 0.75 + 0.35 * u ) : 1, tail = u > - 1.35 && u < - 0.6 ? Math.abs( v ) - 0.08 - 0.5 * ( - 0.6 - u ) : 1; c = mixed( c, mixed( f.c as Colour, [ 1, 0.95, 0.85 ], smoothstep( 0.1, - 0.2, v ) * 0.7 ), over( Math.min( bodyOf, tail ), e / f.l ) ); } return c; }; },
	// the moon over the sea, two names beside it
	( W, H ) => { const { strokes, cell } = written( NAMES[ 11 ], [ W * 0.4, H * 0.4 ] ), mx = 0.72 * W, my = 0.62 * H, r = 0.3 * H; return ( x, y, e ) => { let c = mixed( [ 0.02, 0.03, 0.22 ], [ 0.35, 0.06, 0.45 ], smoothstep( 1, 0.3, y / H ) ); const d = Math.hypot( x - mx, y - my ); c = mixed( c, [ 0.7, 0.4, 0.9 ], 0.55 * Math.exp( - Math.max( 0, d - r ) / ( 0.35 * r ) ) ); c = mixed( c, mixed( [ 1, 0.93, 0.75 ], [ 0.75, 0.62, 0.6 ], 0.8 * smoothstep( 0.1, 0.5, noise3( x / ( 0.4 * r ), y / ( 0.4 * r ), 2 ) ) ), over( d - r, e ) ); const sea = 0.3 * H + 0.012 * H * Math.sin( x / 0.3 ); if ( y < sea ) { c = mixed( [ 0.01, 0.07, 0.25 ], [ 0.05, 0.25, 0.5 ], y / sea ); const row = Math.sin( y / ( 0.03 * H ) + 0.8 * Math.sin( x / 0.45 ) ); c = mixed( c, [ 1, 0.85, 0.65 ], 0.9 * smoothstep( 0.3, 0.7, row ) * Math.exp( - ( ( ( x - mx ) / ( r * ( 0.4 + 0.9 * ( 1 - y / sea ) ) ) ) ** 2 ) ) ); } return mixed( c, [ 0.5, 0.95, 1 ], over( offStrokes( strokes, x - 0.27 * W, y - 0.6 * H ) - 0.7 * cell, e ) ); }; },
	// a bowl of noodles
	( W, H ) => { const { strokes, cell } = written( NAMES[ 9 ], [ W * 0.44, H * 0.5 ] ), cx = 0.24 * W, r = 0.36 * H; return ( x, y, e ) => { let c = mixed( [ 1, 0.62, 0.05 ], [ 1, 0.32, 0.03 ], y / H ); const u = ( x - cx ) / r, v = ( y - 0.42 * H ) / r, ray = Math.sin( 18 * Math.atan2( v - 0.2, u ) ); c = mixed( c, [ 1, 0.78, 0.2 ], 0.7 * smoothstep( - 0.1, 0.1, ray ) * smoothstep( 1, 1.2, Math.hypot( u, v ) ) ); c = mixed( c, mixed( [ 0.75, 0.02, 0.02 ], [ 0.35, 0.005, 0.01 ], 0.5 + 0.5 * u ), over( Math.max( Math.hypot( u, v ) - 1, v ), e / r ) ); const top = Math.hypot( u, v * 3.4 ); c = mixed( c, [ 1, 0.9, 0.75 ], over( top - 1, e / r ) ); c = mixed( c, mixed( [ 1, 0.6, 0.12 ], [ 0.75, 0.3, 0.03 ], smoothstep( - 0.3, 0.3, Math.sin( 26 * v + 5 * Math.sin( 3 * u ) ) ) ), over( top - 0.88, e / r ) ); c = mixed( c, [ 0.35, 0.1, 0.05 ], over( Math.hypot( ( u - 0.25 ) / 1.3, v * 3.4 + 0.1 ) - 0.32, e / r ) ); c = mixed( c, [ 0.1, 0.5, 0.05 ], over( Math.hypot( u + 0.35, v * 3.4 ) - 0.2, e / r ) ); return mixed( c, [ 0.6, 0.01, 0.01 ], over( offStrokes( strokes, x - 0.7 * W, y - 0.5 * H ) - 0.85 * cell, e ) ); }; },
];
/** Puts one up: along its line, its corners bent to a radius, a strip of alloy along its head and its foot that it is clipped to. */
export function shoneAlong( s: Structure, { line, high, picture, seed, older }: Shown ): void {

	const at = line[ 0 ], own = line.map( ( p ) => p.map( ( v, e ) => Math.round( ( v - at[ e ] ) * 100 ) / 100 ) as Vec ), coarse = coarseOf( s ), H = Math.round( high * 100 ) / 100;
	s.place( s.kind( 'sheet that shines', [ ...own.flat(), H, picture, seed % 5, coarse ], 1, ( mesh, k ) => {

		const g = growing( mesh, k, 0.05 * coarse ), way = wayOf( own.length > 2 ? bentAt( own, 0.4, 8 ) : [ own[ 0 ], own[ 0 ].map( ( v, e ) => ( v + own[ 1 ][ e ] ) / 2 ) as Vec, own[ 1 ] ], [ 0, - 1, 0 ] ), W = way.long, cell = Math.max( 0.016, Math.min( 0.03, H / 70 ) ) * Math.max( 1, 0.8 * coarse ), nu = Math.ceil( W / cell ), nv = Math.ceil( H / cell ), m = mesh.surface( 'screenlight' ), first = m.count, shows = PICTURES[ picture % PICTURES.length ]( W, H );
		const outs = Array.from( { length: nu + 1 }, ( _, i ) => { const l = i / nu * W, a = way.at( Math.max( 0, l - 0.01 ) ).p, b = way.at( Math.min( W, l + 0.01 ) ).p, x = b[ 0 ] - a[ 0 ], z = b[ 2 ] - a[ 2 ], d = Math.hypot( x, z ) || 1; return { p: way.at( l ).p, out: [ - z / d, 0, x / d ] as Vec }; } );
		const bellies = ( x: number, y: number ) => 0.012 * Math.sin( Math.PI * y / H ) * Math.sin( x / 0.9 + seed );
		for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) {

			const { p, out } = outs[ i ], y = j / nv * H, x = i / nu * W, c = shows( x, y, 0.7 * cell ), belly = bellies( x, y );
			m.vertex( [ p[ 0 ] + out[ 0 ] * belly, p[ 1 ] + y, p[ 2 ] + out[ 2 ] * belly ], out, 0.5, 0, [ Math.max( 0, c[ 0 ] ), Math.max( 0, c[ 1 ] ), Math.max( 0, c[ 2 ] ), 0.25 ], 0, 0, 0 );

		}
		for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) { const a = first + j * ( nu + 1 ) + i, b = a + 1, c = a + nu + 1, d = c + 1; m.index.push( a, b, d, a, d, c ); }
		const step = Math.max( 1, Math.round( 0.25 / cell ) ), along = outs.filter( ( _, i ) => i % step === 0 || i === nu );
		for ( const y of [ 0, H ] ) rod( g, ALLOY, along.map( ( { p, out } ) => [ p[ 0 ] - 0.012 * out[ 0 ], p[ 1 ] + y, p[ 2 ] - 0.012 * out[ 2 ] ] ), 0.013, { wear: { dust: 0.4, rain: 0.3 } } );
		// its back is black
		pane( g, RUBBER, [ W, H ], ( u, v ) => { const { p } = way.at( W / 2 - u ), i = Math.round( ( W / 2 - u ) / W * nu ), { out } = outs[ Math.max( 0, Math.min( nu, i ) ) ], o = bellies( W / 2 - u, v + H / 2 ) - 0.01; return [ p[ 0 ] + o * out[ 0 ], p[ 1 ] + v + H / 2, p[ 2 ] + o * out[ 2 ] ]; }, { fine: 0.2, along: 0.12 } );

	} ), at, X, Y, { older } );

}
