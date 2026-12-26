// What time does to a building: how it leans and sags, what has come off it, how much of it has fallen.
//
// It is a rule over places, worked out from the skeleton alone, and says nothing of any material: where a
// place has moved to, how high what stands there still goes, how much has been lost there. Whoever lays the
// building asks it for each piece ( Bearing.fate ), so that any skeleton in any list grows old alike, and
// what is left of a ruin is piece for piece what stood there when it was whole.
//
// What falls first is what the rain gets at: a roof loses its cover, then what bore the cover; walls come down
// from the top, most where nothing holds them, least at their corners; over an opening whose arch has gone
// nothing stands any more.
import { noise3, smoothstep } from '../../util/noise.ts';
import type { Vec } from '../../vegetation/grown/Axis.ts';
import { headAt } from './Courses.ts';
import { ringAt } from './Masses.ts';
import { heightOf, tipOf } from './Roof.ts';
import type { Bar, Skeleton } from './Skeleton.ts';

/** Each from 0, as it was put up, to 1. */
export interface Decay {
	/** how far it has leaned and sunk from where it was put up: at 1 as crooked as anything still stands */
	crooked?: number;
	/** besides, it leans so far for each metre of its height, toward x and toward z */
	lean?: readonly [ x: number, z: number ];
	/** how much of what is small has come off: tiles and straw, plaster, glass, boards */
	worn?: number;
	/** how much of it has fallen: at 1 the stumps of its walls stand */
	fallen?: number;
	/** how many of its holes somebody has nailed boards over */
	mended?: number;
}

/** A place in an outside wall that was open and that an arch or a beam once closed: what is over it has gone with that. */
interface Gap { x: number; z: number; along: readonly [ number, number ]; half: number; thick: number; low: number; high: number }
/** Walls that stand on nothing but a roof, a window in its slope or a flue: it goes when the roof under it does. */
interface Perch { x0: number; x1: number; z0: number; z1: number; foot: number }
interface Ridge { x: number; z: number; along: readonly [ number, number ]; half: number; deep: number; low: number; high: number }

const CELL = 0.25;

export class Aging {

	readonly decay: Required<Decay>;
	/** the ground it stands on */
	readonly base: number;
	private readonly own: number;
	private readonly low: readonly [ number, number ];
	private readonly wide: number;
	private readonly tops: Float32Array;
	private readonly walls: Uint8Array;
	private readonly corners: Array<readonly [ number, number ]> = [];
	private readonly gaps: Gap[] = [];
	private readonly ridges: Ridge[] = [];
	private readonly perches: Perch[] = [];
	private readonly middle: readonly [ number, number ];
	private readonly lean: readonly [ number, number ];
	private readonly tilt: readonly [ number, number ];
	private readonly twist: number;
	/** how far apart the places are where most and least has been lost */
	private readonly far: number;

	constructor( house: Skeleton, decay: Decay, seed: number ) {

		this.decay = { crooked: 0, lean: [ 0, 0 ], worn: 0, fallen: 0, mended: 0, ...decay };
		this.own = ( seed * 7.31 + 3.7 ) % 997;
		const chance = ( k: number ) => { const v = noise3( this.own + 13.7 * k, 5.3, 2.9 ); return Math.sign( v || 1 ) * Math.min( 1, 0.35 + 1.6 * Math.abs( v ) ); }, { crooked } = this.decay, { walls, posts, roofs, bars, floors } = house, masses = house.grounds.filter( ( g ) => g.in !== undefined );
		// ( of a thing without a wall, a post or a roof, a bridge let down on its chains, its beams and its deck say where it is )
		const stands = [ ...walls.flatMap( ( w ) => [ w.from, w.to, ...w.about ? [ [ 2 * w.about.at[ 0 ] - w.from[ 0 ], 0, 2 * w.about.at[ 1 ] - w.from[ 2 ] ] ] : [] ] ), ...posts.map( ( p ) => p.foot ), ...roofs.flatMap( ( r ) => r.sides.map( ( s ) => s.at ) ), ...masses.flatMap( ( g ) => g.corners.map( ( [ x, z ] ) => [ x, g.foot, z ] ) ) ], xs = stands.length ? stands : [ ...bars.flatMap( ( b ) => [ b.from, b.to ] ), ...floors.flatMap( ( f ) => f.corners.map( ( [ x, z ] ) => [ x, 0, z ] ) ) ], feet = [ ...walls.map( ( w ) => w.from[ 1 ] ), ...posts.map( ( p ) => p.foot[ 1 ] ), ...masses.map( ( g ) => g.foot ) ];
		const [ x0, x1, z0, z1 ] = [ Math.min( ...xs.map( ( p ) => p[ 0 ] ) ), Math.max( ...xs.map( ( p ) => p[ 0 ] ) ), Math.min( ...xs.map( ( p ) => p[ 2 ] ) ), Math.max( ...xs.map( ( p ) => p[ 2 ] ) ) ], room = 1.5, size = Math.max( x1 - x0, z1 - z0 );
		this.base = feet.length ? Math.min( ...feet ) : 0;
		this.middle = [ ( x0 + x1 ) / 2, ( z0 + z1 ) / 2 ];
		this.lean = [ this.decay.lean[ 0 ] + 0.032 * crooked * chance( 1 ), this.decay.lean[ 1 ] + 0.032 * crooked * chance( 2 ) ];
		this.tilt = [ 0.012 * crooked * chance( 3 ), 0.012 * crooked * chance( 4 ) ];
		this.twist = 0.004 * crooked * chance( 5 );
		this.far = Math.max( 3.2, Math.min( 9, 0.3 * size ) );
		this.low = [ x0 - room, z0 - room ];
		this.wide = Math.ceil( ( x1 - x0 + 2 * room ) / CELL ) + 1;
		this.tops = new Float32Array( this.wide * ( Math.ceil( ( z1 - z0 + 2 * room ) / CELL ) + 1 ) ).fill( - 1e9 );
		this.walls = new Uint8Array( this.tops.length );

		// ---- how high every place of a body once was, along its sides and as far as they lean in
		for ( const g of masses ) {

			const ring = ringAt( g ), n = g.corners.length;
			g.corners.forEach( ( a, i ) => {

				const b = g.corners[ ( i + 1 ) % n ], [ c, d ] = [ ring[ i ], ring[ ( i + 1 ) % n ] ], long = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), rows = Math.max( 1, Math.ceil( Math.hypot( c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ] ) / ( 2 * CELL ) ) ), steps = Math.max( 1, Math.ceil( long / ( 2 * CELL ) ) );
				for ( let k = 0; k <= steps; k ++ ) for ( let j = 0; j <= rows; j ++ ) { const s = k / steps, t = j / rows, at = ( e: 0 | 1 ) => ( a[ e ] + ( b[ e ] - a[ e ] ) * s ) * ( 1 - t ) + ( c[ e ] + ( d[ e ] - c[ e ] ) * s ) * t; this.spread( at( 0 ), at( 1 ), 2.2 * CELL, g.foot + g.high * ( rows > 1 ? t : 1 ) ); }

			} );

		}
		// ---- how high every place of a wall once was, and where its corners are
		const ends = new Map<string, Array<readonly [ number, number ]>>();
		for ( const w of walls ) {

			const turn = w.about?.turn, long = w.about ? Math.abs( turn! ) * Math.hypot( w.from[ 0 ] - w.about.at[ 0 ], w.from[ 2 ] - w.about.at[ 1 ] ) : Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] ), at = ( s: number ): readonly [ number, number ] => { if ( ! w.about ) return [ w.from[ 0 ] + ( w.to[ 0 ] - w.from[ 0 ] ) * s / long, w.from[ 2 ] + ( w.to[ 2 ] - w.from[ 2 ] ) * s / long ]; const [ cx, cz ] = w.about.at, a = turn! * s / long, u = w.from[ 0 ] - cx, v = w.from[ 2 ] - cz; return [ cx + u * Math.cos( a ) - v * Math.sin( a ), cz + u * Math.sin( a ) + v * Math.cos( a ) ]; };
			for ( let s = 0, n = Math.max( 1, Math.ceil( long / ( 0.6 * CELL ) ) ), k = 0; k <= n; k ++, s = long * k / n ) { const [ x, z ] = at( s ), top = w.from[ 1 ] + headAt( w.head, s ); this.spread( x, z, w.thick / 2 + 0.3, top ); }
			if ( ! w.about ) for ( const [ p, q ] of [ [ w.from, w.to ], [ w.to, w.from ] ] ) { const key = `${ Math.round( p[ 0 ] * 4 ) } ${ Math.round( p[ 2 ] * 4 ) }`, way = [ ( q[ 0 ] - p[ 0 ] ) / long, ( q[ 2 ] - p[ 2 ] ) / long ] as const, has = ends.get( key ); if ( ! has ) ends.set( key, [ way ] ); else { if ( has.some( ( o ) => Math.abs( o[ 0 ] * way[ 1 ] - o[ 1 ] * way[ 0 ] ) > 0.4 ) ) this.corners.push( [ p[ 0 ], p[ 2 ] ] ); has.push( way ); } }

		}
		for ( const w of walls ) if ( this.decay.fallen ) for ( const h of w.holes ?? [] ) {

			const closed = h.head + ( h.rise ?? 0 ) + ( h.ring ?? 0 ), long = Math.hypot( w.to[ 0 ] - w.from[ 0 ], w.to[ 2 ] - w.from[ 2 ] );
			if ( w.about || long < 0.1 || closed > headAt( w.head, h.at ) - 0.05 ) continue;
			const along = [ ( w.to[ 0 ] - w.from[ 0 ] ) / long, ( w.to[ 2 ] - w.from[ 2 ] ) / long ] as const, half = h.wide / 2 + ( h.splay ? Math.max( ...h.splay ) : 0 ), x = w.from[ 0 ] + along[ 0 ] * h.at, z = w.from[ 2 ] + along[ 1 ] * h.at;
			const least = Math.min( ...[ - 1.3, - 0.7, 0, 0.7, 1.3 ].map( ( k ) => this.standing( x + along[ 0 ] * k * half, z + along[ 1 ] * k * half ) ) );
			// (it stands if there is weight enough on it)
			if ( least < w.from[ 1 ] + closed + 0.35 ) this.gaps.push( { x, z, along, half, thick: w.thick / 2 + 0.25, low: w.from[ 1 ] + h.head, high: w.from[ 1 ] + closed + 0.35 } );

		}
		if ( this.decay.fallen ) for ( const w of walls ) {

			if ( w.from[ 1 ] < this.base + 1 ) continue;
			const under = [ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ) => [ w.from[ 0 ] + ( w.to[ 0 ] - w.from[ 0 ] ) * t, w.from[ 2 ] + ( w.to[ 2 ] - w.from[ 2 ] ) * t ] as const ), foot = w.from[ 1 ];
			if ( w.about || posts.some( ( p ) => p.foot[ 1 ] < foot - 0.3 && p.head[ 1 ] > foot - 0.6 && under.some( ( [ x, z ] ) => Math.hypot( p.foot[ 0 ] - x, p.foot[ 2 ] - z ) < 0.9 ) ) ) continue;
			if ( walls.some( ( o ) => { if ( o === w || o.from[ 1 ] > foot - 0.3 ) return false; const dx = o.to[ 0 ] - o.from[ 0 ], dz = o.to[ 2 ] - o.from[ 2 ], long = Math.hypot( dx, dz ) || 1; return under.some( ( [ x, z ] ) => { const s = Math.max( 0, Math.min( long, ( ( x - o.from[ 0 ] ) * dx + ( z - o.from[ 2 ] ) * dz ) / long ) ), d = o.about ? Math.abs( Math.hypot( x - o.about.at[ 0 ], z - o.about.at[ 1 ] ) - Math.hypot( o.from[ 0 ] - o.about.at[ 0 ], o.from[ 2 ] - o.about.at[ 1 ] ) ) : Math.hypot( o.from[ 0 ] + dx * s / long - x, o.from[ 2 ] + dz * s / long - z ); return d < 0.9 && o.from[ 1 ] + headAt( o.head, o.about ? 0 : s ) > foot - 0.45; } ); } ) ) continue;
			const r = w.thick / 2 + 0.2;
			let one: Perch = { x0: Math.min( w.from[ 0 ], w.to[ 0 ] ) - r, x1: Math.max( w.from[ 0 ], w.to[ 0 ] ) + r, z0: Math.min( w.from[ 2 ], w.to[ 2 ] ) - r, z1: Math.max( w.from[ 2 ], w.to[ 2 ] ) + r, foot: foot - 0.1 };
			// (its sides and its front are one)
			for ( let k = this.perches.length - 1; k >= 0; k -- ) { const p = this.perches[ k ]; if ( p.x0 < one.x1 && p.x1 > one.x0 && p.z0 < one.z1 && p.z1 > one.z0 && Math.abs( p.foot - one.foot ) < 1.5 ) { one = { x0: Math.min( p.x0, one.x0 ), x1: Math.max( p.x1, one.x1 ), z0: Math.min( p.z0, one.z0 ), z1: Math.max( p.z1, one.z1 ), foot: Math.min( p.foot, one.foot ) }; this.perches.splice( k, 1 ); } }
			this.perches.push( one );

		}
		for ( const { sides } of roofs ) if ( sides.length ) {

			// (its ridge runs along the longest side that goes in as far as any)
			const deep = Math.max( ...sides.map( ( s ) => s.top ) ), main = sides.filter( ( s ) => s.top > deep - 0.02 ).reduce( ( a, s ) => s.half > a.half ? s : a ), one = main.round !== undefined, run = heightOf( main.rise ), out = tipOf( main ), into = [ - main.along[ 2 ], main.along[ 0 ] ] as const, sign = Math.sign( ( this.middle[ 0 ] - main.at[ 0 ] ) * into[ 0 ] + ( this.middle[ 1 ] - main.at[ 2 ] ) * into[ 1 ] ) || 1;
			if ( ! one ) this.ridges.push( { x: main.at[ 0 ] + sign * into[ 0 ] * main.top, z: main.at[ 2 ] + sign * into[ 1 ] * main.top, along: [ main.along[ 0 ], main.along[ 2 ] ], half: main.half, deep: main.top - out, low: main.at[ 1 ] + run( 0 ), high: main.at[ 1 ] + run( main.top ) } );

		}

	}

	private spread( x: number, z: number, r: number, top: number ): void {

		const i0 = Math.floor( ( x - r - this.low[ 0 ] ) / CELL ), i1 = Math.ceil( ( x + r - this.low[ 0 ] ) / CELL ), j0 = Math.floor( ( z - r - this.low[ 1 ] ) / CELL ), j1 = Math.ceil( ( z + r - this.low[ 1 ] ) / CELL );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) { const c = i + j * this.wide; if ( i < 0 || i >= this.wide || c < 0 || c >= this.tops.length ) continue; if ( top > this.tops[ c ] ) this.tops[ c ] = top; const d = Math.hypot( this.low[ 0 ] + i * CELL - x, this.low[ 1 ] + j * CELL - z ); if ( d < r - 0.15 ) this.walls[ c ] = 1; }

	}
	private cell( x: number, z: number ): number { const i = Math.round( ( x - this.low[ 0 ] ) / CELL ), c = i + Math.round( ( z - this.low[ 1 ] ) / CELL ) * this.wide; return i < 0 || i >= this.wide || c < 0 || c >= this.tops.length ? - 1 : c; }
	/** Whether a wall once stood there. */
	walled( x: number, z: number ): boolean { const c = this.cell( x, z ); return c >= 0 && this.walls[ c ] > 0; }
	/** How high it was there, or nothing where there was no wall. */
	topAt( x: number, z: number ): number | null { const c = this.cell( x, z ), t = c < 0 ? - 1e9 : this.tops[ c ]; return t < - 1e8 ? null : t; }

	/** How much has been lost at a place, 0 to about 1.3: the same for all that stands over one another. */
	lost( x: number, z: number ): number {

		const { fallen } = this.decay;
		if ( ! fallen ) return 0;
		const n = 0.5 + 0.95 * noise3( x / this.far, z / this.far, this.own ) + 0.3 * noise3( 2.3 * x / this.far, 2.3 * z / this.far, this.own + 31 );
		return fallen * ( 0.12 + 1.25 * Math.max( 0, Math.min( 1, n ) ) );

	}

	/** Whether a place belongs to something that stood on a roof and has gone down with it. */
	dropped( [ x, y, z ]: Readonly<Vec> ): boolean {

		return this.perches.some( ( p ) => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && y > p.foot && this.lost( ( p.x0 + p.x1 ) / 2, ( p.z0 + p.z1 ) / 2 ) > 0.32 );

	}

	/** How high masonry still stands at a place. */
	standing( x: number, z: number ): number {

		const { fallen } = this.decay, top = this.topAt( x, z );
		if ( ! fallen || top === null ) return Infinity;
		let near = Infinity;
		for ( const [ cx, cz ] of this.corners ) near = Math.min( near, ( cx - x ) ** 2 + ( cz - z ) ** 2 );
		const held = 0.3 * Math.exp( - near / 2.2 ), l = this.lost( x, z ) - held, share = smoothstep( 0.34, 1.12, l );
		if ( share <= 0 ) return Infinity;
		// (it breaks from stone to stone, and further where a crack ran)
		const rough = 0.5 * noise3( 0.9 * x, 0.9 * z, this.own + 57 ) + 0.28 * noise3( 2.9 * x, 2.9 * z, this.own + 71 );
		let high = this.base + ( top - this.base ) * ( 1 - 0.93 * share ) + 1.3 * rough * Math.min( 1, 5 * share );
		for ( const g of this.gaps ) { const u = ( x - g.x ) * g.along[ 0 ] + ( z - g.z ) * g.along[ 1 ], v = ( x - g.x ) * g.along[ 1 ] - ( z - g.z ) * g.along[ 0 ]; if ( Math.abs( v ) < g.thick && Math.abs( u ) < g.half && high > g.low ) high = Math.min( high, g.low + 0.5 * Math.max( 0, Math.abs( u ) / g.half - 0.62 ) * ( g.high - g.low ) ); }
		return high;

	}

	/** Where a place has moved to. */
	moved( [ x, y, z ]: Readonly<Vec> ): Vec {

		const { crooked } = this.decay, h = Math.max( 0, y - this.base ), own = this.own, u = x - this.middle[ 0 ], v = z - this.middle[ 1 ], a = this.twist * h;
		let dx = this.lean[ 0 ] * h + a * v, dz = this.lean[ 1 ] * h - a * u, dy = 0;
		if ( crooked ) {

			// (no storey leans quite as the one under it, no wall runs quite straight, one side has sunk more than the other)
			dx += crooked * ( 0.07 * noise3( 0.3 * h, 1.7, own + 3 ) + 0.035 * Math.min( 1, h ) * noise3( 0.23 * x, 0.3 * h, 0.23 * z + own ) );
			dz += crooked * ( 0.07 * noise3( 0.3 * h, 7.9, own + 5 ) + 0.035 * Math.min( 1, h ) * noise3( 0.23 * x + 40, 0.3 * h, 0.23 * z + own ) );
			dy += this.tilt[ 0 ] * u + this.tilt[ 1 ] * v - crooked * 0.05;
			for ( const r of this.ridges ) {

				const p = x - r.x, q = z - r.z, t = ( p * r.along[ 0 ] + q * r.along[ 1 ] ) / r.half, w = Math.abs( p * r.along[ 1 ] - q * r.along[ 0 ] ) / r.deep;
				if ( Math.abs( t ) >= 1 || w > 1.05 || y < r.low - 1 || r.high < r.low + 0.3 ) continue;
				// (deepest in the middle of the ridge, less toward the eaves and the gables)
				const up = Math.max( 0, Math.min( 1, ( y - r.low + 0.5 ) / ( r.high - r.low + 0.5 ) ) );
				dy -= crooked * ( Math.min( 0.34, 0.05 * r.half ) * ( 1 - t * t ) + 0.05 * ( 1 - t * t ) * ( 1 + noise3( 2.6 * t, own, 9.1 ) ) ) * up;

			}

		}
		return [ x + dx, y + dy, z + dz ];

	}

	/** A piece that lies at a place along `a`, its upper side toward `b`: where and how it lies now. */
	carried( at: Readonly<Vec>, a: Readonly<Vec>, b: Readonly<Vec> ): { at: Vec; x: Vec; y: Vec } {

		const e = 0.05, to = this.moved( at ), way = ( d: Readonly<Vec> ): Vec => { const l = Math.hypot( ...d ) || 1, p = this.moved( [ at[ 0 ] + e * d[ 0 ] / l, at[ 1 ] + e * d[ 1 ] / l, at[ 2 ] + e * d[ 2 ] / l ] ), q = this.moved( [ at[ 0 ] - e * d[ 0 ] / l, at[ 1 ] - e * d[ 1 ] / l, at[ 2 ] - e * d[ 2 ] / l ] ), w = Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) / l; return [ ( p[ 0 ] - q[ 0 ] ) / w, ( p[ 1 ] - q[ 1 ] ) / w, ( p[ 2 ] - q[ 2 ] ) / w ]; };
		const x = way( a ), y0 = way( b ), xx = x[ 0 ] ** 2 + x[ 1 ] ** 2 + x[ 2 ] ** 2, k = ( x[ 0 ] * y0[ 0 ] + x[ 1 ] * y0[ 1 ] + x[ 2 ] * y0[ 2 ] ) / xx, y: Vec = [ y0[ 0 ] - k * x[ 0 ], y0[ 1 ] - k * x[ 1 ], y0[ 2 ] - k * x[ 2 ] ], f = Math.hypot( ...b ) / ( Math.hypot( ...y ) || 1 );
		return { at: to, x, y: [ y[ 0 ] * f, y[ 1 ] * f, y[ 2 ] * f ] };

	}

	/** A number from 0 to 1 that belongs to a place, for what is lost by chance. */
	chance( [ x, y, z ]: Readonly<Vec>, k = 0 ): number {

		let h = Math.imul( Math.round( x * 50 ) + 7919 * k, 0x9E3779B1 ) ^ Math.imul( Math.round( y * 50 ) + 104729, 0x85EBCA6B ) ^ Math.imul( Math.round( z * 50 ) + Math.round( this.own * 31 ), 0xC2B2AE35 );
		h = Math.imul( h ^ ( h >>> 15 ), 0x2C1B3C6D );
		h = Math.imul( h ^ ( h >>> 12 ), 0x297A2D39 );
		return ( ( h ^ ( h >>> 15 ) ) >>> 0 ) / 4294967296;

	}

	/** How bare a place has become, 0 to 1 and in patches as broad as a hand's reach: more than 1 less `worn` means what lay there is gone. */
	patchy( [ x, y, z ]: Readonly<Vec> ): number { return 0.5 + 0.62 * noise3( 1.1 * x + this.own, 1.1 * y, 1.1 * z ) + 0.3 * noise3( 3.1 * x, 3.1 * y + this.own, 3.1 * z ); }

}

/** Long timbers that lie, in lengths that can follow a ridge that has sunk. */
export function shortened( bars: readonly Bar[], most: number ): Bar[] {

	return bars.flatMap( ( b ) => {

		const d = [ 0, 1, 2 ].map( ( k ) => b.to[ k ] - b.from[ k ] ), l = Math.hypot( ...d ), n = Math.ceil( l / most - 1e-6 ), at = ( t: number ): Vec => [ b.from[ 0 ] + d[ 0 ] * t, b.from[ 1 ] + d[ 1 ] * t, b.from[ 2 ] + d[ 2 ] * t ];
		return n < 2 || b.bow || Math.abs( d[ 1 ] ) > 0.05 * l || b.as !== 'purlin' && b.as !== 'beam' && b.as !== 'tie' || b.as !== 'purlin' && l < 2 * most ? [ b ] : Array.from( { length: n }, ( _, k ): Bar => ( { ...b, from: at( k / n ), to: at( ( k + 1 ) / n ) } ) );

	} );

}
