// A stand-in for the game: the little of it that the game's interface asks about (game/interface Play), made up.
//
// There is no game yet to give the interface its numbers, so this has a body that tires and hungers, a
// bag, a foe that bites, a neighbour who talks and trades, and parts of a house. None of its rules are
// the game's. Where one stands and looks is the page's: a film's (UiPage.ts) or the open world's
// (demos/open/Boot.ts), told by an `Eye`.
import type { PictureSpot } from '../../packages/ui/sentences.ts';
import type { Action, Building, Foe, Gain, Item, Near, Places, Play, Site, Talk, Trade } from '../../game/interface/data.ts';
import type { Ground } from './land.ts';
import told from './stand-in.json' with { type: 'json' };

/** Where one is on the land and which way one looks, and where a place of it is in the picture; `y` metres over its ground. */
export interface Eye { at: readonly [ number, number ]; facing: number; spot( x: number, z: number, y: number ): PictureSpot }
type Kind = keyof typeof told.items;
interface Has { of: Kind; count: number }
interface Beast extends Foe { rest: number }

const ITEMS = told.items as Record<Kind, { name: string; picture: string; kind: string; weight: number; worth: number; about: string; gives?: Partial<Record<Gain, number>> }>;
const row = ( key: string, many: number ) => Array.from( { length: many }, ( _, i ) => `${ key }${ i }` ), clamp = ( v: number ) => Math.min( 1, Math.max( 0, v ) );
/** what it takes to do a thing, a share of all one's breath; and how it comes back, a second */
/** how far ahead one builds, how much ground a part takes, and how much that may fall, metres */
const BUILDS = { ahead: 8, wide: 1.5, falls: 1.2 };
const BREATH = { sprint: 0.17, dodge: 0.22, attack: 0.12, back: 0.24 };

export class StandIn implements Play {

	/** every word that may come up in it, for the interface to know before they do */
	static readonly words = JSON.stringify( told );

	readonly body = { health: 1, stamina: 1, food: 0.74, water: 0.66, warmth: 0.86 };
	hurt: { from: number; since: number } | null = null;
	foes: Beast[] = [];
	locked: string | null = null;
	near: Near | null = null;
	readonly land: Play[ 'land' ];
	/** seconds that went by in it */
	time = 0;
	readonly sites = told.sites as unknown as readonly Site[];
	goal: Play[ 'goal' ] = null;
	readonly places: Places = { worn: Object.entries( told.worn ).map( ( [ id, [ name ] ] ) => ( { id, name } ) ), pack: row( 'p', 24 ), quick: row( 'q', 6 ) };
	quick = 'q0';
	talk: Talk | null = null;
	trade: Trade | null = null;
	building: Building | null = null;
	/** told by the page's interface what one got */
	got: ( name: string, picture: string, count: number ) => void = () => {};
	news: ( text: string ) => void = () => {};
	/** what is held down, for the page to walk by */
	readonly held = new Set<Action>();
	private readonly lie = new Map<string, Has>();
	private readonly eye: Eye;
	private by: 'tree' | 'person' | null = null;
	private cut = 0;
	private safe = 0;
	private since = 0;

	constructor( eye: Eye, land: Ground ) {

		this.eye = eye;
		this.land = { ...land, here: () => [ ...this.at, this.facing - Math.PI / 2 ], flag: () => this.goal && this.goal.id === null ? this.goal.at : null, plant: ( x, y ) => this.setGoal( [ x, y ] ) };
		const lay = ( at: string, of: Kind, count = 1 ) => this.lie.set( at, { of, count } );
		lay( 'weapon', 'sword' ); lay( 'tool', 'axe' ); lay( 'head', 'hat' );
		( [ [ 'spear', 1 ], [ 'bow', 1 ], [ 'robe', 1 ], [ 'pick', 1 ], [ 'wood', 18 ], [ 'stone', 14 ], [ 'bamboo', 9 ], [ 'rope', 5 ], [ 'mushroom', 7 ], [ 'coconut', 2 ], [ 'feather', 12 ] ] as const ).forEach( ( [ of, n ], i ) => lay( `p${ i }`, of, n ) );
		lay( 'q0', 'potion', 3 ); lay( 'q1', 'fish', 4 ); lay( 'q2', 'lantern' );
		( [ [ 'jade', 1 ], [ 'potion', 4 ], [ 'fish', 6 ], [ 'rope', 8 ], [ 'spear', 1 ], [ 'lantern', 2 ], [ 'bamboo', 20 ] ] as const ).forEach( ( [ of, n ], i ) => lay( `t${ i }`, of, n ) );

	}

	get at(): readonly [ number, number ] { return this.eye.at; }
	get facing(): number { return this.eye.facing; }
	get fighting(): boolean { return this.foes.some( ( f ) => f.health > 0 ); }

	step( dt: number ): void {

		const { body, held } = this;
		this.time += dt;
		this.since += dt;
		this.safe -= dt;
		const runs = held.has( 'sprint' ) && [ 'forward', 'back', 'left', 'right' ].some( ( a ) => held.has( a as Action ) ) && body.stamina > 0;
		body.stamina = clamp( body.stamina + ( runs ? - BREATH.sprint : this.since > 0.7 ? BREATH.back : 0 ) * dt );
		if ( runs ) this.since = 0;
		body.food = clamp( body.food - dt / 900 );
		body.water = clamp( body.water - dt / 700 );
		if ( this.hurt && ( this.hurt.since += dt ) > 3 ) this.hurt = null;
		this.work( dt );
		for ( const f of this.foes ) if ( f.health > 0 && ( f.rest -= dt ) <= 0 ) { f.rest = 2.9; this.bitten( 0.17, f.spot() ); }

	}

	/** What one stands beside, told by the page: a tree to cut, somebody to talk to, or nothing. */
	beside( what: 'tree' | 'person' | null, spot: () => PictureSpot ): void {

		const { near: t } = told;
		if ( what === this.by ) { if ( this.near ) this.near.spot = spot; return; }
		this.by = what;
		this.cut = 0;
		this.near = what && { name: what === 'tree' ? t.tree : t.person, spot, acts: [ { action: 'interact', does: what === 'tree' ? t.chop : t.talk, held: what === 'tree' ? 0 : undefined } ] };

	}

	/** A tree is cut for as long as the key is held down, and gives its wood each time it has been long enough. */
	private work( dt: number ): void {

		const { near, by } = this;
		if ( by !== 'tree' || ! near ) return;
		this.cut = this.held.has( 'interact' ) ? this.cut + dt / 1.5 : Math.max( 0, this.cut - dt * 3 );
		if ( this.cut >= 1 ) { this.cut = 0; this.give( 'wood', 3 ); }
		near.acts = [ { ...near.acts[ 0 ], held: this.cut } ];

	}

	/** A blow, from a place in the picture, that a dodge or a guard may have turned aside. */
	bitten( much: number, from: PictureSpot ): void {

		if ( this.safe > 0 ) return;
		this.body.health = clamp( this.body.health - much );
		this.hurt = { from: Math.atan2( from.y - 450, from.x - 800 ), since: 0 };

	}

	/** Who comes to fight: `spot` is over its head, or on its breast. */
	meet( id: string, at: readonly [ number, number ], spot: () => PictureSpot ): void { this.foes.push( { id, name: told.foe, health: 1, at, spot, rest: 2.4 } ); }

	act( action: Action, down: boolean ): void {

		if ( down ) this.held.add( action ); else this.held.delete( action );
		if ( ! down ) return;
		const { body, building } = this, tires = ( by: number ) => { if ( body.stamina < 0.02 ) return false; body.stamina = clamp( body.stamina - by ); this.since = 0; return true; };
		if ( building ) { if ( action === 'attack' ) this.stand( building ); return; }
		if ( action === 'dodge' && tires( BREATH.dodge ) ) this.safe = 0.6;
		if ( action === 'guard' && tires( BREATH.dodge / 2 ) ) this.safe = 0.8;
		if ( action === 'lock' ) this.locked = this.locked ? null : this.foes.find( ( f ) => f.health > 0 )?.id ?? null;
		if ( action === 'attack' && this.fighting && tires( BREATH.attack ) ) this.strike( this.foes.find( ( f ) => f.id === this.locked ) ?? this.foes[ 0 ] );
		if ( action === 'heal' ) { const at = [ ...this.places.quick, ...this.places.pack ].find( ( p ) => this.lie.get( p )?.of === 'potion' ); if ( at ) this.use( at ); }
		if ( action === 'build' ) this.build();
		if ( action === 'interact' && this.by === 'person' ) this.meetPerson();

	}

	private strike( f: Beast ): void {

		f.health = clamp( f.health - 0.13 );
		if ( f.health <= 0 ) { this.locked = null; this.foes = this.foes.filter( ( q ) => q !== f ); }

	}

	setGoal( to: string | readonly [ number, number ] | null ): void {

		const at = typeof to === 'string' ? this.sites.find( ( s ) => s.id === to )!.at : to;
		this.goal = at && { id: typeof to === 'string' ? to : null, at, spot: () => this.eye.spot( at[ 0 ], at[ 1 ], 12 ) };

	}

	// ---- things

	setQuick( place: string ): void { if ( this.quick === place ) this.use( place ); this.quick = place; }

	lies( place: string ): Item | null {

		const has = this.lie.get( place );
		return has ? { ...ITEMS[ has.of ], count: has.count, weight: ITEMS[ has.of ].weight * has.count } : null;

	}

	private kindOf( place: string ): string | null { return ( told.worn as unknown as Record<string, readonly [ string, string ]> )[ place ]?.[ 1 ] ?? null; }

	closed( from: string, to: string ): string | null {

		const thing = this.lies( from ), back = this.lies( to ), theirs = ( p: string ) => /^[tk]\d/.test( p ), only = this.kindOf( to ), own = this.kindOf( from );
		if ( theirs( from ) !== theirs( to ) ) return theirs( to ) ? told.mineOnly : told.theirsOnly;
		if ( only && thing?.kind !== only ) return told.only + only;
		return own && back && back.kind !== own ? told.only + own : null;

	}

	/** All that lies there, or so many of it: onto the same, into an empty place, or for what lay there. */
	move( from: string, to: string, many?: number ): void {

		const a = this.lie.get( from ), b = this.lie.get( to );
		if ( ! a || from === to ) return;
		const n = Math.min( many ?? a.count, a.count );
		if ( b && b.of !== a.of ) { if ( n === a.count ) { this.lie.set( to, a ); this.lie.set( from, b ); } return; }
		this.lie.set( to, { of: a.of, count: ( b?.count ?? 0 ) + n } );
		if ( n === a.count ) this.lie.delete( from ); else a.count -= n;

	}

	private room( of: Kind, places: readonly string[] ): string | undefined { return places.find( ( p ) => this.lie.get( p )?.of === of ) ?? places.find( ( p ) => ! this.lie.has( p ) ); }

	useOf( place: string ): 'use' | 'wear' | 'unwear' | null {

		const it = this.lies( place );
		if ( ! it ) return null;
		return this.kindOf( place ) ? 'unwear' : it.kind === '药品' || it.kind === '食物' ? 'use' : this.places.worn.some( ( w ) => this.kindOf( w.id ) === it.kind ) ? 'wear' : null;

	}

	use( place: string ): void {

		const has = this.lie.get( place ), use = this.useOf( place ), { trade, body } = this;
		if ( ! has ) return;
		if ( trade ) {

			// (once puts one of it on the table, or takes it back)
			const side = place[ 0 ], to = side === 'g' ? this.places.pack : side === 'k' ? trade.theirs : side === 't' ? trade.take : trade.give, at = this.room( has.of, to );
			if ( at ) this.move( place, at, 1 );

		} else if ( use === 'wear' ) this.move( place, this.places.worn.find( ( w ) => this.kindOf( w.id ) === ITEMS[ has.of ].kind )!.id );
		else if ( use === 'unwear' ) { const at = this.places.pack.find( ( p ) => ! this.lie.has( p ) ); if ( at ) this.move( place, at ); }
		else if ( use === 'use' ) {

			const g = ITEMS[ has.of ].gives ?? {};
			body.health = clamp( body.health + ( g.health ?? 0 ) / 100 );
			body.food = clamp( body.food + ( g.food ?? 0 ) / 100 );
			this.drop( place );

		}

	}

	/** One of it is gone. */
	drop( place: string ): void { const has = this.lie.get( place ); if ( has && -- has.count < 1 ) this.lie.delete( place ); }

	/** So many of it more, where there is room. */
	give( of: Kind, count: number ): void {

		const at = this.room( of, [ ...this.places.quick.filter( ( q ) => this.lie.get( q )?.of === of ), ...this.places.pack ] );
		if ( ! at ) return;
		this.lie.set( at, { of, count: ( this.lie.get( at )?.count ?? 0 ) + count } );
		this.got( ITEMS[ of ].name, ITEMS[ of ].picture, count );

	}

	private has( of: Kind ): number { return [ ...this.places.pack, ...this.places.quick ].reduce( ( t, p ) => t + ( this.lie.get( p )?.of === of ? this.lie.get( p )!.count : 0 ), 0 ); }

	get burden(): { now: number; most: number } { return { now: [ ...this.places.pack, ...this.places.quick, ...this.places.worn.map( ( w ) => w.id ) ].reduce( ( t, p ) => t + ( this.lies( p )?.weight ?? 0 ), 0 ), most: 80 }; }

	gain( of: Gain, from: string | null ): number {

		const { body } = this, thing = from === null ? undefined : this.lie.get( from ), gives = thing ? ITEMS[ thing.of ].gives?.[ of ] ?? 0 : 0, use = from === null ? null : this.useOf( from );
		if ( of === 'health' || of === 'food' ) return Math.min( 100, body[ of ] * 100 + ( use === 'use' ? gives : 0 ) );
		return this.places.worn.reduce( ( t, w ) => t + ( use === 'wear' && this.kindOf( w.id ) === ITEMS[ thing!.of ].kind ? gives : ITEMS[ this.lie.get( w.id )?.of ?? 'wood' ].gives?.[ of ] ?? 0 ), 0 );

	}

	// ---- people

	meetPerson(): void {

		const { talk: t } = told, says = ( text: string, after = 1.6 ) => { this.talk!.thinks = true; this.later( after, () => { if ( this.talk ) Object.assign( this.talk, { says: text, thinks: false } ); } ); };
		let free = 0;
		this.talk = { by: t.by, says: t.start, thinks: false, offers: t.offers, leave: () => { this.talk = null; }, say: () => says( t.free[ free ++ % t.free.length ], 2.4 ), answer: ( id ) => {

			if ( id === 'trade' ) { this.deal(); return; }
			if ( id === 'help' ) this.setGoal( 'den' );
			says( t.offers.find( ( o ) => o.id === id )!.answer!, 0.9 );

		} };

	}

	private waits: { left: number; then: () => void }[] = [];
	private later( seconds: number, then: () => void ): void { this.waits.push( { left: seconds, then } ); }
	/** What goes on while a page or a talk is open too. */
	pass( dt: number ): void {

		for ( const w of this.waits ) w.left -= dt;
		const due = this.waits.filter( ( w ) => w.left <= 0 );
		this.waits = this.waits.filter( ( w ) => w.left > 0 );
		for ( const w of due ) w.then();

	}

	deal(): void {

		const { trade: t } = told, give = row( 'g', 4 ), take = row( 'k', 4 ), theirs = row( 't', 12 ), sum = ( of: readonly string[] ) => of.reduce( ( s, p ) => { const it = this.lies( p ); return s + ( it ? it.count * ( it.worth ?? 0 ) : 0 ); }, 0 );
		const all = ( from: readonly string[], to: readonly string[] ) => { for ( const p of from ) { const has = this.lie.get( p ), at = has && this.room( has.of, to ); if ( at ) this.move( p, at ); } };
		let done = false;
		this.trade = {
			by: t.by, theirs, give, take,
			get given() { return sum( give ); }, get asked() { return sum( take ); },
			get thinks() { const a = sum( give ), b = sum( take ); return ! a && ! b ? done ? t.done : t.start : ! b ? t.none : a < b * 0.6 ? t.far : a < b ? t.near : a > b * 1.3 + 4 ? t.much : t.good; },
			get barred() { return ! sum( take ) ? t.barredNone : sum( give ) < sum( take ) ? t.barredLess : null; },
			deal: () => { all( give, theirs ); all( take, this.places.pack ); done = true; },
			leave: () => { all( give, this.places.pack ); all( take, theirs ); this.trade = null; },
		};

	}

	// ---- a house

	build(): void {

		const { build: b } = told, kinds = Object.entries( b.kinds ).map( ( [ id, name ] ) => ( { id, name } ) ), self = this;
		const parts = ( kind: string ) => ( b.parts as unknown as Record<string, [ string, string, string, Partial<Record<Kind, number>> ][]> )[ kind ].map( ( [ id, name, picture, costs ] ) => ( { id, name, picture, costs: Object.entries( costs ).map( ( [ of, n ] ) => ( { name: ITEMS[ of as Kind ].name, picture: ITEMS[ of as Kind ].picture, of: n!, have: this.has( of as Kind ) } ) ) } ) );
		const now = { kind: 'wall', part: 'stoneWall' };
		this.building = {
			kinds, get kind() { return now.kind; }, get part() { return now.part; }, get parts() { return parts( now.kind ); },
			setKind( id ) { now.kind = id; now.part = parts( id )[ 0 ].id; }, setPart( id ) { now.part = id; },
			spot: () => this.ground(), get spread() { return self.ground().r; },
			get barred() { return this.parts.find( ( p ) => p.id === now.part )!.costs.some( ( c ) => c.have < c.of ) ? b.short : self.ground().ahead ? null : b.steep; },
			leave: () => { this.building = null; },
		};

	}

	/** Where a part would stand, `r` how large what it takes of the ground looks there; and nothing stands on what is steep or under water. */
	private ground(): PictureSpot {

		const { eye: { at, facing, spot }, land } = this, x = at[ 0 ] + Math.sin( facing ) * BUILDS.ahead, z = at[ 1 ] - Math.cos( facing ) * BUILDS.ahead, s = spot( x, z, 0 );
		const falls = Math.abs( land.ground( x + 2, z ) - land.ground( x - 2, z ) ) + Math.abs( land.ground( x, z + 2 ) - land.ground( x, z - 2 ) );
		return { ...s, r: s.r * BUILDS.wide, ahead: s.ahead && falls < BUILDS.falls * 2 && land.ground( x, z ) > 0.1 };

	}

	private stand( b: Building ): void {

		if ( b.barred ) return;
		const part = b.parts.find( ( p ) => p.id === b.part )!;
		for ( const c of part.costs ) {

			let left = c.of;
			for ( const p of [ ...this.places.pack, ...this.places.quick ] ) while ( left && this.lies( p )?.name === c.name ) { this.drop( p ); left --; }

		}
		this.news( `${ part.name } ${ told.done }` );

	}

}
