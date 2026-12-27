// What stands in the picture while one walks and fights.
//
// Most of the time that is only where one is going. The rest comes when it matters: life when it is not
// whole or somebody means harm, breath while it is spent, hunger when it nears, what is at hand when it
// is reached for; a key shows all of it for a while, and a setting keeps it there or puts it away. What
// a body is about to die of is never put away: the picture's edges themselves tell it.
import { acts, all, amount, any, changed, choice, compass, edge, harm, low, not, on, over, place, rim, say, thing, when, words, type KeyAct, type CompassMark, type Option, type Saying, type PictureSpot, type When } from '../../packages/ui/sentences.ts';
import type { Foe, Host, Need, Play, Site } from './Play.ts';
import type { Settings } from './Settings.ts';
import { word } from './words.ts';

const WINDS = Array.from( { length: 8 }, ( _, i ) => word( `winds.${ i }` ) );
/** how near a place must be to stand on the horizon, metres; and how long what was asked for stays, seconds */
const NEARBY = 600, STAYS = 5;
/** where what is not there any more is */
const NOWHERE: PictureSpot = { x: 0, y: 0, r: 0, ahead: false };

export class Hud {

	/** seconds since all of it was asked for, and since something at hand was reached for */
	asked = 99;
	reached = 99;
	private readonly standing: readonly Saying[];
	/** a foe's own sentences, for as long as it is one */
	private foes = new Map<string, readonly Saying[]>();
	private readonly play: Play;

	/** `clear`: nothing else is going on in the picture that wants the room; `does`: what the keys do to what is near. */
	constructor( play: Play, settings: Settings, host: Host, clear: () => boolean, does: () => readonly KeyAct[] ) {

		this.play = play;
		const mode = () => settings.choice( 'hud' ), free = when( clear ), told = all( free, when( () => mode() !== 'off' ) );
		const wanted = when( () => mode() === 'always' || this.asked < STAYS ), fighting = when( () => play.fighting );
		const share = ( of: keyof Play[ 'body' ] ) => () => play.body[ of ], short = ( of: keyof Play[ 'body' ] ): When => when( () => play.body[ of ] < 0.995 );
		const health = amount( word( 'body.health' ), share( 'health' ), { low: 0.3, sort: 'body' } );
		const need = ( of: Need, picture: string ) => amount( word( `body.${ of }` ), share( of ), { low: 0.2, sort: of, picture } );
		const lies = ( id: string ) => { const it = play.lies( id ); return it && thing( it.name, it.picture, { count: it.count } ); };
		const quick = choice( play.places.quick.map( ( id, i ): Option => ( { id, name: '', key: { text: String( i + 1 ) }, holds: () => lies( id ) } ) ), () => play.quick, ( id ) => play.setQuick( id ), { sort: 'quick' } );
		this.standing = [
			say( amount( word( 'body.health' ), share( 'health' ), { low: 0.3 } ), all( free, low ), edge ),
			say( harm( () => play.hurt?.from ?? 0, () => play.hurt?.since ?? 99 ), all( free, when( () => ( play.hurt?.since ?? 99 ) < 1.2 ) ), edge ),
			say( compass( () => play.facing, WINDS, () => this.bearings() ), all( told, when( () => settings.choice( 'compass' ) === 'on' ) ), rim( 'top' ) ),
			// (the lowest first: breath under life, and what a body wants over both)
			say( amount( word( 'body.stamina' ), share( 'stamina' ), { sort: 'breath' } ), all( told, any( wanted, short( 'stamina' ), fighting ) ), rim( 'bottom-left' ) ),
			say( health, all( told, any( wanted, short( 'health' ), fighting, changed( STAYS ) ) ), rim( 'bottom-left' ) ),
			say( [ need( 'food', 'hunger' ), need( 'water', 'thirst' ), need( 'warmth', 'temperature' ) ], all( told, any( wanted, low, changed( STAYS ) ) ), rim( 'bottom-left' ) ),
			say( quick, all( told, any( wanted, fighting, when( () => this.reached < STAYS ) ) ), rim( 'bottom' ) ),
			say( acts( does ), all( free, when( () => play.near !== null && ! play.fighting ) ), on( () => play.near?.spot() ?? NOWHERE ) ),
			say( place( () => this.goalName(), 'goal', () => play.goal ? Math.hypot( play.goal.at[ 0 ] - play.at[ 0 ], play.goal.at[ 1 ] - play.at[ 1 ] ) : 0 ), all( told, when( () => play.goal !== null ), not( fighting ) ), over( () => play.goal?.spot() ?? NOWHERE ) ),
			say( words( () => host.stats( settings.choice( 'stats' ) === 'full' ), 'aside' ), all( free, when( () => settings.choice( 'stats' ) !== 'off' ) ), rim( 'top-right' ) ),
			say( place( '', 'lock' ), all( free, when( () => this.locked() !== undefined ) ), on( () => this.locked()?.spot() ?? NOWHERE ) ),
		];

	}

	/** What there is to say now; the same as before as long as the same foes are there. */
	sayings(): readonly Saying[] {

		const { foes } = this.play;
		if ( foes.length !== this.foes.size || foes.some( ( f ) => ! this.foes.has( f.id ) ) ) this.foes = new Map( foes.map( ( f ) => [ f.id, this.foes.get( f.id ) ?? this.meet( f.id ) ] ) );
		return [ ...this.standing, ...[ ...this.foes.values() ].flat() ];

	}

	step( dt: number ): void {

		this.asked += dt;
		this.reached += dt;

	}

	/** Its name and what is left of it, once it was hurt or is held in the eye. */
	private meet( id: string ): readonly Saying[] {

		const it = (): Foe | undefined => this.play.foes.find( ( f ) => f.id === id );
		return [ say( [ place( () => it()?.name ?? '', 'foe' ), amount( '', () => it()?.health ?? 0, { sort: 'foe' } ) ], when( () => { const f = it(); return f !== undefined && ( f.health < 1 || this.play.locked === id ) && f.health > 0; } ), over( () => it()?.spot() ?? NOWHERE ) ) ];

	}

	private locked(): Foe | undefined { return this.play.foes.find( ( f ) => f.id === this.play.locked ); }

	private goalName(): string {

		const { goal, sites } = this.play;
		return goal ? sites.find( ( s ) => s.id === goal.id )?.name ?? word( 'map.flag' ) : '';

	}

	private bearings(): readonly CompassMark[] {

		const { at, sites, goal, foes } = this.play;
		const to = ( [ x, y ]: readonly [ number, number ] ) => ( { at: Math.atan2( x - at[ 0 ], at[ 1 ] - y ) } );
		const seen = ( s: Site ) => s.id !== goal?.id && Math.hypot( s.at[ 0 ] - at[ 0 ], s.at[ 1 ] - at[ 1 ] ) < NEARBY;
		return [ ...sites.filter( seen ).map( ( s ) => ( { ...to( s.at ), picture: s.picture, sort: '' } ) ), ...foes.map( ( f ) => ( { ...to( f.at ), sort: 'foe' } ) ), ...( goal ? [ { ...to( goal.at ), picture: 'goal', sort: 'goal' } ] : [] ) ];

	}

}
