// How a list of materials is asked. Every thing in a skeleton has a name, its own or that of its sort, and a list says
// under that name what is taken for it; `other` stands for what it does not name, `null` for nothing at all.

export type By<T> = Readonly<Record<string, T | null>>;

/** What a list says for the first of these names that it has: `undefined` where it says nothing. */
export const saidOf = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null | undefined => {

	if ( ! of ) return undefined;
	for ( const n of names ) if ( n !== undefined && of[ n ] !== undefined ) return of[ n ];
	return of.other;

};
/** The same where nothing said is nothing built. */
export const named = <T>( of: By<T> | undefined, ...names: ReadonlyArray<string | undefined> ): T | null => saidOf( of, ...names ) ?? null;

/** The things of one sort by what is taken for them, in the order they come. */
export function sorted<T, K extends object>( all: readonly T[], kitOf: ( one: T ) => K | null ): Map<K, T[]> {

	const out = new Map<K, T[]>();
	for ( const one of all ) {

		const kit = kitOf( one );
		if ( kit === null ) continue;
		const has = out.get( kit );
		if ( has ) has.push( one ); else out.set( kit, [ one ] );

	}
	return out;

}
