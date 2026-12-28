// A person on the screen who is being made: a look goes in (`set`), and the group on the scene is that person.
//
// What a look needs is fetched the first time it is asked for (the sex's own file, a hair, a set of
// clothes); until it is there the person stays as they are, and of several looks asked for meanwhile only
// the last is made. All that a slider moves is made at once, within the call.
import type * as THREE from 'three/webgpu';
import { read, type PersonFile, type PersonNumbers, type SharedFile, type Triple } from './PeopleFile.ts';
import { Shaper, type BeardFile, type Changes, type HairFile, type InkFile, type Look, type Palette, type Parts, type Sex, type ShapeFile, type ShapeNumbers, type WearFile } from './Shaping.ts';

/** What draws whoever is made. `change`: `bends` are how far each place of the grid has gone that their hair hangs in, when those are others. */
export interface Drawing {
	person( index: number, gaze?: Triple ): THREE.Group;
	change( index: number, what: Changes, gaze?: Triple, bends?: Float32Array ): void;
	destroy(): void;
}
/** `room`: the cells the largest cloud of hair may have; `hung`: the grid that the hair hangs in. */
export interface Unfinished { room: Triple; hung: { lo: Triple; cell: number; cells: Triple } }
export type Draws = ( shared: SharedFile, files: readonly PersonFile[], making: Unfinished ) => Drawing;

/** the files, as creator.py packs them, beside what everybody shares */
const FOLDER = 'create/';

export class PersonMaker {

	/** the person: skin, eyes, hair and what they wear, as `People.person` gives them */
	readonly group: THREE.Group;
	private readonly shared: SharedFile;
	private readonly palette: Palette;
	private readonly shapers = new Map<Sex, Shaper>();
	private readonly files = new Map<string, unknown>();
	private readonly people: Drawing;
	private sex: Sex;
	private wanted: Look | null = null;
	private busy: Promise<void> | null = null;
	private gaze: Triple | undefined;

	/** `files`: what has been read for the look (`read`). It builds materials, so it is made while a scene starts. `draws`: makes what draws them. */
	constructor( files: Map<string, unknown>, palette: Palette, look: Look, draws: Draws ) {

		this.shared = files.get( 'shared' ) as SharedFile;
		this.palette = palette;
		this.files = files;
		this.sex = look.sex;
		const shaper = this.shaper( look.sex ), { grid, room } = this.file( look.sex ).numbers;
		shaper.set( look, this.parts( look ) );
		// (one place for whoever is being made: the woman's and the man's file change under the same name)
		const that = this, now = { get numbers() { return that.shapers.get( that.sex )!.person.numbers; }, has: ( name: string ) => this.person.has( name ), shape: ( name: string ) => this.person.shape( name ), array: ( ...a: Parameters<Shaper[ 'person' ][ 'array' ]> ) => this.person.array( ...a ) };
		this.people = draws( this.shared, [ now as Shaper[ 'person' ] ], { room, hung: grid } );
		this.group = this.people.person( 0 );
		this.people.change( 0, NOTHING, undefined, shaper.bends );

	}

	/** Reads what a look needs. */
	static async read( look: Look ): Promise<Map<string, unknown>> {

		return new Map( await Promise.all( [ 'shared', ...PersonMaker.needs( look ) ].map( async ( name ): Promise<[ string, unknown ]> => [ name, await read( FOLDER + name ) ] ) ) );

	}

	/** Their numbers as they are now: where their eyes are, how tall they stand. */
	get numbers(): PersonNumbers {

		return this.person.numbers;

	}

	/** Makes the person of a look, at once where all it needs has been read. */
	set( look: Look ): Promise<void> {

		this.wanted = structuredClone( look );
		if ( this.busy === null && PersonMaker.needs( look ).every( ( name ) => this.files.has( name ) ) ) {

			this.make( this.wanted );
			return Promise.resolve();

		}
		return this.busy ??= this.fetched().finally( () => this.busy = null );

	}

	/** Where they look: a direction in their own space, straight ahead without one. */
	look( gaze?: Triple ): void {

		this.gaze = gaze;
		this.people.change( 0, NOTHING, gaze );

	}

	dispose(): void {

		this.people.destroy();

	}

	private get person(): Shaper[ 'person' ] {

		return this.shaper( this.sex ).person;

	}

	private async fetched(): Promise<void> {

		for ( let look = this.wanted; look !== null; look = this.wanted === look ? null : this.wanted ) {

			const missing = PersonMaker.needs( look ).filter( ( name ) => ! this.files.has( name ) );
			await Promise.all( missing.map( async ( name ) => this.files.set( name, await read( FOLDER + name ) ) ) );
			if ( this.wanted === look ) this.make( look );

		}

	}

	private make( look: Look ): void {

		const other = look.sex !== this.sex;
		this.sex = look.sex;
		const shaper = this.shaper( look.sex ), what = shaper.set( look, this.parts( look ) );
		this.people.change( 0, other ? ALL : what, this.gaze, what.skin || what.hair === 'new' || other ? shaper.bends : undefined );

	}

	private static needs( { sex, hair, beard, wear }: Look ): string[] {

		return [ sex, `${ sex }-hair-${ hair }`, `${ sex }-wear-${ wear }`, 'ink', ...beard === null || sex === 'woman' ? [] : [ `${ sex }-beard-${ beard }` ] ];

	}

	private parts( { sex, hair, beard, wear }: Look ): Parts {

		const of = <T>( name: string ): T => this.files.get( name ) as T;
		return {
			hair: of<HairFile>( `${ sex }-hair-${ hair }` ), wear: of<WearFile>( `${ sex }-wear-${ wear }` ), ink: of<InkFile>( 'ink' ),
			beard: beard === null || sex === 'woman' ? null : of<BeardFile>( `${ sex }-beard-${ beard }` ),
		};

	}

	private file( sex: Sex ): ShapeFile {

		return this.files.get( sex ) as Awaited<ReturnType<typeof read<ShapeNumbers>>>;

	}

	private shaper( sex: Sex ): Shaper {

		if ( ! this.shapers.has( sex ) ) this.shapers.set( sex, new Shaper( this.shared, this.file( sex ), this.palette ) );
		return this.shapers.get( sex )!;

	}

}

const NOTHING: Changes = { skin: false, colours: false, eyes: false, hair: 'no', worn: 'no', cloud: false, folds: false, ink: false };
const ALL: Changes = { skin: true, colours: true, eyes: true, hair: 'new', worn: 'new', cloud: true, folds: true, ink: true };
