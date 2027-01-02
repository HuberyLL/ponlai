// The sky over the world: the one that runs ( render/heavens/LiveSky.ts ), turned to the world's own axes, and what each picture takes of it.
//
// The sky's axes are x east, y north, z up from the sea; the world's are x east, y up, z south. A sky goes on from second to
// second and cannot leap: for another hour or another weather it is made anew, which takes about two seconds, and
// `ready` tells when that is done. A picture may have another size than the last one: the sky goes on.
import { Book, ClearSky, HASTE, PLAIN_AIR, RIMS, shadersOf, viewOf, type BookFile, type LandHeights } from '../../render/clouds/index.ts';
import { BUFFER, TEXTURE, type Bindings, type ComputePass, type GpuBuffer, type GpuTexture, type Kit } from '../../render/detail/index.ts';
import { Beyond, boltIn, dayAt, Grading, HALO, LiveSky, moonShines, NO_LEAN, nameAt, pooledBy, RAINBOW, raisedBy, SHADERS, rainsAt, strokeAt, sunAt, type Clime, type Lean, type OwnSky, type Pooled, type Rains, type Screen, type SkyName, type Told } from '../../render/heavens/index.ts';
import { Follows, type Vec, type View } from '../maths.ts';
import aloft from './aloft.wgsl?raw';

/** the seed that the sky's own things go by */
export const SKY_SEED = 5;
/** The hour a sky begins with, its weather, and how many hours go by in one of its seconds; `then`: which weathers come after it, each from which of its seconds on. */
export interface Weather { hour: number; weather: SkyName; hours: number; then?: readonly ( readonly [ number, SkyName ] )[] }
type SkyView = ReturnType<typeof viewOf>;

/** m: farther off the sky's picture tells itself what stands before the water ( water.wgsl ) */
const NEAR_SEA = 5000;
/** m: nothing of the land that hides the sky lies farther off */
const FARTHEST = 60000;
/** Over high land the low clouds hang higher: by such a share of what it rises over LOW_LAND, m, but no more than so far. So its great peaks stand in them, and the hills are free. */
const LIFTS = 0.32, LOW_LAND = 1500, LIFTED = 1700;
/** what every shader that asks the sky begins with, and the constants it is given */
export const ALOFT = `const NEAR_SEA = ${ NEAR_SEA }.0;\n` + shadersOf( { ...SHADERS, 'aloft.wgsl': aloft } )( 'aloft.wgsl' );
/** the clouds' own seconds in one of ours, and the wind that carries them, m/s */
const PACE = 10, WIND = [ 5, - 2 ] as const;
/** the level pictures of the sky alone that the exposure goes by, one after the other all round: the same however much sky the camera sees and whichever way it looks, or all that is seen would get brighter and darker as one turns */
const LEVEL = { up: 11, wide: 66, size: [ 96, 40 ], sides: 6 } as const;
/** one picture of so many has one of them drawn and measured */
const ASKS = 4;
/** what stands before the great moon is held back: to this share, from so many degrees off its middle to so many */
const HELD = [ 0.3, 13, 55 ] as const;
/** 1/m for a gram of cloud in a cubic metre ( LiveSky.ts ) */
const THICK = 0.1;
/** how much of the light a pale ground throws back */
const PALE = 0.3;
/** for how many pictures after the eye has leapt the clouds make haste */
const HASTY = 50;
/** for how many pictures a new sky with thunder stands in a stroke of lightning, before anybody sees it: the first one would hold the picture up for seconds while its shaders are made */
const STRUCK = 60;
/** and for how many more one that thunders only later, back at its first second */
const CALMS = 40;
/** by how many stops the lens opens further under a closed sky */
const DARKER = 0.3;
/** where things keep light off, the lens makes up for this share of the stops that are lost: as it does under a darker sky ( Tone.ts `follow` ), so a wood stays darker than open land. And darker than this share of the light outside nothing is reckoned */
const FOLLOW = 0.75, DARKEST = 1 / 256;
/** and where the sky is hidden too, for this share of the stops by which the land outside lies darker on the picture than in full sun: outside a low sun, a closed sky or the moon leaves it dark below a sky that sets the lens, in a wood there is nothing but it to be seen */
const UNSEEN = 0.7;
/** what throws back less than this share of the light that falls on it is dark land, as a wood is from above: under an open sky the lens opens there for such a share of the stops that it lies under that, and for no more than so many of them */
const DARK = 0.05, OPENS = 0.35, MOST = 2.5;
/** how fast it goes along with the light round the eye, a second: whoever runs into a wood is not to run on in the dark */
const ENTERS = 3.5;
/** for so many pictures after the eye has leapt the light round it still comes in, and the lens goes along with it at once */
const COMING = 40;
/** how fast the sea of clouds goes along with the weather over the eye, a second: who flies out from under a storm is soon past it, and no sea of clouds sinks by a hundred metres at once */
const SINKS = 0.9;
/** for each stop of the light that the mist over the eye keeps, how much the lens opens */
const UNDER = 0.7;
/** and for each that the air of the place keeps ( Airs.ts ) */
const DUSTY = 0.35;
/** For each stop that the side of the sky that the eye looks to is brighter than all round the lens closes by so many: haze over many miles shines toward the sun, and all on that side would be white. */
const SQUINTS = 0.65;
/** between what heights of the sun, degrees, it begins to: against a low sun the land is dark as it is */
const HIGH_SUN = [ 6, 16 ] as const;
/** under what height of the sun, degrees, it grows night: for each stop that the side toward the great moon would be brighter than white then, the lens closes by so many. Where it would not, it stays: the land is dark enough */
const NIGHT = - 6, GLARES = 1.25;
/** and how much less the lens opens by night where things keep light off: under a wood or before the dark side of a mountain it would be day */
const DIMS = 0.4;
/** So many times as bright as the sky over it, at most, is the ground that the lens closes for, where places have a weather of their own. How open the sky is tells of all the land as far as one sees: who flew
 * into a storm had the lens close by three stops for sunny ground that was nowhere near, and came out of it before a black mountain. In the sun it is half as bright again as the sky. */
const SUNNIEST = 2;
const within = ( v: number ): number => Math.min( Math.max( v, 0 ), 1 );
/** half the sun's width, as a slope; and degrees in one */
const SUN_WIDE = 0.00465, DEGREES = 180 / Math.PI;

/** The clouds are drawn so many times as wide and as high as what stands before them, but in no fewer lines than so many, or as many as the picture has: with fewer the small ones blur. And their looks take steps so many times as long as for the finest picture ( Sight.ts ). */
const CLOUDS = 0.5, LINES = 600, STEPS = 2;
const cloudsIn = ( size: readonly [ number, number ] ): [ number, number ] => { const by = Math.min( 1, Math.max( CLOUDS, LINES / size[ 1 ] ) ); return [ Math.round( size[ 0 ] * by ), Math.round( size[ 1 ] * by ) ]; };

const up = ( [ x, y, z ]: Vec, by = 1 ): Vec => [ x * by, - z * by, y * by ], down = ( [ x, y, z ]: readonly number[] ): Vec => [ x, z, - y ];

/** How far the lamp reaches the ground where the sky is so open: 0 under a closed one, 1 under a broken one. */
const sunnyAt = ( open: number ): number => Math.min( 1, Math.max( 0, open * 2.5 - 0.25 ) );

export class Sky {

	private readonly clear: ClearSky;
	private readonly beyond: Beyond;
	private readonly grading: Grading;
	private readonly numbers: GpuBuffer;
	private readonly halo: GpuBuffer;
	private readonly turned: GpuBuffer;
	private readonly free: GpuBuffer;
	/** the first of `falls` ( LiveSky.ts ) as it was when no lightning burned */
	private readonly calm: GpuBuffer;
	private readonly alone: GpuTexture;
	private readonly onLevel: GpuBuffer;
	private readonly dark: GpuTexture;
	private live: LiveSky | null = null;
	private told: Told | null = null;
	private size: readonly [ number, number ] = [ 0, 0 ];
	private making = false;
	private lost: Error | null = null;
	/** m by which the low clouds hang higher than over the sea */
	lift = 0;
	private land?: LandHeights;
	/** the sky's own second, which stands still until it is shown */
	private s = 0;
	/** how many pictures it stands yet at its first second, after a stroke that was not of its weather */
	private calms = 0;
	/** how many pictures it stands yet in the stroke that it began with */
	private struck = 0;
	/** s by which that stroke is later than the second at which it stands meanwhile */
	private leads = 0;
	private hasty = 0;
	private view: SkyView | null = null;
	private climes: readonly Clime[] | undefined;
	/** how open the sky is, and in stops how bright it is, how brightly ground lies in this light and how much of that the mist over the eye keeps, as the last answers from the card told; null: nothing is known yet */
	private heard: { open: number; bright: number; ground: number; under: number; /** what the lamp and what the sky send on level ground in the open */ falls: readonly [ number, number ] } | null = null;
	/** The same as the eye has got used to it, by how many stops it opens further where little of the light comes down to it, how far the sky is hidden there, 0 to 1, and by how many stops it opens because the land throws little back; how many stops the air of the place
	 * keeps, and by how many it closes for a bright side of the sky */
	private readonly used = { open: new Follows( 1.2 ), bright: new Follows( 1.2 ), ground: new Follows( 1.2 ), under: new Follows( 1.2 ), dusty: new Follows( 1.2 ), squint: new Follows( 1.2 ), wider: new Follows( ENTERS ), hidden: new Follows( ENTERS ), dark: new Follows( ENTERS ), much: new Follows( SINKS ), bands: new Follows( SINKS ), thick: new Follows( SINKS ) };
	/** what the land under the eye has of its own in the sky */
	private own: OwnSky | undefined;
	/** how a picture leans at the place where the eye is */
	private lean: Lean = NO_LEAN;
	/** how bright it is to each side, and which is asked next */
	private readonly brights: number[] = [];
	private side = 0;
	private asking = false;
	/** whether this picture has the level one drawn for it; and how many have gone by since the last that had */
	private levelled = false;
	private pauses = 0;
	private anew = true;
	private coming = COMING;
	/** what was made for one picture, and goes with the next */
	private lent: GpuTexture[] = [];

	private constructor( private readonly kit: Kit, private readonly file: BookFile, private readonly book: Book ) {

		this.clear = new ClearSky( kit );
		this.beyond = new Beyond( kit, this.clear );
		this.grading = new Grading( kit );
		this.numbers = kit.buffer( 'heavens', 6 * 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
		this.halo = kit.filled( 'heavens, ring', HALO );
		this.turned = kit.filled( 'heavens, rainbow', RAINBOW );
		this.free = kit.buffer( 'heavens, how free sun and moon stand', 32 );
		this.calm = kit.buffer( 'heavens, between strokes', 16 );
		this.onLevel = kit.buffer( 'heavens, on level ground', 8 );
		this.alone = kit.texture( 'heavens, sky alone', 'rgba16float', LEVEL.size, TEXTURE.SAMPLED | TEXTURE.STORAGE );
		this.dark = kit.texture( 'heavens, nothing', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST );

	}

	/** `file`, `book`: the grown clouds, and who reads them; `stars`: public/sky/stars.bin. */
	static async over( kit: Kit, file: BookFile, read: ConstructorParameters<typeof Book>[ 2 ], stars: ArrayBuffer ): Promise<Sky> {

		const sky = new Sky( kit, file, new Book( kit, file, read ) );
		await sky.beyond.grow( stars );
		return sky;

	}

	/** The land under it: how high that reaches over its sea, metres, and where. */
	over( high: number, land: LandHeights ): void {

		this.lift = Math.min( LIFTED, Math.max( 0, ( high - LOW_LAND ) * LIFTS ) );
		this.land = land;

	}

	/** The places under it that have a weather of their own, metres east and south; before it is asked for the first time. */
	apart( climes: readonly Clime[] ): void { this.climes = climes.map( ( one ) => ( { ...one, at: [ one.at[ 0 ], - one.at[ 1 ] ] } ) ); }

	/** Whether a sky of that hour and weather is there to be drawn, over a land that has so much of its `own` in it. What is not there is brought on, a little with each asking. */
	ready( { hour, weather, hours, then = [] }: Weather, view: View, sea: number, size: readonly [ number, number ], own?: OwnSky ): boolean {

		if ( this.lost ) throw this.lost;
		if ( this.making ) return false;
		this.own = own;
		const { told, live } = this;
		const at = up( view.eye );
		if ( ! live || live.isLeap( at ) || told?.hour !== hour || told.hours !== hours || told.weathers[ 0 ][ 1 ] !== weather || String( told.weathers.slice( 1 ) ) !== String( then ) ) {

			void this.begin( { seed: SKY_SEED, own: 43200, pace: PACE, hour, hours, weathers: [ [ 0, weather ], ...then ], takes: 60, wind: WIND, comes: 15, lift: this.lift, climes: this.climes, land: this.land }, size, at );
			return false;

		}
		if ( this.size[ 0 ] !== size[ 0 ] || this.size[ 1 ] !== size[ 1 ] ) live.resize( cloudsIn( this.size = size ) );
		if ( live.shown && this.heard && this.calms <= 0 ) return true;
		if ( ! live.ready( this.s ) ) return false;
		this.look( view, sea );
		live.frame( { s: this.s, seconds: 1 / 60, view: this.view!, strikes: this.struck > 0 ? this.leads : undefined, own } );
		if ( this.struck === 0 ) this.calms --;
		// ( one second later nothing of it is left )
		if ( this.struck > 0 ) {

			if ( -- this.struck === 0 ) this.beyondIt( view, [ 0, 0 ], size );

		} else if ( live.now.stroke && live.ready( this.s + 1 / 30 ) ) this.s += 1 / 30;
		if ( live.shown ) { this.tell(); this.kit.computing( 'heavens, level', ( pass ) => this.level( pass ) ); this.measure(); }
		return false;

	}

	private async begin( told: Told, size: readonly [ number, number ], [ x, y ]: Vec ): Promise<void> {

		this.making = true;
		// ( one sky takes over a gigabyte: the old one goes first )
		this.live?.destroy();
		this.live = null;
		try {

			await this.beyond.moon.lamp( { ...dayAt( told.hour ).heaven.moon, way: [ 0, 1, 0 ] }, PLAIN_AIR );
			this.live = new LiveSky( { kit: this.kit, told, file: this.file, book: this.book, beyond: this.beyond, size: cloudsIn( size ), eye: [ x, y ], sight: { fine: STEPS } } );
			this.told = told;
			this.size = size;
			this.s = 0;
			if ( [ ...told.weathers.map( ( [ , name ] ) => name ), ...told.climes?.map( ( one ) => one.weather ) ?? [] ].includes( 'storm' ) ) {

				let first = 0;
				while ( ! strokeAt( told.seed, told.hour * 60 + first, 1 ) ) first += 0.05;
				this.struck = STRUCK;
				this.calms = told.weathers[ 0 ][ 1 ] === 'storm' ? 0 : CALMS;
				// ( a sky's time never goes back: where the stroke is not of its weather it waits at its first second for it )
				[ this.s, this.leads ] = this.calms ? [ 0, first ] : [ first, 0 ];

			} else this.struck = this.calms = 0;
			this.jump();
			this.heard = null;

		} catch ( error ) { this.lost = error as Error; }
		this.making = false;

	}

	/** The next sky that is asked for begins at its first second, were it the same one. */
	again(): void {

		this.told = null;

	}

	/** The eye has leapt: what the clouds knew round the old place is worth little. */
	jump(): void {

		this.hasty = HASTY;
		this.live?.air.anew();
		this.anew = true;
		this.coming = COMING;
		this.brights.length = 0;
		this.side = 0;
		for ( const one of Object.values( this.used ) ) one.jump();

	}

	private look( { eye, toward, right, up: over, wide, half }: View, sea: number ): void {

		this.view = { eye: up( [ eye[ 0 ], eye[ 1 ] - sea, eye[ 2 ] ] ), ahead: up( toward ), right: up( right, wide ), up: up( over, half ), size: this.size as [ number, number ] };

	}

	/** Whether the clouds of so many seconds later are here: without them it would stand still ( `go` ). It asks for them. */
	comes( seconds: number ): boolean { return this.live!.ready( this.s + seconds ); }

	/** Goes on by so many seconds to the next picture. `still`: as the camera stands without the picture's own shift. Before the clouds are asked for as the camera sees them comes `looks`. `wets`: how much of a shower comes down as rain on the land at a place, by its x and z; `own`: as for `ready`. */
	go( seconds: number, still: View, sea: number, wets?: ( x: number, z: number ) => number, own?: OwnSky ): void {

		this.own = own;
		const live = this.live!, next = this.s + seconds;
		this.lent.splice( 0 ).forEach( ( one ) => one.destroy() );
		this.look( still, sea );
		// ( where the next clouds have not come yet it waits for them )
		if ( live.ready( next ) ) this.s = next;
		for ( const [ name, now ] of Object.entries( pooledBy( this.told!, this.s, this.view!.eye ) ) ) this.used[ name as keyof Pooled ].after( now, Math.max( seconds, 1 / 60 ) );
		live.frame( { s: this.s, seconds, view: this.view!, pace: this.hasty > 0 ? HASTE : undefined, waits: true, wets: wets && ( ( [ x, y ] ) => wets( x, - y ) ), own } );
		this.hasty --;
		this.tell();
		if ( ! this.flashes ) this.kit.submit( 'heavens, between strokes', ( encoder ) => encoder.copyBufferToBuffer( live.falls, 0, this.calm, 0, 16 ) );

	}

	/** The clouds as the camera sees them, past what stands before them: `depth`, 1 at `near` metres. */
	looks( depth: GpuTexture, near: number ): void {

		// ( the ring round the moon asks the clouds a degree round a place: heaven.wgsl )
		const { rings } = this.live!.now.day, reach = rings[ 0 ] > 0 ? 1 + Math.ceil( Math.tan( Math.PI / 180 ) / ( 2 * Math.hypot( ...this.view!.up ) ) * cloudsIn( this.size )[ 1 ] / 8 ) : 1;
		this.live!.looks( { depth, near, reach, far: FARTHEST } );

	}

	private tell(): void {

		const { up: over } = this.view!, { day: { rings, held }, heaven: { moon }, stroke } = this.live!.now, level = this.levelView;
		this.kit.device.queue.writeBuffer( this.numbers, 0, Float32Array.from( [ ...level.right, this.own?.face ?? 1, ...level.up, Math.hypot( ...over ), ...level.ahead, 0, ...moon!.way, moon!.wide / 2, ...HELD, held, ...rings, stroke?.burns ?? 0 ] ) );

	}

	private get levelView(): SkyView {

		return viewOf( this.view!.eye, 360 / LEVEL.sides * this.side, LEVEL.up, LEVEL.wide, [ ...LEVEL.size ] );

	}

	/** Which way the lamp stands that lights the world, the sun or the great moon, and half its width as a slope. */
	get lamp(): { way: Vec; half: number } {

		const { lamp: { way, half } } = this.live!.now;
		return { way: down( way ), half: half > 0 ? Math.tan( half ) : SUN_WIDE };

	}

	/** How much of its full light the great moon gives: nothing as long as the sun lights the world. */
	get moonlit(): number { return moonShines( sunAt( this.hour ).up ); }

	/** Whether a stroke of lightning burns. */
	get flashes(): boolean { return !! this.live!.now.stroke; }

	/** How hard it rains over the eye, how wet that has left all that lies open, and how much drips from the leaves. */
	get rains(): Rains { return rainsAt( this.told!, this.s, this.view!.eye ); }

	/** How much mist lies in the hollows of the land. */
	get pooled(): Pooled { const { much, bands, thick } = this.used; return { much: much.value ?? 0, bands: bands.value ?? 0, thick: thick.value ?? 1 }; }

	/** How much dust the wind has raised where the land is dry, 1 as on a quiet day. */
	get raised(): number { return raisedBy( this.told!, this.s, this.view!.eye ); }

	/** The weather that it is over the eye, or is on its way to. */
	get weather(): SkyName { return nameAt( this.told!, this.s, this.view!.eye ); }

	/** The stroke of lightning that burns, for what is heard of it: which of all it is, and places along it, metres over the sea; null: none does. */
	get lightning(): { id: number; along: readonly Vec[] } | null {

		const stroke = this.live!.now.stroke?.of;
		return stroke ? { id: stroke.id, along: stroke.bolt.map( down ) } : null;

	}

	/** The hour it is. */
	get hour(): number {

		return this.told ? ( this.told.hour + this.s * this.told.hours ) % 24 : 0;

	}

	/** What a shader that asks the sky ( aloft.wgsl ) is given. */
	get lies(): Bindings {

		const { live, numbers, free } = this, { light, far, kept } = live!.picture.seen;
		return { ...live!.clouds.lamp, fallen: live!.falls, calm: this.calm, dome: live!.dome, heavens: numbers, free, front: light, front_far: far, front_kept: kept };

	}

	/** The clouds as the eye saw them in the last picture ( land/unseen.wgsl ). */
	get had(): Bindings { const { light, far } = this.live!.picture.had; return { had_front: light, had_far: far }; }

	/** What stands beyond the clouds, and what the rest of the picture of the sky needs. `seen`: as the picture looks, with its shift, and as large as it is drawn; `fronts`: how deep what stands before it lies there. */
	beyondIt( { toward, right, up: over, wide, half }: View, [ jx, jy ]: readonly [ number, number ], size: readonly [ number, number ], fronts?: GpuTexture ): Bindings {

		const { kit, beyond, dark, lent, halo, turned } = this, live = this.live!, { heaven, day: { unit }, stroke } = live.now, across = right.map( ( v ) => v * wide ) as Vec, high = over.map( ( v ) => v * half ) as Vec;
		const view: SkyView = { eye: this.view!.eye, ahead: up( toward.map( ( v, k ) => v - across[ k ] * 2 * jx - high[ k ] * 2 * jy ) as Vec ), right: up( across ), up: up( high ), size: [ ...size ] };
		lent.push( beyond.picture( heaven, view, unit, fronts ) );
		const { N, grams, wraps } = live.clouds.lamp, flash = live.picture.flash, struck = stroke && flash ? boltIn( kit, { N, grams, wraps }, stroke.of, view, THICK, unit ) : null;
		if ( struck ) lent.push( struck );
		return { heaven: lent[ 0 ], bolt: struck ?? dark, flash: flash && stroke ? flash : dark, halo, turned_back: turned };

	}

	/** The level picture of the sky alone. */
	level( pass: ComputePass ): void {

		// ( the eye gets used to another light in seconds: one picture of a few is asked )
		if ( this.asking || ! this.anew && ( this.pauses = ( this.pauses + 1 ) % ASKS ) > 0 ) return;
		this.levelled = true;
		const { kit, alone, beyond, lies, onLevel } = this, { light, kept } = this.live!.round.seen;
		kit.compute( 'heavens, level', ALOFT, 'level', RIMS ).run( pass, { ...lies, round_: light, round_kept: kept, mirror: beyond.mirror, alone }, LEVEL.size[ 0 ] / 8, LEVEL.size[ 1 ] / 8 );
		kit.compute( 'heavens, on level ground', ALOFT, 'on_level', RIMS ).run( pass, { ...lies, level_out: onLevel }, 1 );

	}

	/** Asks how bright and how open the sky is; it is told a few pictures later. */
	measure(): void {

		if ( ! this.levelled ) return;
		this.levelled = false;
		this.asking = true;
		const live = this.live!, { day: { sun, unit }, stroke } = live.now, { side } = this;
		Promise.all( [ this.grading.bright( { light: this.alone, unit, view: this.levelView, sun: this.sunWay, high: sun.up } ), live.open(), this.kit.read( this.onLevel ), this.kit.read( this.free ) ] ).then( ( [ bright, open, level, free ] ) => {

			this.asking = false;
			if ( this.live !== live ) return;
			// ( the eye does not follow a stroke of lightning. But where it has not looked yet it takes what there is: in a wide land one nearly always burns somewhere )
			if ( ! stroke || ! ( this.brights[ side ] >= 0 ) ) this.brights[ side ] = bright;
			// ( an answer from before the eye leapt may have come first: only what is known counts )
			const known = this.brights.filter( ( v ) => v >= 0 ), round_ = known.reduce( ( a, b ) => a + b, 0 ) / LEVEL.sides;
			if ( known.length < LEVEL.sides ) return;
			const [ lamp, round ] = new Float32Array( level ), falls = [ lamp * sunnyAt( open ), round ] as const, past = new Float32Array( free )[ 5 ];
			this.heard = { open: Math.max( open, 0 ), bright: Math.log2( Math.max( round_, 1e-9 ) ), ground: Math.log2( Math.max( PALE / Math.PI * ( falls[ 0 ] + falls[ 1 ] ) * unit, 1e-9 ) ), under: past > 0 ? - Math.log2( past ) * sunnyAt( open ) : 0, falls };
			// ( what was heard before the eye leapt is no light that it was used to )
			if ( this.anew ) for ( const one of [ this.used.open, this.used.bright, this.used.ground, this.used.under, this.used.squint ] ) one.jump();
			this.anew = false;

		} ).catch( ( error: Error ) => { this.lost = error; } );
		this.side = ( side + 1 ) % LEVEL.sides;

	}

	private get sunWay(): Vec {

		const { way, up: high } = this.live!.now.day.sun, a = way / DEGREES, e = high / DEGREES;
		return [ Math.cos( e ) * Math.cos( a ), Math.cos( e ) * Math.sin( a ), Math.sin( e ) ];

	}

	/** Whether all sides of the sky have been looked at since the eye leapt. Before that the lens does not close for the bright one. */
	get looked(): boolean { return ! this.anew; }

	/** In stops, how bright the sky is on the side that the eye looks to. */
	private get before(): number {

		const { brights } = this, [ x, y ] = this.view!.ahead, side = ( Math.atan2( y, x ) / ( 2 * Math.PI ) + 1 ) * LEVEL.sides, k = Math.floor( side ), f = side - k, at = ( n: number ): number => brights[ n % LEVEL.sides ] ?? 0;
		return Math.log2( Math.max( at( k ) * ( 1 - f ) + at( k + 1 ) * f, 1e-9 ) );

	}

	/**
	 * The eye gets used to the light, `seconds` after the last picture, where the air of the place keeps so many stops of it, and pictures lean so. `measured`: what of the light comes to places round the eye ( light/meter.wgsl ), and how much of what is seen under them is land near by; null: that is not known yet.
	 */
	adapt( measured: { met: Float32Array; land: number } | null, { dusty, lean }: { dusty: number; lean: Lean }, seconds: number ): void {

		const { heard, used } = this;
		this.lean = lean;
		if ( ! heard ) return;
		// ( in a picture of a moment that stands still, too )
		const on = Math.max( seconds, 1 / 60 );
		used.open.after( heard.open, on );
		used.bright.after( heard.bright, on );
		used.ground.after( heard.ground, on );
		used.under.after( heard.under, on );
		used.dusty.after( dusty, on );
		const before = this.before, open = this.grade.ev + this.overt + ( used.squint.value ?? 0 );
		used.squint.after( SQUINTS * Math.max( 0, before - heard.bright ) * within( ( this.live!.now.day.sun.up - HIGH_SUN[ 0 ] ) / ( HIGH_SUN[ 1 ] - HIGH_SUN[ 0 ] ) ) + GLARES * Math.max( 0, before + open ) * this.night, on );
		if ( ! measured ) return;
		const [ lamp, round ] = heard.falls, { met, land } = measured;
		let lost = 0, sky = 0, back = 0, known = 0;
		for ( let k = 0; k < met.length; k += 4 ) if ( met[ k + 2 ] >= 0 ) {

			// ( a mean of stops: a few spots of sun do not make a wood bright. And they have edges: what is lit by a tenth of the lamp is a tenth in the sun and the rest in the shade )
			const all = Math.max( lamp + round, 1e-9 ), stops = ( of: number ): number => - Math.log2( Math.min( 1, Math.max( DARKEST, of / all ) ) ), [ seen, other ] = [ met[ k ], met[ k + 1 ] ], lit = other + met[ k + 2 ];
			// ( a spring that shines in a cleft lights it as the sky would: the lens does not open as for the dark )
			lost += seen * stops( lamp + lit ) + ( 1 - seen ) * stops( lit );
			sky += Math.min( 1, lit / Math.max( round, 1e-9 ) );
			back += Math.log2( Math.max( met[ k + 3 ], 1e-9 ) / Math.max( lamp * seen + other, 1e-9 ) );
			known ++;

		}
		if ( known === 0 ) return;
		if ( this.coming > 0 ) {

			this.coming --;
			for ( const one of [ used.wider, used.hidden, used.dark ] ) one.jump();

		}
		// ( a slope or a few trees hide some of the sky from most places: that is still open land, and their shade is no reason to open the lens )
		const hidden = Math.min( 1, Math.max( 0, 1.5 - 2 * sky / known ) );
		used.wider.after( hidden * FOLLOW * lost / known, on );
		used.hidden.after( hidden, on );
		// ( water throws back little, but it shows the sky: it is no dark land )
		used.dark.after( ( 1 - hidden ) * land * OPENS * Math.min( MOST, Math.max( 0, Math.log2( DARK ) - back / known ) ), on );

	}

	/** How much of a night it is. */
	private get night(): number { return within( ( NIGHT - this.live!.now.day.sun.up ) / 6 ); }

	/** How closed the sky is, by day: there the land gets a softer print than the clouds alone would, and a wider lens. */
	private get closed(): number { return ( 1 - sunnyAt( this.open ) ) * Math.min( 1, Math.max( 0, ( this.live!.now.day.sun.up + 4 ) / 8 ) ); }

	private get open(): number { return this.used.open.value ?? this.heard?.open ?? 0; }

	private get bright(): number { return 2 ** ( this.used.bright.value ?? this.heard?.bright ?? 0 ); }

	private get ground(): number { return 2 ** ( this.used.ground.value ?? this.heard?.ground ?? 0 ); }

	/**
	 * Stops that the picture is given beside those that suit the sky alone. Ground in the sun is brighter than the sky over it, and would be
	 * all white: the lens closes for the light that falls on level ground, as by a meter held up there, so it does not go by where the eye looks.
	 */
	private get stops(): number {

		// ( under a closed sky all of the ground is darker than what lights it, and in a wood little comes through: the lens opens for them )
		const { wider, hidden, dark } = this.used, { overt } = this;
		return overt + ( dark.value ?? 0 ) + ( 1 - DIMS * this.night ) * ( ( wider.value ?? 0 ) + ( hidden.value ?? 0 ) * UNSEEN * Math.max( 0, - Math.log2( this.ground ) - this.grade.ev - overt ) );

	}

	/** As many of them as there are on open land, whatever stands round the eye. */
	private get overt(): number {

		// ( in the mist it opens too: the sky that the lens goes by is the one over it )
		const { squint, dusty, under } = this.used, sunny = Math.min( this.ground / this.bright, this.climes?.length ? SUNNIEST : Infinity );
		return this.closed * DARKER - ( squint.value ?? 0 ) + DUSTY * ( dusty.value ?? 0 ) + UNDER * ( under.value ?? 0 ) - sunnyAt( this.open ) * 0.5 * Math.log2( 1 + sunny ** 2 );

	}

	/** What suits the sky alone. */
	private get grade(): ReturnType<Grading[ 'gradeOf' ]> { return this.grading.gradeOf( { high: this.live!.now.day.sun.up, eased: this.closed, lean: this.lean }, this.open, this.bright ); }

	/** What a picture is multiplied by, about: for whoever weighs light against light before it is developed. */
	get gain(): number { return this.live!.now.day.unit * 2 ** ( this.grade.ev + this.stops ); }

	/** The same on open land: for what shines and is itself part of the light that the lens goes by. */
	get outside(): number { return this.live!.now.day.unit * 2 ** ( this.grade.ev + this.overt ); }

	/** Stops, how bright the sky is, how open, how bright the ground beside it, by how much what stands round the eye opens the lens, how far it hides the sky, and by how much dark land opens it: for whoever asks. */
	get exposed(): number[] {

		return [ Math.log2( this.gain ), this.bright, this.open, this.ground / this.bright, this.used.wider.value ?? 0, this.used.hidden.value ?? 0, this.used.dark.value ?? 0 ].map( ( v ) => + v.toFixed( 3 ) );

	}

	/** Puts the finished picture of the light in one on a screen as large as it is. */
	show( light: GpuTexture, screen: Screen ): void {

		const { day: { sun, unit } } = this.live!.now;
		this.grading.show( { light, unit: unit * 2 ** this.stops, view: { ...this.view!, size: [ light.width, light.height ] }, sun: this.sunWay, high: sun.up, eased: this.closed, lean: this.lean }, this.open, this.bright, screen );

	}

}
