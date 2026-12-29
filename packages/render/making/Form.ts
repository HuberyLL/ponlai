// The forms of parts that are no plain blocks: turned about their length, cut to an outline, ground to an edge, drawn
// along to one section, and several of these in one piece, with what is carved on each.
//
// Whatever its form, a part answers three questions: how far outside it a point lies (the net asks that,
// Net.ts), where a point of its face lay before it was bent and which way the face looked there (the
// marks of the tools ask that, Solid.ts), and what is painted there. An outline is worked out once on a
// lattice (Drawing.ts) and read from it.
//
// A carving is the drawing of one side, laid on as that side is seen from outside: what it says stands
// out is where the face lies.
import { smax } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { Rgb } from '../ground/Skin.ts';
import { type Drawn, type Paint, type Point, type Stroke, draw, laid, outlineOf, readFrom } from './Drawing.ts';
import { type Hanging, type Lofted, hangingOf, loftedOf } from './Lofted.ts';
import { type Body, trusted } from './Net.ts';

/** Turned about x. Its line gives places along x with their radii, from one end to the other; with `arc` or `hollow` it is the closed line round the wall of something hollow. */
export interface Turned {
	kind: 'turned';
	line: readonly Point[];
	straight?: boolean;
	hollow?: boolean;
	/** it goes only so far round, radians, its middle toward y: a tile. Its marks then lie on it unrolled, `top` outside and `under` inside */
	arc?: number;
	/** its round is made of so many ribs with a groove between two of them, so deep, metres; or it is fluted instead, so many hollows side by side that meet in an edge, or with a flat strip between two */
	ribs?: { count: number; deep: number; as?: 'edge' | 'fillet' };
	/** it is not round but goes by this outline, seen from its end, across ( z ) and toward y, drawn for a radius of 1: a tower on a plan with steps, a square baluster. One that every line from its middle leaves once only */
	section?: readonly Point[];
	/** its outline is a curve through those points and has no corner */
	smooth?: boolean;
}

/** Cut to an outline in x and y, as thick across it as said. */
export interface Sawn {
	kind: 'sawn';
	line: readonly Point[];
	straight?: boolean;
	thick: number;
	holes?: readonly ( readonly Point[] )[];
}

/** Openwork: only what is drawn stands, as thick as said and as much more as the drawing is high, in front and behind. */
export interface Pierced { kind: 'pierced'; of: readonly Stroke[]; thick: number }

/** Cut to an outline in x and y and ground thin toward an edge: a knife, an axe's head of stone or of iron, a chisel, an arrow's point. */
export interface Blade {
	kind: 'blade';
	line: readonly Point[];
	straight?: boolean;
	/** how thick it is where nothing has been ground off, metres, and how much thinner at the far end of x, a share */
	thick: number;
	thins?: number;
	/** its cutting edge, an open line along its outline: how far from it the grinding begins, how the ground face runs ( flat, round as a stone's, hollow as from a wheel ), and how thick it still is at the very edge, metres */
	edge: { line: readonly Point[]; wide: number; as: 'flat' | 'round' | 'hollow'; keen: number };
	/** how far in from the rest of its outline its faces still fall away, metres: nothing is a plate with square sides, half its width a pebble */
	round?: number;
}

/** The same section all along x: its line in z and y. */
export interface Run { kind: 'run'; line: readonly Point[]; straight?: boolean; long: number }

export interface Box { kind: 'box'; size: Vec }

/** A ball drawn out along the three axes. */
export interface Ball { kind: 'ball'; size: Vec }

/** One side of what is cut by planes: the way it looks, a direction one long, and how far from the middle it stands that way, metres. */
export type Plane = readonly [ x: number, y: number, z: number, out: number ];

/** What is left within some planes: a crystal, a cut stone, a block with its corners taken off. It lies between `low` and `high`. */
export interface Planed { kind: 'cut'; planes: readonly Plane[]; low: Vec; high: Vec }

/** A limb of something modelled: a tube that runs smoothly through some places, each with its radius. */
export interface Limb { kind: 'limb'; line: readonly ( readonly [ x: number, y: number, z: number, radius: number ] )[]; flat?: number }

export interface Joined {
	kind: 'joined';
	of: readonly Placed[];
	/** how far the corner between two of them is filled, metres */
	soft?: number;
}

export interface Placed {
	form: Form;
	at?: Vec;
	/** turned about x, then y, then z, radians */
	turn?: Vec;
	/** mirrored front to back */
	flip?: boolean;
	/** it is taken out of those before it and not put to them */
	less?: boolean;
	soft?: number;
	carved?: readonly Carving[];
	/** all of it is painted in this colour, but for what is painted on it by itself */
	hue?: Rgb;
}

export type Form = Turned | Sawn | Pierced | Blade | Run | Box | Ball | Planed | Limb | Lofted | Hanging | Joined;

/** A drawing on one side of a form, as it is seen from there: `front` looks toward z, `top` toward y, `far` toward x; `round` goes about x, x upward. */
export interface Carving {
	on: 'front' | 'back' | 'top' | 'under' | 'far' | 'near' | 'round';
	of: readonly Stroke[];
	/** it repeats across at this distance, metres; on something round so many times about */
	every?: number;
	times?: number;
	/** its colours, and which of them lies where nothing is drawn; `bare`: none does, as with wire let into bronze */
	paints?: readonly Paint[];
	ground?: number | 'bare';
	/** how fine the drawing is worked out, metres, if not as fine as a small ornament needs it: a picture as high as a storey, the swelling of a boulder */
	step?: number;
}

/** What a part answers. */
export interface Lying {
	far: Body;
	low: Vec;
	high: Vec;
	/** Fills `to` with where a point of its face lay before it was bent ( 0 to 2 ) and the way the face looked there ( 3 to 5 ). */
	at: ( x: number, y: number, z: number, look: Readonly<Vec>, to: Float64Array ) => void;
	/** Fills `to` with the colour painted at a point of its face ( 0 to 2 ), how much of it is gold ( 3 ) and how much of the place it covers ( 4 ). */
	paint?: ( x: number, y: number, z: number, look: Readonly<Vec>, to: Float64Array ) => void;
	/** something round about x: the radius its way round is measured on */
	round?: number;
	/** something with a cutting edge: how far a place lies from that, metres */
	edge?: ( x: number, y: number, z: number ) => number;
}

/** What is drawn on one side, and how to read it at a place. */
interface Cut { on: Carving[ 'on' ]; drawn: Drawn; most: number; least: number; radius: number; every: number }

const smin = ( a: number, b: number, k: number ) => - smax( - a, - b, k );
/** How deep a fluted shaft is hollowed at an angle, 0 to 1; `turn`: that times half the number of its flutes. Those that meet in an edge are flat hollows, those with a strip between them half round. */
function fluted( turn: number, as: 'edge' | 'fillet' ): number {

	const far = Math.abs( turn / Math.PI - Math.round( turn / Math.PI ) ) * 2, w = as === 'edge' ? 1 - far : ( 1 - far ) / 0.78;
	return as === 'edge' ? 1 - w * w : w < 1 ? Math.sqrt( 1 - w * w ) : 0;

}

/** The lattice a carving is read from: as large as what is drawn, or as one repeat of it. */
function carve( c: Carving, radius: number, finest: number ): Cut {

	const step = c.step ?? finest;
	let low: Point = [ Infinity, Infinity ], high: Point = [ - Infinity, - Infinity ];
	for ( const s of c.of ) {

		const w = ( typeof s.wide === 'number' ? s.wide : Math.max( 0, ...s.wide ?? [] ) ) + ( s.round?.wide ?? 0 ) + 3 * step;
		for ( const [ x, y ] of s.line ) {

			low = [ Math.min( low[ 0 ], x - w ), Math.min( low[ 1 ], y - w ) ];
			high = [ Math.max( high[ 0 ], x + w ), Math.max( high[ 1 ], y + w ) ];

		}

	}
	const every = c.times ? 2 * Math.PI * radius / c.times : c.every ?? 0;
	let of = c.of;
	if ( every ) {

		low = [ - every / 2, low[ 1 ] ];
		high = [ every / 2, high[ 1 ] ];
		// (each stroke with its neighbours', so that one leaf lies over the next at the seam as it does within)
		of = c.of.flatMap( ( s ) => [ - 1, 1, 0 ].flatMap( ( k ) => laid( [ s ], { at: [ k * every, 0 ] } ) ) );

	}
	const drawn = draw( of, low, high, step, c.paints, c.paints && c.ground !== 'bare' ? c.ground ?? 0 : undefined );
	let most = 0, least = 0;
	for ( const h of drawn.high ) {

		most = Math.max( most, h );
		least = Math.min( least, h );

	}
	return { on: c.on, drawn, most, least, radius, every };

}

/** Where on its drawing a place lies: across and up. */
function onto( c: Cut, x: number, y: number, z: number, to: Float64Array ): void {

	switch ( c.on ) {

		case 'front': to[ 0 ] = x; to[ 1 ] = y; break;
		case 'back': to[ 0 ] = - x; to[ 1 ] = y; break;
		case 'top': to[ 0 ] = x; to[ 1 ] = - z; break;
		case 'under': to[ 0 ] = x; to[ 1 ] = z; break;
		case 'far': to[ 0 ] = - z; to[ 1 ] = y; break;
		case 'near': to[ 0 ] = z; to[ 1 ] = y; break;
		case 'round': to[ 0 ] = Math.atan2( - y, z ) * c.radius; to[ 1 ] = x;

	}
	if ( c.every ) to[ 0 ] -= Math.round( to[ 0 ] / c.every ) * c.every;

}

/** How squarely a face that looks `look` at a place bears a carving. */
function faces( on: Carving[ 'on' ], y: number, z: number, look: Readonly<Vec> ): number {

	switch ( on ) {

		case 'front': return look[ 2 ];
		case 'back': return - look[ 2 ];
		case 'top': return look[ 1 ];
		case 'under': return - look[ 1 ];
		case 'far': return look[ 0 ];
		case 'near': return - look[ 0 ];
		case 'round': return ( look[ 1 ] * y + look[ 2 ] * z ) / ( Math.hypot( y, z ) || 1 );

	}

}

const plainAt: Lying[ 'at' ] = ( x, y, z, look, to ) => {

	to[ 0 ] = x;
	to[ 1 ] = y;
	to[ 2 ] = z;
	to[ 3 ] = look[ 0 ];
	to[ 4 ] = look[ 1 ];
	to[ 5 ] = look[ 2 ];

};

/** A limb's places with more between them, on a curve through all of them; two alone stay a straight tube. */
function smoothed( line: Limb[ 'line' ] ): Limb[ 'line' ] {

	if ( line.length < 3 ) return line;
	const out: Array<[ number, number, number, number ]> = [], near = ( i: number ) => line[ Math.max( 0, Math.min( line.length - 1, i ) ) ];
	for ( let i = 0; i + 1 < line.length; i ++ ) {

		const [ a, b, c, d ] = [ near( i - 1 ), near( i ), near( i + 1 ), near( i + 2 ) ], bend = ( p: Limb[ 'line' ][ number ], q: Limb[ 'line' ][ number ], r: Limb[ 'line' ][ number ] ) => { const u = [ 0, 1, 2 ].map( ( e ) => q[ e ] - p[ e ] ), v = [ 0, 1, 2 ].map( ( e ) => r[ e ] - q[ e ] ); return Math.acos( Math.max( - 1, Math.min( 1, ( u[ 0 ] * v[ 0 ] + u[ 1 ] * v[ 1 ] + u[ 2 ] * v[ 2 ] ) / ( Math.hypot( ...u ) * Math.hypot( ...v ) || 1 ) ) ) ); };
		// (something thick that is bent shows a crease from one step to the next, unless each turns by little)
		const steps = Math.max( 5, Math.min( 16, Math.ceil( Math.max( i ? bend( a, b, c ) : 0, i + 2 < line.length ? bend( b, c, d ) : 0 ) / Math.sqrt( 4e-5 / Math.max( 1e-4, b[ 3 ], c[ 3 ] ) ) ) ) );
		for ( let k = 0; k < steps; k ++ ) {

			const t = k / steps;
			out.push( [ 0, 1, 2, 3 ].map( ( e ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ) ) as [ number, number, number, number ] );

		}

	}
	const last = line[ line.length - 1 ];
	out.push( [ last[ 0 ], last[ 1 ], last[ 2 ], last[ 3 ] ] );
	return out;

}

/** The box round an outline: round its points, and where the curve through them swings out beyond that, round the curve. */
function boxOf( line: readonly Point[], { low, step, nx, ny, outside }: Drawn ): [ Point, Point ] {

	const box = [ Infinity, Infinity, - Infinity, - Infinity ], curve = [ Infinity, Infinity, - Infinity, - Infinity ], take = ( to: number[], x: number, y: number ) => {

		to[ 0 ] = Math.min( to[ 0 ], x );
		to[ 1 ] = Math.min( to[ 1 ], y );
		to[ 2 ] = Math.max( to[ 2 ], x );
		to[ 3 ] = Math.max( to[ 3 ], y );

	};
	for ( const [ x, y ] of line ) take( box, x, y );
	for ( let p = 0; p < nx * ny; p ++ ) if ( outside[ p ] < 0 ) take( curve, low[ 0 ] + p % nx * step, low[ 1 ] + Math.floor( p / nx ) * step );
	const [ a, b, c, d ] = box.map( ( v, k ) => Math.abs( curve[ k ] ) < Infinity && ( k < 2 ? v - curve[ k ] : curve[ k ] - v ) > 0.0025 ? curve[ k ] : v );
	return [ [ a, b ], [ c, d ] ];

}

/** How far a turned thing reaches where it goes by an outline and not round: for a place along it and across, the radius that its line is to be asked for. What stands out of its line stands out of the outline by as much, whichever way a side looks, and is not drawn out where that is far from the middle. */
function sectioned( section: readonly Point[], line: readonly Point[], step: number, smooth = false ): { reach: ( x: number, y: number, z: number ) => number; wide: Point } {

	const from = Math.min( ...line.map( ( p ) => p[ 0 ] ) ), to = Math.max( ...line.map( ( p ) => p[ 0 ] ) ), m = Math.max( 2, Math.ceil( ( to - from ) / step ) + 1 ), radius = new Float64Array( m );
	for ( let i = 1; i < line.length; i ++ ) {

		const [ [ a, p ], [ b, q ] ] = line[ i ][ 0 ] < line[ i - 1 ][ 0 ] ? [ line[ i ], line[ i - 1 ] ] : [ line[ i - 1 ], line[ i ] ];
		for ( let k = Math.ceil( ( a - from ) / step - 1e-6 ); k <= Math.floor( ( b - from ) / step + 1e-6 ) && k < m; k ++ ) radius[ k ] = Math.max( radius[ k ], b - a < 1e-9 ? Math.max( p, q ) : p + ( q - p ) * Math.max( 0, Math.min( 1, ( from + k * step - a ) / ( b - a ) ) ) );

	}
	const wide: Point = [ Math.max( ...section.map( ( p ) => Math.abs( p[ 0 ] ) ) ), Math.max( ...section.map( ( p ) => Math.abs( p[ 1 ] ) ) ) ], far = smooth ? tabled( section ) : awayFrom( section );
	return { wide, reach: ( x, y, z ) => {

		const R = Math.max( 1e-6, radius[ Math.max( 0, Math.min( m - 1, Math.round( ( x - from ) / step ) ) ) ] );
		return Math.max( 0, R + R * far( z / R, y / R ) );

	} };

}
/** How far a place lies out of a closed line, or within it, which counts less than nothing. */
function awayFrom( line: readonly Point[] ): ( u: number, v: number ) => number {

	const n = line.length, ax = Float64Array.from( line, ( p ) => p[ 0 ] ), ay = Float64Array.from( line, ( p ) => p[ 1 ] );
	return ( u, v ) => {

		let least = Infinity, within = false;
		for ( let i = 0, j = n - 1; i < n; j = i ++ ) {

			const ex = ax[ j ] - ax[ i ], ey = ay[ j ] - ay[ i ], px = u - ax[ i ], py = v - ay[ i ], t = Math.max( 0, Math.min( 1, ( px * ex + py * ey ) / ( ex * ex + ey * ey || 1e-12 ) ) ), dx = px - t * ex, dy = py - t * ey, d = dx * dx + dy * dy;
			if ( d < least ) least = d;
			if ( ay[ i ] > v !== ay[ j ] > v && u < ex * ( v - ay[ i ] ) / ( ay[ j ] - ay[ i ] ) + ax[ i ] ) within = ! within;

		}
		return ( within ? - 1 : 1 ) * Math.sqrt( least );

	};

}
const TABLES = new WeakMap<readonly Point[], ( u: number, v: number ) => number>();
/** The same for a curve through the points, worked out once on a lattice a hundredth of its radius fine and read from there: a net asks for it some millions of times. */
function tabled( section: readonly Point[] ): ( u: number, v: number ) => number {

	const had = TABLES.get( section );
	if ( had ) return had;
	const n = section.length, p = ( i: number ) => section[ ( i + n ) % n ], far = awayFrom( section.flatMap( ( b, i ): Point[] => [ 0, 0.25, 0.5, 0.75 ].map( ( t ) => { const a = p( i - 1 ), c = p( i + 1 ), d = p( i + 2 ), at = ( e: 0 | 1 ) => 0.5 * ( 2 * b[ e ] + ( c[ e ] - a[ e ] ) * t + ( 2 * a[ e ] - 5 * b[ e ] + 4 * c[ e ] - d[ e ] ) * t * t + ( 3 * b[ e ] - a[ e ] - 3 * c[ e ] + d[ e ] ) * t ** 3 ); return [ at( 0 ), at( 1 ) ]; } ) ) );
	const step = 0.01, half = 0.1 + Math.max( ...section.flat().map( Math.abs ) ), w = Math.ceil( 2 * half / step ) + 1, table = new Float32Array( w * w );
	for ( let j = 0; j < w; j ++ ) for ( let i = 0; i < w; i ++ ) table[ j * w + i ] = far( i * step - half, j * step - half );
	const read = ( u: number, v: number ): number => {

		const x = Math.max( 0, Math.min( w - 1.001, ( u + half ) / step ) ), y = Math.max( 0, Math.min( w - 1.001, ( v + half ) / step ) ), i = Math.floor( x ), j = Math.floor( y ), a = x - i, b = y - j, k = j * w + i, d = ( table[ k ] * ( 1 - a ) + table[ k + 1 ] * a ) * ( 1 - b ) + ( table[ k + w ] * ( 1 - a ) + table[ k + w + 1 ] * a ) * b;
		// (off the lattice at least as far as at its rim, and as far as that is)
		return Math.abs( u ) < half && Math.abs( v ) < half ? d : Math.max( d, Math.hypot( u - ( x * step - half ), v - ( y * step - half ) ) );

	};
	TABLES.set( section, read );
	return read;

}

/** A form with nothing on it. `edge`: how far an edge between two of its faces is rounded, metres; `step`: how finely its line is worked out, `fine`: how finely the net will ask it. */
function plain( n: Exclude<Form, Joined>, edge: number, step: number, fine: number ): Lying {

	const k = 1.7 * edge;
	switch ( n.kind ) {

		case 'box': {

			const [ x, y, z ] = n.size.map( ( s ) => s / 2 );
			return { low: [ - x, - y, - z ], high: [ x, y, z ], at: plainAt, far: ( a, b, c ) => {

				const p = Math.abs( a ) - x, q = Math.abs( b ) - y, r = Math.abs( c ) - z;
				// (far off a corner the greatest of the three understates it, which costs the net a little and misses nothing)
				return smax( smax( p, q, k ), r, k );

			} };

		}
		case 'cut': {

			const { planes } = n;
			return { low: n.low, high: n.high, at: plainAt, far: ( a, b, c ) => planes.reduce( ( d, [ x, y, z, out ] ) => smax( d, a * x + b * y + c * z - out, k ), - Infinity ) };

		}
		case 'ball': {

			const [ x, y, z ] = n.size.map( ( s ) => s / 2 ), least = Math.min( x, y, z );
			return { low: [ - x, - y, - z ], high: [ x, y, z ], at: plainAt, far: ( a, b, c ) => {

				const u = Math.hypot( a / x, b / y, c / z ), v = Math.hypot( a / ( x * x ), b / ( y * y ), c / ( z * z ) );
				return v < 1e-9 ? - least : u * ( u - 1 ) / v;

			} };

		}
		case 'limb': {

			const { flat = 1 } = n, line = smoothed( n.line ), low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ];
			for ( const p of line ) for ( let a = 0; a < 3; a ++ ) {

				const r = p[ 3 ] * ( a === 2 ? Math.max( 1, flat ) : 1 );
				low[ a ] = Math.min( low[ a ], p[ a ] - r );
				high[ a ] = Math.max( high[ a ], p[ a ] + r );

			}
			return { low, high, at: plainAt, far: ( x, y, z ) => {

				let d = Infinity;
				for ( let i = 0; i + 1 < line.length; i ++ ) {

					const a = line[ i ], b = line[ i + 1 ], ex = b[ 0 ] - a[ 0 ], ey = b[ 1 ] - a[ 1 ], ez = b[ 2 ] - a[ 2 ], l2 = ex * ex + ey * ey + ez * ez || 1e-12, t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * ex + ( y - a[ 1 ] ) * ey + ( z - a[ 2 ] ) * ez ) / l2 ) );
					d = Math.min( d, Math.hypot( x - a[ 0 ] - t * ex, y - a[ 1 ] - t * ey, ( z - a[ 2 ] - t * ez ) / flat ) - a[ 3 ] - t * ( b[ 3 ] - a[ 3 ] ) );

				}
				return d * Math.min( 1, flat );

			} };

		}
		case 'lofted': return { ...loftedOf( n, edge, fine ), at: plainAt };
		case 'hanging': return { ...hangingOf( n, edge, fine ), at: plainAt };
		case 'sawn': {

			const out = outlineOf( n.line, step, n.straight ), holes = ( n.holes ?? [] ).map( ( h ) => outlineOf( h, step, n.straight ) ), half = n.thick / 2, [ l, h ] = boxOf( n.line, out );
			return { low: [ l[ 0 ], l[ 1 ], - half ], high: [ h[ 0 ], h[ 1 ], half ], at: plainAt, far: ( x, y, z ) => {

				let d = readFrom( out, out.outside, x, y );
				for ( const o of holes ) d = smax( d, - readFrom( o, o.outside, x, y ), 0.0005 );
				return smax( d, Math.abs( z ) - half, k );

			} };

		}
		case 'blade': {

			const out = outlineOf( n.line, step, n.straight ), [ l, h ] = boxOf( n.line, out ), { line, wide, as, keen } = n.edge, whole = n.thick / 2, fall = n.round ?? 0;
			const off = ( x: number, y: number ): number => {

				let d = Infinity;
				for ( let i = 0; i + 1 < line.length; i ++ ) {

					const [ a, b ] = line[ i ], ex = line[ i + 1 ][ 0 ] - a, ey = line[ i + 1 ][ 1 ] - b, t = Math.max( 0, Math.min( 1, ( ( x - a ) * ex + ( y - b ) * ey ) / ( ex * ex + ey * ey || 1e-12 ) ) );
					d = Math.min( d, Math.hypot( x - a - t * ex, y - b - t * ey ) );

				}
				return d;

			};
			return { low: [ l[ 0 ], l[ 1 ], - whole ], high: [ h[ 0 ], h[ 1 ], whole ], at: plainAt, edge: off, far: ( x, y, z ) => {

				const flat = readFrom( out, out.outside, x, y ), full = whole * ( 1 - ( n.thins ?? 0 ) * Math.max( 0, Math.min( 1, ( x - l[ 0 ] ) / ( h[ 0 ] - l[ 0 ] ) ) ) ), u = Math.min( 1, off( x, y ) / wide ), v = Math.max( 0, 1 - u );
				let half = full, slope = 0;
				if ( u < 1 ) {

					const rest = full - keen / 2, by = as === 'flat' ? u : as === 'hollow' ? u ** 1.5 : Math.sqrt( Math.max( 0, 1 - v * v ) );
					half = keen / 2 + rest * by;
					slope = rest / wide * ( as === 'flat' ? 1 : as === 'hollow' ? 1.5 * Math.sqrt( u ) : v / Math.max( 0.2, by ) );

				}
				if ( fall > 0 && - flat < fall ) {

					const w = 1 - Math.max( 0, - flat ) / fall, by = Math.sqrt( Math.max( 0, 1 - w * w ) ), least = Math.min( full, Math.max( half * by, Math.min( keen / 2, half ) ) );
					if ( least < half ) slope = Math.max( slope, full / fall * w / Math.max( 0.2, by ) );
					half = least;

				}
				// (a face that leans lies nearer than straight across it)
				return smax( flat, ( Math.abs( z ) - half ) / Math.hypot( 1, slope ), Math.min( k, 0.5 * keen ) );

			} };

		}
		case 'pierced': {

			const { drawn, most } = carve( { on: 'front', of: n.of }, 0, step ), half = n.thick / 2, low: Vec = [ drawn.low[ 0 ], drawn.low[ 1 ], - half - most ], high: Vec = [ drawn.low[ 0 ] + ( drawn.nx - 1 ) * step, drawn.low[ 1 ] + ( drawn.ny - 1 ) * step, half + most ];
			return { low, high, at: plainAt, far: ( x, y, z ) => smax( readFrom( drawn, drawn.outside, x, y ), Math.abs( z ) - half - readFrom( drawn, drawn.high, x, y ), k ) };

		}
		case 'run': {

			const out = outlineOf( n.line, step, n.straight ), half = n.long / 2, [ l, h ] = boxOf( n.line, out );
			return { low: [ - half, l[ 1 ], l[ 0 ] ], high: [ half, h[ 1 ], h[ 0 ] ], at: plainAt, far: ( x, y, z ) => smax( readFrom( out, out.outside, z, y ), Math.abs( x ) - half, k ) };

		}
		case 'turned': {

			const shut = n.arc !== undefined || n.hollow, line = shut ? n.line : [ ...n.line, ...[ ...n.line ].reverse().map( ( [ x, r ] ): Point => [ x, - r ] ) ], grain = n.section ? Math.max( step, Math.max( ...n.line.map( ( p ) => Math.max( Math.abs( p[ 0 ] ), p[ 1 ] ) ) ) / 1000 ) : step, out = outlineOf( line, grain, n.straight ), [ l, h ] = boxOf( n.line, out ), R = h[ 1 ], { ribs, arc } = n, cut = n.section && sectioned( n.section, n.line, grain, n.smooth );
			// (a tower is as large as a house: its line is worked out as finely as one sees it, not as an ornament's)
			if ( cut ) return { low: [ l[ 0 ], - R * cut.wide[ 1 ], - R * cut.wide[ 0 ] ], high: [ h[ 0 ], R * cut.wide[ 1 ], R * cut.wide[ 0 ] ], at: plainAt, far: ( x, y, z ) => readFrom( out, out.outside, x, cut.reach( x, y, z ) ) };
			const mid = arc === undefined ? R : ( l[ 1 ] + R ) / 2, half = arc === undefined ? 0 : arc / 2, wide = half && half < Math.PI / 2 ? R * Math.sin( half ) : R, down = half ? Math.min( R, l[ 1 ] ) * Math.cos( Math.min( Math.PI, half ) ) : - R;
			return {
				low: [ l[ 0 ], half ? down : - R, - wide ], high: [ h[ 0 ], R, wide ], round: arc === undefined ? R : undefined,
				far: ( x, y, z ) => {

					let r = Math.hypot( y, z );
					if ( ribs?.as ) r += ribs.deep * fluted( ribs.count * Math.atan2( - y, z ) / 2, ribs.as );
					else if ( ribs ) r += ribs.deep * ( 1 - Math.abs( Math.sin( ribs.count * Math.atan2( - y, z ) / 2 ) ) ) ** 1.6;
					const d = readFrom( out, out.outside, x, r );
					// (the cut along its length runs through the middle)
					return half ? smax( d, half <= Math.PI / 2 ? Math.abs( z ) * Math.cos( half ) - y * Math.sin( half ) : Math.min( r, ( Math.abs( Math.atan2( z, y ) ) - half ) * r ), k ) : d;

				},
				at: ! half ? plainAt : ( x, y, z, look, to ) => {

					const r = Math.hypot( y, z ) || 1e-9, c = y / r, s = z / r;
					to[ 0 ] = x;
					to[ 1 ] = r - mid;
					to[ 2 ] = Math.atan2( z, y ) * mid;
					to[ 3 ] = look[ 0 ];
					to[ 4 ] = look[ 1 ] * c + look[ 2 ] * s;
					to[ 5 ] = look[ 2 ] * c - look[ 1 ] * s;

				},
			};

		}

	}

}

/** A form with its carvings on it. */
function withCarvings( base: Lying, carved: readonly Carving[], step: number, fine: number ): Lying {

	const cuts = carved.map( ( c ) => carve( c, c.on === 'round' ? base.round ?? Math.max( base.high[ 1 ], base.high[ 2 ] ) : 0, step ) ), most = Math.max( 0, ...cuts.map( ( c ) => c.most ) ), least = Math.min( 0, ...cuts.map( ( c ) => c.least ) ), reach = 1.6 * trusted( fine ), uv = new Float64Array( 2 );
	const painted = cuts.filter( ( c ) => c.drawn.paint );
	return {
		...base, low: base.low.map( ( v ) => v - most ) as Vec, high: base.high.map( ( v ) => v + most ) as Vec,
		far: ( x, y, z ) => {

			const d = base.far( x, y, z );
			if ( most === 0 && least === 0 ) return d;
			// (a carving is no deeper than its deepest place: beyond that it need not be read)
			if ( d > most + reach ) return d - most;
			if ( d < least - reach ) return d - least;
			let X = x, Y = y, Z = z;
			for ( const c of cuts ) {

				// (each on its own side of the part)
				if ( c.on === 'front' && z < 0 || c.on === 'back' && z > 0 || c.on === 'top' && y < 0 || c.on === 'under' && y > 0 || c.on === 'far' && x < 0 && base.low[ 0 ] < 0 || c.on === 'near' && x > 0 && base.high[ 0 ] > 0 ) continue;
				onto( c, x, y, z, uv );
				const h = readFrom( c.drawn, c.drawn.high, uv[ 0 ], uv[ 1 ] );
				if ( h === 0 ) continue;
				if ( c.on === 'front' ) Z -= h;
				else if ( c.on === 'back' ) Z += h;
				else if ( c.on === 'top' ) Y -= h;
				else if ( c.on === 'under' ) Y += h;
				else if ( c.on === 'far' ) X -= h;
				else if ( c.on === 'near' ) X += h;
				else {

					const r = Math.hypot( y, z ) || 1e-9, q = Math.max( 0, r - h ) / r;
					Y *= q;
					Z *= q;

				}

			}
			return Math.max( - 0.99 * reach, Math.min( 0.99 * reach, base.far( X, Y, Z ) ) );

		},
		paint: painted.length === 0 ? base.paint : ( x, y, z, look, to ) => {

			let best = 0.35, by: Cut | null = null;
			for ( const c of painted ) {

				const s = faces( c.on, y, z, look );
				if ( s <= best ) continue;
				best = s;
				by = c;

			}
			to[ 4 ] = 0;
			if ( ! by ) return;
			onto( by, x, y, z, uv );
			const { drawn } = by, covers = drawn.covers ? readFrom( drawn, drawn.covers, uv[ 0 ], uv[ 1 ] ) : 1;
			if ( covers < 0.01 ) return;
			for ( let e = 0; e < 4; e ++ ) to[ e ] = readFrom( drawn, drawn.paint!, uv[ 0 ], uv[ 1 ], 4, e ) / covers;
			to[ 4 ] = covers;

		},
	};

}

/** The way a placed form is turned: nine numbers that take a direction of its own to one of the whole. */
function turning( [ a, b, c ]: Readonly<Vec>, flip: boolean ): number[] {

	const [ ca, sa, cb, sb, cc, sc ] = [ Math.cos( a ), Math.sin( a ), Math.cos( b ), Math.sin( b ), Math.cos( c ), Math.sin( c ) ], f = flip ? - 1 : 1;
	return [ cc * cb, cc * sb * sa - sc * ca, f * ( cc * sb * ca + sc * sa ), sc * cb, sc * sb * sa + cc * ca, f * ( sc * sb * ca - cc * sa ), - sb, cb * sa, f * cb * ca ];

}

/** What a form answers. `edge`: how far its edges are rounded; `fine`: the steps of the net that will ask it, metres; `bare`: as it is before anything is carved on it. */
export function lieOf( form: Form, carved: readonly Carving[] | undefined, edge: number, fine: number, bare = false ): Lying {

	const step = Math.min( fine, 0.002 ), wear = ( l: Lying ) => carved?.length && ! bare ? withCarvings( l, carved, step, fine ) : l;
	if ( form.kind !== 'joined' ) return wear( plain( form, edge, step, fine ) );
	const parts = form.of.map( ( p ) => {

		const m = turning( p.turn ?? [ 0, 0, 0 ], p.flip === true ), [ ox, oy, oz ] = p.at ?? [ 0, 0, 0 ], own = lieOf( p.form, p.carved, edge, fine, bare ), low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ];
		for ( let c = 0; c < 8; c ++ ) {

			const x = c & 1 ? own.high[ 0 ] : own.low[ 0 ], y = c & 2 ? own.high[ 1 ] : own.low[ 1 ], z = c & 4 ? own.high[ 2 ] : own.low[ 2 ];
			[ m[ 0 ] * x + m[ 1 ] * y + m[ 2 ] * z + ox, m[ 3 ] * x + m[ 4 ] * y + m[ 5 ] * z + oy, m[ 6 ] * x + m[ 7 ] * y + m[ 8 ] * z + oz ].forEach( ( v, a ) => {

				low[ a ] = Math.min( low[ a ], v );
				high[ a ] = Math.max( high[ a ], v );

			} );

		}
		return { own, m, ox, oy, oz, low, high, less: p.less === true, soft: p.soft ?? form.soft ?? 0, hue: p.hue };

	} ), added = parts.filter( ( p ) => ! p.less );
	type Part = typeof parts[ number ];
	/** How far outside one of them a place lies; one whose box is further off than the net reaches says only that. */
	const reach = 1.6 * trusted( fine ), ask = ( p: Part, x: number, y: number, z: number ): number => {

		const off = Math.max( p.low[ 0 ] - x, x - p.high[ 0 ], p.low[ 1 ] - y, y - p.high[ 1 ], p.low[ 2 ] - z, z - p.high[ 2 ] );
		if ( off > reach + p.soft ) return off;
		const a = x - p.ox, b = y - p.oy, c = z - p.oz, m = p.m;
		return p.own.far( m[ 0 ] * a + m[ 3 ] * b + m[ 6 ] * c, m[ 1 ] * a + m[ 4 ] * b + m[ 7 ] * c, m[ 2 ] * a + m[ 5 ] * b + m[ 8 ] * c );

	};
	const nearest = ( x: number, y: number, z: number ): Part => {

		let best = added[ 0 ], d = Infinity;
		for ( const p of parts ) {

			// (the last whose face runs through the place, or else the one it is nearest to)
			const e = ask( p, x, y, z );
			if ( Math.abs( e ) < 0.6 * fine || ! p.less && Math.abs( e ) < d ) {

				d = Math.abs( e ) < 0.6 * fine ? 0 : Math.abs( e );
				best = p;

			}

		}
		return best;

	};
	/** A place and a direction as one of them has them. */
	const inward = ( { m, ox, oy, oz }: Part, x: number, y: number, z: number, look: Readonly<Vec> ): [ Vec, Vec ] => {

		const a = x - ox, b = y - oy, c = z - oz, [ u, v, w ] = look;
		return [ [ m[ 0 ] * a + m[ 3 ] * b + m[ 6 ] * c, m[ 1 ] * a + m[ 4 ] * b + m[ 7 ] * c, m[ 2 ] * a + m[ 5 ] * b + m[ 8 ] * c ], [ m[ 0 ] * u + m[ 3 ] * v + m[ 6 ] * w, m[ 1 ] * u + m[ 4 ] * v + m[ 7 ] * w, m[ 2 ] * u + m[ 5 ] * v + m[ 8 ] * w ] ];

	};
	const low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ];
	for ( const p of added ) for ( let a = 0; a < 3; a ++ ) {

		low[ a ] = Math.min( low[ a ], p.low[ a ] );
		high[ a ] = Math.max( high[ a ], p.high[ a ] );

	}
	return wear( {
		low, high,
		far: ( x, y, z ) => {

			let d = Infinity;
			for ( const p of parts ) {

				const e = ask( p, x, y, z );
				if ( p.less ) d = smax( d, - e, Math.max( 0.0004, p.soft ) );
				else d = d === Infinity ? e : p.soft ? smin( d, e, p.soft ) : Math.min( d, e );

			}
			return d;

		},
		at: ( x, y, z, look, to ) => {

			const p = nearest( x, y, z ), [ q, l ] = inward( p, x, y, z, look );
			p.own.at( q[ 0 ], q[ 1 ], q[ 2 ], l, to );

		},
		edge: parts.some( ( p ) => p.own.edge ) ? ( x, y, z ) => { const p = nearest( x, y, z ), [ q ] = inward( p, x, y, z, [ 0, 0, 1 ] ); return p.own.edge?.( q[ 0 ], q[ 1 ], q[ 2 ] ) ?? Infinity; } : undefined,
		paint: parts.some( ( p ) => p.own.paint || p.hue ) ? ( x, y, z, look, to ) => {

			const p = nearest( x, y, z ), [ q, l ] = inward( p, x, y, z, look );
			to[ 4 ] = 0;
			p.own.paint?.( q[ 0 ], q[ 1 ], q[ 2 ], l, to );
			if ( p.hue && to[ 4 ] < 0.5 ) to.set( [ ...p.hue, 0, 1 ] );

		} : undefined,
	} );

}
