// Ships that fly and carriages that drive: things of the world ( things/Things.ts ) that move as a whole, as its guests. They are the same models
// as what stands there and are drawn in the same go, as finely as they are seen; only where they are is told anew for each picture. So nothing
// that is kept of what stands still knows of them: their shade falls through the guests' own maps, and the light from round about is kept off
// by them as by a rod.
import { BUFFER, Picks, PLACE, type Crowd, type Encoder, type GpuBuffer, type Kit, type RenderPass } from '../../render/detail/index.ts';
import type { Vec } from '../maths.ts';
import type { Rider } from '../things/Things.ts';
import type { OpenWorld } from '../World.ts';
import { CAST_DEPTH, MAPS, type CastMap, type Guest, type Moment, type Rod } from './Guest.ts';

/** how many blocks of theirs one map of their shade may ask for, and how far from the finest those may lie, texels */
const ROOM = { queue: 2e5, picks: 6e5, places: 64 }, LIMIT = 1.5;
/** for fewer pixels than this none is drawn */
const SMALLEST = 2;

/** Where one is: `at`, its floor's middle, metres; `turn` about its height, then `pitch`, its bow up, and `roll`, its right side down, as angles; `size`, of what it was made as. `bow`: which way its bow looks as it was made, from z toward x, as an angle. */
export interface Stance { at: Vec; turn: number; pitch?: number; roll?: number; size?: number; bow?: number }

/** The rows of the matrix of a stance. */
export function rowsOf( { at, turn, pitch = 0, roll = 0, size = 1, bow = 0 }: Stance ): number[] {

	const [ c, s ] = [ Math.cos( turn ), Math.sin( turn ) ], [ p, q ] = [ Math.cos( pitch ), Math.sin( pitch ) ], [ r, o ] = [ Math.cos( roll ), Math.sin( roll ) ];
	// ( rolled first, then pitched, then turned )
	const rolled = [ [ r, o, 0 ], [ - o, r, 0 ], [ 0, 0, 1 ] ], pitched = [ rolled[ 0 ], rolled[ 1 ].map( ( n, k ) => p * n + q * rolled[ 2 ][ k ] ), rolled[ 2 ].map( ( n, k ) => p * n - q * rolled[ 1 ][ k ] ) ];
	const turned = [ pitched[ 0 ].map( ( n, k ) => c * n + s * pitched[ 2 ][ k ] ), pitched[ 1 ], pitched[ 2 ].map( ( n, k ) => c * n - s * pitched[ 0 ][ k ] ) ];
	const [ x, z ] = [ Math.sin( bow ), Math.cos( bow ) ];
	return turned.flatMap( ( [ a, b, d ], k ) => [ ( a * z + d * x ) * size, b * size, ( d * z - a * x ) * size, at[ k ] ] );

}

export class Movers implements Guest {

	private readonly all: { thing: number; way: ( time: number ) => Stance; was: number[] | null }[] = [];
	private there: ( Rider & { size: number } )[] = [];
	private readonly picks: Picks;
	private readonly looks: GpuBuffer[];
	/** the maps of the picture that is being made */
	private views: readonly CastMap[] = [];

	constructor( private readonly kit: Kit, private readonly world: OpenWorld ) {

		this.picks = new Picks( kit, 'what moves, as the sun sees it', ROOM );
		this.looks = Array.from( { length: MAPS }, ( _, k ) => kit.buffer( `what moves, look ${ k }`, 96, BUFFER.UNIFORM | BUFFER.COPY_DST ) );

	}

	/** One more, by the name of what the world is planted with. `way`: where it is at a second of the world's clock. */
	add( name: string, way: ( time: number ) => Stance ): void {

		const thing = this.world.things.built.things.findIndex( ( t ) => t.name === name );
		if ( thing < 0 ) throw new Error( `no thing '${ name }' in this world` );
		this.all.push( { thing, way, was: null } );

	}

	find( { time, still: { eye, focal } }: Moment ): void {

		const { things } = this.world;
		this.there = this.all.flatMap( ( one ) => {

			const now = one.way( time ), rows = rowsOf( now ), was = one.was ?? rows, { at, size = 1 } = now;
			one.was = rows;
			return 2 * things.built.things[ one.thing ].ball[ 3 ] * size * focal > SMALLEST * Math.hypot( at[ 0 ] - eye[ 0 ], at[ 1 ] - eye[ 1 ], at[ 2 ] - eye[ 2 ] ) ? [ { thing: one.thing, rows, was, size } ] : [];

		} );
		things.ride( this.there );

	}

	readonly carries = true;

	get idle(): boolean { return ! this.there.length; }

	/** A place of one's own space in the world. */
	private static placed( rows: ArrayLike<number>, p: Readonly<Vec> ): Vec { return [ 0, 4, 8 ].map( ( r ) => rows[ r ] * p[ 0 ] + rows[ r + 1 ] * p[ 1 ] + rows[ r + 2 ] * p[ 2 ] + rows[ r + 3 ] ) as Vec; }

	round(): readonly { at: Vec; far: number }[] {

		return this.there.map( ( { thing, rows, size } ) => { const [ x, y, z, r ] = this.world.things.built.things[ thing ].ball; return { at: Movers.placed( rows, [ x, y, z ] ), far: r * size }; } );

	}

	sift( encoder: Encoder, maps: readonly CastMap[], toward: Readonly<Vec> ): void {

		const { kit, picks, there, world: { things: { detail } } } = this, places = new Float32Array( there.length * PLACE ), words = new Uint32Array( places.buffer );
		there.forEach( ( { thing, rows }, k ) => { places.set( rows, k * PLACE ); words[ k * PLACE + 12 ] = detail.nodeOf( thing ); places[ k * PLACE + 14 ] = 1; words[ k * PLACE + 15 ] = k; } );
		const crowd: Crowd = { count: there.length, places }, [ x, y, z ] = Movers.placed( there[ 0 ].rows, [ 0, 0, 0 ] );
		detail.pick( encoder, picks, crowd, maps.map( ( { flat } ) => ( { eye: [ x + toward[ 0 ] * 1e4, y + toward[ 1 ] * 1e4, z + toward[ 2 ] * 1e4 ], focal: 1, limit: 0, flat: flat * LIMIT } ) ), 0, 0 );
		maps.forEach( ( _, v ) => {

			kit.device.queue.writeBuffer( this.looks[ v ], 64, Float32Array.of( ...toward, 0 ) );
			kit.device.queue.writeBuffer( this.looks[ v ], 80, Uint32Array.of( ...picks.begins( 1, v, maps.length ), 0, 0 ) );

		} );
		this.views = maps;

	}

	cast( pass: RenderPass, map: CastMap ): void {

		const view = this.views.indexOf( map );
		this.kit.device.queue.writeBuffer( this.looks[ view ], 0, map.matrix );
		this.world.things.detail.draw( pass, this.picks, this.looks[ view ], false, 1, view, { depth: CAST_DEPTH } );

	}

	bulk(): readonly { rods: readonly Rod[] }[] {

		return this.there.map( ( { thing, rows, size } ) => {

			const { ball: [ x, y, z, r ], half } = this.world.things.built.things[ thing ], [ side, front ] = half ?? [ r / 2, r / 2 ], thick = Math.min( side, front, y > 0 ? y : r ), long = Math.max( 0, Math.max( side, front ) - thick ), way: Vec = side > front ? [ long, 0, 0 ] : [ 0, 0, long ];
			return { rods: [ { a: Movers.placed( rows, [ x - way[ 0 ], y, z - way[ 2 ] ] ), b: Movers.placed( rows, [ x + way[ 0 ], y, z + way[ 2 ] ] ), thick: thick * size } ] };

		} );

	}

	destroy(): void {

		this.world.things.ride( [] );
		for ( const b of [ ...this.looks, this.picks.places, this.picks.picks, this.picks.counts, ...this.picks.args, ...this.picks.uniforms, this.picks.most, ...this.picks.queues ] ) b.destroy();

	}

}
