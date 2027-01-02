// The page of the open world: `world.html?world=<name>` loads a cooked world and lets one walk and fly through it.
//
// A tool asks `window.__WORLD__` for pictures.
import { BUFFER, PIECE, TEXTURE, type Encoder, type GpuTexture } from '../../packages/render/detail/index.ts';
import { POURED, bytesOf, type Cooked, ENTRY, MAP, ONE, readLived, readTiles, type Tile, type LivedTold, type Whole, WORLD } from '../../packages/world/data.ts';
import { type Wanted, type Baked, type Built, Happens, surfacesOf, Things, OpenWorld, PLAIN_SIZE, plainWorld, type Sight, type Surfaced, Swell } from '../../packages/world/index.ts';
import { pools } from './Pools.ts';
import { Clock } from '../scenes/Clock.ts';
import { Loop } from '../stage/Loop.ts';
import { DEFAULTS, file, Stage, tick, told } from '../stage/Stage.ts';
import { Ruler } from './Ruler.ts';
import { Tries, flameFile } from './Tries.ts';
import { Unsqueezer } from './Unsqueezer.ts';
import { Walker } from './Walker.ts';
import type { Heard } from './Heard.ts';
import type { Wild } from './Wild.ts';

/** A view on the way of a film; what it leaves out stays as it was. */
type Stop = Partial<Record<'x' | 'z' | 'y' | 'over' | 'turn' | 'lift', number>>;
/** One picture asked for by a tool. Without `y` the eye stands `over` metres above the ground at x, z. */
export interface Job extends Partial<Sight> { /** a beast that the eye goes along with ( Wild.ts ), and from where it looks at it: to its left, up and ahead, over its size */ beside?: { beast: string; off: [ number, number, number ] }; name?: string; x: number; z: number; y?: number; over?: number; /** `over` is counted from the ground at this place, x and z, not from that under the eye: for whoever stands there */ on?: [ number, number ]; width: number; height: number; frames?: number; /** how often each is run ( `flows` ), and whether it is told too what the browser itself does for a picture */ runs?: number; host?: boolean; /** what is done over and over to tell how long it takes ( `again` ), and how often in a row */ again?: string; times?: number; /** the ways do the same work, and only its steps are others: it is taken from one picture */ alike?: boolean; /** further ways: only what of it is submitted under such names; `apart`: all of it, each submit by itself, as a picture sends it; `each`: a way for every name there is */ only?: string[]; /** how many pictures a second are drawn meanwhile: at 10 or fewer each does a whole round of what goes by the clock ( Rota.ts ) */ rate?: number; /** how large it is drawn, as a part of that */ scale?: number; /** metres a second straight on, for what moves */ speed?: number; /** how many seconds of the world go by from one picture to the next ( `keep` ), a sixtieth unless told */ quick?: number; /** what the eye goes over to, evenly, in `frames` pictures, for a film */ to?: Stop; /** and the views that it goes past on the way there */ via?: Stop[]; /** which of its pictures are kept: one in so many */ keep?: number; /** at how many places on the way it stops to be measured ( Ruler.ts ), after how many pictures there, how many of them are gathered, and whether wind, waves and clouds stand meanwhile */ stops?: number; warm?: number; gather?: number; stands?: boolean; /** the ways to gather the pictures that are filmed one after the other ( packages/world/picture/Gathers.ts ), and of how many pictures the truth is the mean; none before `from` is kept */ by?: ( 'upscaler' | 'truth' )[]; means?: number; from?: number; /** how good a picture made between two is ( `halves` ) */ halves?: boolean; /** for `paces`: how long, whether a picture is shown in between ( Loop.ts ), how many a second are wanted, and how many may be on their way */ paces?: boolean; seconds?: number; between?: boolean; fps?: number; behind?: number; /** for `time`: passes that are left out in turns, to tell what each adds to a picture ( Clock.ts ) */ without?: string[] }

declare global {

	interface Window { /** what a tool listens to ( tools/sound/listen.mjs ) */ __HEARD__?: Heard; /** a tool takes a picture of a film as soon as it is there */ __TAKE__?( name: string, png: string ): Promise<void>; __WORLD__?: { ready: boolean; errors: string[]; shoot( job: Job ): Promise<{ png: string; quads: number; ms: number; things: object; blades: number[]; exposed: number[] }>; film( job: Job ): Promise<object>; beside( job: Job ): Promise<number>; measure( job: Job ): Promise<Measured>; halves( job: Job ): Promise<Record<string, number[]>>; world: OpenWorld; flows( job: Job ): Promise<Record<string, number>>; again( job: Job ): Promise<Record<string, string>>; paces( job: Job ): Promise<Record<string, number | string>>; time( job: Job ): Promise<Record<string, number>>; peek( name: string, layer?: number, level?: number ): Promise<{ png: string; low?: number; high?: number }> } }

}

/** What the ruler found: for each stop but the first the share that has leapt, by STEPS; where the most of it was; the worst two stops one after the other. */
interface Measured { shares: number[][]; where: string; worst: string[]; at: number; missing: number }

const says = document.getElementById( 'says' )!, canvas = document.getElementById( 'view' ) as HTMLCanvasElement, query = new URLSearchParams( location.search );

/** `sea=milk`, `land=lava`: all water of the one kind is that liquid ( packages/world/water/Liquids.ts ), whatever the world has; for trying one out. */
function poured( cooked: Cooked ): ArrayBuffer | null {

	const [ sea, land ] = [ 'sea', 'land' ].map( ( kind ) => query.get( kind )?.split( ',' ) ?? [] );
	if ( sea.length + land.length === 0 ) return null;
	cooked.waters = { sea, land };
	return new Uint8Array( ( sea.length + land.length ) * POURED * POURED ).fill( 255 ).buffer;

}

/** A cooked world, from what lies on the disk. */
async function cookedWorld( { kit, upscaler }: Stage, name: string, coming: ReturnType<Stage[ 'sky' ]> ): Promise<OpenWorld> {

	const place = `artifacts/world/${ name }/`;
	// ( a part of a file; one that comes back short is asked for once more, past what the browser has kept )
	const some = async ( name: string, from: number, bytes: number ): Promise<ArrayBuffer> => {

		if ( bytes === 0 ) return new ArrayBuffer( 0 );
		for ( let k = 0; k < 3; k ++ ) {

			const got = await file( place + name, { Range: `bytes=${ from }-${ from + bytes - 1 }` }, k === 0 ? 'default' : 'reload' );
			if ( got.byteLength === bytes ) return got;

		}
		throw new Error( `world: ${ name } does not hold ${ bytes } bytes from ${ from } on` );

	};
	const cooked = told<Cooked>( await file( `${ place }world.json` ) ), hands = cooked.squeezed ? new Unsqueezer() : null;
	/** one of the files that are read whole, as it is or from what is kept small of it */
	const whole = async ( name: Whole, plain: () => Promise<ArrayBuffer> ): Promise<ArrayBuffer> => hands ? hands.open( name, await file( `${ place }${ name }.small` ) ) : plain();
	const [ list, heights, above, crowd, rivers, tides, lie, airs, waters ] = await Promise.all( [
		whole( 'tiles.list', () => file( `${ place }tiles.list` ) ), whole( 'maps', () => some( 'maps.bin', 0, MAP * MAP * 4 ) ), whole( 'above', () => file( `${ place }above.bin` ) ), file( `${ place }things.list` ), whole( 'rivers', () => file( `${ place }rivers.bin` ) ),
		cooked.sea === null ? null : whole( 'tides', () => file( `artifacts/world/tides/${ cooked.name }.bin` ) ), hands && whole( 'places.list', () => file( `${ place }places.list` ) ), cooked.airs && file( `${ place }airs.bin` ), poured( cooked ) ?? ( cooked.waters && file( `${ place }waters.bin` ) ),
	] );
	/** what colour the ground is from above. Where nobody has worked that out for this world it is grass all over: another world's would be wrong at every place */
	const soilOf = async (): Promise<Surfaced[ 'soil' ]> => {

		if ( ! cooked.soil ) return { side: 64, half: cooked.size / 2, levels: 7, colours: Uint8Array.from( { length: 64 * 64 * 4 * 4 / 3 }, ( _, k ) => k % 4 === 3 ? 255 : 255 * turf[ k % 4 ] ** ( 1 / 2.2 ) ).buffer };
		return { ...told<Omit<Surfaced[ 'soil' ], 'colours'>>( await file( `${ place }soil.json` ) ), colours: await whole( 'soil', () => file( `${ place }soil.bin` ) ) };

	};
	const ground = 'artifacts/world/surfaces/', baked = told<Baked>( await file( `${ ground }surfaces.json` ) ), surfaces = await surfacesOf( kit, baked, ( name ) => file( ground + name ) ), turf = baked.layers.find( ( l ) => l.name === 'turf' )!.mean;
	const stands = new Uint32Array( crowd );
	const kept = 'artifacts/world/things/', built = told<Built>( await file( `${ kept }things.json` ) ), [ nodes, blocks, parts, triangles, pictures ] = await Promise.all( [ 'nodes', 'blocks', 'parts', 'triangles', 'sheets' ].map( ( n ) => file( `${ kept }${ n }.bin` ) ) );
	// ( the corners are more than a browser takes in one go )
	const words = built.corners ?? 0;
	if ( ! words ) throw new Error( 'world: the things were joined by an older tool: node tools/world/things.mjs' );
	const corners = await Promise.all( Array.from( { length: Math.ceil( words / PIECE ) }, async ( _, k ) => new Uint32Array( await file( `${ kept }corners.bin`, { Range: `bytes=${ k * PIECE * 4 }-${ Math.min( words, ( k + 1 ) * PIECE ) * 4 - 1 }` } ) ) ) );
	const there = { corners: await kit.poured( 'corners', corners ), triangles: await kit.poured( 'triangles', [ new Uint32Array( triangles ) ] ) };
	// ( the crowds lie one after the other )
	const many = [ 0, 0 ];
	for ( let k = 0; k < stands.length; k += ENTRY ) if ( stands[ k + 2 ] < 2 ) many[ stands[ k + 2 ] ] += stands[ k + 4 ];
	const crowds = await some( 'things.bin', 0, ( many[ 0 ] + many[ 1 ] ) * ONE * 4 ), first = many[ 0 ] * ONE * 4;
	// ( a world where nobody lives tells of nobody; where somebody does, what grows there is sown as one goes )
	const inhabited = await file( `${ place }lived.json` ).catch( () => null ), lived = inhabited && readLived( told<LivedTold>( inhabited ), await file( `${ place }lived.bin` ) );
	const tiles = readTiles( new Float64Array( list ) ), sower = lived && new ( await import( './Sower.ts' ) ).Sower( { place, cooked, built, list, places: lie, heights: new Float32Array( heights ), above: new Uint8Array( above ), rivers: new Float32Array( rivers ), spirit: await file( `${ place }spirit.bin` ).catch( () => null ), lived } );
	const things = new Things( kit, cooked.size, built, { nodes, blocks, parts, corners, triangles: new Uint32Array( triangles ), poured: there }, pictures, stands, [ crowds.slice( 0, first ), crowds.slice( first ) ], ( from, bytes ) => some( 'things.bin', from, bytes ), sower );
	// ( what the light round the eye knows of the things; without it, `far`, all is lit as what lies far off )
	const near = 'artifacts/world/light/', surfaced = query.has( 'far' ) ? null : { ...told<Omit<Surfaced, 'points' | 'soil'>>( await file( `${ near }points.json` ) ), points: await kit.poured( 'light, points', [ new Uint8Array( await file( `${ near }points.bin` ) ) ] ), soil: await soilOf() };
	const places = lie && new Float64Array( lie ), of = new Map( tiles.map( ( t, k ) => [ t, k ] ) );
	// ( a world whose small plants nobody has looked at from afar yet has none there )
	const cover = new Uint8Array( await file( `${ place }cover.bin` ).catch( () => new ArrayBuffer( 4 ) ) );
	const read = async ( tile: Tile ): Promise<ArrayBuffer> => { if ( ! places || ! hands ) return some( 'tiles.bin', tile.at, bytesOf( tile ) ); const k = of.get( tile )!; return hands.open( tile, await some( 'tiles.small', places[ k * 2 ], places[ k * 2 + 1 ] ) ); };
	return new OpenWorld( kit, cooked, tiles, read, { height: new Float32Array( heights ), above: new Uint8Array( above ), tides: tides && new Float32Array( tides ), rivers: new Float32Array( rivers ), cover, lived, airs: airs && new Uint8Array( airs ), waters: waters && new Uint8Array( waters ) }, surfaces, things, turf, await coming, await Swell.draw( kit ), await upscaler, surfaced );

}

async function start(): Promise<void> {

	const name = query.get( 'world' ) ?? WORLD, stage = await Stage.open( canvas, { keeps: query.has( 'tool' ) } ), { kit, device, errors, made, format } = stage;
	// ( `plain`: the small land made up without a file, which any page may stand on; `pools`: that with a row of pools )
	const plain = name === 'plain' || name === 'pools', sky = stage.sky( { clouds: ! plain } ), world = plain ? await plainWorld( kit, name === 'pools' ? pools( query.get( 'land' ), PLAIN_SIZE ) : { level: 2 }, await sky, await stage.upscaler ) : await cookedWorld( stage, name, sky ), { cooked } = world;
	if ( query.has( 'balls' ) ) world.guests.push( new ( await import( './Balls.ts' ) ).Balls( kit, world ) );

	if ( query.has( 'people' ) ) world.guests.push( await ( await import( './Folk.ts' ) ).folk( kit, world, query ) );
	// ( `flies=flyingShip-1,x,z,over,round,size`: a ship goes round a place, so high over it, in so wide a ring, metres, and so many times as large as it was made )
	const flies = query.get( 'flies' );
	if ( flies !== null ) world.guests.push( ( await import( './Fleet.ts' ) ).fleet( kit, world, flies ) );
	// ( a world that is lived in has its beasts by itself, but for `beasts=off`; a tool has them there by `haunts`, for they take a while to come )
	const { lived } = world.from, beasts = query.get( 'beasts' ), haunted = lived && beasts === null && ( ! query.has( 'tool' ) || query.has( 'haunts' ) ) ? await ( await import( './Wild.ts' ) ).haunted( kit, world, `artifacts/world/${ name }/`, ! query.has( 'tool' ) ) : null;
	if ( haunted ) world.guests.push( haunted );
	if ( beasts !== null && beasts !== 'off' ) world.guests.push( ...await ( await import( './Wild.ts' ) ).wild( kit, world, beasts ) );
	// ( `happens=campfire`, or as packages/world/guests/Happens.ts `Wanted` has it, one or a list of them )
	const asked = query.get( 'happens' );
	if ( asked !== null && world.around ) {

		const happens = new Happens( kit, world, await flameFile() );
		happens.happen( /^[[{]/.test( asked ) ? [ JSON.parse( asked ) as Wanted | Wanted[] ].flat() : [ { kind: asked } ] );
		world.guests.push( happens );

	}
	const printed = stage.printed.bind( stage ), anew = stage.anew.bind( stage, world );
	/** One layer of a texture that the world has made, by its name: of four bytes a texel as a picture, of one number a texel shown from its least to its most. */
	async function peek( name: string, layer = 0, level = 0 ): Promise<{ png: string; low?: number; high?: number }> {

		const texture = made.get( name )!;
		if ( texture.format.startsWith( 'rgba8' ) ) return { png: await printed( texture, layer, level, true ) };
		if ( ! /32float$/.test( texture.format ) ) throw new Error( `world: '${ name }' is ${ texture.format }, which this does not show` );
		const width = texture.width >> level, height = texture.height >> level, row = Math.ceil( width * 4 / 256 ) * 256, buffer = kit.buffer( 'peek', row * height ), shown = kit.texture( 'peeked', 'rgba8unorm', [ width, height ], TEXTURE.COPY_DST );
		kit.submit( 'copy', ( encoder ) => encoder.copyTextureToBuffer( { texture, origin: [ 0, 0, layer ], mipLevel: level }, { buffer, bytesPerRow: row }, [ width, height, 1 ] ) );
		const all = new Float32Array( await kit.read( buffer ) ), of = Float32Array.from( { length: width * height }, ( _, k ) => all[ Math.floor( k / width ) * row / 4 + k % width ] ), low = of.reduce( ( a, b ) => Math.min( a, b ) ), high = of.reduce( ( a, b ) => Math.max( a, b ) );
		kit.device.queue.writeTexture( { texture: shown }, Uint8Array.from( { length: width * height * 4 }, ( _, k ) => k % 4 === 3 ? 255 : 255 * ( of[ k >> 2 ] - low ) / ( high - low || 1 ) ), { bytesPerRow: width * 4 }, [ width, height, 1 ] );
		buffer.destroy();
		return { png: await printed( shown ), low, high };

	}

	async function shoot( job: Job ): Promise<{ png: string; quads: number; ms: number; things: object; lives?: string[]; blades: number[]; exposed: number[] }> {

		const { width, height, scale = 1, frames = 48, x, z, over = 1.7 } = job, look: Sight = { ...DEFAULTS, ...job, eye: [ x, job.y ?? 0, z ] }, ground = (): number => ( world.tiles.highAt( ...( job.on ?? [ x, z ] as const ) ) ?? 0 ) + over;
		world.jump();
		// (first all of the ground there, then the pictures that make one)
		for ( let quiet = 0; quiet < 3; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, ground() - over ) + over;
			const focal = height * scale / 2 / Math.tan( look.angle * Math.PI / 360 );
			world.tiles.choose( look.eye );
			world.things.gather( look.eye, focal );
			quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0;
			await tick();

		}
		await anew( look, width, height, scale );
		// ( who lives there comes once the ground is known; Wild.ts has an end to its patience; one picture after the other, or those that wait for the card would pile up in its memory )
		while ( world.guests.some( ( guest ) => guest.ready === false ) ) { world.draw( look, width, height, scale ); await device.queue.onSubmittedWorkDone(); await tick(); }
		// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
		const now = (): number => performance.now();
		let quads = 0, ms = 0, waits = 0;
		const took: number[] = [];
		for ( let k = 0; k < frames; k ++ ) {

			look.time += 1 / 60;
			if ( job.speed ) {

				onward( look, job, over );
				await tick();

			}
			if ( job.beside ) goAlong( look, job.beside );
			const t = now();
			quads = world.draw( look, width, height, scale ).quads;
			took.push( now() - t );
			waits = Math.max( waits, world.tiles.missing + world.things.missing );
			if ( k % 8 === 7 ) await device.queue.onSubmittedWorkDone();

		}
		took.sort( ( a, b ) => a - b );
		const png = await printed( world.shown ), t0 = now();
		for ( let k = 0; k < 16; k ++ ) { look.time += 1 / 60; world.draw( look, width, height, scale ); }
		await device.queue.onSubmittedWorkDone();
		ms = ( now() - t0 ) / 16;
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return { png, quads, ms, ...( job.speed ? { script: [ 0.5, 0.95, 1 ].map( ( q ) => + took[ Math.ceil( q * took.length ) - 1 ].toFixed( 2 ) ), waits } : {} ), things: await world.things.tell(), lives: haunted?.tell(), blades: await world.lawn.tell(), exposed: world.sky.exposed };

	}
	/** What is seen on the way of a job, from 0 to 1 of it: evenly from one view to the next, past those of `via` in a smooth line ( Catmull and Rom 1974 ). What one of them leaves out stays as it is. */
	const wayOf = ( job: Job ): ( t: number ) => Sight => {

		const { via = [], to = {} } = job, stops = [ job, ...via, to ], last = stops.length - 1;
		const along = ( name: keyof Stop, plain: number ): ( t: number ) => number => {

			const all: number[] = [];
			for ( const stop of stops ) all.push( stop[ name ] ?? all.at( - 1 ) ?? plain );
			// ( beyond the ends it goes straight on, so between two views alone the way is a straight line )
			const at = ( k: number ): number => k < 0 ? 2 * all[ 0 ] - all[ 1 ] : k > last ? 2 * all[ last ] - all[ last - 1 ] : all[ k ];
			return ( t ) => {

				const k = Math.min( Math.max( Math.floor( t * last ), 0 ), last - 1 ), f = t * last - k, [ a, b, c, d ] = [ at( k - 1 ), at( k ), at( k + 1 ), at( k + 2 ) ];
				return b + f * ( ( c - a ) / 2 + f * ( a - 2.5 * b + 2 * c - d / 2 + f * ( 1.5 * ( b - c ) + ( d - a ) / 2 ) ) );

			};

		};
		const x = along( 'x', 0 ), z = along( 'z', 0 ), y = along( 'y', 0 ), over = along( 'over', 1.7 ), turn = along( 'turn', 0 ), lift = along( 'lift', 0 );
		return ( t ) => ( { ...DEFAULTS, ...job, eye: [ x( t ), job.y === undefined ? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( x( t ), z( t ) ) ?? 0 ) + over( t ) : y( t ), z( t ) ], turn: turn( t ), lift: lift( t ) } );

	};
	/** Pictures taken on the way from one view to another, each handed over at once, and, but for `stands: false`, each of them once more after the eye has stood there: what differs is what comes, goes or trembles. */
	async function film( job: Job ): Promise<object> {

		const { width, height, scale = 1, frames = 60, keep = 6, stands = true, quick = 1 / 60 } = job;
		let missing = 0;
		const take = async ( name: string ): Promise<void> => window.__TAKE__?.( name, await printed( world.shown ) );
		const at = wayOf( job );
		const settle = async ( t: number, clock: number ): Promise<void> => {

			for ( let quiet = 0; quiet < 40; ) { world.draw( { ...at( t ), time: clock }, width, height, scale ); quiet = world.lit && world.settled ? quiet + 1 : 0; await tick(); }

		};
		await anew( at( 0 ), width, height, scale );
		await settle( 0, 0 );
		for ( let k = 1; k <= frames; k ++ ) {

			// ( a day in a few minutes: the clouds come more slowly than that )
			while ( job.quick && ! world.sky.comes( quick ) ) await tick();
			world.draw( { ...at( k / frames ), time: k * quick, leaps: Math.max( 0.1, quick ) }, width, height, scale );
			await tick();
			if ( k % keep ) continue;
			await take( `m${ k / keep - 1 }` );
			missing = Math.max( missing, world.tiles.missing + world.things.missing );

		}
		const told = { ...await world.things.tell(), missing };
		if ( stands ) for ( let k = keep; k <= frames; k += keep ) { world.jump(); await settle( k / frames, k * quick ); await take( `s${ k / keep - 1 }` ); }
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return told;

	}
	/** The same way gone once with the upscaler and once with the truth it is measured against ( Gathers.ts ), second for second alike, the clouds too. The truth stops at each picture that is kept until it is the mean of enough. */
	async function beside( job: Job ): Promise<number> {

		const { width, height, scale = 1, frames = 60, keep = 1, by = [ 'upscaler', 'truth' ], means = 128, from = 1, warm = 40, stands = false } = job, at = wayOf( job );
		let kept = 0;
		for ( const way of by ) {

			const picture = ( k: number ): void => { world.draw( { ...at( Math.max( 0, k ) / frames ), time: ( stands ? 0 : k ) / 60, still: stands }, width, height, scale ); };
			world.plain = way === 'truth';
			world.sky.again();
			await anew( at( 0 ), width, height, scale );
			for ( let quiet = 0; quiet < 20; ) { picture( - warm ); quiet = world.settled ? quiet + 1 : 0; await tick(); }
			// ( the eye gets used to the light first: else each way would be brighter than the one before it )
			for ( let calm = 0, was = '', n = 0; calm < 30 && n < 900; n ++ ) { picture( - warm ); await tick(); const now = String( world.sky.exposed ); calm = now === was ? calm + 1 : 0; was = now; }
			for ( let k = 1 - warm; k <= frames; k ++ ) {

				picture( k );
				await tick();
				if ( k < from || k % keep ) continue;
				if ( way === 'truth' ) {

					world.mean.jump();
					for ( let n = 0; n < means; n ++ ) { picture( k ); if ( n % 4 === 3 ) await device.queue.onSubmittedWorkDone(); }

				}
				await window.__TAKE__?.( `${ way }/${ String( k ).padStart( 4, '0' ) }`, await printed( world.shown ) );
				kept ++;

			}

		}
		world.plain = false;
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return kept;

	}
	/**
	 * How good the picture between two is ( packages/world/picture/Between.ts ). The way of a job is gone twice, second for second alike: in steps of 1/30 s with
	 * a picture made in between, and in steps of 1/60 s, where that very one is drawn. Of each: how far it is off, the mean of all colours and what
	 * one pixel in a hundred and one in a thousand is off by, of 255; beside it the plain blend of the two pictures, the older of them once more, and `drawn`: how far
	 * the pictures that both ways have drawn are apart, which is about the least there can be.
	 */
	async function halves( job: Job ): Promise<Record<string, number[]>> {

		const { width, height, scale = 1, frames = 24, keep = 8, warm = 40 } = job, at = wayOf( job ), kept = Array.from( { length: Math.floor( frames / keep ) }, ( _, k ) => ( k + 1 ) * keep - 1 ), pictures = new Map<string, Uint8ClampedArray>();
		for ( const step of [ 2, 1 ] ) {

			const picture = ( k: number ): void => { world.draw( { ...at( Math.max( 0, k ) / frames ), time: ( job.time ?? 10 ) + k / 60 }, width, height, scale ); };
			world.halfway = step === 2 ? 0.5 : 0;
			world.sky.again();
			await anew( at( 0 ), width, height, scale );
			for ( let quiet = 0; quiet < 20; ) { picture( - warm ); quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0; await tick(); }
			// ( the eye gets used to the light, in both ways alike )
			for ( let n = 0; n < 240; n ++ ) { picture( - warm ); await tick(); }
			for ( let k = step - warm; k <= frames; k += step ) {

				picture( k );
				await tick();
				const near = kept.find( ( n ) => Math.abs( n - k ) <= 1 );
				if ( near === undefined ) continue;
				pictures.set( `${ step } ${ k }`, await stage.bytes( world.shown ) );
				if ( step === 2 && k === near + 1 ) pictures.set( `between ${ near }`, await stage.bytes( world.between! ) );

			}

		}
		world.halfway = 0;
		const off = ( a: Uint8ClampedArray, b: Uint8ClampedArray ): number[] => {

			const many = new Uint32Array( 256 );
			let sum = 0;
			for ( let k = 0; k < a.length; k += 4 ) {

				const by = [ 0, 1, 2 ].map( ( c ) => Math.abs( a[ k + c ] - b[ k + c ] ) );
				sum += by[ 0 ] + by[ 1 ] + by[ 2 ];
				many[ Math.max( ...by ) ] ++;

			}
			const past = ( share: number ): number => { let left = a.length / 4 * share, k = 255; while ( k > 0 && ( left -= many[ k ] ) > 0 ) k --; return k; };
			return [ sum / ( a.length / 4 * 3 ), past( 0.01 ), past( 0.001 ) ];

		}, told: Record<string, number[]> = {}, take = async ( n: number, name: string, bytes: Uint8ClampedArray ): Promise<void> => window.__TAKE__?.( `${ String( n ).padStart( 3, '0' ) } ${ name }`, await stage.packed( bytes, width ) );
		for ( const n of kept ) {

			const of = ( step: number, k: number ): Uint8ClampedArray => pictures.get( `${ step } ${ k }` )!, truth = of( 1, n ), older = of( 2, n - 1 ), newer = of( 2, n + 1 ), between = pictures.get( `between ${ n }` )!, blend = older.map( ( v, k ) => ( v + newer[ k ] + 1 ) >> 1 );
			for ( const [ name, one, to ] of [ [ 'between', between, truth ], [ 'blend', blend, truth ], [ 'older', older, truth ], [ 'drawn', newer, of( 1, n + 1 ) ] ] as const ) off( one, to ).forEach( ( v, k ) => { ( told[ name ] ??= [ 0, 0, 0 ] )[ k ] += v / kept.length; } );
			for ( const [ name, one ] of [ [ 'truth', truth ], [ 'between', between ], [ 'blend', blend ], [ 'older', older ], [ 'newer', newer ] ] as const ) await take( n, name, one );
			await take( n, 'off', between.map( ( v, k ) => k % 4 === 3 ? 255 : 4 * Math.abs( v - truth[ k ] ) ) );

		}
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return told;

	}
	/** How steady the picture is on the way from one view to another ( Ruler.ts ). */
	async function measure( job: Job ): Promise<Measured> {

		const { width, height, scale = 1, stops = 24, warm = 24, gather = 16, stands = true } = job, ruler = new Ruler( kit, width, height ), shares: number[][] = [], at = wayOf( job );
		let clock = job.time ?? 20, missing = 0, where = 0;
		// ( the last picture, this one, and the two of the worst stop: they stay on the card until all is done, for writing one down takes longer than drawing ten )
		const [ last, now, ...worst ] = [ 0, 1, 2, 3 ].map( ( k ) => kit.texture( `measured ${ k }`, 'rgba8unorm', [ width, height ], TEXTURE.COPY_SRC | TEXTURE.COPY_DST ) ), copy = ( from: GpuTexture, to: GpuTexture ): void => kit.submit( 'copy', ( encoder ) => encoder.copyTextureToTexture( { texture: from }, { texture: to }, [ width, height, 1 ] ) );
		const picture = ( t: number ): Sight => {

			const look = { ...at( t ), time: clock, still: stands };
			if ( ! stands ) clock += 1 / 60;
			world.draw( look, width, height, scale );
			missing = Math.max( missing, world.tiles.missing + world.things.missing );
			return look;

		};
		await anew( at( 0 ), width, height, scale );
		for ( let quiet = 0; quiet < 60; ) { picture( 0 ); quiet = world.settled ? quiet + 1 : 0; await tick(); }
		missing = 0;
		for ( let k = 0; k < stops; k ++ ) {

			let look = at( 0 );
			for ( let n = 0; n < warm; n ++ ) { picture( k / Math.max( 1, stops - 1 ) ); if ( n % 8 === 7 ) await tick(); }
			for ( let n = 0; n < gather; n ++ ) { look = picture( k / Math.max( 1, stops - 1 ) ); ruler.gather( made.get( 'gathered' )!, world.sky.gain, gather ); }
			const got = await ruler.compare( look, made.get( 'front' )! );
			if ( job.keep ) {

				copy( world.shown, now );
				if ( got && got[ 2 ] >= Math.max( ...shares.map( ( s ) => s[ 2 ] ), 0 ) ) { copy( last, worst[ 0 ] ); copy( now, worst[ 1 ] ); where = k; }
				copy( now, last );

			}
			if ( got ) shares.push( got );

		}
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		const map = await printed( ruler.draw() ), pictures = where ? await Promise.all( worst.map( ( t ) => printed( t ) ) ) : [];
		for ( const one of [ ruler, last, now, ...worst ] ) one.destroy();
		return { shares, where: map, worst: pictures, at: where, missing };

	}
	/** Puts the eye beside a beast, looking at it. */
	const goAlong = ( look: Sight, { beast, off: [ left, up, ahead ] }: NonNullable<Job[ 'beside' ]> ): void => {

		const now = world.guests.map( ( g ) => ( g as Partial<Wild> ).whereIs?.( beast ) ).find( ( w ) => w );
		if ( ! now ) return;
		const { at: [ x, y, z ], heading, size } = now, c = Math.cos( heading ) * size, s = Math.sin( heading ) * size, px = x + left * c + ahead * s, pz = z - left * s + ahead * c, py = Math.max( y + up * size, ( world.tiles.highAt( px, pz ) ?? - 1e4 ) + 0.3 );
		look.eye = [ px, py, pz ];
		look.turn = Math.atan2( x - px, pz - z );
		look.lift = Math.atan2( y - py, Math.hypot( x - px, z - pz ) );

	};
	/** One picture's way on for an eye that goes where it looks. */
	const onward = ( { eye, turn }: Sight, { speed = 0, y }: Job, over: number, step = 1 / 60 ): void => {

		eye[ 0 ] += Math.sin( turn ) * speed * step;
		eye[ 2 ] -= Math.cos( turn ) * speed * step;
		if ( y === undefined ) eye[ 1 ] += ( Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( eye[ 0 ], eye[ 2 ] ) ?? 0 ) + over - eye[ 1 ] ) * 0.2;

	};
	/** How long the graphics card works on each pass of a picture, milliseconds: the middle one of many. */
	async function time( job: Job ): Promise<Record<string, number>> {

		const clock = new Clock( kit ), look: Sight = { ...DEFAULTS, ...job, eye: [ job.x, 0, job.z ] }, { width, height, scale = 1, frames = 64, over = 1.7 } = job, all: Record<string, number>[] = [];
		await anew( look, width, height, scale );
		for ( let quiet = 0; quiet < 40; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( job.x, job.z ) ?? 0 ) + over;
			look.time += 1 / 60;
			if ( job.beside ) goAlong( look, job.beside );
			world.draw( look, width, height, scale );
			quiet = world.settled ? quiet + 1 : 0;
			await tick();

		}
		// ( every other picture is whole, so that what the card does besides falls on those with and those without a pass alike. A round has an odd number of
		// pictures: some work is done in every second one, and would else always fall on the same ones )
		const less = ( job.without ?? [] ).map( ( w ) => ( { w, all: [] as number[] } ) ), least = ( of: number[] ): number => of.sort( ( a, b ) => a - b )[ Math.floor( of.length / 4 ) ];
		for ( let k = 0; k < frames; k ++ ) {

			const next = async ( without: string[] = [] ) => { look.time += 1 / 60; if ( job.speed ) onward( look, job, over ); if ( job.beside ) goAlong( look, job.beside ); return clock.time( () => { world.draw( look, width, height, scale ); }, without ); };
			all.push( await next() );
			for ( const one of less ) { one.all.push( ( await next( one.w.split( '|' ) ) ).whole ); all.push( await next() ); }

		}
		const names = [ ...new Set( all.flatMap( ( a ) => Object.keys( a ) ) ) ], out: Record<string, number> = {};
		// ( what is not in every picture counts as nothing in the others: of each the middle one )
		// ( what goes only now and then on the way of an eye that walks is told by its mean )
		for ( const name of names ) out[ name ] = + ( job.speed && name !== 'whole' ? all.reduce( ( sum, a ) => sum + ( a[ name ] ?? 0 ), 0 ) / all.length : all.map( ( a ) => a[ name ] ?? 0 ).sort( ( a, b ) => a - b )[ Math.floor( all.length / 2 ) ] ).toFixed( 3 );
		out.together = names.filter( ( n ) => n !== 'whole' ).reduce( ( a, n ) => a + out[ n ], 0 );
		// ( others on the card only ever add to it: how long one of the quickest tenth took )
		out.quick = all.map( ( a ) => a.whole ).sort( ( a, b ) => a - b )[ Math.floor( all.length / 10 ) ];
		// ( and one of the slowest tenth: what a picture may cost where more of the work falls on it )
		out.slow = all.map( ( a ) => a.whole ).sort( ( a, b ) => a - b )[ Math.floor( all.length * 0.9 ) ];
		const whole = least( all.map( ( a ) => a.whole ) );
		for ( const { w, all: of } of less ) out[ `adds, ${ w }` ] = + ( whole - least( of ) ).toFixed( 3 );
		return out;

	}
	/**
	 * How long the browser's own process works on what a picture asks of the card, before the card begins: milliseconds for each submit, write and
	 * thing made or thrown away. They are held back till the script is through, and go one after the other, each when the one before is done with.
	 */
	async function host( draw: () => void, frames = 12 ): Promise<Record<string, number>> {

		type Any = Record<string, ( ...args: unknown[] ) => unknown>;
		const { queue } = device, of = device as unknown as Any, q = queue as unknown as Any, own = { submit: q.submit, writeBuffer: q.writeBuffer, writeTexture: q.writeTexture }, made = { createBuffer: of.createBuffer, createTexture: of.createTexture, createCommandEncoder: of.createCommandEncoder };
		// eslint-disable-next-line ponlai/scene-clock -- how long it took, told to the tool that asked for it
		const now = (): number => performance.now(), ops: { what: string; run: () => void }[] = [], names = new WeakMap<object, string>(), sums: Record<string, number> = {}, add = ( what: string, much: number ): void => { sums[ what ] = ( sums[ what ] ?? 0 ) + much / frames; };
		const done = async (): Promise<void> => { device.pushErrorScope( 'validation' ); await device.popErrorScope(); };
		for ( let f = 0; f < frames; f ++ ) {

			q.submit = ( list ) => { const all = [ ...list as object[] ]; ops.push( { what: `submit ${ all.map( ( c ) => names.get( c ) ?? '?' ).join( '+' ) }`, run: () => { own.submit.call( queue, all ); } } ); };
			q.writeBuffer = ( buffer, at, data, from = 0, size ) => { const d = data as ArrayBufferView & { BYTES_PER_ELEMENT?: number }, each = d.BYTES_PER_ELEMENT ?? 1, bytes = ArrayBuffer.isView( d ) ? d.buffer.slice( d.byteOffset + ( from as number ) * each, size === undefined ? d.byteOffset + d.byteLength : d.byteOffset + ( from as number + ( size as number ) ) * each ) : ( data as ArrayBuffer ).slice( from as number, size === undefined ? undefined : from as number + ( size as number ) ); add( 'bytes written, MB', bytes.byteLength / 1e6 ); ops.push( { what: `write ${ ( buffer as { label: string } ).label }`, run: () => { own.writeBuffer.call( queue, buffer, at, bytes ); } } ); };
			for ( const kind of [ 'createBuffer', 'createTexture' ] as const ) of[ kind ] = ( how ) => {

				const one = made[ kind ].call( device, how ) as { destroy: () => void; label: string }, { destroy } = one;
				add( `made ${ one.label }`, 1 );
				one.destroy = () => { ops.push( { what: 'thrown away', run: () => destroy.call( one ) } ); };
				return one;

			};
			of.createCommandEncoder = ( ...how ) => { const encoder = made.createCommandEncoder.apply( device, how ) as { finish(): object; label: string }, { finish } = encoder; encoder.finish = () => { const list = finish.call( encoder ); names.set( list, encoder.label ); return list; }; return encoder; };
			await queue.onSubmittedWorkDone();
			await done();
			const t0 = now();
			draw();
			const t1 = now();
			await done();
			add( '= script', t1 - t0 );
			add( '= encoding, past the script', now() - t1 );
			Object.assign( queue, own );
			Object.assign( of, made );
			for ( const { what, run } of ops.splice( 0 ) ) {

				const from = now();
				run();
				await done();
				add( what, now() - from );
				add( `= ${ what.split( ' ' )[ 0 ] }`, now() - from );

			}

		}
		return Object.fromEntries( Object.entries( sums ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, 60 ).map( ( [ k, v ] ) => [ k, Math.round( v * 100 ) / 100 ] ) );

	}
	/**
	 * How long a picture takes while one follows on another, as on the page: the script goes on with the next while the card is at the last. A card that
	 * waits between two pictures, as it does in `time`, works more slowly than it can, and there another part of a picture hides what one costs.
	 * With `without` what a picture gains where each of these passes is left out: runs with and without in turn. The scene goes on by as much as a picture takes, for what goes by the
	 * second is the more of a picture's work the longer it takes ( packages/render/detail/Rota.ts ).
	 */
	async function flows( job: Job ): Promise<Record<string, number>> {

		const clock = new Clock( kit ), look: Sight = { ...DEFAULTS, ...job, eye: [ job.x, 0, job.z ] }, { width, height, scale = 1, frames = 40, over = 1.7, runs = 5 } = job;
		// eslint-disable-next-line ponlai/scene-clock -- how long pictures took, told to the tool that asked for it
		const now = (): number => performance.now(), middle = ( of: number[] ): number => [ ...of ].sort( ( a, b ) => a - b )[ of.length >> 1 ];
		await anew( look, width, height, scale );
		for ( let quiet = 0; quiet < 40; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( job.x, job.z ) ?? 0 ) + over;
			look.time += 1 / 60;
			world.draw( look, width, height, scale );
			quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0;
			await device.queue.onSubmittedWorkDone();

		}
		// ( what the script does for a picture, and in how many parts it goes to the card )
		const { queue } = device, { submit, writeBuffer } = queue, does = { script: 0, submits: 0, writes: 0 };
		let sends = 0;
		// ( seconds from one picture to the next, by what is left out )
		const steps = new Map<string | null, number>();
		queue.submit = ( commands ) => { does.submits ++; submit.call( queue, commands ); };
		queue.writeBuffer = ( ...args ) => { does.writes ++; writeBuffer.apply( queue, args ); };
		const run = async ( without: string | null, many: number ): Promise<number> => {

			const under: Promise<void>[] = [], step = Math.min( steps.get( without ) ?? 0.05, 0.1 );
			kit.watch = without ? clock.leaves( without.split( '|' ) ) : null;
			await device.queue.onSubmittedWorkDone();
			const t0 = now();
			for ( let k = 0; k < many; k ++ ) {

				look.time += step;
				if ( job.speed ) onward( look, job, over, step );
				const from = now();
				world.draw( look, width, height, scale );
				does.script += now() - from;
				under.push( device.queue.onSubmittedWorkDone() );
				if ( under.length > 2 ) await under.shift();

			}
			await Promise.all( under );
			kit.watch = null;
			const took = ( now() - t0 ) / many;
			steps.set( without, ( step + took / 1000 ) / 2 );
			return took;

		}, all: number[] = [], less = ( job.without ?? [] ).map( ( w ) => ( { w, gains: [] as number[] } ) );
		await run( null, frames );
		if ( job.host ) console.info( 'steady' );
		Object.assign( does, { script: 0, submits: 0, writes: 0 } );
		sends = kit.sends;
		await run( null, frames );
		sends = kit.sends - sends;
		const { script, submits, writes } = does, calls: Record<string, number> = {}, back: ( () => void )[] = [];
		for ( const of of [ 'GPUComputePassEncoder', 'GPURenderPassEncoder', 'GPUCommandEncoder', 'GPUDevice', 'GPUBuffer', 'GPUTexture', 'GPUQueue' ] ) {

			const kind = ( globalThis as unknown as Record<string, { prototype: Record<string, unknown> }> )[ of ].prototype;
			for ( const name of Object.getOwnPropertyNames( kind ) ) {

				const what = Object.getOwnPropertyDescriptor( kind, name )!;
				if ( typeof what.value !== 'function' || name === 'constructor' ) continue;
				const own = what.value as ( ...args: unknown[] ) => unknown;
				kind[ name ] = function ( ...args: unknown[] ) { calls[ name ] = ( calls[ name ] ?? 0 ) + 1; return own.apply( this, args ); };
				back.push( () => { kind[ name ] = own; } );

			}

		}
		await run( null, 12 );
		for ( const undo of back ) undo();
		console.info( 'calls', JSON.stringify( Object.fromEntries( Object.entries( calls ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ k, v ] ) => [ k, Math.round( v / 1.2 ) / 10 ] ) ) ) );
		Object.assign( queue, { submit, writeBuffer } );
		if ( job.host ) console.info( 'host', JSON.stringify( await host( () => { look.time += 1 / 60; world.draw( look, width, height, scale ); } ) ) );
		for ( let r = 0; r < runs; r ++ ) {

			let before = await run( null, frames );
			all.push( before );
			for ( const { w, gains } of less ) { const took = await run( w, frames ), after = await run( null, frames ); gains.push( ( before + after ) / 2 - took ); all.push( after ); before = after; }

		}
		return { script: script / frames, submits: submits / frames, writes: writes / frames, sends: sends / frames, flows: middle( all ), least: Math.min( ...all ), most: Math.max( ...all ), ...Object.fromEntries( less.map( ( { w, gains } ) => [ `adds, ${ w }`, middle( gains ) ] ) ) };

	}
	/**
	 * How long one part of a picture takes, by itself: what is submitted under names that begin so ( `again`, more than one with | between ) is taken from a picture and done over and over,
	 * `times` in a row, `runs` times. Told is the least, which is what it takes while nobody else has the card: so this is to be trusted beside other work too, where how long a whole
	 * picture takes is not. With `without` the same of a picture that lacks these, or, where the job's script makes something else of it, is made another way: in turn.
	 */
	async function again( job: Job ): Promise<Record<string, string>> {

		const clock = new Clock( kit ), look: Sight = { ...DEFAULTS, ...job, eye: [ job.x, 0, job.z ] }, { width, height, scale = 1, over = 1.7, runs = 30, times = 6, again: names = '' } = job, wanted = names.split( '|' );
		// eslint-disable-next-line ponlai/scene-clock -- how long it took, told to the tool that asked for it
		const now = (): number => performance.now(), madeOf = ( way: string | null, only: boolean ) => ( { way, only, does: [] as { label: string; /** or what submits by itself */ encode?( encoder: Encoder ): void; run?(): void }[], took: [] as number[] } ), ways = [ ...[ null, ...( job.without ?? [] ) ].map( ( way ) => madeOf( way, false ) ), ...( job.only ?? [] ).map( ( way ) => madeOf( way, true ) ) ];
		await anew( look, width, height, scale );
		const draw = async (): Promise<void> => { look.time += 1 / ( job.rate ?? 20 ); world.draw( look, width, height, scale ); await device.queue.onSubmittedWorkDone(); };
		for ( let quiet = 0; quiet < 40; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( job.x, job.z ) ?? 0 ) + over;
			await draw();
			quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0;

		}
		// ( what a picture throws away is still needed when its work is done again )
		const { submit, others } = kit, kinds = [ 'GPUBuffer', 'GPUTexture' ].map( ( of ) => ( globalThis as unknown as Record<string, { prototype: { destroy(): void } }> )[ of ].prototype ), destroys = kinds.map( ( kind ) => kind.destroy );
		for ( const kind of kinds ) kind.destroy = () => {};
		for ( const { way, only, does } of ways ) {

			if ( way === 'each' ) { ways.push( ...[ ...new Set( ways[ 0 ].does.map( ( { label } ) => label ) ) ].map( ( label ) => ( { ...madeOf( label, true ), does: ways[ 0 ].does.filter( ( one ) => one.label === label ) } ) ) ); continue; }
			if ( only ) { if ( ! does.length ) does.push( ...ways[ 0 ].does.filter( ( { label } ) => way === 'apart' || way!.split( '|' ).some( ( name ) => label.startsWith( name ) ) ) ); continue; }
			if ( job.alike && way ) { does.push( ...ways[ 0 ].does ); continue; }
			kit.watch = way ? clock.leaves( way.split( '|' ) ) : null;
			// ( the first with new steps may still wait for them )
			for ( let k = 0; k < 6; k ++ ) {

				does.length = 0;
				kit.submit = ( label, encode ) => { if ( wanted.some( ( name ) => label.startsWith( name ) ) ) does.push( { label, encode } ); submit.call( kit, label, encode ); };
				kit.others = ( label, run ) => { if ( wanted.some( ( name ) => label.startsWith( name ) ) ) does.push( { label, run } ); others.call( kit, label, run ); };
				await draw();
				while ( kit.waits ) await new Promise( ( done ) => { setTimeout( done, 50 ); } );

			}

		}
		Object.assign( kit, { submit, others } );
		// ( with a way for each, all in one piece is left out: such a piece of a wood has brought the card to a stop )
		for ( let r = 0; r < runs; r ++ ) for ( const { way, only, does, took } of job.only?.includes( 'each' ) ? ways.filter( ( one ) => one.only && one.way !== 'each' ) : ways ) {

			kit.watch = way && ! only ? clock.leaves( way.split( '|' ) ) : null;
			// ( what goes to the card in one piece, or as a picture sends it )
			const sends: ( () => void )[] = [];
			let piece: Encoder | null = null;
			for ( let k = 0; k < times; k ++ ) for ( const { label, encode, run } of does ) {

				if ( run ) { sends.push( run ); piece = null; continue; }
				if ( ! piece || only && way === 'apart' ) { const encoder = piece = device.createCommandEncoder(); sends.push( () => device.queue.submit( [ encoder.finish() ] ) ); }
				encode!( kit.watch?.( piece, label ) ?? piece );

			}
			const from = now();
			for ( const send of sends ) send();
			await device.queue.onSubmittedWorkDone();
			took.push( ( now() - from ) / times );

		}
		kit.watch = null;
		kinds.forEach( ( kind, i ) => { kind.destroy = destroys[ i ]; } );
		return Object.fromEntries( ways.filter( ( { took } ) => took.length ).map( ( { way, does, took } ) => { took.sort( ( a, b ) => a - b ); return [ way ?? 'as it is', `${ took[ 0 ].toFixed( 2 ) } ( a quarter below ${ took[ took.length >> 2 ].toFixed( 2 ) }, half below ${ took[ took.length >> 1 ].toFixed( 2 ) }; ${ does.length } submits )` ]; } ) );

	}
	/**
	 * How evenly the page's own loop ( demos/stage/Loop.ts ) brings pictures on the screen, and how long after they were asked for, with the eye turning to and fro or walking on:
	 * `seconds` of it, by the card's clock. A picture is seen with the first refresh after the card is through with it. Of all that were shown: how many a second; for how many
	 * refreshes they stood, in hundredths of them; and how many milliseconds went by from the refresh they were asked for at, the middle one and one in twenty.
	 */
	async function paces( job: Job ): Promise<Record<string, number | string>> {

		const look: Sight = { ...DEFAULTS, ...job, eye: [ job.x, 0, job.z ] }, { width, height, scale = 1, over = 1.7, seconds = 6, speed = 0 } = job, MOST = 2048, turn = look.turn, out = width / canvas.clientWidth;
		// eslint-disable-next-line ponlai/scene-clock -- when pictures were shown, told to the tool that asked for it
		const now = (): number => performance.now(), set = device.createQuerySet( { type: 'timestamp', count: MOST } ), times = kit.buffer( 'paces', MOST * 8, BUFFER.RESOLVE | BUFFER.COPY_SRC ), read = async ( count: number ): Promise<number[]> => { kit.submit( 'times', ( encoder ) => encoder.resolveQuerySet( set, 0, count, times, 0 ) ); return [ ...new BigUint64Array( await kit.read( times ), 0, count ) ].map( ( t ) => Number( t ) / 1e6 ); };
		await anew( look, width, height, scale );
		// ( the two clocks side by side: the soonest that an idle card has begun with what it was given )
		let apart = Infinity;
		for ( let k = 0; k < 12; k ++ ) { await device.queue.onSubmittedWorkDone(); const from = now(); kit.submit( 'mark', ( encoder ) => { const pass = encoder.beginComputePass( { timestampWrites: { querySet: set, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } } ); kit.compute( 'mark', '@compute @workgroup_size( 1 ) fn main() {}' ).run( pass, {}, 1 ); pass.end(); } ); apart = Math.min( apart, ( await read( 2 ) )[ 0 ] - from ); }
		const seen: { ms: number; taken: number; made: boolean }[] = [];
		let from = Infinity;
		const loop = new Loop( stage, world, look, {
			rate: job.fps, out, drawn: scale * out, between: job.between, loading() {},
			step( dt ) {

				if ( speed ) onward( look, job, over, dt ); else { look.turn = turn + 0.35 * Math.sin( look.time * 2 ); look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( job.x, job.z ) ?? 0 ) + over; }

			},
			times( ms, taken, made ) {

				if ( ms < from || seen.length * 2 + 2 > MOST ) return {};
				seen.push( { ms, taken, made } );
				return { timestampWrites: { querySet: set, beginningOfPassWriteIndex: seen.length * 2 - 2, endOfPassWriteIndex: seen.length * 2 - 1 } };

			},
		} );
		if ( job.behind ) loop.behind = job.behind;
		loop.start();
		const refreshes: number[] = [];
		let ms = await tick();
		while ( ! loop.shown || loop.frame < 90 ) ms = await tick();
		from = ms + 1;
		while ( ms < from + seconds * 1000 ) refreshes.push( ms = await tick() );
		await loop.stop();
		const t = await read( seen.length * 2 ), period = refreshes.map( ( r, k ) => r - ( refreshes[ k - 1 ] ?? r ) ).sort( ( a, b ) => a - b )[ refreshes.length >> 1 ], done = seen.map( ( s, k ) => ( { ...s, late: t[ 2 * k + 1 ] - apart - s.ms } ) ).map( ( s ) => ( { ...s, at: s.ms + Math.max( 1, Math.ceil( s.late / period ) ) * period } ) );
		const middle = ( of: number[], share = 0.5 ): number => + ( [ ...of ].sort( ( a, b ) => a - b )[ Math.floor( of.length * share ) ] ?? 0 ).toFixed( 1 ), stood: Record<string, number> = {}, drawn = done.filter( ( s ) => ! s.made );
		done.forEach( ( s, k ) => { if ( k ) { const n = Math.round( ( s.at - done[ k - 1 ].at ) / period ); stood[ n ] = ( stood[ n ] ?? 0 ) + 1; } } );
		set.destroy();
		times.destroy();
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return {
			'shown a second': + ( done.length / seconds ).toFixed( 1 ), 'drawn a second': + ( drawn.length / seconds ).toFixed( 1 ), refresh: + period.toFixed( 2 ), stood: Object.entries( stood ).map( ( [ n, many ] ) => `${ n }: ${ ( many / ( done.length - 1 ) * 100 ).toFixed( 1 ) } %` ).join( ', ' ), card: + world.told.time.toFixed( 1 ),
			'after the refresh': `${ middle( done.map( ( s ) => s.late ) ) } ${ middle( done.map( ( s ) => s.late ), 0.95 ) }`, 'from asked to seen': `${ middle( drawn.map( ( s ) => s.at - s.taken ) ) } ${ middle( drawn.map( ( s ) => s.at - s.taken ), 0.95 ) }`,
			...( job.between ? { 'half of it': middle( done.filter( ( s ) => s.made ).map( ( s ) => s.at - s.taken ) ), parts: `${ loop.parts }` } : {} ),
		};

	}
	window.__WORLD__ = { ready: true, errors, shoot, film, beside, measure, halves, time, flows, again, paces, peek, world };
	if ( query.has( 'tool' ) ) return;

	const walker = new Walker( canvas, world, query ), look: Sight = { ...DEFAULTS, eye: walker.eye };
	const tries = new Tries( kit, world );
	addEventListener( 'keydown', ( e ) => { if ( e.code === 'KeyF' && ! e.repeat ) void tries.on( look.time ); } );
	// ( the first key or click, with which a page may sound: asked for before the interface is there, which keeps every key to itself )
	const touched = new Promise<void>( ( done ) => { for ( const kind of [ 'keydown', 'pointerdown' ] ) addEventListener( kind, () => done(), { capture: true, once: true } ); } );
	// ( the game's interface over it )
	const over = query.has( 'ui' ) ? await ( await import( '../ui/OverWorld.ts' ) ).overWorld( { canvas, device, format, world, name, look, held: walker.held } ) : null;
	// ( what is heard; `sound=off`: nothing is, `sound`: with what is heard written over the picture )
	const sound = query.get( 'sound' ), heard = sound === 'off' ? null : new ( await import( './Heard.ts' ) ).Heard( world, { touched, way: () => walker.way, ...over } ), bout = heard && new ( await import( './Bout.ts' ) ).Bout( kit, world, heard ), meter = heard && new ( await import( './Meter.ts' ) ).Meter( heard, sound !== null );
	if ( heard ) {

		world.guests.push( heard );
		window.__HEARD__ = heard;
		// ( with an interface the keys are its own )
		if ( ! over ) addEventListener( 'keydown', ( { code, repeat } ) => {

			if ( repeat ) return;
			if ( code === 'KeyG' ) bout!.turn( look.time, look.eye[ 0 ], look.eye[ 2 ] );
			if ( code === 'KeyV' ) heard.sounds( 'warns', heard.beside( - 4, 4 ) );
			if ( code === 'KeyM' ) heard.silence();
			if ( code === 'KeyN' ) meter!.turn();

		} );

	}
	// ( the finished picture has the screen's own pixels, or `out` to each of the page's; `scale` of those are drawn )
	const number = ( key: string ): number | undefined => query.has( key ) ? Number( query.get( key ) ) : undefined;
	const loop: Loop = new Loop( stage, world, look, {
		rate: number( 'fps' ), between: query.has( 'between' ), out: number( 'out' ), drawn: number( 'scale' ), paused: query.has( 'paused' ), ...over,
		step() { walker.step( loop.time, look ); bout?.step( loop.time ); meter?.show(); if ( loop.shown ) says.textContent = over ? '' : walker.says( look, loop.missing, bout?.on ? 'a fight' : tries.name ); },
		loading( there ) { canvas.style.opacity = there === null ? '1' : '0'; says.textContent = there === null ? '' : `Loading ${ Math.round( 100 * there ) } %`; },
	} );
	// ( nobody looks before the beasts are there that one would see come )
	if ( haunted ) {

		loop.waits = true;
		canvas.style.opacity = '0';
		void haunted.opened.then( () => { loop.begins(); } );

	}
	loop.start();
	// ( with `watch` the page begins again, where the eye is, as soon as the world is another: tools/world/shape.mjs writes that file last )
	if ( query.has( 'watch' ) ) {

		const written = async (): Promise<string | null> => ( await fetch( `artifacts/world/${ name }/above.bin`, { method: 'HEAD', cache: 'no-store' } ) ).headers.get( 'last-modified' ), was = await written();
		setInterval( async () => { if ( await written() !== was ) location.search = new URLSearchParams( { ...Object.fromEntries( query ), ...walker.here() } ).toString(); }, 1500 );

	}

}
start().catch( ( error: Error ) => {

	says.textContent = error.message;
	console.error( error );

} );
