// Plain shapes that a page puts into a world, of one colour and one roughness each: a yard's walls, a thing in a hand, the limbs of a
// stand-in for a person. Each may be moved, and may fade; what moves throws its own shade ( guests/Casts.ts ), what stands still is
// better told to the light once and for all ( Solids.ts ) and only seen here.
import type { GpuBuffer, Kit, RenderPass } from '../../render/detail/index.ts';
import { CAST_DEPTH, GUEST, GUESTS, type Guest, type Moment } from '../guests/Guest.ts';
import type { Vec } from '../maths.ts';
import type { Around } from '../light/Around.ts';
import frame from '../picture/frame.wgsl?raw';
import code from './shapes.wgsl?raw';
import { type Shape, type PlainSolid, STONE } from './Solids.ts';

/** `lines`: how strongly thin lines a metre apart are drawn on it, by which one reads how a view moves; `casts`: it throws its shade by itself. */
export interface PlainPart { shape: Shape; colour: PlainSolid[ 'colour' ]; rough: number; lines?: number; casts?: boolean }

/** numbers to a part ( shapes.wgsl ), and to a corner */
const PART = 32, CORNER = 8;

/** One of them, for whoever moves it. */
export class Shown {

	/** where it is: four columns of four, as WebGPU and three.js write a matrix; it may turn and move it and make it larger alike each way */
	readonly matrix = Float32Array.of( 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 );
	/** 1 as it is, 0 gone, and between them that share of its pixels */
	whole = 1;

	/** `ball`: what holds its shape before it is moved: the middle and how far it reaches */
	constructor( readonly part: PlainPart, readonly ball: readonly [ number, number, number, number ] ) {}

}

function ballOf( { places }: Shape ): [ number, number, number, number ] {

	const low = [ Infinity, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ];
	for ( let k = 0; k < places.length; k ++ ) { low[ k % 3 ] = Math.min( low[ k % 3 ], places[ k ] ); high[ k % 3 ] = Math.max( high[ k % 3 ], places[ k ] ); }
	const [ x, y, z ] = low.map( ( l, a ) => ( l + high[ a ] ) / 2 );
	return [ x, y, z, Math.hypot( high[ 0 ] - x, high[ 1 ] - y, high[ 2 ] - z ) ];

}

export class Shapes implements Guest {

	readonly shown: readonly Shown[];
	private readonly corners: GpuBuffer;
	private readonly parts: GpuBuffer;
	private readonly told: Float32Array;
	private readonly count: number;
	/** nothing has been drawn of them yet, so none has moved */
	private fresh = true;

	/** `around`: the light of the world they stand in ( `OpenWorld.around` ) */
	constructor( private readonly kit: Kit, parts: readonly PlainPart[], private readonly around: Around | null ) {

		if ( ! parts.length ) throw new Error( 'Shapes of nothing.' );
		this.shown = parts.map( ( part ) => new Shown( part, ballOf( part.shape ) ) );
		this.count = parts.reduce( ( n, { shape } ) => n + shape.index.length, 0 );
		// ( each triangle has its own corners, which also tell which part it is of )
		const corners = new Float32Array( this.count * CORNER ), whose = new Uint32Array( corners.buffer );
		let to = 0;
		parts.forEach( ( { shape: { places, faces, index } }, k ) => { for ( const c of index ) { corners.set( places.subarray( c * 3, c * 3 + 3 ), to ); whose[ to + 3 ] = k; corners.set( faces.subarray( c * 3, c * 3 + 3 ), to + 4 ); to += CORNER; } } );
		this.corners = kit.filled( 'shapes, corners', corners );
		this.told = new Float32Array( parts.length * PART );
		this.parts = kit.buffer( 'shapes', this.told.byteLength );

	}

	find(): void {

		const { told } = this, what = this.around?.known( STONE, 1, 0.5 ) ?? 0;
		this.shown.forEach( ( { matrix: m, whole, part: { colour, rough, lines = 0, casts } }, k ) => {

			const at = k * PART, rows = [ 0, 1, 2 ].flatMap( ( r ) => [ m[ r ], m[ r + 4 ], m[ r + 8 ], m[ r + 12 ] ] );
			told.set( this.fresh ? rows : told.subarray( at, at + 12 ), at + 12 );
			told.set( rows, at );
			told.set( [ ...colour, rough, lines, whole, what, casts ? 1 : 0 ], at + 24 );

		} );
		this.fresh = false;
		this.kit.device.queue.writeBuffer( this.parts, 0, told );

	}

	stand( pass: RenderPass, { frame: uniform }: Moment ): void {

		this.kit.render( 'shapes', [ frame, GUEST, code ], { targets: GUESTS.targets, depth: GUESTS.depth, primitive: { cullMode: 'none' } } ).set( pass, { frame: uniform, parts: this.parts, corners: this.corners } );
		pass.draw( this.count );

	}

	cast( pass: RenderPass, { toClip }: { toClip: GpuBuffer } ): void {

		this.kit.render( 'shapes, cast', [ frame, GUEST, code ], { vertex: 'vs_cast', fragment: null, depth: CAST_DEPTH, primitive: { cullMode: 'none' } } ).set( pass, { toClip, parts: this.parts, corners: this.corners } );
		pass.draw( this.count );

	}

	round(): readonly { at: Vec; far: number }[] {

		return this.shown.filter( ( { part, whole } ) => part.casts && whole > 0 ).map( ( { matrix: m, ball: [ x, y, z, far ] } ) => ( {
			at: [ 0, 1, 2 ].map( ( r ) => m[ r ] * x + m[ r + 4 ] * y + m[ r + 8 ] * z + m[ r + 12 ] ) as Vec, far: far * Math.hypot( m[ 0 ], m[ 1 ], m[ 2 ] ),
		} ) );

	}

	destroy(): void { this.corners.destroy(); this.parts.destroy(); }

}
