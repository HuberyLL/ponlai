// Beasts of legend that live in the open world.
//
// A world that says where they live ( haunts.json, from game/content/places/haunts.ts ) has them there by itself: `Haunted` lets those live that are
// near enough to the eye to be seen, each of them brought in the background and a few at a time. Nobody ever sees one come or go: it is put there, and taken
// away again, only while it is too small to see, outside the picture or behind a mountain. Where they begin follows from the haunt and the
// world's clock. What is large and flies goes wide rounds over its mountain or its shore, high enough to be seen from kilometres away.
//
// `world.html?beasts` has all of them round the place where the eye first stands instead, `beasts=phoenix,baihu` some, `beasts=animals` the animals of the Shan Hai Jing
// in their herds, flocks and shoals, each kind where it is at home ( game/content/beasts/Creatures.ts ), and `beasts=off` none at all. They go about there by themselves
// ( packages/beasts/ ): round the trees and the stones, not into the water, and over the woods those that fly.
import { CREATURES, type CreatureCard } from '../../game/content/index.ts';
import { largeOf, livesOf, type Lair } from '../../game/content/places/living.ts';
import type { BeastBody, Haunt as Land } from '../../packages/beasts/index.ts';
import { BUFFER, type GpuBuffer, type Kit } from '../../packages/render/detail/index.ts';
import { Footing, Happens, type Guest, type Moment, type OpenWorld } from '../../packages/world/index.ts';
import { BEASTS, bodiesOf, builtOf, Herd, STEP, type Living } from '../beasts/Herd.ts';

/** What the land is like where each of them is at home: how high over the sea it lies ( m ), how much of a wood is there, and how steep it is. */
type Like = ReturnType<Footing[ 'like' ]>;
const HOMES: Readonly<Record<CreatureCard[ 'lives' ], ( like: Like ) => boolean>> = {
	'wood': ( { wooded } ) => wooded > 0.3,
	'grass': ( { over, wooded, steep } ) => over > 3 && wooded < 0.15 && steep < 0.3,
	'hill': ( { over, steep } ) => over > 8 && steep > 0.25,
	'shore': ( { over } ) => over > 0.5 && over < 5,
	'sea': ( { over } ) => over < - 5,
	'over the sea': ( { over } ) => over < - 1.5,
};

export class Wild implements Guest {

	/** whether all that grows on them is there */
	ready = false;
	private readonly dressing: () => void;
	private left = 0;
	private eye: Moment[ 'view' ][ 'eye' ] = [ 0, 0, 0 ];

	constructor( private readonly world: OpenWorld, private readonly herd: Herd, private readonly footing: Footing ) {

		let begin = (): void => {};
		void new Promise<void>( ( done ) => { begin = done; } ).then( () => herd.dress( () => this.eye ) ).then( () => { this.ready = true; } );
		this.dressing = begin;

	}

	/** Where one of them is now, and how large it is to look at; null: it is not there yet. */
	whereIs( name: string ): { at: readonly number[]; heading: number; size: number } | null {

		const one = this.herd.living.find( ( b ) => b.name === name );
		return one ? { at: one.shown, heading: one.life.heading(), size: one.life.size } : null;

	}

	find( { step, still }: Moment ): void {

		const { herd, world } = this;
		this.eye = still.eye;
		if ( herd.living.length === 0 ) {

			// ( not before the ground and the trees are there )
			if ( ! world.tiles.settled || world.things.missing ) return;
			herd.begin( herd.homes( still.eye[ 0 ], still.eye[ 2 ], ( name, x, z ) => ! ( name in CREATURES ) || HOMES[ CREATURES[ name ].lives ]( this.footing.like( x, z ) ) ) );
			this.dressing();

		}
		this.left += step;
		while ( this.left >= STEP ) { herd.goOn(); this.left -= STEP; }
		herd.show( this.left / STEP );

	}

	destroy(): void {}

}
export async function wild( kit: Kit, world: OpenWorld, asked: string ): Promise<readonly Guest[]> {

	const names = asked ? ( asked === 'animals' ? Object.keys( CREATURES ) : asked.split( ',' ) ).flatMap( ( name ) => Array<string>( name in CREATURES ? CREATURES[ name ].together[ 1 ] : 1 ).fill( name ) ) : BEASTS, bodies = await bodiesOf( names ), footing = new Footing( world ), herd = new Herd( kit, world, bodies, footing );
	return [ new Wild( world, herd, footing ), ...herd.guests ];

}

type Vec = [ number, number, number ];
type Start = Parameters<Herd[ 'begin' ]>[ 0 ][ number ];

/** so many pixels are too few to be seen in a picture that moves, and so far off haze hides whatever there is, metres */
const UNSEEN = 1.5, HAZE = 24000;
/** how many haunts there are life in at a time, and how many of them are on their way at once; how far off one swims that is still seen in the water, metres */
const MOST = 14, COMING = 2, UNDER_WATER = 220;
/** so many times as far off as it comes one may go again */
const GOES = 1.3;
/** for how long a page waits for those round about before it is shown, a tool, and a page whose eye has leapt, where the ground itself is only coming, milliseconds */
const PATIENCE = [ 15000, 60000, 3000 ];
/** and for how long one has to be in sight of an eye that goes past to be brought, seconds */
const PASSING = 12;
/** how far the eye leaps and does not go, metres from one picture to the next */
const LEAP = 400;
/** so long one that is alone with nobody looking stays about one part of its haunt, seconds */
const STAYS = 1500;
/** how long its wing or its body has to be for one that flies to go round high over its haunt, metres */
const SOARS = { bird: 2.4, long: 11 };

/** whoever has one of each make between them: a coat of hair and one of feathers, scales, fins and the hard plates of a belly */
const MAKES = [ 'phoenix', 'luoyu', 'qilin' ];

/** Chance by two numbers, 0 to 1. */
const lot = ( a: number, b: number ): number => { let h = Math.imul( a + 1, 0x9e3779b1 ) ^ Math.imul( b + 7, 0x85ebca77 ); h = Math.imul( h ^ h >>> 15, 0x2c1b3c6d ); h = Math.imul( h ^ h >>> 12, 0x297a2d39 ); return ( ( h ^ h >>> 15 ) >>> 0 ) / 4294967296; };

/** The wide way round over a haunt of one that flies and is large, and the land under it, which is as high there as keeps it on that way. */
class Round {

	readonly land: Land;
	private readonly highs: number[];
	private readonly side: number;
	private readonly wide: number;
	private readonly turns: number;

	/** `lifts`: how high over the land under it one begins by itself; `over`: how high over what is highest on its way it goes. */
	constructor( private readonly haunt: Lair, seed: number, large: number, lifts: number, over: number, footing: Footing ) {

		const N = 72, a = 2 * Math.PI / N;
		this.side = lot( seed, 1 ) < 0.5 ? 1 : - 1;
		this.turns = 2 * Math.PI * lot( seed, 2 );
		this.wide = Math.max( 0.72 * haunt.reach, 1.6 * large );
		const tops = Array.from( { length: N }, ( _, k ) => { const [ x, z ] = this.on( k * a ); return footing.tops( x, z ); } ), most = Math.max( ...tops ), at = ( of: readonly number[], k: number ): number => of[ ( k + N ) % N ];
		// ( it follows the land slowly, close enough for its size to be read against the mountain )
		let highs = tops.map( ( _, k ) => Math.max( ...[ - 5, - 4, - 3, - 2, - 1, 0, 1, 2, 3, 4, 5 ].map( ( o ) => at( tops, k + o ) ) ) ).map( ( high ) => high + 0.12 * ( most - high ) + over );
		for ( let turn = 0; turn < 3; turn ++ ) highs = highs.map( ( _, k ) => [ - 3, - 2, - 1, 0, 1, 2, 3 ].reduce( ( sum, o ) => sum + at( highs, k + o ), 0 ) / 7 );
		this.highs = highs;
		this.land = { ground: footing.ground, tops: ( x, z ) => Math.max( footing.tops( x, z ), this.high( Math.atan2( x - haunt.x, z - haunt.z ) ) - lifts ), water: footing.water, fits: footing.fits };

	}

	/** A place on it, by the angle it is seen at from the middle. */
	private on( a: number ): [ number, number ] { const r = this.wide * ( 0.84 + 0.16 * Math.sin( 2 * a + this.turns ) ); return [ this.haunt.x + Math.sin( a ) * r, this.haunt.z + Math.cos( a ) * r ]; }
	private high( a: number ): number { const { highs } = this, n = highs.length, k = ( a / 2 / Math.PI % 1 + 1 ) % 1 * n, i = Math.floor( k ), u = k - i; return highs[ i % n ] * ( 1 - u ) + highs[ ( i + 1 ) % n ] * u; }

	/** Where one is at a second of the clock that has gone round all the time, and those of its flock behind it. */
	starts( many: number, time: number, speed: number, apart: number ): Start[] {

		const a = this.turns + this.side * time * speed / this.wide, [ x, z ] = this.on( a ), [ p, q ] = this.on( a + this.side * 0.02 ), heading = Math.atan2( p - x, q - z );
		return Array.from( { length: many }, ( _, k ) => { const back = Math.ceil( k / 2 ) * apart, beside = ( k % 2 ? 1 : - 1 ) * back, at = { x: x - Math.sin( heading ) * back + Math.cos( heading ) * beside, z: z - Math.cos( heading ) * back - Math.sin( heading ) * beside }; return { ...at, heading, home: at }; } );

	}

	/** One step along it. */
	goes( one: Living ): boolean {

		const [ x, y, z ] = one.life.place(), a = Math.atan2( x - this.haunt.x, z - this.haunt.z ) + this.side * Math.max( 0.16, 3 * one.life.size / this.wide ), [ p, q ] = this.on( a ), flat = Math.hypot( p - x, q - z ) || 1;
		one.life.goes( STEP, { way: [ ( p - x ) / flat, Math.max( - 0.16, Math.min( 0.35, ( this.high( a ) - y ) / flat ) ), ( q - z ) / flat ], pace: 'trot', goal: null } );
		return true;

	}

}

/** One haunt with life in it, or on its way there. `hides`: it is all there, and nobody is to see it come. */
interface Camp { haunt: Lair; k: number; state: 'comes' | 'hides' | 'there'; bodies: BeastBody[] | null; herd: Herd | null; round: Round | null; dressing: boolean; left: number; shown: number }

export class Haunted implements Guest {

	/** done once those are there that are seen from where the eye first is: until then nobody is to look */
	readonly opened: Promise<void>;
	private opens: () => void = () => {};
	/** whether they may come and go before everybody's eyes, for there is no picture before this one: the page has just begun, or the eye has leapt */
	private free = true;
	private readonly camps = new Map<number, Camp>();
	/** haunts where nobody can live, kinds whose files are not there */
	private readonly empty = new Set<number>();
	private readonly lost = new Set<string>();
	private readonly footing: Footing;
	private fires: Happens | null = null;
	private eye: Vec | null = null;
	private count = 0;
	/** how fast the eye goes, m/s */
	private speed = 0;
	private readonly toClip: GpuBuffer;

	/** `first`: one of every make is shown for a moment before the page is, so that no shader has to be built while somebody plays. */
	constructor( private readonly kit: Kit, private readonly world: OpenWorld, private readonly haunts: readonly Lair[], private readonly first: boolean ) {

		this.opened = new Promise( ( done ) => { this.opens = done; } );
		this.footing = new Footing( world );
		this.toClip = kit.buffer( 'beasts, a map that nobody sees', 64, BUFFER.UNIFORM | BUFFER.COPY_DST );

	}

	get ready(): boolean { return ! this.free; }

	/** From now on somebody looks. */
	private begins(): void {

		clearTimeout( this.patience );
		this.patience = undefined;
		this.free = false;
		this.open = true;
		this.opens();

	}
	private open = false;
	private patience: ReturnType<typeof setTimeout> | undefined;

	/** Where one of a kind is now, and how large it is to look at; null: none is there. */
	whereIs( name: string ): { at: readonly number[]; heading: number; size: number } | null {

		for ( const { herd, state } of this.camps.values() ) { const one = state === 'there' && herd?.living.find( ( b ) => b.name === name ); if ( one ) return { at: one.shown, heading: one.life.heading(), size: one.life.size }; }
		return null;

	}

	/** Who lives now, for a tool. */
	tell(): string[] { return [ ...this.camps.values() ].map( ( { haunt: { kind, many, x, z }, state, herd } ) => `${ many } ${ kind } ${ state } at ${ herd?.living[ 0 ]?.shown.map( Math.round ).join( ' ' ) ?? `${ x } ${ z }` }` ); }

	find( now: Moment ): void {

		const { world, camps } = this, { step, still } = now, { eye } = still, last = this.eye;
		this.eye = [ ...eye ];
		this.count ++;
		const went = last ? Math.hypot( eye[ 0 ] - last[ 0 ], eye[ 1 ] - last[ 1 ], eye[ 2 ] - last[ 2 ] ) : 0;
		if ( went > LEAP ) this.free = true;
		if ( this.free ) this.speed = 0;
		else if ( step > 0 ) this.speed += ( went / step - this.speed ) * Math.min( 1, step );
		for ( const camp of camps.values() ) this.lives( camp, now );
		// ( not before the ground and the trees are there, where all come at once )
		if ( this.free && ( ! world.tiles.settled || world.things.missing > 0 ) ) return;
		// ( who has not come in so long comes later, unseen like all the others )
		if ( this.free ) this.patience ??= setTimeout( () => { this.begins(); }, PATIENCE[ this.first ? this.open ? 2 : 0 : 1 ] );
		const wanted = this.free || this.count % 8 === 0 ? this.wants( eye, still.focal ) : null;
		// ( of what takes a while to make one a picture )
		const born = [ ...camps.values() ].find( ( c ) => c.bodies && ! c.herd );
		if ( born ) this.born( born, now );
		for ( const camp of camps.values() ) {

			// ( the page was opened without them: nobody is to see them any more )
			if ( camp.k < 0 && ! this.free && camp.herd && ! camp.dressing ) this.takes( camp );
			else if ( camp.state === 'hides' && ( this.free || this.unseen( camp, now ) ) ) this.shows( camp );
			else if ( camp.k < 0 && camp.state === 'there' && ++ camp.shown > 24 && world.lit ) this.takes( camp );

		}
		if ( ! wanted ) return;
		const nears = new Set( wanted.slice( 0, MOST ) );
		for ( const camp of [ ...camps.values() ] ) if ( camp.k >= 0 && camp.state !== 'comes' && ! nears.has( camp.k ) && ( camp.state === 'hides' || this.free || this.leaves( camp, now ) ) ) this.takes( camp );
		let coming = [ ...camps.values() ].filter( ( c ) => c.state === 'comes' ).length;
		if ( this.first && this.free && ! this.tried ) { this.tried = true; coming ++; this.comes( { kind: 'all makes', x: eye[ 0 ], z: eye[ 2 ], many: 3, reach: 0 }, - 1, MAKES ); }
		for ( const k of nears ) if ( ! camps.has( k ) && coming < ( this.free ? 4 : COMING ) && camps.size < 1.5 * MOST ) { coming ++; this.comes( this.haunts[ k ], k ); }
		if ( this.free && camps.size === [ ...nears ].filter( ( k ) => camps.has( k ) ).length && [ ...camps.values() ].every( ( c ) => c.state === 'there' ) && [ ...nears ].every( ( k ) => camps.has( k ) ) ) this.begins();

	}
	private tried = false;

	/** From how far off one of a haunt is seen, metres. */
	private sight( { kind }: Lair, focal: number ): number { return livesOf( kind ) === 'sea' && kind !== 'kun' ? UNDER_WATER : Math.min( HAZE, largeOf( kind ) * focal / UNSEEN ); }

	/** The haunts that may be seen from where the eye is, by their numbers, those first that fill the most of the picture. */
	private wants( eye: Readonly<Vec>, focal: number ): number[] {

		const all: { k: number; much: number }[] = [];
		this.haunts.forEach( ( haunt, k ) => {

			if ( this.empty.has( k ) || this.lost.has( haunt.kind ) ) return;
			const far = Math.max( 0, Math.hypot( haunt.x - eye[ 0 ], haunt.z - eye[ 2 ] ) - haunt.reach );
			// ( whoever flies past a small one in a moment does not see it, and it takes a while to bring )
			const sight = this.sight( haunt, focal );
			if ( far < 1.15 * sight && ( sight > PASSING * this.speed || this.camps.has( k ) ) ) all.push( { k, much: largeOf( haunt.kind ) / ( far + 120 ) } );

		} );
		return all.sort( ( a, b ) => b.much - a.much ).map( ( { k } ) => k );

	}

	/** Brings the bodies that live in a haunt. */
	private comes( haunt: Lair, k: number, kinds: readonly string[] = Array<string>( haunt.many ).fill( haunt.kind ) ): void {

		const camp: Camp = { haunt, k, state: 'comes', bodies: null, herd: null, round: null, dressing: false, left: 0, shown: 0 };
		this.camps.set( k, camp );
		// ( the bodies are not part of the assets release yet: without them nobody lives there )
		bodiesOf( kinds ).then( ( bodies ) => { camp.bodies = bodies; }, () => { this.lost.add( haunt.kind ); this.camps.delete( k ); } );

	}

	/** Puts them where they are at this second, still unseen, and has what grows on them brought. */
	private born( camp: Camp, { time, still: { eye, toward } }: Moment ): void {

		const { kit, world, footing, camps } = this, { haunt: { kind, x, z, many, reach }, k } = camp, bodies = camp.bodies!, seed = Math.abs( Math.round( x * 31 + z * 17 ) ), flat = Math.hypot( toward[ 0 ], toward[ 2 ] ) || 1;
		if ( k < 0 ) {

			// ( the first of them high before the eye, where its wings do not fill the picture, the next near it, the last on the ground between them )
			const at = [ 42, 7, 18 ].map( ( far ) => ( { x: eye[ 0 ] + toward[ 0 ] / flat * far, z: eye[ 2 ] + toward[ 2 ] / flat * far } ) ), under = ( downs: readonly number[] ) => ( p: number, q: number ): number => { const far = at.map( ( { x, z } ) => Math.hypot( p - x, q - z ) ); return eye[ 1 ] - downs[ far.indexOf( Math.min( ...far ) ) ]; };
			camp.herd = new Herd( kit, world, bodies, { ground: under( [ 60, 60, 3 ] ), tops: under( [ 33, 1, 3 ] ) }, true );
			camp.herd.begin( at.map( ( one ) => ( { ...one, heading: 1, home: one } ) ) );
			return this.dresses( camp );

		}
		const head = builtOf( bodies[ 0 ] ) as { plan: string; swims?: string; wet?: boolean; long?: number; wings?: { long: number }[] }, { plan, long = 0, wings = [] } = head, wing = wings[ 0 ]?.long ?? 0;
		if ( head.wet && footing.like( x, z ).over > - 5 ) { this.empty.add( k ); camps.delete( k ); return; }
		if ( plan === 'bird' ? wing >= SOARS.bird : plan === 'long' && ! head.wet && head.swims !== 'snake' && long >= SOARS.long ) {

			// ( how high over the land under it one begins by itself, as Life.ts has it )
			const bird = plan === 'bird', lifts = bird ? 4 * wing : 1.3 * Math.max( 0.32 * long, 0.8 * wing ), large = Math.max( long, 2 * wing );
			camp.round = new Round( camp.haunt, seed, large, lifts, bird ? 40 + 3 * wing : 50 + 0.5 * long, footing );
			camp.herd = new Herd( kit, world, bodies, camp.round.land, true );
			camp.herd.begin( camp.round.starts( many, time, bird ? 4.2 * Math.sqrt( wing ) : 1.6 * Math.sqrt( long ), 1.4 * large ), seed );

		} else {

			// ( about one part of their haunt for a while, and the next time they are brought about another )
			const stay = Math.floor( time / STAYS ), a = 2 * Math.PI * lot( seed, stay + 3 ), far = 0.55 * reach * Math.sqrt( lot( seed, stay + 1009 ) ), at = [ x + Math.sin( a ) * far, z + Math.cos( a ) * far ] as const, home = HOMES[ livesOf( kind ) ], suits = ( _: string, p: number, q: number ): boolean => home( footing.like( p, q ) ), here = suits( kind, ...at ) ? at : [ x, z ] as const;
			camp.herd = new Herd( kit, world, bodies, footing, true );
			camp.herd.begin( camp.herd.homes( ...here, suits ), seed );

		}
		this.dresses( camp );

	}

	/** What grows on them, and the shaders that draw them, all of it in the background. */
	private dresses( camp: Camp ): void {

		const herd = camp.herd!;
		camp.dressing = true;
		// ( the thinnest coat will do until a picture asks for more )
		void herd.dress( () => this.eye ?? [ 0, 0, 0 ] ).then( () => this.shaded( herd ) ).then( () => { camp.dressing = false; camp.state = 'hides'; }, ( error: Error ) => { console.warn( `beasts: ${ camp.haunt.kind }: ${ error.message }` ); camp.dressing = false; this.lost.add( camp.haunt.kind ); this.takes( camp ); } );

	}

	/** Has all steps of the card begun that their shade is drawn by. A picture waits for a shader that it is the first to ask for, and would stand still meanwhile; here nothing is drawn, and only the steps are asked for. */
	private async shaded( { guests: [ beasts ], living }: Herd ): Promise<void> {

		const { kit, toClip } = this, needs: { comes: Promise<void> | null }[] = [], { submit } = kit, matrix = new Float32Array( 16 ), holds = living.map( () => true );
		kit.submit = ( label, encode ) => { const { encoder } = kit.encoded( label ); encode( encoder ); needs.push( ...( encoder as unknown as { needs: typeof needs } ).needs ); };
		try {

			for ( let k = 0; k < 4; k ++ ) {

				const map = { toClip, matrix, rows: toClip, flat: 1e-4, k };
				beasts.pick?.( map, holds );
				kit.submit( 'beasts, asked for', ( encoder ) => { const pass = encoder.beginRenderPass( { colorAttachments: [] } ); beasts.cast?.( pass, map, holds ); } );

			}

		} finally { kit.submit = submit; }
		await Promise.all( needs.map( ( n ) => n.comes ) );

	}

	/** One picture's way on for those of a haunt. */
	private lives( camp: Camp, now: Moment ): void {

		const { herd, round, dressing, state } = camp;
		if ( ! herd ) return;
		camp.left += now.step;
		while ( camp.left >= STEP ) { herd.goOn( round ? ( one ) => one === herd.living[ 0 ] && round.goes( one ) : undefined ); camp.left -= STEP; }
		herd.show( camp.left / STEP );
		// ( who is not among the world's guests yet is told by nobody else how near the eye is, by which their coat grows )
		if ( dressing && state === 'comes' ) herd.guests[ 0 ].find?.( now );

	}

	private shows( camp: Camp ): void {

		const { guests } = this.world;
		camp.state = 'there';
		guests.splice( guests.indexOf( this ) + 1, 0, ...camp.herd!.guests );
		this.burn();

	}

	private takes( camp: Camp ): void {

		const { guests } = this.world, herd = camp.herd!;
		for ( const one of herd.guests ) { const k = guests.indexOf( one ); if ( k >= 0 ) guests.splice( k, 1 ); }
		this.camps.delete( camp.k );
		this.burn();
		herd.destroy();

	}

	/** What burns on all who are there, told to the one that draws it, who comes after them among the guests. */
	private burning = 0;
	private burn(): void {

		const { guests } = this.world, all = [ ...this.camps.values() ].flatMap( ( { state, herd } ) => state === 'there' ? herd!.burns : [] );
		if ( ! all.length && ! this.burning ) return;
		if ( ! this.fires ) { this.fires = new Happens( this.kit, this.world ); guests.push( this.fires ); }
		this.burning = all.length;
		this.fires.happen( all );

	}

	/** Whether nobody can see any of them now. */
	private unseen( { haunt: { kind }, herd }: Camp, { still }: Moment ): boolean {

		const large = largeOf( kind );
		return herd!.living.every( ( { shown } ) => this.hidden( shown, large, still ) );

	}
	private leaves( camp: Camp, now: Moment ): boolean {

		const [ x, , z ] = camp.herd!.living[ 0 ].shown, { eye, focal } = now.still;
		return Math.hypot( x - eye[ 0 ], z - eye[ 2 ] ) > GOES * this.sight( camp.haunt, focal ) * 0.8 && this.unseen( camp, now );

	}

	/** Whether something so large at a place is too small to be seen, outside the picture, or behind the land. */
	private hidden( [ x, y, z ]: Readonly<Vec>, large: number, { eye, focal, clip }: Moment[ 'still' ] ): boolean {

		const dx = x - eye[ 0 ], dy = y - eye[ 1 ], dz = z - eye[ 2 ], far = Math.hypot( dx, dy, dz ), near = far - large;
		if ( near > HAZE || large * focal < UNSEEN * near ) return true;
		if ( near < 0 ) return false;
		// ( with room beside the picture for its shade, and for an eye that turns )
		const reach = 1.5 * large + 15 + 0.12 * far;
		for ( let side = 0; side < 4; side ++ ) {

			const axis = side >> 1, way = side & 1 ? - 1 : 1, [ a, b, c ] = [ 0, 4, 8 ].map( ( o ) => clip[ o + 3 ] + clip[ o + axis ] * way );
			if ( a * dx + b * dy + c * dz < - reach * Math.hypot( a, b, c ) ) return true;

		}
		const sea = this.world.cooked.sea ?? - 1e4, steps = Math.min( 96, Math.ceil( far / 60 ) );
		for ( let k = 1; k < steps; k ++ ) { const t = k / steps; if ( this.footing.like( eye[ 0 ] + dx * t, eye[ 2 ] + dz * t ).over + sea > eye[ 1 ] + ( dy + large ) * t + 12 ) return true; }
		return false;

	}

	destroy(): void { clearTimeout( this.patience ); for ( const camp of [ ...this.camps.values() ] ) if ( camp.herd && ! camp.dressing ) this.takes( camp ); this.toClip.destroy(); }

}

/** Those that live in a world, by its file of haunts; null where there is none. */
export async function haunted( kit: Kit, world: OpenWorld, place: string, first: boolean ): Promise<Haunted | null> {

	const file = await fetch( `${ place }haunts.json` ).catch( () => null );
	if ( ! file?.ok || ! /json/.test( file.headers.get( 'content-type' ) ?? '' ) ) return null;
	return new Haunted( kit, world, await file.json() as Lair[], first );

}
