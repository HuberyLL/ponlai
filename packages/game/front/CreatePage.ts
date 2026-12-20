import { SEED_LENGTH, WORLD_SIZES, randomSeed, seedText, type WorldName, type WorldSize } from '../../island/land.ts';
import type { GameNames } from '../Game.ts';
import type { SlotState } from '../save.ts';
import { NAME_MOST, checkNames } from '../sim/Sim.ts';
import { levelStroke, level, upright } from '../ui/Brush.ts';
import { el, flag, svgEl, words } from '../ui/dom.ts';
import { InkPath } from '../ui/InkPath.ts';
import { locale, onLanguage, t } from '../ui/i18n/i18n.ts';
import { PALETTE } from '../ui/Palette.ts';
import { Question, textButton } from './Question.ts';
import { StepperRow } from './SettingsRows.ts';

// The create page: a new world's size and seed, before the world is generated.
//
// The create page (docs/design/ui.md, New world), opened by the title's 新游戏: the heading 新世界,
// one long stroke beneath it, two rows in the settings' form (a name at the left, its control at
// the right): 大小 (小, 中, 大, each with its flat land's area: island/world/IslandShape.ts
// WORLD_SIZES) as a stepper, and 种子 as a field of SEED_LENGTH characters at most, whose
// placeholder says that an empty one is random; at the foot the keys' hints, 创建 and 返回.
//
// 创建 names the world (the field's text read as the world reads it, island/world/WorldSeed.ts
// `seedText`; an empty one a random seed of nine digits) and hands it to the front end, which
// generates it (Front.ts). Where the slot holds a save, readable or not, it asks first, since the
// new world's game replaces it: there is one slot. The question's focus starts on 取消, since
// overwriting the save cannot be undone and a second Enter must not do it.
//
// Keys: ↑/↓ between the rows and on to the foot, ←/→ the size (in the field they move the caret),
// Enter on the field creates, Esc goes back (first out of a question).

export interface CreateContext {
	/** what the save slot holds now */
	slot(): SlotState;
	/** the names a new game has unless the player writes others */
	names(): GameNames;
	/** the world named: generate it and play its new game, with the names given */
	create( world: WorldName, names: GameNames ): void;
	/** back to the title */
	close(): void;
}

const SIZES = Object.keys( WORLD_SIZES ) as WorldSize[];

export class CreatePage {

	private readonly context: CreateContext;
	private readonly screen: HTMLElement;
	private readonly sizeRow: StepperRow;
	private readonly field: HTMLInputElement;
	private readonly list: HTMLElement;
	private readonly main: HTMLElement;
	private readonly note: HTMLElement;
	private readonly foot: HTMLButtonElement[];
	// the names' fields: the player's, the island's, then each islander's
	private player: HTMLInputElement | null = null;
	private island: HTMLInputElement | null = null;
	private cast: HTMLInputElement[] = [];
	private trouble: ReturnType<typeof checkNames> = null;
	private readonly question: Question;
	private size: WorldSize = 'medium';
	private isShown = false;

	constructor( parent: Element, context: CreateContext ) {

		this.context = context;
		const screen = this.screen = el( 'div', 'pl-screen pl-settings pl-create', parent );
		screen.setAttribute( 'role', 'dialog' );
		words( screen, () => t( 'front.create.title' ), 'aria-label' );
		const main = this.main = el( 'div', 'pl-settings-main', screen );

		const head = el( 'div', 'pl-settings-head pl-create-head', main );
		el( 'div', 'pl-settings-name pl-title pl-xb', head, () => t( 'front.create.title' ) );
		const rule = svgEl( 'svg', { class: 'pl-settings-rule pl-create-rule pl-sh', viewBox: '0 0 760 14', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, head );
		new InkPath( rule, { colour: PALETTE.gao, opacity: 0.8 }, 29 ).set( levelStroke( 2, 756, 7, 4.2, 1.4, { entry: 0.05, exit: 0.55 } ) );

		const list = this.list = el( 'div', 'pl-create-list', main );
		const area = ( size: WorldSize ) => WORLD_SIZES[ size ].flat.toLocaleString( locale );
		this.sizeRow = new StepperRow( list, {
			id: 'size', label: () => t( 'front.create.size' ),
			choices: () => SIZES.map( ( size ) => ( { id: size, words: t( 'front.create.sizeArea', { size: t( `front.world.${ size }` ), area: area( size ) } ) } ) ),
			current: () => this.size,
			choose: ( size ) => {

				this.size = size as WorldSize;
				this.sizeRow.refresh();

			},
		} );

		// the seed: a field in the row's place of a control, a stroke beneath it
		const field = this.field = this.fieldRow( 'seed', () => t( 'front.create.seed' ), SEED_LENGTH );
		words( field, () => t( 'front.create.seedEmpty' ), 'placeholder' );
		this.note = el( 'div', 'pl-create-note', main );
		this.note.setAttribute( 'role', 'status' );
		words( this.note, () => this.trouble ? this.troubleText( this.trouble ) : t( 'front.create.namesKept' ) );

		const foot = el( 'div', 'pl-settings-foot pl-create-foot', main );
		const hints = el( 'div', 'pl-settings-hints', foot );
		hints.setAttribute( 'aria-hidden', 'true' );
		const hint: ReadonlyArray<readonly [ string, () => string ]> = [ [ '↑ ↓', () => t( 'front.settings.hint.move' ) ], [ '← →', () => t( 'front.settings.hint.adjust' ) ], [ 'Enter', () => t( 'front.create.create' ) ], [ 'Esc', () => t( 'front.settings.hint.back' ) ] ];
		for ( const [ key, say ] of hint ) {

			const item = el( 'span', 'pl-hint', hints );
			el( 'span', 'pl-hint-key', item, key );
			el( 'span', '', item, say );

		}
		this.foot = [ textButton( () => t( 'front.create.create' ), foot, () => this.create() ), textButton( () => t( 'front.create.back' ), foot, () => context.close() ) ];
		// (the size's words are written as the row refreshes: open, and a change of language while open)
		onLanguage( () => {

			if ( this.isShown ) this.sizeRow.refresh();

		} );
		this.question = new Question( screen, main );

	}

	set shown( on: boolean ) {

		this.isShown = on;
		flag( this.screen, 'shown', on );
		if ( ! on ) this.question.ask( null );

	}

	/** Opened with an empty seed, the size as last chosen, the game's own names, the focus on the
	 * size. */
	open(): void {

		this.field.value = '';
		this.fillNames( this.context.names() );
		this.sizeRow.refresh();
		this.sizeRow.element.focus( { preventScroll: true } );

	}

	/** A key while the page is up; true when it took it. */
	key( e: KeyboardEvent ): boolean {

		if ( e.isComposing ) return false;
		if ( e.repeat && ( e.key === 'Enter' || e.key === 'Escape' ) ) return true;
		if ( this.question.open ) return this.question.key( e );
		if ( e.key === 'Escape' ) {

			this.context.close();
			return true;

		}
		const fields = this.fields(), last = fields.length;
		const order: HTMLElement[] = [ this.sizeRow.element, ...fields, this.foot[ 0 ], this.foot[ 1 ] ];
		const at = order.indexOf( document.activeElement as HTMLElement );
		if ( e.key === 'ArrowDown' || e.key === 'ArrowUp' ) {

			const down = e.key === 'ArrowDown';
			// (the foot's two buttons are one step: ↑ from either goes to the last field)
			const next = at < 0 ? 0 : at > last ? ( down ? at : last ) : at + ( down ? 1 : - 1 );
			order[ Math.max( next, 0 ) ].focus();
			return true;

		}
		if ( at === 0 ) return this.sizeRow.key( e );
		if ( at >= 1 && at <= last && e.key === 'Enter' ) {

			this.create();
			return true;

		}
		if ( at > last && ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) ) {

			this.foot[ e.key === 'ArrowLeft' ? 0 : 1 ].focus();
			return true;

		}
		return false;

	}

	// a row with a field in the place of a control, a stroke beneath it
	private fieldRow( id: string, label: () => string, most: number ): HTMLInputElement {

		const row = el( 'div', 'pl-set-row pl-create-field', this.list );
		const mark = svgEl( 'svg', { class: 'pl-set-mark', viewBox: '0 0 8 30', 'aria-hidden': 'true' }, row );
		svgEl( 'path', { d: upright( 3.4, 1, 29, 3.6, 0.8 ), fill: 'currentColor' }, mark );
		const name = el( 'label', 'pl-set-name', row );
		el( 'span', '', name, label );
		const control = el( 'div', 'pl-set-control pl-seed-control', row );
		const field = el( 'input', 'pl-seed-field', control );
		field.type = 'text';
		field.maxLength = most;
		field.spellcheck = false;
		field.autocomplete = 'off';
		words( field, label, 'aria-label' );
		field.id = `pl-create-${ id }`;
		name.htmlFor = field.id;
		const line = svgEl( 'svg', { class: 'pl-seed-line', viewBox: '0 0 300 6', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, control );
		svgEl( 'path', { d: level( 2, 298, 3, 2.6, 0.5, { entry: 0.1, exit: 0.4 } ), fill: 'currentColor' }, line );
		row.addEventListener( 'pointerdown', ( e ) => {

			if ( e.target !== field ) {

				e.preventDefault();
				field.focus();

			}

		} );
		field.addEventListener( 'input', () => this.say( null ) );
		return field;

	}

	// the names' rows, made once for as many islanders as a new game has, and filled
	private fillNames( names: GameNames ): void {

		if ( ! this.player || this.cast.length !== names.cast.length ) {

			for ( const field of [ this.player, this.island, ...this.cast ] ) field?.closest( '.pl-set-row' )?.remove();
			// (the line beneath and the foot move down with the rows: front.css)
			this.player = this.fieldRow( 'player', () => t( 'front.create.player' ), NAME_MOST );
			this.island = this.fieldRow( 'island', () => t( 'front.create.island' ), NAME_MOST );
			this.cast = names.cast.map( ( _, i ) => this.fieldRow( `islander-${ i + 1 }`, () => t( 'front.create.islander', { n: i + 1 } ), NAME_MOST ) );
			this.main.style.setProperty( '--rows', String( 1 + this.fields().length ) );

		}
		this.player.value = names.player;
		this.island!.value = names.island;
		names.cast.forEach( ( name, i ) => this.cast[ i ].value = name );
		this.say( null );

	}

	// the fields in their order on the page: the seed, then the names'
	private fields(): HTMLInputElement[] {

		return [ this.field, ...( this.player && this.island ? [ this.player, this.island ] : [] ), ...this.cast ];

	}

	// the line beneath the rows: why the names cannot be taken, or (null) that they are kept
	private say( trouble: ReturnType<typeof checkNames> ): void {

		this.trouble = trouble;
		flag( this.note, 'trouble', trouble !== null );
		this.note.textContent = trouble ? this.troubleText( trouble ) : t( 'front.create.namesKept' );

	}

	private troubleText( { which, why }: NonNullable<ReturnType<typeof checkNames>> ): string {

		const name = which === 'player' ? t( 'front.create.player' ) : which === 'island' ? t( 'front.create.island' ) : t( 'front.create.islander', { n: which + 1 } );
		return t( `front.create.name.${ why }`, { which: name, most: NAME_MOST } );

	}

	private create(): void {

		const world: WorldName = { seed: seedText( this.field.value ) || randomSeed( Math.random ), size: this.size };
		const names: GameNames = { player: this.player!.value.trim(), island: this.island!.value.trim(), cast: this.cast.map( ( field ) => field.value.trim() ) };
		const trouble = checkNames( names );
		if ( trouble ) {

			this.say( trouble );
			( trouble.which === 'player' ? this.player! : trouble.which === 'island' ? this.island! : this.cast[ trouble.which ] ).focus();
			return;

		}
		const slot = this.context.slot();
		if ( slot.kind === 'empty' ) return this.context.create( world, names );
		this.question.ask( t( slot.kind === 'readable' ? 'front.create.ask.replace' : 'front.create.ask.replaceUnread' ), [
			[ t( 'front.create.ask.confirm' ), () => this.context.create( world, names ) ],
			[ t( 'front.create.ask.cancel' ), () => {} ],
		], true );

	}

}
