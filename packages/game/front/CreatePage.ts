import { SEED_LENGTH, WORLD_SIZES, randomSeed, seedText, type WorldName, type WorldSize } from '../../island/land.ts';
import type { SlotState } from '../save.ts';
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
	/** the world named: generate it and play */
	create( world: WorldName ): void;
	/** back to the title */
	close(): void;
}

const SIZES = Object.keys( WORLD_SIZES ) as WorldSize[];

export class CreatePage {

	private readonly context: CreateContext;
	private readonly screen: HTMLElement;
	private readonly sizeRow: StepperRow;
	private readonly field: HTMLInputElement;
	private readonly foot: HTMLButtonElement[];
	private readonly question: Question;
	private size: WorldSize = 'medium';
	private isShown = false;

	constructor( parent: Element, context: CreateContext ) {

		this.context = context;
		const screen = this.screen = el( 'div', 'pl-screen pl-settings pl-create', parent );
		screen.setAttribute( 'role', 'dialog' );
		words( screen, () => t( 'front.create.title' ), 'aria-label' );
		const main = el( 'div', 'pl-settings-main', screen );

		const head = el( 'div', 'pl-settings-head pl-create-head', main );
		el( 'div', 'pl-settings-name pl-title pl-xb', head, () => t( 'front.create.title' ) );
		const rule = svgEl( 'svg', { class: 'pl-settings-rule pl-create-rule pl-sh', viewBox: '0 0 760 14', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, head );
		new InkPath( rule, { colour: PALETTE.gao, opacity: 0.8 }, 29 ).set( levelStroke( 2, 756, 7, 4.2, 1.4, { entry: 0.05, exit: 0.55 } ) );

		const list = el( 'div', 'pl-create-list', main );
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
		const row = el( 'div', 'pl-set-row pl-create-seed', list );
		const mark = svgEl( 'svg', { class: 'pl-set-mark', viewBox: '0 0 8 30', 'aria-hidden': 'true' }, row );
		svgEl( 'path', { d: upright( 3.4, 1, 29, 3.6, 0.8 ), fill: 'currentColor' }, mark );
		const name = el( 'label', 'pl-set-name', row );
		el( 'span', '', name, () => t( 'front.create.seed' ) );
		const control = el( 'div', 'pl-set-control pl-seed-control', row );
		const field = this.field = el( 'input', 'pl-seed-field', control );
		field.type = 'text';
		field.maxLength = SEED_LENGTH;
		field.spellcheck = false;
		field.autocomplete = 'off';
		words( field, () => t( 'front.create.seedEmpty' ), 'placeholder' );
		words( field, () => t( 'front.create.seed' ), 'aria-label' );
		field.id = 'pl-seed-field';
		name.htmlFor = field.id;
		const line = svgEl( 'svg', { class: 'pl-seed-line', viewBox: '0 0 300 6', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, control );
		svgEl( 'path', { d: level( 2, 298, 3, 2.6, 0.5, { entry: 0.1, exit: 0.4 } ), fill: 'currentColor' }, line );
		row.addEventListener( 'pointerdown', ( e ) => {

			if ( e.target !== field ) {

				e.preventDefault();
				field.focus();

			}

		} );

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

	/** Opened with an empty seed, the size as last chosen, the focus on the size. */
	open(): void {

		this.field.value = '';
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
		const order: HTMLElement[] = [ this.sizeRow.element, this.field, this.foot[ 0 ], this.foot[ 1 ] ];
		const at = order.indexOf( document.activeElement as HTMLElement );
		if ( e.key === 'ArrowDown' || e.key === 'ArrowUp' ) {

			const down = e.key === 'ArrowDown';
			// (the foot's two buttons are one step: ↑ from either goes to the field)
			const next = at < 0 ? 0 : at >= 2 ? ( down ? at : 1 ) : at + ( down ? 1 : - 1 );
			order[ Math.max( next, 0 ) ].focus();
			return true;

		}
		if ( at === 0 ) return this.sizeRow.key( e );
		if ( at === 1 && e.key === 'Enter' ) {

			this.create();
			return true;

		}
		if ( at >= 2 && ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) ) {

			this.foot[ e.key === 'ArrowLeft' ? 0 : 1 ].focus();
			return true;

		}
		return false;

	}

	private create(): void {

		const world: WorldName = { seed: seedText( this.field.value ) || randomSeed( Math.random ), size: this.size };
		const slot = this.context.slot();
		if ( slot.kind === 'empty' ) return this.context.create( world );
		this.question.ask( t( slot.kind === 'readable' ? 'front.create.ask.replace' : 'front.create.ask.replaceUnread' ), [
			[ t( 'front.create.ask.confirm' ), () => this.context.create( world ) ],
			[ t( 'front.create.ask.cancel' ), () => {} ],
		], true );

	}

}
