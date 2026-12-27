// The settings: a page at the left of the picture, with the world in sight beside it, so that what a
// change does is seen as it is made.
//
// A line is a setting: its name, and what sets it. The lines are data (Settings.ts SETTINGS, and the
// render pipeline's own options), so nothing here knows one from another but for what a line leaves
// without effect, and the few whose choices are this screen's.
import { amount, choice, page, say, when, words, type Fact, type Option, type Saying } from '../../packages/ui/sentences.ts';
import { QUALITY_TIERS, type QualityTier } from '../../packages/render/setup.ts';
import type { Host } from './Play.ts';
import { ACTIONS, sealOf, sectionOf, type Action } from './keys.ts';
import { SETTINGS, type Setting, type Settings } from './Settings.ts';
import { word } from './words.ts';

export const PAGES = [ 'display', 'graphics', 'controls', 'keys', 'sound', 'game' ] as const;
export type SettingsPage = typeof PAGES[ number ];
/** what a line leaves without effect while it is off: what reads the meadow's shadows, and the bloom's light */
const NEEDS: Readonly<Record<string, string>> = { contactShadows: 'meadowShadows', ao: 'meadowShadows', flare: 'bloom' };

/** `waits`: which act's key is being asked for, and in which column. */
export function settingsPages( settings: Settings, host: Host, open: () => SettingsPage | null, waits: () => { act: Action; column: number } | null, ask: ( act: Action, column: number ) => void ): readonly Saying[] {

	const named = ( id: string ) => word( `option.${ id }.name` ), called = ( id: string, c: string ) => word( `option.${ id }.${ c }`, word( `choice.${ c }`, c ) );
	const one = ( id: string, of: () => readonly Option[], chosen: () => string, pick: ( id: string ) => void ): Fact => choice( of, chosen, pick, { name: named( id ) } );

	const option = ( id: string ): Fact => {

		const { model } = settings, o = model.findOption( id )!, needs = NEEDS[ id ], record = () => settings.graphics.options;
		// (off is the choice that makes each of its fields false)
		const isOff = ( other: string ) => { const q = model.findOption( other )!.choices.find( ( c ) => c.id === record()[ other ] ); return q !== undefined && Object.values( q.values ).every( ( v ) => v === false ); };
		const barred = needs ? () => isOff( needs ) ? `${ named( needs ) }：${ word( 'choice.off' ) }` : null : undefined;
		const high = () => host.output.high, all = o.choices.map( ( c ) => c.id );
		const of = id === 'resolution' ? () => all.filter( ( c ) => c === 'native' || Number( c ) < high() || c === record()[ id ] ).map( ( c ) => ( { id: c, name: c === 'native' ? `${ host.output.wide } × ${ high() }` : `${ Math.round( Number( c ) * host.output.wide / high() ) } × ${ c }` } ) )
			: id === 'frameRate' ? () => all.filter( ( c ) => c === 'auto' || host.output.rate / Number( c ) >= 29 || c === record()[ id ] ).map( ( c ) => ( { id: c, name: c === 'auto' ? called( id, c ) : String( Math.round( host.output.rate / Number( c ) ) ) } ) )
			: () => all.map( ( c ) => ( { id: c, name: called( id, c ), barred } ) );
		return one( id, of, () => record()[ id ], ( c ) => settings.setGraphics( model.withChoice( settings.graphics, id, c ) ) );

	};
	const own = ( s: Setting ): Fact => 'choices' in s ? one( s.id, () => s.choices.map( ( c ) => ( { id: c, name: called( s.id, c ) } ) ), () => settings.choice( s.id ), ( c ) => settings.set( s.id, c ) )
		: amount( named( s.id ), () => settings.number( s.id ) - s.least, { most: s.most - s.least, step: s.step, standard: s.standard - s.least, from: s.least, unit: s.unit, set: ( to ) => settings.set( s.id, to + s.least ) } );
	/** lines under the names of their sections */
	const sections = <T>( of: readonly T[], section: ( t: T ) => string, line: ( t: T ) => Fact ): Fact[] => of.flatMap( ( t, i ) => [ ...( i === 0 || section( t ) !== section( of[ i - 1 ] ) ? [ words( word( `section.${ section( t ) }` ), 'section' ) ] : [] ), line( t ) ] );

	const mine = ( p: string ) => sections( SETTINGS.filter( ( s ) => s.page === p ), ( s ) => s.section, own ), graphics = settings.model.options;
	const preset = () => [ ...QUALITY_TIERS, ...( settings.graphics.preset === 'custom' ? [ 'custom' ] : [] ) ].map( ( c ) => ( { id: c, name: called( 'preset', c ) } ) );
	const keys = ( act: Action ): Fact => choice( [ 0, 1, 2 ].map( ( i ): Option => ( { id: String( i ), name: word( `column.${ i }` ), note: word( 'column.press' ), key: () => sealOf( settings.keysOf( act )[ i ] ) } ) ), () => { const w = waits(); return w?.act === act ? String( w.column ) : null; }, ( id ) => ask( act, Number( id ) ), { name: word( `act.${ act }` ), sort: 'keys' } );
	const lines: Record<SettingsPage, Fact[]> = {
		display: [
			words( word( 'section.screen' ), 'section' ),
			one( 'display', () => [ 'window', 'full' ].map( ( c ) => ( { id: c, name: called( 'display', c ) } ) ), () => host.fullscreen ? 'full' : 'window', ( c ) => { host.fullscreen = c === 'full'; } ),
			...graphics.filter( ( o ) => o.group === 'display' ).map( ( o ) => option( o.id ) ), ...mine( 'display' ) ],
		graphics: [
			words( word( 'section.overall' ), 'section' ),
			one( 'preset', preset, () => settings.graphics.preset, ( c ) => { if ( c !== 'custom' ) settings.setGraphics( settings.model.withPreset( settings.graphics, c as QualityTier ) ); } ),
			...sections( graphics.filter( ( o ) => o.group !== 'display' ), ( o ) => o.group, ( o ) => option( o.id ) ) ],
		controls: mine( 'controls' ), keys: sections( ACTIONS, sectionOf, keys ), sound: mine( 'sound' ), game: mine( 'game' ),
	};
	return PAGES.map( ( p ) => say( lines[ p ], when( () => open() === p ), page( 'left', true ) ) );

}
