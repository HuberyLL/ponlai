// Develops pictures of the sky's light (grade.wgsl) by the numbers that Tone.ts finds for the light of the moment.
import { TEXTURE, type Bindings, type GpuBuffer, type GpuTexture, type Kit } from '../detail/Gpu.ts';
import type { View } from '../clouds/Lists.ts';
import { shader } from '../clouds/shaders.ts';
import { Glare } from './Glare.ts';
import code from './grade.wgsl?raw';
import { WHITE, exposed, leant, NO_LEAN, tone, type Grade, type Lean } from './Tone.ts';

/** A picture's light, and how it was taken. */
export interface Shot {
	/** w: 1 where there is sky */
	light: GpuTexture;
	/** how much light counts as 1 in it */
	unit: number;
	view: View;
	/** where the sun stands; and how high, degrees */
	sun: readonly [ number, number, number ];
	high: number;
	/** how far the print and the balance of the colours that suit a picture of the clouds alone are taken back, 0 to 1: under a closed sky they would leave the land under it all but black, and blue */
	eased?: number;
	/** what the place where it is taken has of its own */
	lean?: Lean;
}

/** Where a finished picture is wanted at once in the eight bits of a screen. */
export interface Screen {
	/** 'rgba8unorm', as large as the picture */
	shown: GpuTexture;
	/** another number for each picture: its grain goes by it */
	turn: number;
	/** what else its last pass is told */
	pass?: object;
}

const SQUARE = 32;
// a lens scatters a little of its light widely: three glows, as shares of the picture's height
const GLOWS = [ 1 / 130, 1 / 40, 1 / 14 ];

/** what is taken back at the most of each ( Shot `eased` ) */
const EASES = { print: 0.65, colours: 0.42 };

export class Grading {

	private readonly glare: Glare;
	private spent: { destroy(): void }[] = [];

	constructor( private readonly kit: Kit ) { this.glare = new Glare( kit ); }

	private get code(): string { return shader( 'common.wgsl' ) + code; }
	private kept<T extends { destroy(): void }>( one: T ): T {

		this.spent.push( one );
		return one;

	}

	private numbers( { view, unit, sun, high }: Shot, grade: Grade | null, turn = 0 ): GpuBuffer {

		const f = new Float32Array( 56 ), held = this.glare.update( high );
		f.set( [ ...view.right, grade?.soft ?? 0, ...view.up, 0, ...view.ahead, turn % 64, 0, 0, held ? 1 : 0, unit, ...sun, 0 ] );
		new Uint32Array( f.buffer ).set( view.size, 12 );
		if ( grade ) f.set( [ ...grade.wb.map( ( v ) => v * 2 ** grade.ev * unit ), grade.bloom, ...grade.rods, grade.own, grade.from, grade.to, grade.keen, grade.dusk, grade.cyan, grade.deep, grade.pale, grade.gold, ...WHITE, grade.con, ...grade.darks, grade.chroma, ...grade.lights, grade.blues, grade.print, grade.about, grade.foot, grade.fill ], 20 );
		return this.kept( this.kit.uniform( 'grade', f ) );

	}

	private get edge() { return this.kit.sampler( 'grade', true ); }

	/** The mean light of the sky in a picture, a white card in the open being 1. */
	async bright( shot: Shot ): Promise<number> {

		const { kit } = this, [ x, y ] = shot.view.size.map( ( n ) => Math.ceil( n / SQUARE ) ), parts = kit.buffer( 'grade, parts', x * y * 16 );
		kit.computing( 'grade, measure', ( pass ) => kit.compute( 'grade, measure', this.code, 'measure' ).run( pass, { D: this.numbers( shot, null ), picture: shot.light, keeps: this.glare.keeps, edge: this.edge, parts }, Math.ceil( x / 8 ), Math.ceil( y / 8 ) ) );
		const sums = new Float32Array( await kit.read( parts ) ), all = [ 0, 0, 0, 0 ].map( ( _, c ) => sums.reduce( ( s, v, i ) => i % 4 === c ? s + v : s, 0 ) );
		parts.destroy();
		return ( 0.2126 * all[ 0 ] + 0.7152 * all[ 1 ] + 0.0722 * all[ 2 ] ) / Math.max( all[ 3 ], 1 );

	}

	/** What `develop` does with a picture. */
	gradeOf( { high, eased = 0, lean = NO_LEAN }: Pick<Shot, 'high' | 'eased' | 'lean'>, open: number, bright: number ): Grade {

		// ( only the colours are an open sky's: how dark a closed one is stays )
		const own = exposed( tone( high, open ), bright ), grade = leant( lean.open > 0 ? { ...exposed( tone( high, open + ( 1 - open ) * lean.open ), bright ), ev: own.ev } : own, lean ), [ r, g, b ] = grade.wb.map( ( v ) => v ** ( 1 - EASES.colours * eased ) );
		return eased === 0 ? grade : { ...grade, wb: [ r, g, b ], dusk: 1 + ( grade.dusk - 1 ) * ( 1 - EASES.print * eased ) };

	}

	/** The finished picture, ready for a screen. `open`: how open the sky is, from 0 to 1; `bright`: its mean light. The caller lets the texture go. */
	develop( shot: Shot, open: number, bright: number ): GpuTexture { return this.make( shot, open, bright, null )!; }

	/** The same, on a screen. */
	show( shot: Shot, open: number, bright: number, screen: Screen ): void { this.make( shot, open, bright, screen ); }

	private make( shot: Shot, open: number, bright: number, screen: Screen | null ): GpuTexture | null {

		const { kit, edge } = this, [ wide, high ] = shot.view.size, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE | TEXTURE.COPY_SRC, picture = ( label: string, size: readonly [ number, number ] ) => kit.passing( label, 'rgba16float', size, usage );
		this.spent.splice( 0 ).forEach( ( one ) => one.destroy() );
		const D = this.numbers( shot, this.gradeOf( shot, open, bright ), screen?.turn ), step = ( name: string, bindings: Bindings, x: number, y: number ) => kit.computing( `grade, ${ name }`, ( pass ) => kit.compute( `grade, ${ name }`, this.code, name ).run( pass, bindings, Math.ceil( x / 8 ), Math.ceil( y / 8 ) ) );
		const light = this.kept( picture( 'grade, exposed', [ wide, high ] ) );
		step( 'expose', { D, picture: shot.light, keeps: this.glare.keeps, edge, out: light }, wide, high );
		// ( each is made of the one before it, which is small already: none of them reads the whole picture again )
		let whole = 1, from = light;
		const glows = GLOWS.map( ( share, n ) => {

			const far = share * high, block = Math.max( Math.floor( far / 3 / whole ), 1 ), size = [ Math.floor( from.width / block ), Math.floor( from.height / block ) ] as const, [ a, b ] = [ 0, 1 ].map( ( k ) => this.kept( picture( `grade, glow ${ n } ${ k }`, size ) ) );
			whole *= block;
			const sigma = far / whole, blur = ( x: number, y: number ) => {

				const q = new ArrayBuffer( 16 );
				new Int32Array( q ).set( [ x, y ] );
				new Float32Array( q )[ 2 ] = sigma;
				new Uint32Array( q )[ 3 ] = block;
				return this.kept( kit.uniform( 'grade, blur', new Uint8Array( q ) ) );

			}, right = blur( 1, 0 );
			step( 'shrink', { B: right, picture: from, out: a }, ...size );
			from = a;
			return { a, spread: () => {

				step( 'spread', { B: right, picture: a, out: b }, ...size );
				step( 'spread', { B: blur( 0, 1 ), picture: b, out: a }, ...size );

			} };

		} ), [ glow0, glow1, glow2 ] = glows.map( ( g ) => g.a );
		for ( const { spread } of glows ) spread();
		const all = { D, picture: light, edge, glow0, glow1, glow2 };
		if ( ! screen ) {

			const done = picture( 'grade, finished', [ wide, high ] );
			step( 'finish', { ...all, out: done }, wide, high );
			return done;

		}
		kit.submit( 'grade, show', ( encoder ) => {

			const pass = encoder.beginComputePass( { label: 'grade, show', ...screen.pass } );
			kit.compute( 'grade, show', this.code, 'show' ).run( pass, { ...all, screen: screen.shown }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) );
			pass.end();

		} );
		return null;

	}

}
