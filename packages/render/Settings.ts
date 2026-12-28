// A page's options in its address: how they are declared, and the one reader of them.
//
// The pages declare their options in one table (demos/AppSettings.ts), and every module of a page takes
// them from one reader, typed for that table's names.
//
//   export const settings = settingsFor( PAGE_SETTINGS );
//   const option = settings.get( 'motionView' );         // the value as written, or null
//   if ( settings.has( 'joints' ) ) ...                  // named at all (a bare `?joints` too)
//
// - The page's entry (demos/*Boot.ts) parses the address once (`parseSettings`), reports in one form each
//   name the table does not declare and each value outside its range (`settingProblems`: a console
//   warning `?name=value: why`, the option keeping whatever its reader makes of it) and installs them
//   (`installSettings`) before any other module loads.
// - Where nobody installed them (node under the tools, a worker), every option reads as absent: each
//   reader takes its own default, as on a page without the option, and nothing throws.
// - They are installed once, and before any read: a second install throws, and so does an install
//   after a module read an option (it took the default, whatever the address says), naming the
//   first option read and where.
// - The reader keeps the address's own values, the first of a name. It takes only a name its table
//   declares, so a misspelt read fails the type check.
// - docs/reference/url-options.md explains each option, and tools/repo/verify-settings.mjs writes its
//   table of them all from the declarations. `default` is the reader's default as words for that table,
//   never read by the code; a `choice` lists the values its reader tells apart (others are reported), a
//   `number` its range and any words it takes besides numbers (`words`).

export interface SettingSpec {
	/** `switch`: named or not, its value unread; `choice`: one of `values`; `number`, `integer`: a
	 * number in `range` (or one of `words`); `list`: a comma list; `text`: any text. */
	readonly type: 'switch' | 'choice' | 'number' | 'integer' | 'list' | 'text';
	/** Words for the docs' table: what the app does without it. */
	readonly default: string;
	readonly values?: readonly string[];
	readonly range?: readonly [ number, number ];
	readonly words?: readonly string[];
	/** One line for the docs' table. */
	readonly about: string;
}

export type SettingsTable = Readonly<Record<string, SettingSpec>>;

/** What a module reads its options through: the installed settings (`settingsFor`), or a query of its own
 * (`parseSettings`), for the names `N`. */
export interface SettingsQuery<N extends string> {
	get( name: N ): string | null;
	has( name: N ): boolean;
}

export interface ParsedSettings extends SettingsQuery<string> {
	readonly entries: ReadonlyArray<readonly [ string, string ]>;
}

/** Parses a query (`?a=1&b`, the leading `?` optional) as the address's options. */
export function parseSettings( search: string ): ParsedSettings {

	const entries = Object.freeze( [ ...new URLSearchParams( search ) ].map( ( e ) => Object.freeze( e ) ) );
	const values = new Map<string, string>();
	for ( const [ name, value ] of entries ) if ( ! values.has( name ) ) values.set( name, value );
	return Object.freeze( { entries, get: ( name: string ) => values.get( name ) ?? null, has: ( name: string ) => values.has( name ) } );

}

/** Each name `table` does not declare and each value outside its
 * declared range, as `?name=value: why`. */
export function settingProblems( query: ParsedSettings, table: SettingsTable ): string[] {

	const out: string[] = [];
	for ( const [ name, value ] of query.entries ) {

		const at = `?${ value === '' ? name : `${ name }=${ value }` }`;
		if ( ! Object.hasOwn( table, name ) ) {

			out.push( `${ at }: no such option` );
			continue;

		}
		const spec = table[ name ];
		const values = spec.values ?? [];
		if ( spec.type === 'choice' && ! values.includes( value ) ) out.push( `${ at }: expected ${ values.map( ( v ) => v === '' ? 'nothing' : v ).join( ', ' ) }` );
		else if ( spec.type === 'list' && spec.values && value !== '' ) {

			const unknown = value.split( ',' ).filter( ( item ) => ! values.includes( item ) );
			if ( unknown.length ) out.push( `${ at }: ${ unknown.join( ', ' ) } not among ${ values.join( ', ' ) }` );

		} else if ( ( spec.type === 'number' || spec.type === 'integer' ) && ! spec.words?.includes( value ) ) {

			const n = value.trim() === '' ? NaN : Number( value );
			const [ lo, hi ] = spec.range ?? [ - Infinity, Infinity ];
			if ( ! Number.isFinite( n ) ) out.push( `${ at }: not a number${ spec.words ? ` or ${ spec.words.join( ', ' ) }` : '' }` );
			else if ( spec.type === 'integer' && ! Number.isInteger( n ) ) out.push( `${ at }: not a whole number` );
			else if ( n < lo || n > hi ) out.push( `${ at }: outside ${ lo } to ${ hi }` );

		}

	}
	return out;

}

let installed: ParsedSettings | null = null;
// the first option read before the install, with the line of the stack that read it where the
// engine gives one
let readEarly: string | null = null;

/** Installs the page's settings before the modules that read them load. It throws on a second install and
 * after a read: see the header. */
export function installSettings( query: ParsedSettings ): void {

	if ( installed ) throw new Error( 'installSettings: the settings are installed once, before the modules that read them' );
	if ( readEarly !== null ) throw new Error( `installSettings: the settings were read before they were installed, first ${ readEarly }: install them before any module that reads them loads` );
	installed = query;

}

const current = ( name: string ): ParsedSettings | null => {

	if ( ! installed && readEarly === null ) {

		const at = new Error().stack?.split( '\n' ).slice( 1 ).find( ( line ) => ! line.includes( 'Settings.ts' ) )?.trim();
		readEarly = `?${ name }${ at ? ` (${ at })` : '' }`;

	}
	return installed;

};

/** The installed settings, read by the names of `table`; every option reads as absent where none are installed. */
export function settingsFor<T extends SettingsTable>( _table: T ): SettingsQuery<Extract<keyof T, string>> {

	return { get: ( name ) => current( name )?.get( name ) ?? null, has: ( name ) => current( name )?.has( name ) ?? false };

}
