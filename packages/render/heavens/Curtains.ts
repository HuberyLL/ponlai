// The coloured light high in the night air (curtain.wgsl): curtains, and the wide mass that they gather into.
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import { shader } from './shaders.ts';

type V2 = readonly [ number, number ];
type V4 = readonly [ number, number, number, number ];
/** Kilometres; ways and places are the world's, x east and y north. What is left out is as in PLAIN. */
export interface CurtainLook {
	strength: number;
	/** s: how far its slow life has gone */
	time: number;
	seed: number;
	/** how many curtains, how far apart, how thick a sheet is */
	many: number;
	apart: number;
	thin: number;
	/** the side of the piece of sky that they are drawn in */
	across: number;
	/** how far the sheets are bent over 420, 130, 40 and 11 km */
	fold: V4;
	/** which way they run, degrees, and how far off the nearest is */
	heading: number;
	first: number;
	/** how far a line of light leans for each km of height */
	lean: V2;
	/** how high the light reaches; how far its threads stand out; how much lies loose about the sheets; how much of their length is dark */
	tall: number;
	threads: number;
	haze: number;
	gaps: number;
	/** a gathering of light: its place, how wide it is, how strong */
	mass: V4;
	/** a faint light between and about the sheets: how strong, how wide it reaches; how far the colour changes from place to place; how much light a gathering has of its own */
	loose: V4;
}
const PLAIN: CurtainLook = { strength: 1, time: 0, seed: 1, many: 3, apart: 150, thin: 5, across: 1600, fold: [ 150, 60, 14, 3 ], heading: 24, first: 170, lean: [ 0.05, - 0.18 ], tall: 45, threads: 0.4, haze: 0.15, gaps: 0.1, mass: [ 0, 0, 100, 0 ], loose: [ 0.02, 260, 1.3, 0 ] };
/** Texels a side of the map of how the curtains are bent, and rows of it that are made at once; curtains, and places along each. */
const BENDS = 1024, ROWS = 64, CURTAINS = 4, PLACES = 16384;
/** Texels of the sky round, and of its tiles: one in each is made at once. */
const ROUND = [ 4096, 1024 ] as const, TILE = 8;
/** s from one moment that is made to the next; how long before it is seen a light is begun; frames in a second, about, and works in one of them before it is seen. */
const APART = 1.5, AHEAD = 4, FRAMES = 60, EARLY = 3;

/** How the light is at a second of the scene's clock; nothing if there is none. */
export type CurtainsAt = ( s: number ) => Partial<CurtainLook> | null | undefined;
type Work = ( pass: ComputePass ) => void;
/** What is seen at a moment, and what is still to be done for it. */
interface Moment { at: number; seen: GpuTexture; works: Work[] }
const TIMES = [ 0, 1, 2 ];

export class Curtains {

	private made: { seen: GpuTexture[]; numbers: GpuBuffer[]; folds: GpuTexture; mists: GpuTexture; threads: GpuBuffer; smooth: GpuSampler; places: GpuBuffer[] } | null = null;
	private readonly none: GpuTexture;
	private moments: Moment[] = [];
	private share = 0;
	private kind = '';

	constructor( private readonly kit: Kit ) {

		this.none = kit.texture( 'curtains, none', 'r32uint', [ 1, 1 ] );

	}

	/** The light of now, for a strength of 1 (drapes.wgsl), and how far it is from the one moment to the other. */
	get seen(): { bindings: Bindings; share: number } {

		const [ a, b = a ] = this.moments;
		return { bindings: { drapes0: a?.seen ?? this.none, drapes1: b?.seen ?? this.none }, share: this.share };

	}

	/** Goes on to a second. It lies between two moments, and a third is made little by little; where the light is not that of a moment ago, the two are made at once. */
	goOn( s: number, look: CurtainsAt ): void {

		// ( what is about to come is there already, but dark )
		const at = ( when: number ): Partial<CurtainLook> | null => { const soon = look( when ) ? null : look( when + AHEAD ); return look( when ) ?? ( soon ? { ...soon, strength: 0, time: ( soon.time ?? 0 ) - AHEAD } : null ); };
		const now = at( s );
		if ( ! now ) { this.moments = []; return; }
		const kind = JSON.stringify( { ...now, strength: 0, time: 0 } ), add = ( when: number ) => { this.moments.push( this.moment( when, at( when ) ?? { ...now, time: ( now.time ?? 0 ) + when - s } ) ); };
		if ( kind !== this.kind || this.moments.length < 2 || s < this.moments[ 0 ].at || s > this.moments[ this.moments.length - 1 ].at ) {

			this.moments = [];
			[ s, s + APART ].forEach( add );
			this.kind = kind;

		}
		if ( s >= this.moments[ 1 ].at && this.moments.length === 3 ) this.moments.shift();
		if ( this.moments.length === 2 && this.moments.every( ( { works } ) => works.length === 0 ) ) add( this.moments[ 1 ].at + APART );
		const [ a, b, c ] = this.moments, seen = ( now.strength ?? 1 ) > 0;
		this.share = Math.min( ( s - a.at ) / ( b.at - a.at ), 1 );
		const works = seen ? [ ...a.works.splice( 0 ), ...b.works.splice( 0 ), ...c ? c.works.splice( 0, Math.ceil( c.works.length / Math.max( ( b.at - s ) * FRAMES - 2, 1 ) ) ) : [] ] : ( a.works.length > 0 ? a : b.works.length > 0 ? b : c )?.works.splice( 0, EARLY ) ?? [];
		this.work( works );

	}

	/** Makes the light of a single picture. */
	make( look: Partial<CurtainLook> | null | undefined ): void {

		[ this.moments, this.kind, this.share ] = [ [], '', 0 ];
		if ( ! look ) return;
		this.moments.push( this.moment( 0, look ) );
		this.work( this.moments[ 0 ].works.splice( 0 ) );

	}

	private work( works: readonly Work[] ): void {

		if ( works.length > 0 ) this.kit.computing( 'curtains', ( pass ) => works.forEach( ( work ) => work( pass ) ) );

	}

	private moment( at: number, look: Partial<CurtainLook> ): Moment {

		const { kit } = this, both = TEXTURE.SAMPLED | TEXTURE.STORAGE, q = { ...PLAIN, ...look }, tiles = TILE * TILE, code = shader( 'curtain.wgsl' ), step = ( name: string ) => kit.compute( `curtains, ${ name }`, code, name );
		const { seen, numbers, folds, mists, threads, smooth, places } = this.made ??= {
			seen: TIMES.map( () => kit.texture( 'curtains, seen', 'r32uint', ROUND, both ) ), numbers: TIMES.map( () => kit.buffer( 'curtains', 112, BUFFER.UNIFORM | BUFFER.COPY_DST ) ),
			folds: kit.texture( 'curtains, bent', 'rg32float', [ BENDS, BENDS ], both ), mists: kit.texture( 'curtains, mist', 'rgba16float', [ BENDS, BENDS ], both ), threads: kit.buffer( 'curtains, threads', CURTAINS * PLACES * 8 ),
			smooth: kit.sampler( 'curtains', true ), places: Array.from( { length: tiles }, ( _, n ) => kit.uniform( 'curtains, which', Uint32Array.of( n, 0, 0, 0 ) ) ),
		};
		if ( q.many > CURTAINS ) throw new Error( `curtains: ${ q.many } are more than there is room for` );
		const k = TIMES.find( ( n ) => this.moments.every( ( one ) => one.seen !== seen[ n ] ) )!, G_ = numbers[ k ], sky_out = seen[ k ];
		kit.device.queue.writeBuffer( G_, 0, Float32Array.of( q.across, q.many, q.apart, q.thin, ...q.fold, q.threads, q.tall, q.haze, q.gaps, ...q.lean, q.heading, q.first, ...q.mass, ...q.loose, q.time, q.seed, 0, 0 ) );
		return { at, seen: sky_out, works: [
			...places.slice( 0, BENDS / ROWS ).map( ( first ): Work => ( pass ) => step( 'bend' ).run( pass, { G_, first, folds_out: folds, mists_out: mists }, BENDS / 8, ROWS / 8 ) ),
			( pass ) => step( 'thread' ).run( pass, { G_, threads_out: threads }, CURTAINS * PLACES / 64 ),
			...places.map( ( first ): Work => ( pass ) => step( 'gaze' ).run( pass, { G_, first, folds, mists, threads, smooth_: smooth, sky_out }, ROUND[ 0 ] / TILE / 8, ROUND[ 1 ] / TILE / 8 ) ),
		] };

	}

	destroy(): void {

		this.none.destroy();
		if ( ! this.made ) return;
		const { seen, numbers, folds, mists, threads, places } = this.made;
		for ( const one of [ ...seen, ...numbers, folds, mists, threads, ...places ] ) one.destroy();

	}

}
