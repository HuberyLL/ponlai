// The save's upgrade chain: for each format number n, the step that makes a save of n one of n + 1.
//
// The save's upgrade chain: a table from a format number n to the step that makes a parsed save of
// format n one of format n + 1 (save.ts SAVE_FORMAT). Reading a save of an older format runs every
// step from its number up to the current one, in order (`migrate`, which save.ts `inspectSave`
// runs before it checks the save's shape); the rest of the game only ever sees the current format.
// A save whose chain lacks a step, or whose step throws, cannot be read.
//
// A step reads nothing but the save: no clock, no random number, no registry, no world. The
// registry changes from build to build, and the step from n to n + 1 must do the same thing in
// every build after it, so every id it names is a literal in it. That is also why this file sits
// beside save.ts and not in sim/: a step names content's old and new ids, which the simulation's
// core never does. A step may change the object it is given and return it. The chain stamps each
// step's result with its number; a step does not write `format`. Content the game removes goes in
// a step too: the step decides where what was there goes, and may say so in the record (its
// entries are in the same save).
//
// Rules: until the game's first public version a change of the save's shape may raise SAVE_FORMAT
// with no step, and older saves are then not read. From that version on, every raise comes with its
// step, and a sample save of each public version (tools/game/saves/) proves the chain reaches
// today's format: tools/game/verify-save.mjs fails on a sample the chain cannot carry.

/** A parsed save of format n made one of format n + 1. It reads nothing but the save. */
export type Migration = ( save: Record<string, unknown> ) => Record<string, unknown>;

/** format n to its step to n + 1 */
export type Migrations = Readonly<Record<number, Migration>>;

// what the player and the islanders are called in a game from before names were saved (34 to 35)
const FIRST_CALLED = { player: '岛主', people: '岛民' };
// what stood between a name and what was noted of them, by the language of the game (42 to 43)
const NOTED = { zh: '：', other: ': ' };
// what ends a piece of a diary that ends with no mark of its own (42 to 43)
const STOP = { zh: '。', other: '.' };
// what the island is called in a game from before the chats (38 to 39)
const FIRST_ISLAND = '蓬莱';
// the numbers an islander's seen ground is kept in, 32 patches to each (45 to 46)
const GROUND_WORDS = 2048;
// the heavy and the fine work of the kinds there were as building's work became two (43 to 44)
const FIRST_WORK: Readonly<Record<string, { heavy: number; fine: number }>> = {
	bed: { heavy: 3600, fine: 7200 }, campfire: { heavy: 720, fine: 180 }, chest: { heavy: 1800, fine: 1800 },
};

/** The game's chain. */
export const MIGRATIONS: Migrations = {
	// 28 to 29: the weather became the rules' (sim/weather.ts), saved under `systems.weather`. A game
	// from before it takes the weather a new game starts with, from its tick: a fair sky at rest
	// with a gentle wind from the prevailing heading (40), its next turn after the chain's mean hold
	// (165 game minutes), its streams seeded from the game's seed as WeatherChain.ts
	// `seededStreams` seeded them when this step was written.
	28: ( save ) => {

		const systems = save.systems as { clock?: { tick?: unknown }; rng?: { seed?: unknown }; weather?: unknown } | undefined;
		const tick = systems?.clock?.tick, seed = systems?.rng?.seed;
		if ( typeof tick !== 'number' || typeof seed !== 'number' ) return save;
		const wind = () => ( { level: 'gentle', heading: 40 } );
		systems!.weather = {
			fronts: [ { start: tick, end: tick, from: 'fair', to: 'fair', fromWind: wind(), toWind: wind() } ],
			next: tick + 165 * 60,
			streams: { sky: ( Math.imul( seed ^ 0x5eed, 0x9E3779B1 ) ^ 0x2545F491 ) | 0, wind: ( Math.imul( seed ^ 0x3b1d, 0x85EBCA6B ) ^ 0x68E31DA4 ) | 0 },
		};
		return save;

	},
	// 29 to 30: the save keeps its island (`world.island`, island/world/IslandRecord.ts). A step
	// cannot make it (it reads no world): a save from before it holds none, and is read where its
	// `land` is the generator's version, its island then filled as the game loads (save.ts).
	29: ( save ) => save,
	// 30 to 31: the land's resources are taken from and the player marks them (sim/resources.ts,
	// sim/marks.ts): the systems `resources` (nothing taken yet: every resource whole) and `marks`
	// (none). Building takes materials from this format on, a chest 20 branches brought to its site
	// (its items) before work on it begins. A chest a save holds already begun (work done, under the
	// chest's 3600 s) keeps going as it was: its site holds its 20 branches, which become part of it
	// as it is finished, so nothing is made that stays. One only placed (no work yet) needs its
	// branches brought, as a new one does; one built is built, its store as it was.
	30: ( save ) => {

		const systems = save.systems as Record<string, unknown> | undefined;
		if ( systems === null || typeof systems !== 'object' ) return save;
		systems.resources = { amounts: {} };
		systems.marks = { list: [] };
		for ( const thing of Array.isArray( save.things ) ? save.things as { kind?: unknown; state?: { worked?: unknown; items?: unknown } }[] : [] ) {

			const worked = thing?.state?.worked;
			if ( thing.kind === 'chest' && typeof worked === 'number' && worked > 0 && worked < 3600 ) thing.state!.items = { branch: 20 };

		}
		return save;

	},
	// 31 to 32: a felled tree grows back through sizes (sim/resources.ts), its amount keeping its
	// `size` while it grows. Nothing to carry: no tree could be felled in a save of 31, so none of its
	// amounts grows.
	31: ( save ) => save,
	// 32 to 33: fishing, the axe and making things by hand are gone, and a building may hold a supply
	// (sim/supply.ts; none did before, so no building gains one). The fish and axes there were are
	// taken away wherever they lay (bags, stores, sites, piles, what was handed over and not yet
	// noticed); a pile left empty goes. An islander fishing, making something or walking to the
	// shore stops and stands, and the record's entries naming a fish or an axe go.
	32: ( save ) => {

		const gone = [ 'fish', 'axe' ], drop = ( items: unknown ) => {

			if ( items === null || typeof items !== 'object' ) return;
			for ( const kind of gone ) delete ( items as Record<string, unknown> )[ kind ];

		};
		const things = Array.isArray( save.things ) ? save.things as { kind?: unknown; state?: Record<string, unknown> }[] : [];
		for ( const thing of things ) {

			const state = thing?.state;
			if ( state === null || typeof state !== 'object' ) continue;
			drop( state.bag );
			drop( state.items );
			for ( const n of Array.isArray( state.noticed ) ? state.noticed as { gave?: unknown }[] : [] ) drop( n?.gave );
			if ( Array.isArray( state.noticed ) ) state.noticed = ( state.noticed as { gave?: object }[] ).filter( ( n ) => n?.gave === undefined || Object.keys( n.gave ).length > 0 );
			const call = ( state.action as { call?: { tool?: unknown; args?: { action?: unknown; place?: unknown } } } | null )?.call;
			if ( call && ( call.args?.place === 'shore' || call.args?.action === 'fish' || call.args?.action === 'craft' ) ) [ state.action, state.path ] = [ null, null ];

		}
		save.things = things.filter( ( t ) => t?.kind !== 'pile' || Object.keys( t.state?.items ?? {} ).length > 0 );
		const record = save.record as { entries?: unknown } | undefined;
		if ( record && Array.isArray( record.entries ) ) record.entries = ( record.entries as { kind?: unknown; text?: unknown }[] ).filter( ( e ) => e?.kind !== 'broke' && ! ( e?.kind === 'gave' && gone.includes( e.text as string ) ) );
		return save;

	},
	// 33 to 34: what an islander notices is one list of recent events (sim/senses.ts `recent`): the
	// words it heard and what it was handed since its last thought (`noticed`) become the events
	// they were, a thing handed over an event for each kind of item. The language the islanders
	// think in is the game's (`systems.language`): Chinese, the language their names are in. The other
	// new keys of a body start as a new one's.
	33: ( save ) => {

		const systems = save.systems as { language?: unknown } | undefined;
		if ( systems ) systems.language = { tag: 'zh-CN' };
		for ( const thing of Array.isArray( save.things ) ? save.things as { id?: unknown; kind?: unknown; state?: Record<string, unknown> }[] : [] ) {

			const state = thing?.state;
			if ( thing?.kind !== 'person' || state === null || typeof state !== 'object' ) continue;
			const noticed = ( Array.isArray( state.noticed ) ? state.noticed : [] ) as { who: string; tick: number; said?: string; gave?: Record<string, number> }[];
			state.recent = noticed.flatMap( ( { who, tick, said, gave } ): { event: object }[] => said !== undefined ? [ { event: { kind: 'said', tick, who, words: said } } ]
				: Object.entries( gave ?? {} ).map( ( [ item, count ] ) => ( { event: { kind: 'gave', tick, who, to: thing.id, item, count } } ) ) );
			delete state.noticed;

		}
		return save;

	},
	// 34 to 35: what the islanders call the player and themselves is the game's (`systems.names`), and
	// no name is given twice: of those alike, the dead's and the living's together, the first keeps it
	// and the next get a number.
	34: ( save ) => {

		const systems = save.systems as { names?: unknown } | undefined;
		if ( systems ) systems.names = { ...FIRST_CALLED };
		const dead = ( save.systems as { life?: { dead?: unknown } } | undefined )?.life?.dead, held = new Set<unknown>( [ FIRST_CALLED.player ] );
		const living = ( Array.isArray( save.things ) ? save.things as { kind?: unknown; state?: unknown }[] : [] ).filter( ( thing ) => thing?.kind === 'person' ).map( ( thing ) => thing.state );
		for ( const body of [ ...Array.isArray( dead ) ? dead : [], ...living ] as ( { name?: unknown } | null )[] ) {

			if ( ! body || typeof body.name !== 'string' ) continue;
			const { name } = body;
			for ( let n = 2; held.has( body.name ); n ++ ) body.name = `${ name }${ n }`;
			held.add( body.name );

		}
		return save;

	},
	// 35 to 36: a plan is the things it sets out to do, in order, with how far each has come
	// (sim/types.ts Task): what it put first becomes those, and what it set aside goes, since what a
	// plan does not name is not done.
	35: ( save ) => {

		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { kind?: unknown; state?: { mind?: { plan?: { text?: unknown; first?: unknown } } } | null }[] ) {

			const mind = thing?.kind === 'person' ? thing.state?.mind : undefined;
			if ( ! mind?.plan ) continue;
			const { text, first } = mind.plan;
			mind.plan = { text, tasks: ( Array.isArray( first ) ? first : [] ).map( ( what ) => ( { what, did: 0, got: 0 } ) ) } as typeof mind.plan;

		}
		return save;

	},
	// 36 to 37: a thing of a plan that went until so many were in its place keeps so many there, for
	// good (sim/types.ts Task `keep`): it is never over, so one that was is back in the plan, and it is
	// counted in its place alone, any number of pieces or times it had beside dropped.
	36: ( save ) => {

		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { kind?: unknown; state?: { mind?: { plan?: { tasks?: unknown } } } | null }[] ) {

			const tasks = thing?.kind === 'person' ? thing.state?.mind?.plan?.tasks : undefined;
			if ( ! Array.isArray( tasks ) ) continue;
			for ( const task of tasks as ( Record<string, unknown> | null )[] ) {

				if ( ! task || task.until === undefined ) continue;
				task.keep = task.until;
				for ( const key of [ 'until', 'over', 'amount', 'times' ] ) delete task[ key ];

			}

		}
		return save;

	},
	// 37 to 38: an islander's body picks each step from what a content offers (sim/activities.ts), and
	// its mind writes what it means to do (`intent`) and keeps the rows of its action pool it has
	// disabled (`disabled`), in place of a plan. The plan goes; what the mind means to do starts
	// blank, nothing disabled. What it was doing goes on only where it is one of the body's actions
	// (an id below), with what it carried as the start of it; else it stops and the body is asked
	// again. What it could not do is no longer kept: nothing is left out for having failed. The
	// reasons its mind was to be asked are the player's words and its own wish to think, with no
	// failure of it counted yet (Sim.ts asks a failing mind again later each time); and what it
	// said is what it meant to say, as it kept it then.
	37: ( save ) => {

		const actions = [ 'approach', 'harvest', 'fuel', 'deposit', 'withdraw', 'lift', 'deliver', 'construct', 'repose', 'doze', 'trail', 'hand', 'consume', 'unload' ];
		const reasons = [ 'spoken-to', 'think' ];
		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { id?: unknown; kind?: unknown; state?: Record<string, unknown> | null }[] ) {

			const state = thing?.kind === 'person' ? thing.state : undefined;
			if ( ! state || typeof state !== 'object' ) continue;
			const mind = state.mind as Record<string, unknown> | undefined;
			if ( mind && typeof mind === 'object' ) {

				delete mind.plan;
				mind.intent = typeof mind.intent === 'string' ? mind.intent : '';
				mind.disabled = Array.isArray( mind.disabled ) ? mind.disabled : [];

			}
			const activity = state.activity as Record<string, unknown> | null | undefined;
			if ( activity && typeof activity === 'object' ) {

				if ( actions.includes( activity.does as string ) ) {

					activity.bag ??= { ...state.bag as object };
					delete activity.load;
					delete activity.left;

				} else state.activity = null;

			}
			delete state.couldNot;
			const wake = state.wake as Record<string, unknown> | undefined;
			if ( wake && typeof wake === 'object' ) {

				delete wake.minded;
				delete wake.settled;
				wake.failures = 0;
				for ( const line of [ 'mind', 'thinking' ] ) if ( Array.isArray( wake[ line ] ) ) wake[ line ] = ( wake[ line ] as unknown[] ).filter( ( why ) => reasons.includes( why as string ) );

			}
			if ( Array.isArray( state.recent ) ) state.recent = ( state.recent as ( { event?: Record<string, unknown>; times?: unknown } | null )[] ).filter( ( r ) => r?.event?.kind !== 'fulfilled' ).map( ( r ) => {

				delete r!.times;
				const e = r!.event!;
				if ( e.kind === 'finished' ) e.since ??= e.tick;
				if ( e.kind === 'said' && e.who === thing.id ) {

					e.kind = 'meant';
					if ( e.to === 'all' ) delete e.to;

				}
				return r!;

			} );

		}
		return save;

	},
	// 38 to 39: words are written in chats, not said aloud (sim/chat.ts). The chat of everyone starts
	// empty, named after the island (蓬莱, the name a new game gives it), and every islander has read
	// all of it (a load fills that in: sim/body.ts); what was said before stays in what each remembers no longer: the lines heard and
	// meant leave their recent events, and the lines still to be said go. The minds waiting to be
	// asked wait in the order of the roll.
	38: ( save ) => {

		const systems = save.systems as Record<string, unknown> | undefined;
		if ( ! systems || typeof systems !== 'object' ) return save;
		const names = systems.names as Record<string, unknown> | undefined;
		if ( names && typeof names === 'object' ) names.island ??= FIRST_ISLAND;
		systems.chat = { count: 0, groups: [ { id: 'island', members: 'all', messages: [], dropped: 0 } ], held: [], quiet: 0 };
		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { kind?: unknown; state?: Record<string, unknown> | null }[] ) {

			const state = thing?.kind === 'person' ? thing.state : undefined;
			if ( ! state || typeof state !== 'object' ) continue;
			delete state.speech;
			const wake = state.wake as Record<string, unknown> | undefined;
			if ( wake && typeof wake === 'object' ) {

				wake.since = 0;

			}
			if ( Array.isArray( state.recent ) ) state.recent = ( state.recent as ( { event?: Record<string, unknown>; unread?: unknown } | null )[] ).filter( ( r ) => r?.event?.kind !== 'said' && r?.event?.kind !== 'meant' ).map( ( r ) => {

				delete r!.unread;
				if ( r!.event?.kind === 'planned' ) r!.event.text ??= '';
				return r!;

			} );

		}
		return save;

	},
	// 39 to 40: an islander's mind keeps a diary and notes (sim/mind.ts), and starts with neither.
	39: ( save ) => {

		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { kind?: unknown; state?: Record<string, unknown> | null }[] ) {

			const mind = thing?.kind === 'person' ? thing.state?.mind as Record<string, unknown> | undefined : undefined;
			if ( ! mind || typeof mind !== 'object' ) continue;
			mind.diary = { earlier: '', entries: [] };
			mind.notes = {};

		}
		return save;

	},
	// 40 to 41: words are said out loud and heard by those near, not written in chats (sim/chat.ts).
	// The chats and how far each islander read them go; the lines said are counted on from the
	// messages written; the player's words not yet delivered are kept, to the islanders they were
	// for (in the player's own chat with one, to that one; in the chat of everyone, to those it
	// named, else everyone), without what they carried. Of what an islander remembers, a message of
	// its chat with the player becomes words said between the two (the islander heard the player's,
	// and the player its own), and a reaction there goes.
	40: ( save ) => {

		const systems = save.systems as Record<string, unknown> | undefined;
		const chat = systems?.chat as { count?: unknown; held?: unknown; quiet?: unknown } | undefined;
		if ( ! systems || ! chat || typeof chat !== 'object' ) return save;
		const toOf = ( m: { group?: unknown; at?: unknown } ): unknown => typeof m.group === 'string' && m.group.startsWith( 'player:' ) ? [ m.group.slice( 7 ) ] : Array.isArray( m.at ) ? m.at.filter( ( id ) => id !== 'player' ) : 'all';
		const held = ( Array.isArray( chat.held ) ? chat.held : [] ) as { tick?: unknown; group?: unknown; at?: unknown; words?: unknown }[];
		systems.chat = {
			count: typeof chat.count === 'number' ? chat.count : 0,
			held: held.map( ( m ) => ( { tick: m.tick, to: toOf( m ), ...typeof m.words === 'string' && { words: m.words } } ) ).filter( ( m ) => m.to === 'all' || ( m.to as unknown[] ).length > 0 ),
			quiet: typeof chat.quiet === 'number' ? chat.quiet : 0,
		};
		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { id?: unknown; kind?: unknown; state?: Record<string, unknown> | null }[] ) {

			const state = thing?.kind === 'person' ? thing.state : undefined;
			if ( ! state || typeof state !== 'object' ) continue;
			delete state.chat;
			if ( ! Array.isArray( state.recent ) ) continue;
			state.recent = ( state.recent as ( { event?: Record<string, unknown> } | null )[] ).filter( ( r ) => r?.event?.kind !== 'reacted' ).map( ( r ) => {

				const e = r!.event;
				if ( e?.kind !== 'said' ) return r!;
				const id = thing.id;
				r!.event = { kind: 'said', tick: e.tick, who: e.who, n: e.n, ...typeof e.words === 'string' && { words: e.words }, to: e.who === 'player' ? [ id ] : [ 'player' ], heard: e.who === 'player' ? [ id ] : [] };
				return r!;

			} );

		}
		return save;

	},
	// 41 to 42: a mind keeps how the islander sees itself, sentence by sentence, its dream and today's
	// plan (sim/mind.ts), not three documents, an intent and a pool of actions some of which are off.
	// What it wrote of who it is and where it comes from is how it sees itself, a line a sentence;
	// where it is going is its dream; its intent is the plan. A diary and notes with
	// something in them stay as they were written, unread. What it remembers of the tools that are gone goes, from its memory and
	// from the record; a thought says how much of what it remembers came while it thought, which an
	// older save does not know: nothing.
	41: ( save ) => {

		const gone = ( kind: unknown ) => [ 'reacted', 'pooled', 'misnamed', 'jotted', 'merged', 'noted', 'unnoted', 'wrote' ].includes( kind as string );
		const words = ( text: unknown ) => typeof text === 'string' ? text : '';
		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { kind?: unknown; state?: Record<string, unknown> | null }[] ) {

			const state = thing?.kind === 'person' ? thing.state : undefined, mind = state?.mind as Record<string, unknown> | undefined;
			if ( ! state || ! mind || typeof mind !== 'object' ) continue;
			const { self, origin, aim } = ( mind.documents ?? {} ) as Record<string, unknown>;
			mind.self = [ self, origin ].flatMap( ( text ) => words( text ).split( '\n' ) ).map( ( line ) => line.trim() ).filter( Boolean );
			mind.dream = words( aim ).trim();
			mind.plan = words( mind.intent );
			delete mind.documents;
			delete mind.intent;
			delete mind.disabled;
			const { diary, notes } = mind as { diary?: { earlier?: unknown; entries?: unknown[] }; notes?: object };
			if ( ! diary?.earlier && ! diary?.entries?.length ) delete mind.diary;
			if ( Object.keys( notes ?? {} ).length === 0 ) delete mind.notes;
			if ( ! Array.isArray( state.recent ) ) continue;
			state.recent = ( state.recent as ( { event?: Record<string, unknown> } | null )[] ).filter( ( r ) => {

				const e = r?.event;
				// (words to everyone with nobody near: now they are said, to the player)
				if ( e?.kind === 'unsaid' && ( ! Array.isArray( e.to ) || e.to.length === 0 ) ) return false;
				return ! gone( e?.kind ) && ! ( e?.kind === 'overran' && ( e.memory !== undefined || e.document !== undefined ) );

			} ).map( ( r ) => {

				if ( r!.event?.kind === 'thought' ) r!.event.unread = 0;
				return r!;

			} );

		}
		const record = save.record as { entries?: unknown } | undefined;
		if ( record && Array.isArray( record.entries ) ) record.entries = ( record.entries as ( { kind?: unknown } | null )[] ).filter( ( e ) => ! gone( e?.kind ) );
		return save;

	},
	// 42 to 43: what an islander remembers is one thing, what happened, whose oldest days it retells in
	// one text (sim/mind.ts `earlier`). A diary and notes on the others that still have something in
	// them, unread since the last step, become that text: what the diary had summed up, its entries,
	// then what it noted of each, by name; from the first day there is something of to the last.
	42: ( save ) => {

		const systems = save.systems as { clock?: { startHour?: unknown }; names?: { player?: unknown }; language?: { tag?: unknown }; life?: { dead?: unknown } }, words = ( text: unknown ) => typeof text === 'string' ? text.trim() : '';
		const start = systems?.clock?.startHour, day = ( tick: unknown ) => Math.floor( ( ( typeof tick === 'number' ? tick : 0 ) + ( typeof start === 'number' ? start : 0 ) * 3600 ) / 86400 ) + 1;
		const chinese = words( systems?.language?.tag ).startsWith( 'zh' ), names = new Map<unknown, unknown>( [ [ 'player', systems?.names?.player ] ] );
		const things = ( Array.isArray( save.things ) ? save.things : [] ) as { id?: unknown; kind?: unknown; state?: Record<string, unknown> | null }[], dead = systems?.life?.dead;
		for ( const one of ( Array.isArray( dead ) ? dead : [] ) as ( { id?: unknown; name?: unknown } | null )[] ) if ( one ) names.set( one.id, one.name );
		for ( const thing of things ) if ( thing?.kind === 'person' ) names.set( thing.id, thing.state?.name );
		for ( const thing of things ) {

			const mind = thing?.kind === 'person' ? thing.state?.mind as Record<string, unknown> | undefined : undefined;
			if ( ! mind || typeof mind !== 'object' ) continue;
			const { diary, notes } = mind as { diary?: { earlier?: unknown; merged?: unknown; entries?: ( { tick?: unknown; text?: unknown } | null )[] } | null; notes?: Record<string, { text?: unknown; tick?: unknown } | null> | null };
			const entries = ( Array.isArray( diary?.entries ) ? diary.entries : [] ).filter( ( e ) => words( e?.text ) ), noted = Object.entries( notes ?? {} ).filter( ( [ who, note ] ) => names.has( who ) && words( note?.text ) );
			const told = [ words( diary?.earlier ), ...entries.map( ( e ) => words( e!.text ) ), ...noted.map( ( [ who, note ] ) => `${ names.get( who ) }${ chinese ? NOTED.zh : NOTED.other }${ words( note!.text ) }` ) ].filter( Boolean );
			// (the days a diary had summed up go to the one it was last summed up on)
			const summed = words( diary?.earlier ) ? [ day( diary!.merged ) ] : [], days = [ ...summed, ...entries.map( ( e ) => day( e!.tick ) ), ...noted.map( ( [ , note ] ) => day( note!.tick ) ) ];
			mind.earlier = told.length > 0 ? { text: told.map( ( piece ) => /[\p{Po}\p{Pf}"]$/u.test( piece ) ? piece : piece + ( chinese ? STOP.zh : STOP.other ) ).join( chinese ? '' : ' ' ), from: summed.length > 0 ? 1 : Math.min( ...days ), to: Math.max( 1, ...days ) } : null;
			delete mind.diary;
			delete mind.notes;

		}
		return save;

	},
	// 43 to 44: a building's work is in two parts, heavy and fine (sim/buildings.ts), whose sum is
	// what it was. The work done on one is shared between them as its kind's work is, so one half
	// built is half built in both, and one built is built.
	43: ( save ) => {

		for ( const thing of ( Array.isArray( save.things ) ? save.things : [] ) as { kind?: unknown; state?: { worked?: unknown } | null }[] ) {

			const work = FIRST_WORK[ thing?.kind as string ], worked = thing?.state?.worked;
			if ( ! work || ! thing.state ) continue;
			// (what is no number, in a damaged save, is no work done)
			const share = typeof worked === 'number' ? worked / ( work.heavy + work.fine ) : 0;
			thing.state.worked = { heavy: share * work.heavy, fine: share * work.fine };

		}
		return save;

	},
	// 44 to 45: an islander knows another's name once they have heard it from them (sim/senses.ts
	// `knownNames`). In a game from before it everyone knew everyone's, the dead's too, and still
	// does. The dead keep their look, which was their number in the order they came, from 0.
	44: ( save ) => {

		const dead = ( save.systems as { life?: { dead?: unknown } } | undefined )?.life?.dead, gone = ( Array.isArray( dead ) ? dead : [] ) as Record<string, unknown>[];
		const people = ( Array.isArray( save.things ) ? save.things as { id?: unknown; kind?: unknown; state?: Record<string, unknown> | null }[] : [] ).filter( ( t ) => t?.kind === 'person' );
		// (0 for one without an id, in a damaged save)
		for ( const one of gone ) if ( one ) one.look = Math.max( 0, ( Number( String( one.id ).slice( 1 ) ) || 1 ) - 1 );
		const all = [ ...people, ...gone ].map( ( one ) => one?.id ).filter( ( id ) => typeof id === 'string' );
		for ( const { id, state } of people ) if ( state ) state.knownNames = all.filter( ( other ) => other !== id );
		return save;

	},
	// 45 to 46: an islander knows of the island what it has seen (sim/known.ts `known`). In a game from
	// before it everyone knew all of it, and still does: all the ground, and every building and pile
	// there is.
	45: ( save ) => {

		const things = ( Array.isArray( save.things ) ? save.things : [] ) as { id?: unknown; kind?: unknown; state?: Record<string, unknown> | null }[];
		const put = things.filter( ( t ) => t?.kind !== 'person' && typeof t?.id === 'string' ).map( ( t ) => [ t.id, true ] );
		for ( const thing of things ) if ( thing?.kind === 'person' && thing.state ) thing.state.known = { land: new Array( GROUND_WORDS ).fill( - 1 ), things: Object.fromEntries( put ) };
		return save;

	},
};

/** A parsed save of format `from` brought to format `to` through `chain`; null when a step is
 * missing, throws or returns no object (the error is reported on the console). */
export function migrate( save: Record<string, unknown>, from: number, to: number, chain: Migrations = MIGRATIONS ): Record<string, unknown> | null {

	let at = save;
	for ( let n = from; n < to; n ++ ) {

		const step = chain[ n ];
		if ( ! step ) return null;
		let next: unknown;
		try {

			next = step( at );

		} catch ( error ) {

			console.error( `The save could not be carried from format ${ n } to ${ n + 1 }`, error );
			return null;

		}
		if ( next === null || typeof next !== 'object' || Array.isArray( next ) ) return null;
		at = next as Record<string, unknown>;
		at.format = n + 1;

	}
	return at;

}
