import type { Game } from './Game.ts';
import type { Told } from './brain/Brain.ts';
import type { DecideRequest } from './brain/Jev.ts';
import type { MindsTold } from './LiveMinds.ts';
import type { EntityId } from './sim/types.ts';

// The developer's panel of an islander's mind: what their body and brain last read and answered.
//
// A developer's panel, not a player interface (no player sees it: the debug panel's Game folder opens
// it, in a development build alone, GameDebug.ts): for the islander selected in the game (else the one
// the Game folder inspects), what LiveMinds.ts kept of their last decision and their last thought. The
// decision: the whole text the decision model read (its state), each question with its options as
// worded, the option chosen and every option's probability, the likelihoods; the thought: the
// islander's own beginning (what they remember, each kept block) and what changes, the tools offered,
// then the calls and the text it wrote. Each with its model, its tokens and what it cost, and the
// islander's and the page's dollars so far. What they last read and did in a talk, and the last time
// they told the days grown old again, are shown like a thought. It shows English labels and the
// islanders' words as they were read; nothing of it is in the catalogues. A new game or a load empties
// it (LiveMinds.ts `forget`).
//
// It writes its text only when what it shows changed (another islander, a newer answer), and
// reads the kept answers a few times a second (GameDebug.ts `update`), so it costs nothing per
// frame.

export class MindsPanel {

	private readonly game: Game;
	private readonly root: HTMLElement;
	private readonly head: HTMLElement;
	private readonly body: HTMLElement;
	// what is written now: whose, and the answers it was written from
	private shownWho: EntityId | null = null;
	private shownTold: MindsTold | undefined = undefined;
	private shownChoice: Told | undefined = undefined;
	private shownMind: Told | undefined = undefined;
	private shownRetold: Told | undefined = undefined;
	private shownTalk: Told | undefined = undefined;
	private shownDollars = - 1;

	constructor( game: Game, parent: HTMLElement ) {

		this.game = game;
		const root = this.root = document.createElement( 'div' );
		// (inline: a developer's panel has no place in the interface's style sheets)
		root.style.cssText = 'position:fixed;left:12px;top:12px;bottom:12px;width:min(720px,46vw);overflow:auto;z-index:20;padding:10px 12px;background:rgba(8,12,16,0.88);color:#d8e2e6;font:12px/1.45 ui-monospace,Menlo,monospace;border:1px solid rgba(214,236,240,0.2);white-space:pre-wrap;word-break:break-word;';
		this.head = document.createElement( 'div' );
		this.head.style.cssText = 'font-weight:bold;margin-bottom:8px;';
		this.body = document.createElement( 'div' );
		root.append( this.head, this.body );
		parent.append( root );

	}

	set shown( on: boolean ) {

		this.root.style.display = on ? '' : 'none';
		this.shownWho = null;

	}

	get shown(): boolean {

		return this.root.style.display !== 'none';

	}

	/** Shows `inspected`'s mind unless an islander is selected in the game; writes only what changed. */
	update( inspected: EntityId ): void {

		if ( ! this.shown ) return;
		const game = this.game, selected = game.ui?.focus.selected;
		const who = selected?.kind === 'person' ? selected.id : inspected;
		const minds = game.minds, told = minds?.told.get( who );
		if ( who === this.shownWho && told === this.shownTold && told?.choice === this.shownChoice && told?.mind === this.shownMind && told?.retell === this.shownRetold && told?.talk === this.shownTalk && ( minds?.dollars ?? 0 ) === this.shownDollars ) return;
		this.shownWho = who;
		this.shownTold = told;
		this.shownChoice = told?.choice;
		this.shownMind = told?.mind;
		this.shownRetold = told?.retell;
		this.shownTalk = told?.talk;
		this.shownDollars = minds?.dollars ?? 0;
		const name = game.sim.nameOf( who ) ?? who;
		if ( ! minds ) {

			this.head.textContent = `${ name } (${ who })`;
			this.body.textContent = 'The islanders play with the stand-in here (the minds option, the test mode or an automated browser): there is no body and brain to show.';
			return;

		}
		this.head.textContent = `${ name } (${ who }): ${ dollars( told?.dollars ?? 0 ) } so far; the page ${ dollars( minds.dollars ) }; island model ${ minds.model() }${ minds.down ? minds.down.why === 'limit' ? `; the server's spending limit of $${ minds.down.limit } reached` : '; the models cannot be reached' : '' }`;
		this.body.replaceChildren(
			...section( 'Last decision', told?.choice ? decision( told.choice ) : 'none yet' ),
			...section( 'Last thought', told?.mind ? thought( told.mind ) : 'none yet' ),
			...section( 'Last beat of a talk', told?.talk ? thought( told.talk ) : 'none yet' ),
			...section( 'Last retelling of the days grown old', told?.retell ? thought( told.retell ) : 'none yet' ),
		);

	}

	dispose(): void {

		this.root.remove();

	}

}

const dollars = ( n: number ) => `$${ n.toFixed( 4 ) }`;

function section( title: string, text: string ): HTMLElement[] {

	const head = document.createElement( 'div' ), body = document.createElement( 'div' );
	head.style.cssText = 'margin:10px 0 4px;color:#e9c46a;font-weight:bold;';
	head.textContent = title;
	body.textContent = text;
	return [ head, body ];

}

const usage = ( told: Told ) => `${ told.model }: ${ Object.entries( told.usage ).map( ( [ k, v ] ) => `${ k } ${ v }` ).join( ', ' ) } tokens; ${ told.dollars === undefined ? 'cost unknown' : dollars( told.dollars ) }`;

// the decision model's reading and answer, in full
function decision( told: Told ): string {

	const read = told.read as DecideRequest, said = told.said as { choices: Record<string, { choice: string; probabilities: Record<string, number> }>; nouls: Record<string, number> };
	const out = [ usage( told ), '', '— state —', typeof read.state === 'string' ? read.state : JSON.stringify( read.state, null, 2 ) ];
	for ( const [ name, q ] of Object.entries( read.questions ) ) {

		out.push( '', `— question ${ name } (${ q.type }) —`, q.instructions );
		const answer = said.choices[ name ], probabilities = answer?.probabilities ?? {};
		if ( q.type === 'choice' ) {

			// (the options by their probability, the chosen one marked)
			const options = Object.entries( q.criteria ).sort( ( a, b ) => ( probabilities[ b[ 0 ] ] ?? 0 ) - ( probabilities[ a[ 0 ] ] ?? 0 ) );
			for ( const [ id, words ] of options ) out.push( `${ id === answer?.choice ? '▶' : ' ' } ${ ( ( probabilities[ id ] ?? 0 ) * 100 ).toFixed( 1 ).padStart( 5 ) }%  ${ id }${ words ? `: ${ words }` : '' }` );

		} else out.push( `likelihood ${ said.nouls[ name ]?.toFixed( 3 ) ?? '?' }` );

	}
	return out.join( '\n' );

}

// the language model's reading and what it wrote, in full
function thought( told: Told ): string {

	const read = told.read as { tools: Record<string, unknown>; kept: string[]; prompt: string }, said = told.said as { calls: { tool: string; args: unknown }[]; text: string };
	return [
		usage( told ), '',
		...read.kept.flatMap( ( block, i ) => [ `— what they remember, kept block ${ i + 1 } of ${ read.kept.length } —`, block, '' ] ),
		'— what changes —', read.prompt, '',
		`— tools offered — ${ Object.keys( read.tools ).join( ', ' ) }`, '',
		'— wrote —', ...said.calls.map( ( c ) => `${ c.tool } ${ JSON.stringify( c.args ) }` ), said.text ? `text: ${ said.text }` : '',
	].join( '\n' );

}
