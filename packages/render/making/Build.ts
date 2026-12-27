// A building as a list, and the stock its parts are taken from.
//
// A building is no mesh of its own. It is one line for each part that stands in it: which kind of
// part, which one of that kind, where and how it stands, its size, how old and how damp it is, in
// which step of the work it goes up, which structure it belongs to and which storey. The list alone
// tells what a player has put up, what is still missing and what a change takes away.
//
// The parts are grown once and placed again and again. A part is known by its form (its length, its
// thickness, rounded) and a number, and is grown the first time somebody asks for it, so a roof of
// hundreds of tufts holds a few dozen different ones. A part grows along x, its upper side toward y,
// in metres.
import { mulberry32, type Rng } from '../util/noise.ts';
import { type Vec, squareTo, unit } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';

/** One plant: which, which of its kind, where its foot is, two of its own axes ( the way it faces and the way it stands ), how many times as large as it is drawn. */
export interface PlantPut { of: string; seed: number; at: Vec; x: Vec; y: Vec; size: number }

export interface Line {
	part: string;
	/** which one of its kind: its number in the stock */
	kind: number;
	at: Vec;
	/** its x and its y axis, as long as its size */
	x: Vec;
	y: Vec;
	/** how much older (0 to 1) than it was grown, and how damp */
	age: number;
	damp: number;
	step: number;
	/** the structure it belongs to, by its number in the building, and its storey */
	of: number;
	storey: number;
}

/** The numbers one line takes where it is written as an array: the place, the two axes, the kind, the age, the damp, the step, the structure and the storey. */
export const LINE = 15;

/** Grows one part into a mesh. */
export type Grow = ( mesh: GrownMesh, seed: number ) => unknown;

/** `about`: what its growing found out about it and others may ask, such as where a log's skin lies */
export interface Kept { mesh: GrownMesh; about: unknown }
/** A part as it was asked for: its name, its form and the numbers it grows from. */
export interface Asked { part: string; form: ReadonlyArray<number | string>; of?: object }
/** What has become of a piece since it was put in its place: its line as it is now, or null where it is gone. */
export type Fate = ( line: Line, part: Asked ) => Line | null;

export class Stock {

	readonly kinds: Array<Asked & Kept> = [];
	private readonly known = new Map<string, number>();
	private readonly told = new WeakMap<object, string>();

	/**
	 * The number of the `which`-th part of that form, grown the first time it is asked for. The seed it grows from is that of its name alone, so the same part comes out of every building.
	 * `of`: the numbers it grows from, where these and its name are all that its growing knows. Two parts of one name and different numbers are then two parts, and one that was grown before may be kept.
	 */
	kind( part: string, form: ReadonlyArray<number | string>, which: number, grow: Grow, of?: object ): number {

		const name = [ part, ...form.map( ( f ) => typeof f === 'number' ? Math.round( f * 1e4 ) / 1e4 : f ), which ].join( ' ' ), numbers = of && this.numbersOf( of ), whole = numbers ? `${ name } ${ seedOf( numbers ) }` : name;
		let k = this.known.get( whole );
		if ( k === undefined ) this.known.set( whole, k = this.kinds.push( Object.assign( this.grown( name, grow, numbers ), { part, form, of } ) ) - 1 );
		return k;

	}

	/** Grows it. A stock that keeps its parts from one run to the next looks here first ( game/tools/buildings/export.mjs ). */
	protected grown( name: string, grow: Grow, _numbers?: string ): Kept {

		const mesh = new GrownMesh();
		return { mesh, about: grow( mesh, seedOf( name ) ) };

	}

	private numbersOf( of: object ): string {

		let text = this.told.get( of );
		if ( text === undefined ) this.told.set( of, text = JSON.stringify( of ) );
		return text;

	}

}

/** A number from a name. */
export function seedOf( name: string ): number {

	let h = 0x811C9DC5;
	for ( let i = 0; i < name.length; i ++ ) h = Math.imul( h ^ name.charCodeAt( i ), 0x01000193 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
	return ( h ^ ( h >>> 13 ) ) >>> 0;

}

/** What every part of one structure has in common. */
export interface Bearing {
	/** 0 new, 1 about to fall */
	age: number;
	/** 0 dry, 1 soaked */
	damp: number;
	storey?: number;
	/** the step of the work the structure begins with */
	step?: number;
	/** how many times as wide as by itself the cells of a part's mesh may be here: a whole roof is not looked at from where one tile is */
	coarse?: number;
	/** what has become of each of its pieces, for a building that has leaned, lost something or fallen ( plan/Decay.ts ) */
	fate?: Fate;
}

/** One structure while it is put up: it takes parts from the stock and writes its lines. */
export class Build {

	readonly lines: Line[] = [];
	/** what grows on it: plants are no parts of it, they have a stock of their own ( vegetation/grown/ ), so they stand in a list of their own */
	readonly plants: PlantPut[] = [];
	readonly stock: Stock;
	private structures = 0;

	/** Several buildings may take their parts from one stock. */
	constructor( stock = new Stock() ) {

		this.stock = stock;

	}

	/** Begins a structure; what it puts up goes in by the function this returns. */
	structure( bearing: Bearing, seed: number ): Structure {

		return new Structure( this, this.structures ++, bearing, mulberry32( seed ) );

	}

	/** All its lines as one array. */
	array(): Float32Array {

		const out = new Float32Array( this.lines.length * LINE );
		this.lines.forEach( ( l, i ) => out.set( [ ...l.at, ...l.x, ...l.y, l.kind, l.age, l.damp, l.step, l.of, l.storey ], i * LINE ) );
		return out;

	}

}

export class Structure {

	readonly number: number;
	readonly bearing: Bearing;
	readonly rng: Rng;
	private readonly build: Build;

	constructor( build: Build, number: number, bearing: Bearing, rng: Rng ) {

		this.build = build;
		this.number = number;
		this.bearing = bearing;
		this.rng = rng;

	}

	/** One of `variants` of a form, each as likely as the next. `of`: see Stock. */
	kind( part: string, form: ReadonlyArray<number | string>, variants: number, grow: Grow, of?: object ): number {

		return this.build.stock.kind( part, form, Math.floor( this.rng() * variants ), grow, of );

	}

	about<T>( kind: number ): T {

		return this.build.stock.kinds[ kind ].about as T;

	}

	/** Puts a part in its place: its foot at `at`, along `x`, its upper side as near `y` as it can be. `older`: how much older it is than the structure as a whole. */
	place( kind: number, at: Readonly<Vec>, x: Readonly<Vec>, y: Readonly<Vec>, { size = 1, older = 0, step = 0 }: { size?: number; older?: number; step?: number } = {} ): void {

		const { age, damp, storey = 0, step: first = 0, fate } = this.bearing, a = unit( x ), b = squareTo( y, a ), of = this.build.stock.kinds[ kind ];
		const line: Line = {
			part: of.part, kind, at: [ at[ 0 ], at[ 1 ], at[ 2 ] ], x: [ a[ 0 ] * size, a[ 1 ] * size, a[ 2 ] * size ], y: [ b[ 0 ] * size, b[ 1 ] * size, b[ 2 ] * size ],
			age: Math.max( 0, Math.min( 1, age + older ) ), damp, step: first + step, of: this.number, storey,
		}, now = fate ? fate( line, of ) : line;
		if ( now ) this.build.lines.push( now );

	}

}
