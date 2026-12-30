// The airs of a world's places: over the sands hangs dust, over burnt land smoke that its glow lights from below, and round the highest
// mountain the clouds lie deeper than anywhere. What one sees is this, times the hour, times the weather.
//
// Two things follow from a place's air. What truly hangs in it belongs to the place, and is seen from afar as well: a wall of dust on the
// horizon, a red glow at night. It is told by a small map of the whole world, which is made once ( `lay` ), and by cells before the eye
// ( `look`: airsseen.wgsl ). How a picture is developed goes with the eye instead, and turns to that of a place as one comes into it: over
// kilometres, for so softly do the maps of whose air lies where begin ( tools/world/airs.mjs ).
import { BUFFER, halfOf, TEXTURE, type Bindings, type GpuBuffer, type GpuSampler, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { leaning, NO_LEAN, type Lean } from '../../render/heavens/index.ts';
import { AIRED, MAP } from '../land/format.ts';
import type { Vec } from '../maths.ts';
import code from './airs.wgsl?raw';
import { STILL, type Drifts } from './Drift.ts';
import type { Runs } from './Pools.ts';
import lit from './airslit.wgsl?raw';
import seen from './airsseen.wgsl?raw';

/** what a shader that asks for it begins with; and one that asks for the light it sends as well */
export const AIR_OF = code, AIR_LIT = `${ code }\n${ lit }`;

/** What the air of a place is like. */
export interface Air {
	/** what lies over its ground: its colour, as the share of light that it sends on; how much of the light a kilometre of it takes out of its way; over how many metres it thins to a third */
	dust: { colour: Vec; thick: number; tall: number };
	/** what hangs higher, of the same colour: how high over the ground its middle is, and half its depth, metres */
	pall?: { thick: number; high: number; deep: number };
	/** how much more of what lies there a storm raises than from ordinary dry land, 1 as much */
	stirs?: number;
	/** how uneven both are, 0 to 1 */
	uneven: number;
	/** the light of the ground, a white card in the sun being about 1, and over how many metres it is lost */
	glow?: { light: Vec; tall: number };
	/** how much there is of the sea of clouds, and of the rain, times what the weather gives */
	pools: number;
	rains: number;
	/** how much of what falls there is snow at any height, 0 to 1 */
	snows?: number;
	/** what drifts in it close to the ground, 0 to 1, by a quiet day */
	drifts?: Partial<Drifts>;
	/** how a picture leans that is taken in it ( render/heavens/Tone.ts ); and by how many stops more the lens closes where all the ground is white, once the lamp stands high over it */
	lean: Lean;
	glares?: number;
}

const CLEAN: Vec = [ 0.86, 0.93, 1 ];
/** That of every place that has none of its own. */
const PLAIN: Air = { dust: { colour: CLEAN, thick: 0, tall: 700 }, uneven: 0, pools: 1, rains: 1, lean: NO_LEAN };
/** Each by the name that a world has for it ( land/format.ts `airs` ). */
export const AIRS: Readonly<Record<string, Air>> = {
	// cold and thin over a sea of clouds that hardly ever goes
	high: { dust: { colour: CLEAN, thick: 0.012, tall: 1600 }, uneven: 0.5, pools: 1.3, rains: 1, lean: { ...NO_LEAN, darks: [ 0.98, 1, 1.03 ], lights: [ 0.99, 1.005, 1.02 ], chroma: 0.95, blues: 1.1 } },
	// all is brown and red: the sun a disc behind smoke, the ground lit from its own cracks
	burnt: {
		dust: { colour: [ 0.56, 0.26, 0.11 ], thick: 0.16, tall: 900 }, pall: { thick: 1.4, high: 3000, deep: 800 }, uneven: 0.8, glow: { light: [ 0.5, 0.165, 0.05 ], tall: 950 },
		pools: 0, rains: 0, drifts: { ash: 0.55, embers: 0.5 }, lean: { ...NO_LEAN, darks: [ 1.06, 0.98, 0.9 ], lights: [ 1.06, 0.98, 0.87 ], wb: [ 1.03, 1, 0.9 ], chroma: 1.04, blues: 0.4, print: 1.06, fill: 1.9, ev: - 0.2, open: 0.75 },
	},
	// fine ice in the air over land that never thaws: a pale sun, and white all round when the wind takes the snow up again
	ice: {
		dust: { colour: [ 0.95, 0.98, 1 ], thick: 0.05, tall: 380 }, uneven: 0.7,
		pools: 0.4, rains: 1, snows: 1, drifts: { snow: 0.12 }, lean: { ...NO_LEAN, darks: [ 0.95, 1, 1.06 ], lights: [ 0.98, 1.005, 1.03 ], wb: [ 0.99, 1, 1.02 ], chroma: 0.85, blues: 0.75, ev: - 0.4 }, glares: 0.55,
	},
	// dust as far as one sees, red gold against the sun
	sands: {
		dust: { colour: [ 0.9, 0.57, 0.27 ], thick: 0.12, tall: 1300 }, stirs: 2.2, pall: { thick: 0.22, high: 2800, deep: 900 }, uneven: 0.75,
		pools: 0, rains: 0, drifts: { sand: 0.35 }, lean: { ...NO_LEAN, darks: [ 1.06, 0.975, 0.91 ], lights: [ 1.06, 0.975, 0.89 ], wb: [ 1.05, 0.99, 0.95 ], chroma: 1.04, blues: 0.45, print: 1.06, fill: 1.8, ev: - 0.45, open: 0.7 },
	},
};

/** What the light has become that comes down to the eye: of the lamp's, of the sky's, what of the lamp's comes from all over, and what the ground's glow adds ( airs.wgsl `PastAir` ). */
export interface Past { lamp: Vec; round: Vec; astray: Vec; glow: Vec; /** the share of the lamp's face that is seen */ free: number }
const NOTHING: Past = { lamp: [ 1, 1, 1 ], round: [ 1, 1, 1 ], astray: [ 0, 0, 0 ], glow: [ 0, 0, 0 ], free: 1 };
/** What the eye finds where it stands. */
export interface Here { past: Past; /** stops that all of it keeps from what lies there */ dusty: number; /** how far the lens closes toward the bright side of the sky ( Sky.ts `adapt` ) */ squints: number; rains: number; snows: number; drifts: Drifts; lean: Lean }

/** over how many metres above the ground there is a third left of what drifts */
const DRIFTS: Drifts = { snow: 1e6, sand: 90, ash: 1500, embers: 350 };
/** the numbers of a place on the maps ( airs.wgsl `PlaceAir` ), and the cells before the eye */
const EACH = 16, CELLS = [ 160, 90, 56 ] as const;
/** the ground that it lies on is the lowest so many texels round, smoothed over as many */
const ROUND = 3;
/** airs.wgsl has it too: how much of the light from all round comes in under a pall */
const SIDEWAYS = 0.3;
/** Haze that lies over so many miles shines toward the sun, and all on that side would be white: for each stop that it is brighter there the lens closes by so many. */
const SQUINTS = 0.65;
/** by how many stops a picture is darker for all the dust that a wind raises beyond a quiet day's */
const STORMS = 0.28;
/** What falls is a place's own before its air is: from such a share of that on, all of it. ( Who stands at the edge of the burning land and looks at it does not see it through rain. ) */
const EARLY = 0.3;
/** The grounds' glow is told for a night's lens, which multiplies light by so much. The day here is not as many times brighter than the night as in truth: a glow that stayed as it is would be
 * lost by day, and at dusk most of all, where the lens is shut for the sky. So it goes along with the lens, by this power. */
const NIGHT = 26, GLOWS = 0.8;

export class Airs {

	private readonly numbers: GpuBuffer;
	private readonly maps: GpuTexture;
	private readonly smooth: GpuSampler;
	private readonly cells: GpuTexture;
	/** the maps once more, for the eye: EACH numbers a place; and how high the ground is that such air lies on */
	private readonly own: Float32Array;
	private readonly ground: Float32Array;
	private readonly mine: { air: Air; much: Uint8Array }[];
	/** whether there is any */
	readonly some: boolean;

	/** `names`, `lie`: whose air lies where ( airs.bin ); `heights`: how high the land lies, MAP by MAP ( and `height`, the same as numbers ), `side` metres wide; `sea`: its level. */
	constructor( private readonly kit: Kit, names: readonly string[], lie: Uint8Array, private readonly heights: GpuTexture, private readonly height: Float32Array, private readonly side: number, sea: number ) {

		const all = AIRED * AIRED;
		this.mine = names.map( ( name, k ) => {

			if ( ! AIRS[ name ] ) throw new Error( `world: there is no air ${ name }` );
			return { air: AIRS[ name ], much: lie.subarray( k * all, ( k + 1 ) * all ) };

		} );
		this.some = this.mine.length > 0;
		const size = this.some ? AIRED : 1;
		this.numbers = kit.buffer( 'airs', 48, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.smooth = kit.sampler( 'airs', true );
		this.maps = kit.texture( 'airs, where', 'rgba16float', [ size, size, EACH / 4 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );
		this.cells = kit.texture( 'airs, seen', 'rgba16float', this.some ? [ ...CELLS ] : [ 1, 1, 1 ], TEXTURE.SAMPLED | TEXTURE.STORAGE, '3d' );
		this.ground = this.some ? groundOf( height, sea ) : new Float32Array( 0 );
		this.own = new Float32Array( this.some ? all * EACH : EACH );
		if ( this.some ) this.tell();
		this.go( 0, 1, 1, NOTHING );

	}

	/** How much of each a place has, 1 in all, the plain one's last. */
	private shares( k: number, much = ( of: Uint8Array ): number => of[ k ] ): number[] {

		const each = this.mine.map( ( one ) => much( one.much ) / 255 ), sum = Math.max( each.reduce( ( a, b ) => a + b, 0 ), 1 ), shares = each.map( ( v ) => v / sum );
		return [ ...shares, 1 - shares.reduce( ( a, b ) => a + b, 0 ) ];

	}

	/** Works the maps out from what the airs are like, and hands them to the card. */
	private tell(): void {

		const { own: out, ground } = this, airs = [ ...this.mine.map( ( { air } ) => air ), PLAIN ];
		for ( let k = 0; k < AIRED * AIRED; k ++ ) {

			const shares = this.shares( k ), mean = ( of: ( air: Air ) => number, by = ( _: Air ): number => 1 ): number => { let sum = 0, all = 0; airs.forEach( ( air, i ) => { const w = shares[ i ] * by( air ); sum += w * of( air ); all += w; } ); return all > 0 ? sum / all : of( PLAIN ); };
			// ( each number counts by how much there is of what it tells of )
			const thick = ( air: Air ): number => air.dust.thick + ( air.pall?.thick ?? 0 ), low = ( air: Air ): number => air.dust.thick, hangs = ( air: Air ): number => air.pall?.thick ?? 0, shines = ( air: Air ): number => air.glow ? 1 : 0, y = ground[ k ];
			out.set( [
				...[ 0, 1, 2 ].map( ( c ) => mean( ( air ) => air.dust.colour[ c ], thick ) ), mean( low ) / 1000,
				y, mean( ( air ) => air.dust.tall, low ), mean( ( air ) => air.pools ), mean( ( air ) => air.uneven, thick ),
				...[ 0, 1, 2 ].map( ( c ) => mean( ( air ) => air.glow?.light[ c ] ?? 0 ) ), mean( ( air ) => air.glow?.tall ?? 500, shines ) || 500,
				y + mean( ( air ) => air.pall?.high ?? 3000, hangs ), mean( ( air ) => air.pall?.deep ?? 500, hangs ), mean( ( air ) => air.stirs ?? 1, low ), mean( hangs ) / 1000,
			], k * EACH );

		}
		for ( let layer = 0; layer < EACH / 4; layer ++ ) this.kit.device.queue.writeTexture( { texture: this.maps, origin: [ 0, 0, layer ] }, Uint16Array.from( { length: AIRED * AIRED * 4 }, ( _, k ) => halfOf( out[ Math.floor( k / 4 ) * EACH + layer * 4 + k % 4 ] ) ), { bytesPerRow: AIRED * 8 }, [ AIRED, AIRED, 1 ] );

	}

	/** Goes on to the next picture: the second it is, how much dust the wind has raised, and what the light has become where the eye is. */
	private go( time: number, raised: number, glows: number, { lamp, free }: Past ): void {

		this.kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.of( this.side, this.some ? 1 : 0, time, raised, ...lamp, free, glows, 0, 0, 0 ) );

	}

	/** Between which texels of a map, `wide` of them a side, a place lies: what they tell of it, from the first one's number on. */
	private between( x: number, z: number, wide = AIRED ): { k: number; mid( of: ArrayLike<number>, step?: number, first?: number ): number } {

		const at = [ x, z ].map( ( v ) => Math.min( Math.max( ( v / this.side + 0.5 ) * wide - 0.5, 0 ), wide - 1.001 ) ), [ i, j ] = at.map( Math.floor ), [ u, v ] = [ at[ 0 ] - i, at[ 1 ] - j ], k = j * wide + i;
		return { k, mid( of, step = 1, first = 0 ) { const n = ( o: number ): number => of[ ( k + o ) * step + first ]; return ( n( 0 ) * ( 1 - u ) + n( 1 ) * u ) * ( 1 - v ) + ( n( wide ) * ( 1 - u ) + n( wide + 1 ) * u ) * v; } };

	}

	/** How much of what falls from the clouds comes down as rain at a place, 0 to 1: so a shower that is seen from afar ends where dry land begins. */
	readonly wets = ( x: number, z: number ): number => this.wetsBy( this.between( x, z ).mid );

	private wetsBy( mid: ( of: ArrayLike<number> ) => number ): number { return this.mine.reduce( ( left, { air, much } ) => left * ( 1 - early( mid( much ) ) * ( 1 - air.rains ) ), 1 ); }

	/** What the eye finds at a place and a second, when the lamp stands `high` ( the sine of that ), the wind has raised so much, and the lens multiplies light by `gain`. */
	here( [ x, y, z ]: Vec, time: number, high: number, raised: number, gain: number ): Here {

		if ( ! this.some ) return { past: NOTHING, dusty: 0, squints: 0, rains: 1, snows: 0, drifts: STILL, lean: NO_LEAN };
		const { k, mid } = this.between( x, z ), n = Array.from( { length: EACH }, ( _, q ) => mid( this.own, EACH, q ) ), over = Math.max( y - n[ 4 ], 0 ), three = ( of: ( c: number ) => number ): Vec => [ of( 0 ), of( 1 ), of( 2 ) ];
		const low = ( 1 + ( raised - 1 ) * n[ 14 ] ) * n[ 3 ] * n[ 5 ] * Math.exp( - over / n[ 5 ] ), hung = n[ 15 ] * Math.min( Math.max( n[ 12 ] + n[ 13 ] - y, 0 ), 2 * n[ 13 ] ), deep = low + hung, straight = Math.exp( - 0.35 * deep / Math.max( high, 0.15 ) );
		const round = three( ( c ) => { const loses = ( 1 - 0.6 * n[ 7 ] ) * Math.sqrt( 3 * ( 1 - n[ c ] ) * ( 1 - 0.7 * n[ c ] ) ), sides = SIDEWAYS * Math.sqrt( n[ c ] ); return Math.exp( - low * loses ) * ( Math.exp( - hung * loses ) * ( 1 - sides ) + sides ); } );
		const glows = Math.max( NIGHT / gain, 1 ) ** GLOWS, free = Math.exp( - deep / Math.max( high, 0.05 ) ), shares = this.shares( k, ( of ) => mid( of ) ), airs = [ ...this.mine.map( ( { air } ) => air ), PLAIN ];
		const past: Past = { lamp: three( ( c ) => round[ c ] * straight ), round, astray: three( ( c ) => round[ c ] * ( 1 - straight ) * Math.max( high, 0 ) ), glow: three( ( c ) => glows * n[ 8 + c ] * Math.exp( - over / n[ 11 ] ) ), free };
		// ( what drifts does so over the ground itself, which may lie some hundred metres higher than the dust's )
		const stands = Math.max( y - this.between( x, z, MAP ).mid( this.height ), 0 );
		const drifts = ( name: keyof Drifts ): number => airs.reduce( ( sum, air, q ) => sum + shares[ q ] * ( air.drifts?.[ name ] ?? 0 ), 0 ) * Math.exp( - stands / DRIFTS[ name ] );
		this.go( time, raised, glows, past );
		// ( what is lost of the light on level ground, about: a third of it comes from all round )
		const lit = 0.2126 * round[ 0 ] + 0.7152 * round[ 1 ] + 0.0722 * round[ 2 ];
		return {
			past, squints: SQUINTS, dusty: - Math.log2( Math.max( lit * ( 1 - 0.5 * ( 1 - straight ) ), 1e-3 ) ),
			rains: this.wetsBy( mid ), snows: Math.max( ...this.mine.map( ( { air, much } ) => early( mid( much ) ) * ( air.snows ?? 0 ) ) ),
			// ( where no rain falls a storm brings more of what the place has )
			drifts: { snow: drifts( 'snow' ), sand: Math.min( drifts( 'sand' ) * raised, 1 ), ash: Math.min( drifts( 'ash' ) * Math.sqrt( raised ), 1 ), embers: Math.min( drifts( 'embers' ) * Math.sqrt( raised ), 1 ) },
			// ( a lens is not opened for a storm of sand )
			lean: leaning( airs.map( ( { lean, drifts, glares = 0 }, q ) => [ { ...lean, ev: lean.ev - STORMS * ( raised - 1 ) * ( drifts?.sand ?? 0 ) - glares * Math.min( Math.max( high, 0 ) / 0.6, 1 ) }, shares[ q ] ] ) ),
		};

	}

	/** What a shader that asks for it is given. */
	get lies(): Bindings { return { placed_air: this.numbers, airs_lie: this.maps, airs_by: this.smooth, airs_seen: this.cells }; }

	/** Works out what of it stands before the eye. `asks`: what such a shader begins with; `falls`: the light on the air ( fog.wgsl `fill` ); `grain`: what makes it uneven ( Pools.ts ). */
	look( run: Runs, asks: readonly string[], falls: GpuTexture, grain: Bindings ): void {

		if ( this.some ) run( 'airs, look', [ ...asks, seen ], { ...grain, land: this.heights, fog: falls, airs_out: this.cells }, CELLS[ 0 ] / 8, Math.ceil( CELLS[ 1 ] / 8 ) );

	}

}

/** How much of what falls at a place is that of an air of which so much lies there, 0 to 255. */
function early( much: number ): number {

	const t = Math.min( much / 255 / EARLY, 1 );
	return t * t * ( 3 - 2 * t );

}

/** How high the ground is that such air lies on, AIRED by AIRED: the lowest near a place, smoothed. */
function groundOf( height: Float32Array, sea: number ): Float32Array {

	const wide = MAP / AIRED, over = ( of: Float32Array, how: ( values: number[] ) => number ): Float32Array => {

		const along = ( from: Float32Array, step: number ): Float32Array => Float32Array.from( from, ( _, k ) => { const q = step === 1 ? k % AIRED : Math.floor( k / AIRED ); return how( Array.from( { length: 2 * ROUND + 1 }, ( _, o ) => from[ k + step * ( Math.min( Math.max( q + o - ROUND, 0 ), AIRED - 1 ) - q ) ] ) ); } );
		return along( along( of, 1 ), AIRED );

	};
	const least = Float32Array.from( { length: AIRED * AIRED }, ( _, k ) => {

		let low = Infinity;
		for ( let j = 0; j < wide; j += 2 ) for ( let i = 0; i < wide; i += 2 ) low = Math.min( low, height[ ( Math.floor( k / AIRED ) * wide + j ) * MAP + k % AIRED * wide + i ] );
		return Math.max( low, sea );

	} );
	const mean = ( v: number[] ): number => v.reduce( ( a, b ) => a + b, 0 ) / v.length;
	return over( over( over( least, ( v ) => Math.min( ...v ) ), mean ), mean );

}
