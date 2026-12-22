import type { Choosing, Perception, ToolCall } from './sim/agent.ts';
import { StandInAgent } from './sim/standin.ts';
import type { InTalk } from './sim/talk.ts';
import type { EntityId, Member } from './sim/types.ts';

// Minds that speak and think from a script, for developing the interface: no model, no cost.
//
// A development agent (the `scriptedMinds` URL option on a development or debug page: Game.ts), so
// the interface that watches the islanders talk and think (ui/People.ts, ui/TalkLog.ts, the record)
// can be built and judged without a language model. The body is the stand-in's (sim/standin.ts); on
// top of it the body chooses to think at its first decision, then now and then, and always when
// someone spoke to it; in a talk (sim/talk.ts) it answers a line said to it more often than not,
// and now and then goes; its mind answers after a wait as a model's would: a line to someone in
// earshot, to everyone near or to the player who spoke, a new plan, now and then a sentence of how
// it sees itself. Its words are placeholders, content like the debug panel's (what people say, not
// the interface's words), drawn from what it perceives so two runs of one game say the same. It
// never reaches a player's page: only the dev server's build reads the option and imports this
// module (Game.ts, inside `import.meta.env.DEV`), so a player's build drops it (verify-live-minds,
// build).
//
// A capture that needs a given moment (words beside a thought, a crowd talking) cues what an
// islander's next thought writes (`cue`, from the console: `__PONLAI__.game.sim.agent`) and has it
// think (Game.think); a cued thought answers at once, and so does a beat of a talk, which takes the
// cue where it comes first.

const LINES = [
	'我去灌木丛那边采些树枝，火堆快没柴了。', '箱子里还有椰子，渴了就去拿。', '你那边忙完了吗？过来搭把手。', '天快黑了，今晚我守着火。',
	'石头够了，我先去坐一会儿。', '海边风大，别走太远。', '床的工地还缺木头，谁有空去看看？', '我刚喝过水，现在去采椰子。',
	'你背得动吗？分我一半。', '火堆旁边暖和，晚上都过来睡吧。', '我先把这些树枝放进箱子里。', '明早我们一起去北边看看。',
];
const REPLIES = [ '好，我这就去。', '知道了，等我做完手上的。', '行，你先去，我随后就到。', '我也正想说这个。', '不用，我自己拿得动。', '嗯，我记下了。', '那我去火堆那边。' ];
const TO_PLAYER = [ '好的，岛主。', '明白，我马上去办。', '我这就去，岛主放心。', '岛主，箱子快满了，要不要再建一个？' ];
const PLANS = [
	'火堆最要紧，夜里不能灭。我先去灌木丛那里采树枝，背满了就送到火堆边添上；火烧旺了再去箱子旁坐一会儿，渴了就喝箱子里的椰子。',
	'岛主要的箱子还缺树枝，我想先把它建起来。采够了就运送到工地，建好以后把身上多的椰子存进去，留着大家渴的时候喝。',
	'今天累了，我想在火堆旁边坐着，困了就睡。有人叫我就起来看看；夜里冷醒了先给火堆添加燃料，再接着睡。',
	'北边的石堆还有石头，我想去看看。能采就采几块带回来放在火堆旁边，不够的话就先回来，别在外面待到天黑。',
	'椰子快吃完了，我想多采一些存进箱子。每次背满就回来存一趟，箱子满了就停下，留出地方给别人放树枝。',
	'床的工地缺木头，我去找有标记的松树砍伐。砍下来先放在工地旁边，等大家有空了一起运送，天黑前回到火堆边。',
];
const SELF = [ '大家一起把火堆点起来了，我心里踏实。', '我肯干活，也愿意帮人。', '岛主让我做的事，我都放在心上。' ];

// the game seconds a body waits after a thought before it may choose to think again of itself
const QUIET = 1800;
// the share of its decisions on which a body chooses to think of itself, once quiet long enough
const WHIM = 0.1;

// a number in [0, 1) drawn from what an islander perceives now, another for each `salt`
function drawn( p: Perception, salt: string ): number {

	let h = 2166136261;
	for ( const c of `${ p.self.id }|${ p.clock.tick }|${ p.recent.length }|${ salt }` ) h = Math.imul( h ^ c.charCodeAt( 0 ), 16777619 );
	return ( h >>> 0 ) / 2 ** 32;

}

const pick = <T>( list: readonly T[], x: number ): T => list[ Math.floor( x * list.length ) ];

export class ScriptedMinds extends StandInAgent {

	private readonly cues = new Map<EntityId, ToolCall[]>();

	/** What an islander's next thought writes, in place of the script's (the console's, for captures). */
	cue( who: EntityId, calls: ToolCall[] ): void {

		this.cues.set( who, calls );

	}

	choose( p: Perception, who: EntityId ): Choosing {

		// (the player's words have its mind think of themselves: Session.ts)
		const asked = this.asked( p ), last = this.lastThought( p );
		if ( asked && asked.who !== 'player' ) return { mind: 'think' };
		// (a mind that never thought thinks first: a new game has something to watch at once)
		if ( last === - Infinity || ( p.clock.tick - last > QUIET && drawn( p, 'whim' ) < WHIM ) ) return { mind: 'think' };
		return super.choose( p, who );

	}

	think( p: Perception ): Promise<ToolCall[]> {

		const cued = this.cues.get( p.self.id );
		if ( cued ) {

			this.cues.delete( p.self.id );
			return Promise.resolve( cued );

		}
		const calls: ToolCall[] = [], asked = this.asked( p );
		if ( asked ) {

			// (a line answered; not every one, so two who talk come to an end)
			if ( asked.who === 'player' ) calls.push( { tool: 'speak', args: { to: [ 'player' ], words: pick( TO_PLAYER, drawn( p, 'words' ) ) } } );
			else if ( drawn( p, 'answer' ) < 0.7 && p.earshot.includes( asked.who ) ) calls.push( { tool: 'speak', args: { to: [ asked.who ], words: pick( REPLIES, drawn( p, 'words' ) ) } } );

		} else if ( p.earshot.length > 0 && drawn( p, 'speak' ) < 0.75 ) {

			const to: Member[] | 'all' = p.earshot.length > 2 && drawn( p, 'all' ) < 0.4 ? 'all' : [ pick( p.earshot, drawn( p, 'to' ) ) ];
			calls.push( { tool: 'speak', args: { to, words: pick( LINES, drawn( p, 'words' ) ) } } );

		}
		const plan = pick( PLANS, drawn( p, 'plan' ) );
		if ( plan !== p.mind.plan && drawn( p, 'planned' ) < 0.7 ) calls.push( { tool: 'plan', args: { text: plan } } );
		const saw = pick( SELF, drawn( p, 'saw' ) );
		if ( ! p.mind.self.includes( saw ) && drawn( p, 'self' ) < 0.12 ) calls.push( { tool: 'self_add', args: { text: saw } } );
		// (as long as a model takes: two to four seconds)
		return new Promise( ( resolve ) => setTimeout( () => resolve( calls ), 2000 + 2000 * drawn( p, 'late' ) ) );

	}

	talk( p: Perception, who: EntityId, _: InTalk ): Promise<ToolCall[]> {

		const cued = this.cues.get( who );
		if ( cued ) {

			this.cues.delete( who );
			return Promise.resolve( cued );

		}
		const last = [ ...p.recent ].reverse().map( ( r ) => r.event ).find( ( e ) => e.kind === 'said' ), calls: ToolCall[] = [];
		if ( last?.kind === 'said' && last.who !== who && last.to.includes( who ) && drawn( p, 'answer' ) < 0.8 ) {

			const words = last.who === 'player' ? pick( TO_PLAYER, drawn( p, 'words' ) ) : pick( REPLIES, drawn( p, 'words' ) );
			calls.push( { tool: 'speak', args: { to: [ last.who ], words } } );
			if ( drawn( p, 'go' ) < 0.3 ) calls.push( { tool: 'go' } );

		}
		return new Promise( ( resolve ) => setTimeout( () => resolve( calls ), 1500 + 1500 * drawn( p, 'late' ) ) );

	}

	// the last words said to it since it last thought, by whom
	private asked( p: Perception ): { who: Member } | null {

		for ( let i = p.recent.length - 1; i >= 0; i -- ) {

			const e = p.recent[ i ].event;
			if ( e.kind === 'thought' && e.who === p.self.id ) return null;
			if ( e.kind === 'said' && e.who !== p.self.id && e.to.includes( p.self.id ) && e.heard.includes( p.self.id ) ) return { who: e.who };

		}
		return null;

	}

	// the tick it last thought at (long ago: never)
	private lastThought( p: Perception ): number {

		for ( let i = p.recent.length - 1; i >= 0; i -- ) {

			const e = p.recent[ i ].event;
			if ( e.kind === 'thought' && e.who === p.self.id ) return e.tick;

		}
		return - Infinity;

	}

}
