// What a player's person can be made of, the colours it can have, and somebody thrown with dice.
//
// The lists are create.json, which the tools read as well (tools/people/creator.py makes everything in it).
// The dice give people of this world: dark hair and brown eyes on most, sliders near the middle, clothes
// and hair of any kind. What a player may choose goes further than what the dice give.
import { mulberry32, type Fold, type Part, type PersonLook, type PersonPalette, type PersonSex as Sex } from '../../../packages/render/data.ts';
import made from './create.json' with { type: 'json' };

type Wear = { hips: { dye: string; second: string } };
type Rgb = [ number, number, number ];

const range = ( letter: string, count: number ): string[] => Array.from( { length: count }, ( _, k ) => letter + String( k + 1 ).padStart( 2, '0' ) );
/** the library's faces of each sex (`faces/`) */
export const FACES: Record<Sex, string[]> = { woman: range( 'w', 25 ), man: range( 'm', 28 ) };
export const HAIRS: Record<Sex, string[]> = { woman: Object.keys( made.woman.hair ), man: Object.keys( made.man.hair ) };
export const BEARDS = Object.keys( made.man.beard );
export const WEARS: Record<Sex, string[]> = { woman: Object.keys( made.woman.wear ), man: Object.keys( made.man.wear ) };
export const INKS = Object.keys( made.ink ), LIPS = Object.keys( made.lips ), EYES = Object.keys( made.eyes ), HUES = Object.keys( made.hues );
export const DYES = [ 'hemp', 'indigo', 'sky', 'madder', 'ochre', 'walnut', 'smoke', 'moss', 'plum' ];
export const FOLDS: readonly Fold[] = [ 'fan', 'inner', 'none' ];
export const PARTS: readonly Part[] = [ 'brow', 'eyes', 'nose', 'mouth', 'jaw', 'cheeks', 'ears' ];
export const AGES = [ 18, 80 ] as const;

const dyed = ( of: Record<string, Wear> ): Record<string, [ string, string ]> => Object.fromEntries( Object.entries( of ).map( ( [ name, { hips } ] ) => [ name, [ hips.dye, hips.second ] ] ) );
export const PALETTE: PersonPalette = { lips: made.lips as unknown as Record<string, Rgb>, eyes: made.eyes, hues: made.hues, worn: { woman: dyed( made.woman.wear ), man: dyed( made.man.wear ) } };

/** Somebody to begin with. */
export function firstLook( sex: Sex ): PersonLook {

	const woman = sex === 'woman';
	return {
		sex, face: woman ? 'w07' : 'm06', other: woman ? 'w12' : 'm13', much: 0, parts: {}, fold: woman ? 'fan' : 'inner', slides: {}, age: 25,
		skin: { mel: 0.4, blood: 0.5, tan: 0.4, freckles: 0.2, rough: 0.4, oily: 0.4 }, moles: true,
		paint: { lips: 'rose', lipsMuch: 0, cheeks: 0, lids: 0, line: 0 }, eyes: 'brown', hair: woman ? 'half' : 'halfknot', hue: 'black', grey: null,
		beard: null, wear: 'indigo', dyes: null, ink: [],
	};

}

/** Somebody thrown with dice; the same seed throws the same. `slides`: the sliders there are. */
export function dealtLook( sex: Sex, seed: number, slides: readonly string[] ): PersonLook {

	const rng = mulberry32( seed ), woman = sex === 'woman';
	const u = ( a: number, b: number ): number => Math.round( ( a + ( b - a ) * rng() ) * 100 ) / 100, pick = <T>( of: readonly T[] ): T => of[ Math.floor( rng() * of.length ) ], some = ( p: number ): boolean => rng() < p;
	// (a sum of dice lies near the middle most of the time; a zero has no sign)
	const near = ( wide: number ): number => Math.round( ( rng() + rng() + rng() - 1.5 ) / 1.5 * wide * 100 ) / 100 || 0;
	const face = pick( FACES[ sex ] ), other = pick( FACES[ sex ].filter( ( f ) => f !== face ) ), age = some( 0.85 ) ? Math.round( u( 19, 40 ) ) : Math.round( u( 40, 76 ) );
	const dyes = pick( [ [ 'indigo', 'hemp' ], [ 'hemp', 'indigo' ], [ 'walnut', 'hemp' ], [ 'madder', 'hemp' ], [ 'sky', 'indigo' ], [ 'smoke', 'hemp' ], [ 'moss', 'hemp' ], [ 'ochre', 'walnut' ], [ 'plum', 'hemp' ], [ 'hemp', 'madder' ] ] as [ string, string ][] );
	return {
		...firstLook( sex ), face, other, much: some( 0.7 ) ? u( 0.15, 0.6 ) : 0, fold: pick( FOLDS ), slides: Object.fromEntries( slides.map( ( s ) => [ s, near( 0.7 ) ] ) ), age,
		skin: { mel: u( 0.2, 0.55 ), blood: u( 0.35, 0.7 ), tan: u( 0.1, 0.7 ), freckles: some( 0.3 ) ? u( 0.3, 0.9 ) : u( 0, 0.2 ), rough: u( 0.2, 0.7 ), oily: u( 0.2, 0.6 ) }, moles: some( 0.6 ),
		paint: { lips: pick( LIPS ), lipsMuch: woman && some( 0.5 ) ? u( 0.3, 0.8 ) : 0, cheeks: woman && some( 0.4 ) ? u( 0.1, 0.5 ) : 0, lids: woman && some( 0.3 ) ? u( 0.1, 0.5 ) : 0, line: woman && some( 0.4 ) ? u( 0.2, 0.8 ) : 0 },
		eyes: pick( [ 'ink', 'brown', 'brown', 'amber' ] ), hair: pick( HAIRS[ sex ] ), hue: pick( [ 'black', 'black', 'black', 'umber', 'chestnut' ] ),
		beard: ! woman && some( 0.45 ) ? pick( BEARDS ) : null, wear: pick( WEARS[ sex ] ), dyes, ink: some( 0.4 ) ? [ pick( INKS ) ] : [],
	};

}

/** The code of a look: what it has of its own, short enough to be handed on. */
export function codeOf( look: PersonLook ): string {

	const plain = firstLook( look.sex ), own = Object.entries( look ).filter( ( [ name, value ] ) => name === 'sex' || JSON.stringify( value ) !== JSON.stringify( plain[ name as keyof PersonLook ] ) );
	return btoa( JSON.stringify( Object.fromEntries( own ), ( _, v: unknown ) => typeof v === 'number' ? Math.round( v * 100 ) / 100 : v ) ).replaceAll( '+', '-' ).replaceAll( '/', '_' ).replaceAll( '=', '' );

}

/** The look of a code; null when it is none. What it names that there is not is left as it is on anybody. */
export function lookOfCode( code: string ): PersonLook | null {

	let told: Record<string, unknown>;
	try { told = JSON.parse( atob( code.replaceAll( '-', '+' ).replaceAll( '_', '/' ) ) ) as Record<string, unknown>; } catch { return null; }
	if ( told === null || typeof told !== 'object' || told.sex !== 'woman' && told.sex !== 'man' ) return null;
	const { sex } = told, look = firstLook( sex );
	const share = ( v: unknown, from = 0 ): v is number => typeof v === 'number' && v >= from && v <= 1, among = ( v: unknown, of: readonly string[] ): v is string => of.includes( v as string );
	const record = ( v: unknown ): [ string, unknown ][] => v !== null && typeof v === 'object' ? Object.entries( v ) : [];
	const names: [ 'face' | 'other' | 'fold' | 'eyes' | 'hair' | 'hue' | 'wear', readonly string[] ][] = [ [ 'face', FACES[ sex ] ], [ 'other', FACES[ sex ] ], [ 'fold', FOLDS ], [ 'eyes', EYES ], [ 'hair', HAIRS[ sex ] ], [ 'hue', HUES ], [ 'wear', WEARS[ sex ] ] ];
	for ( const [ name, of ] of names ) if ( among( told[ name ], of ) ) Object.assign( look, { [ name ]: told[ name ] } );
	if ( share( told.much ) ) look.much = told.much;
	if ( share( told.grey ) ) look.grey = told.grey;
	if ( typeof told.age === 'number' && told.age >= AGES[ 0 ] && told.age <= AGES[ 1 ] ) look.age = told.age;
	if ( typeof told.moles === 'boolean' ) look.moles = told.moles;
	if ( sex === 'man' && among( told.beard, BEARDS ) ) look.beard = told.beard;
	for ( const [ part, face ] of record( told.parts ) ) if ( among( part, PARTS ) && among( face, FACES[ sex ] ) ) look.parts[ part as Part ] = face;
	// (which sliders there are the tools say; one that is not there moves nothing)
	for ( const [ name, at ] of record( told.slides ) ) if ( share( at, - 1 ) ) look.slides[ name ] = at;
	for ( const [ name, at ] of record( told.skin ) ) if ( name in look.skin && share( at ) ) look.skin[ name as keyof PersonLook[ 'skin' ] ] = at;
	for ( const [ name, at ] of record( told.paint ) ) if ( name === 'lips' ? among( at, LIPS ) : name in look.paint && share( at ) ) Object.assign( look.paint, { [ name ]: at } );
	if ( Array.isArray( told.dyes ) && told.dyes.length === 2 && told.dyes.every( ( d ) => among( d, DYES ) ) ) look.dyes = told.dyes as [ string, string ];
	if ( Array.isArray( told.ink ) ) look.ink = told.ink.filter( ( d ) => among( d, INKS ) );
	return look;

}
