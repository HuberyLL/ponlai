// Fights on the beasts' page: whom one casts a spell at or strikes, and what that makes of him; and two that fight by themselves, from afar,
// as those do who have spells.
//
// It is for looking at the moves and no more: a real fight, with its minds, its wounds and what is drawn of a move, is the game's. Whoever is
// struck reels or flinches, by how hard it was and how large who did it, unless he wards it off or is no longer where it was sent; and one is
// not moved by the blow of another far smaller than it.
import { chances, passerOf, struckAt, type Steered, type Tuned } from '../../packages/beasts/index.ts';
import { FIGHTS } from '../../game/content/index.ts';
import { Spells, type One } from './Spells.ts';

/** its three spells, and what it does to whoever is right before it */
export type Blow = 0 | 1 | 2 | 3 | 'dodge' | 'slips' | 'wards' | 'reels' | 'flinches' | 'prowls' | 'backs';
const clamp = ( x: number, most: number ): number => Math.max( - most, Math.min( most, x ) );

/** how far off somebody may be to be struck at: of its own size; how near any of it has to come to any of him for a blow of its body, of its size too ( both have flesh about their bones ), or for one of a tail with its hair or of a body that comes down so hard that the ground shakes; and how much smaller one may be whose blow still tells */
const SEES = 24, TOUCHES = 0.62, WIDER: Partial<Record<string, number>> = { tail: 0.75, heels: 0.9 }, TELLS = 0.35;
/** how hard each strikes, of a blow that throws one of its own size back a step: less than `STINGS` only stings; and its three spells */
const HARD: Partial<Record<string, number>> = { jaws: 0.62, paw: 0.5, talons: 0.9, paws: 1.2, horns: 1.35, body: 1.3, heels: 1.35, tail: 1.1 }, STINGS = 0.8, SPELLS = [ 0.55, 0.7, 1.15 ];

/** Of two that fight by themselves. How far apart they keep, beyond how far each reaches ( of their sizes; and of that for one in the air, whose wings and tail are no part of the way between them, only so much ), and nearer than what of it one goes back, farther than what it comes nearer, and how well it has to face him to go round him sideways ( the cosine ). */
const KEEPS = 2.3, TRAILS = 0.45, SPRINGS = 0.72, PROWLS = 1.25, FACING = 0.8;
/** How long one goes round the other between two spells ( s, of one of a tiger's size ); how much sooner it begins if the other one casts, for both to do so at once; how often each of its spells is chosen; how near he has to be for it to strike him by its body, and how far off for one to cast that can only go on through the air, of how far apart they keep; and for how long it seeks that at most ( s ). */
const ROUND = [ 0.5, 1.7 ], ANSWERS = 0.35, CHOSEN = [ 0.48, 0.8 ], CLOSE = 0.3, ROOM = 0.75, LONGEST = 4;
/** What one does about a spell that comes to it: how often it wards it off and how often it is no longer there, and how long before it comes that has to begin ( s, by the root of its size ). */
const WARDS = 0.34, SLIPS = 0.38, LEADS = { wards: 0.62, slips: 0.5 };
/** from how much of it on a ward holds */
const HOLDS = 0.45;

/** The moves of one, whatever its colour: its three spells, and the one for whoever is right before it. */
export const movesOf = ( name: string ): readonly Tuned[] => FIGHTS[ name.split( '-' )[ 0 ] ] ?? [];

/** Where one is struck by another. */
const whereOf = ( him: One, by: One ): ReturnType<typeof struckAt> => struckAt( passerOf( him.life ), by.life.place(), him.life.aloft() !== null );

export class Bout {

	/** the two that fight by themselves */
	pair: readonly [ One, One ] | null = null;
	readonly spells: Spells;
	private readonly whom = new Map<One, One | null>();
	/** the step in which one's last blow told; and what one will do about the spell that comes to it, once it has made up its mind */
	private readonly told = new Map<One, number>();
	private readonly minded = new Map<One, 'wards' | 'slips' | 'dodge' | 'bears'>();
	private readonly dice = chances( 11 );
	/** how long each still waits before it casts again ( s ), and which it cast last */
	private readonly waits = new Map<One, number>();
	private readonly last = new Map<One, Blow>();
	/** which way round they go now: 1 to their left; and who can go so sideways: the others go round as they go anywhere */
	private round = 1;
	private readonly sidles = new Set<One>();

	private readonly living: readonly One[];

	constructor( living: readonly One[], ground?: ( x: number, z: number ) => number ) { this.living = living; this.spells = new Spells( ground ); }

	/** Whom one would strike at: the nearest that is near enough. */
	nearest( one: One ): One | null {

		const [ x, , z ] = one.life.place(), far = ( { life }: One ): number => { const p = life.place(); return Math.hypot( p[ 0 ] - x, p[ 2 ] - z ); };
		return this.living.filter( ( o ) => o !== one && far( o ) < SEES * Math.max( one.life.size, o.life.size ) ).sort( ( a, b ) => far( a ) - far( b ) )[ 0 ] ?? null;

	}

	strikes( one: One, blow: Blow, at = this.nearest( one ), hard = 1 ): boolean {

		const move = typeof blow === 'number' ? movesOf( one.name )[ blow ] : { does: blow, far: hard, much: Math.sqrt( clamp( Math.abs( hard ), 1.4 ) ) };
		if ( ! move || ! one.life.fights( move, at && ( () => whereOf( at, one ) ) ) ) return false;
		const spell = typeof blow === 'number' && blow < 3 || blow === 'wards';
		this.whom.set( one, typeof blow === 'number' && ! spell ? at : null );
		if ( spell ) { const own = FIGHTS[ one.name.split( '-' )[ 0 ] ]; this.spells.begins( one, typeof blow === 'number' ? own[ blow as 0 | 1 | 2 ] : { does: 'wards', of: own?.[ 0 ].of ?? 'metal' }, blow === 'wards' ? null : at, typeof blow === 'number' ? SPELLS[ blow ] : 0 ); }
		return true;

	}

	/** Two that are to fight by themselves; null: they are left to go about again. */
	begin( pair: Bout[ 'pair' ] ): void { this.pair = pair; this.waits.clear(); pair?.forEach( ( one, k ) => this.waits.set( one, 0.4 + 1.4 * k ) ); }

	/** How far apart two stand who watch each other. */
	static apart( a: One, b: One ): number { return [ a, b ].reduce( ( sum, { life } ) => sum + KEEPS * life.size + ( life.aloft() ? TRAILS : 1 ) * passerOf( life ).reach, 0 ); }

	/** What the last step has brought, before the next one. */
	step( dt: number ): void {

		for ( const [ one, him ] of this.whom ) {

			const now = one.life.fighting();
			if ( ! now ) { this.whom.delete( one ); continue; }
			if ( ! him || ! now.hits || this.told.get( one ) === one.until ) continue;
			this.told.set( one, one.until );
			if ( ! this.away( him ) && this.reaches( one, him, WIDER[ now.hits ] ?? TOUCHES ) ) {

				// ( both stop for a moment where it lands )
				one.life.fight.lands();
				this.struck( him, one, HARD[ now.hits ] ?? 1 );

			}

		}
		// ( who wards it off is not touched, and who has gone aside is not there )
		for ( const { by, him, hard } of this.spells.step( dt ) ) if ( ! this.away( him ) && ! this.warded( him ) ) this.struck( him, by, hard );
		const { pair } = this;
		for ( const one of this.living ) one.life.fight.wary = pair?.includes( one ) ?? false;
		if ( ! pair ) return;
		for ( const one of pair ) this.guards( one, pair[ one === pair[ 0 ] ? 1 : 0 ] );
		this.minds( pair );
		for ( const one of pair ) {

			const him = pair[ one === pair[ 0 ] ? 1 : 0 ], free = ( one.life.fighting()?.does ?? 'prowls' ) === 'prowls', slow = one.life.size ** 0.35;
			if ( ! free ) { if ( one.life.fighting()!.spell ) continue; this.waits.set( one, Math.max( this.waits.get( one ) ?? 0, 0.25 * slow ) ); continue; }
			let left = ( this.waits.get( one ) ?? 0 ) - dt;
			// ( nobody begins a spell while one is on its way to him that he means to do something about )
			if ( left > 0 || ( this.spells.comesTo( one ) ?? 9 ) < 1.2 * slow && this.minded.get( one ) !== 'bears' ) { this.waits.set( one, left ); continue; }
			const by = this.dice(), far = this.between() / Bout.apart( ...pair ), near = far < CLOSE && ! one.life.aloft();
			// ( one that can only go on through the air first goes where it has room )
			if ( ! near && far < ROOM && one.life.aloft() && one.life.fighting() === null && left > - LONGEST * slow ) { this.waits.set( one, left ); continue; }
			let blow: Blow = near ? 3 : by < CHOSEN[ 0 ] ? 0 : by < CHOSEN[ 1 ] ? 1 : 2;
			if ( blow === 2 && this.last.get( one ) === 2 ) blow = 0;
			this.strikes( one, blow, him );
			this.last.set( one, blow );
			this.round = this.dice() < 0.5 ? 1 : - 1;
			left = ( ROUND[ 0 ] + ( ROUND[ 1 ] - ROUND[ 0 ] ) * this.dice() ) * slow;
			this.waits.set( one, left );
			if ( this.dice() < ANSWERS ) this.waits.set( him, 0.3 * ( this.waits.get( him ) ?? 0 ) );

		}

	}

	/** How one that is free meets what comes to it. */
	private guards( one: One, by: One ): void {

		const comes = this.spells.comesTo( one );
		if ( comes === null ) { this.minded.delete( one ); return; }
		if ( ( one.life.fighting()?.does ?? 'prowls' ) !== 'prowls' ) return;
		if ( ! this.minded.has( one ) ) { const by = this.dice(); this.minded.set( one, by < WARDS ? 'wards' : by < WARDS + SLIPS ? 'slips' : 'bears' ); }
		const does = this.minded.get( one )!, lead = LEADS[ does as 'wards' ] * Math.sqrt( Math.max( 1, one.life.size ) ) ** 0.7;
		if ( does === 'bears' || comes > lead ) return;
		// ( whoever cannot glide aside springs )
		if ( ! this.strikes( one, does, by ) ) this.strikes( one, 'dodge', by );

	}
	private away( him: One ): boolean { const now = him.life.fighting(); return ( now?.does === 'dodge' || now?.does === 'slips' ) && now.phase !== 'recovers'; }
	private warded( him: One ): boolean { const now = him.life.fighting(); return now?.does === 'wards' && ( now.spell?.formed ?? 0 ) > HOLDS && now.phase !== 'recovers'; }

	/** He is struck: how far he is thrown is by how hard it was and how much larger one of them is, and who only feels the sting of it goes on with what he is about. */
	private struck( him: One, by: One, blow: number ): void {

		const hard = blow * Math.max( 0.6, Math.min( 1.7, by.life.size / him.life.size ) ), stings = hard < STINGS;
		if ( by.life.size < TELLS * him.life.size || stings && him.life.fighting()?.spell ) return;
		const now = him.life.fighting()?.does;
		if ( now === 'reels' || now === 'flinches' && stings ) return;
		this.strikes( him, stings ? 'flinches' : 'reels', by, hard );

	}

	/** What the two do until they cast: too near they spring apart, and at their distance they go round one another with their faces to each other, or hang in the air and drift. Who can do neither goes round as he goes anywhere. */
	private minds( pair: readonly [ One, One ] ): void {

		const near = this.between() / Bout.apart( ...pair );
		pair.forEach( ( one, k ) => {

			const now = one.life.fighting()?.does;
			if ( ( now ?? 'prowls' ) !== 'prowls' ) return;
			const him = pair[ 1 - k ], [ x, , z ] = one.life.place(), [ hx, , hz ] = him.life.place(), off = Math.atan2( hx - x, hz - z ) - one.life.heading();
			if ( Math.cos( off ) < FACING ) return;
			if ( near < SPRINGS ) this.strikes( one, 'backs', him );
			else if ( near < PROWLS && ! now ) this.strikes( one, 'prowls', him, this.round );
			if ( one.life.fighting() && ! one.life.aloft() ) this.sidles.add( one );

		} );

	}
	private between(): number { const [ a, b ] = this.pair!.map( ( { life } ) => life.place() ); return Math.hypot( a[ 0 ] - b[ 0 ], a[ 2 ] - b[ 2 ] ); }
	private reaches( one: One, him: One, far: number ): boolean {

		const { size, bones: { at } } = one.life, most = far * size;
		return size > TELLS * him.life.size && him.life.bones.at.some( ( q ) => at.some( ( p ) => Math.hypot( p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ) < most ) );

	}

	/** How one of the two goes between its moves: round the other one, with an eye to how far off he is. */
	goes( one: One ): Steered | null {

		const { pair } = this;
		if ( ! pair?.includes( one ) ) return null;
		const him = pair[ one === pair[ 0 ] ? 1 : 0 ], eyes = him.life.place(), [ x, y, z ] = one.life.place(), [ hx, hy, hz ] = eyes, flies = one.life.aloft() !== null, met = him.life.aloft() !== null;
		const far = Math.hypot( hx - x, hz - z ) || 1, [ ax, az ] = [ ( hx - x ) / far, ( hz - z ) / far ], wide = Bout.apart( ...pair ), near = clamp( 2.5 * ( far / wide - 1 ), 1 ), round = 1 - Math.abs( near ) * 0.8;
		if ( this.sidles.has( one ) ) return { way: [ ax, 0, az ], pace: far > 1.8 * wide ? 'run' : 'walk', goal: null, eyes };
		// ( one that flies keeps as high as he does who flies, and well over one who does not; of two who fly and have come too near one goes over the other )
		const up = flies ? clamp( ( hy + ( met ? 0 : 1.2 * one.life.size ) - y ) / wide + ( met ? ( one === pair[ 0 ] ? 1 : - 1 ) * Math.max( 0, - near - 0.3 ) : 0 ), 0.5 ) : 0;
		return { way: [ ax * near + az * round, up, az * near - ax * round ], pace: far > 1.8 * wide || flies && near < - 0.5 ? 'run' : near < - 0.6 ? 'trot' : 'walk', goal: null, eyes };

	}

}
