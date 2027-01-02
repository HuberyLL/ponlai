// Beasts that live in a world: their files, what they look like there, how each of them goes about, and what grows on them, which
// comes once they are there. The beasts' page has one on its field, and the open world where the eye first stands ( Wild.ts ).
//
// The file of a body has it as its model was made; it is given its own build here ( game/content/beasts/Builds.ts ).
//
// Who has one pushes its `guests` to the world's, and before each picture goes on by `goOn` and `show`.
//
// One that is far off or out of sight goes on by two or four steps at once, and a picture shows it as far on the way there as its clock is:
// it goes where it would have gone, and its legs swing as fast. So everybody has a step of their own that they have come to.
import { BUILDS, CREATURES } from '../../game/content/index.ts';
import { broadOf, built, creeps, lifeOf, readBody, passerOf, type BeastBody, type BeastBuild, type Haunt, type Life, type Passer } from '../../packages/beasts/index.ts';
import type { Kit } from '../../packages/render/detail/index.ts';
import { openCoat, readLaid, type OneBeast } from '../../packages/render/index.ts';
import { Beasts, Happens, type Guest, type OpenWorld, type Wanted } from '../../packages/world/index.ts';

type Vec = [ number, number, number ];

export const STEP = 1 / 60;
/** all that there are */
export const BEASTS = [ 'baihu', 'qiongqi', 'taowu', 'lushu', 'qilin', 'loong', 'phoenix', 'zhuque', 'qingluan', 'bifang', 'jingwei', 'jinwu', 'dijiang', 'taotie', 'suanni', 'baize', 'pixiu', 'jiuwei', 'jiuselu', 'xiezhi', 'xuanwu', 'kui', 'yinglong', 'chiwen', 'kun',
	'kaiming', 'luwu', 'tianwu', 'jiufeng', 'xiangliu', 'longzhi', 'zhulong', 'leishen', 'feiyi', 'huashe', 'yingzhao', 'yayu', 'zhuyan', 'qilin-jade',
	'nian', 'hou', 'bixie', 'diting', 'huodou', 'yazi', 'baxia', 'chongming', 'tengshe', 'jiaolong' ] as const;
export type BeastName = typeof BEASTS[ number ];
/** What a body is called: one of another colour has that after it (`qilin-jade`), and differs in nothing but what grows on it. */
const kindOf = ( name: string ): string => name.split( '-' )[ 0 ];
const buildOf = ( name: string ): BeastBuild | undefined => BUILDS[ kindOf( name ) ] ?? CREATURES[ kindOf( name ) ]?.build;
/** A body as it is built. */
export const builtOf = ( { head }: BeastBody ): BeastBody[ 'head' ] => { const build = buildOf( head.name ); return build ? built( head, build ).head : head; };
/** how many times as brightly a fire on one of them shines by day as such a fire does by itself: it is to be seen before a sunlit ground */
const SUNLIT = 16;

/** how large a pixel is on one that goes on by two steps at once, and by four, metres of its model: what a joint strays from its arc between them is no more than that */
const BY_TWO = 0.015, BY_FOUR = 0.06;
/** and on one whose hair and feathers are too short to be seen stirring: the shaders leave that out from about there on */
const STIFF = 0.15;

/** where they live: how near the middle the first of them, over how broad it is, how much farther at each try, and at each for a place that suits it, how many of those, how far from one another at least, and how much room a bird needs to stand ( m ) */
const NEAREST = 8, FARTHER = 0.3, ROAMS = 1, TRIES = 600, APART = 9, BIRDS = 1.6, GOLDEN = Math.PI * ( 3 - Math.sqrt( 5 ) );
type Start = Parameters<typeof lifeOf>[ 1 ];

/** `now` and `was`: where its last step has brought it and where it was before; `shown`: where the picture has it. `until`: the step it has come to, and `long`: how many of them its last one was. */
export interface Living { readonly name: string; life: Life; readonly drawn: OneBeast; now: Vec; was: Vec; shown: Vec; until: number; long: number }

/** By how many steps at once one goes on. */
function strideOf( { seen, pixel }: OneBeast ): number {

	// ( one out of sight may still throw its shade into it: that goes as evenly as it does, for between two steps all are shown on their way )
	return ! seen || pixel > BY_FOUR ? 4 : pixel > BY_TWO ? 2 : 1;

}

/** A file of a beast's, or its bytes from one place to another; null where there is none. */
async function fileOf( name: string, from = 0, to = Infinity ): Promise<ArrayBuffer | null> {

	const file = await fetch( `./beasts/${ name }`, to < Infinity ? { headers: { Range: `bytes=${ from }-${ to - 1 }` } } : {} );
	// ( the server of a page that is worked on answers with the page itself for what is not there )
	if ( ! file.ok || ! /octet|^$/.test( file.headers.get( 'content-type' ) ?? '' ) ) return null;
	const all = await file.arrayBuffer();
	// ( a server that knows no parts of a file hands over all of it )
	return file.status === 206 ? all : all.slice( from, to );

}

/** What grows on one, which is read as it is needed. */
const coatOf = ( name: string ): ReturnType<typeof openCoat> => openCoat( ( from, to ) => fileOf( `${ name }.coat`, from, to ) );

/** Their bare bodies; those of a kind and a colour are one. */
export async function bodiesOf( names: readonly string[] ): Promise<BeastBody[]> {

	const kinds = new Map( [ ...new Set( names ) ].map( ( name ) => [ name, bodyOf( name ) ] ) );
	return Promise.all( names.map( ( name ) => kinds.get( name )! ) );

}
async function bodyOf( name: string ): Promise<BeastBody> {

	const file = await fileOf( `${ kindOf( name ) }.beast` );
	if ( ! file ) throw new Error( `beasts/${ kindOf( name ) }.beast is not in public/: the bodies are not part of the assets release yet` );
	const { head, skin } = readBody( file );
	return { head: { ...head, name }, skin };

}

export class Herd {

	living: readonly Living[] = [];
	readonly guests: readonly Guest[];
	private readonly beasts: Beasts;
	private readonly happens: Happens | null;
	/** what burns on them, as the effects are told of it */
	readonly burns: Wanted[] = [];
	/** each as it is built, and which is the first of its kind */
	private readonly bodies: BeastBody[];
	private readonly first: readonly number[];
	private readonly builds = new Map<BeastBody, { build: BeastBuild } & ReturnType<typeof built>>();
	/** how many steps there were */
	private steps = 0;
	/** what each of them is to the others since its last step, and whether that was in the air or in the water */
	private at: { passer: Passer; aloft: boolean }[] = [];

	/** `shared`: whoever has several herds in one world lets the fires of them all happen together ( `burns` ). */
	constructor( kit: Kit, world: OpenWorld, private readonly models: readonly BeastBody[], private readonly land: Haunt, shared = false ) {

		this.bodies = [ ...models ];
		this.first = models.map( ( model ) => models.indexOf( model ) );
		const bares = new Map( [ ...new Set( models ) ].map( ( model ) => { const { head: { name, at, levels }, skin } = model; return [ model, { name, at, levels, ...skin } ]; } ) );
		this.beasts = new Beasts( kit, world, models.map( ( model ) => bares.get( model )! ) );
		for ( const one of this.beasts.beasts ) one.visible = false;
		models.forEach( ( { head: { name } }, i ) => { const build = buildOf( name ); if ( build ) this.build( i, build ); } );
		// ( what burns comes after those that it burns on )
		this.happens = shared ? null : new Happens( kit, world );
		this.guests = this.happens ? [ this.beasts, this.happens ] : [ this.beasts ];

	}

	private build( i: number, build: BeastBuild ): void {

		// ( those of a kind are built alike, and once )
		const model = this.models[ i ], as = this.builds.get( model )?.build === build ? this.builds.get( model )! : { build, ...built( model.head, build ) }, { head: made, shape } = as;
		this.builds.set( model, as );
		this.bodies[ i ] = { head: made, skin: model.skin };
		this.beasts.beasts[ i ].shaped( shape );

	}
	/** Tries another build on one of them, which begins its life anew where it is. */
	rebuild( name: string, build = buildOf( name )! ): void {

		const i = this.models.findIndex( ( { head } ) => head.name === name ), one = this.living[ i ], { x, z, heading } = { x: one.now[ 0 ], z: one.now[ 2 ], heading: one.life.heading() };
		this.build( i, build );
		one.life = lifeOf( this.bodies[ i ], { x, z, heading, home: { x: 0, z: 0 } }, this.land, 3 + i );
		one.drawn.carried.cut();
		one.drawn.carried.take( one.life.bones, STEP );
		one.now = [ ...one.life.place() ];
		one.was = [ ...one.now ];
		this.tells( i );

	}
	private tells( i: number ): void { const { life } = this.living[ i ]; this.at[ i ] = { passer: passerOf( life ), aloft: life.aloft() !== null }; }

	/** Where each of them lives: the nearest place with room for it on ways that go round and round from there, the smaller ones nearer than the large, and those of a kind about the first of them.
	 * `suits`: whether a kind is at home at a place; what finds none nearby lives where there is room. */
	homes( x0: number, z0: number, suits?: ( name: string, x: number, z: number ) => boolean ): Start[] {

		const builds = this.bodies.map( ( { head } ) => ( { name: head.name, bird: head.plan === 'bird', long: head.plan === 'long' && ! creeps( head ), broad: broadOf( head ) } ) ), taken: { x: number; z: number; air: boolean; broad: number; of: number }[] = [], homes: Start[] = [];
		for ( const i of builds.map( ( _, i ) => i ).sort( ( a, b ) => builds[ a ].broad - builds[ b ].broad ) ) {

			const { name, bird, long, broad } = builds[ i ], air = long || bird, of = this.first[ i ], kin = of !== i;
			const open = ( x: number, z: number ): boolean => ( long || ( this.land.fits?.( x, z, bird ? BIRDS : Math.max( BIRDS, 0.4 * broad ) ) ?? true ) ) && taken.every( ( t ) => Math.hypot( t.x - x, t.z - z ) > ( t.of === of ? 1.2 * ( t.broad + broad ) : t.air === air ? Math.max( APART, 1.2 * ( t.broad + broad ) ) : APART ) );
			const find = ( farther: number, right: ( x: number, z: number ) => boolean ): { x: number; z: number } | null => {

				const { x, z } = kin ? homes[ of ] : { x: x0, z: z0 };
				for ( let k = 0; k < TRIES; k ++ ) {

					const way = ( i * 7 + k ) * GOLDEN, far = kin ? ( 1.2 * broad + 1 ) * Math.sqrt( k ) : NEAREST + 1.4 * broad + farther * k, at = { x: x + Math.sin( way ) * far, z: z + Math.cos( way ) * far };
					if ( right( at.x, at.z ) && open( at.x, at.z ) ) return at;

				}
				return null;

			};
			const { x, z } = ( suits && ! kin ? find( ROAMS, ( x, z ) => suits( name, x, z ) ) : null ) ?? find( FARTHER, () => true ) ?? { x: x0, z: z0 };
			taken.push( { x, z, air, broad, of } );
			homes[ i ] = { x, z, heading: i * GOLDEN, home: { x, z } };

		}
		return homes;

	}

	/** Puts each where it begins, in the order of their bodies. */
	begin( starts: readonly Start[], seed = 3 ): void {

		this.living = this.bodies.map( ( body, i ) => {

			const life = lifeOf( body, starts[ i ], this.land, seed + i ), drawn = this.beasts.beasts[ i ], now: Vec = [ ...life.place() ];
			drawn.visible = true;
			drawn.carried.take( life.bones, STEP );
			return { name: body.head.name, life, drawn, now, was: [ ...now ], shown: [ ...now ], until: this.steps, long: 1 };

		} );
		this.living.forEach( ( _, i ) => this.tells( i ) );

	}

	/** One step of everybody's. `told`: moves one that does not go about by itself, and says so. */
	goOn( told?: ( one: Living ) => boolean ): void {

		const { at, first } = this, step = ++ this.steps, went: number[] = [];
		this.living.forEach( ( one, i ) => {

			if ( one.until >= step ) return;
			const steered = told?.( one ) ?? false;
			// ( those who go by several steps at once do not all go in the same picture )
			let long = steered ? 1 : strideOf( one.drawn );
			while ( ( step + i ) % long ) long /= 2;
			one.long = long;
			// ( those that keep with one in the air or in the water look out for it, and not it for them )
			if ( ! steered ) one.life.lives( long * STEP, at.filter( ( { aloft }, k ) => k !== i && ! ( first[ k ] === i && aloft && at[ i ].aloft ) ).map( ( { passer } ) => passer ), first[ i ] === i ? undefined : this.living[ first[ i ] ].life );
			one.drawn.carried.take( one.life.bones, long * STEP, long, ! steered && ( ! one.drawn.seen || one.drawn.pixel > STIFF ) );
			one.until += long;
			one.was = one.now;
			one.now = [ ...one.life.place() ];
			went.push( i );

		} );
		for ( const i of went ) this.tells( i );

	}

	/** Shows them so far on the way from the last step but one to the last, 0 to 1. */
	show( part: number ): void {

		for ( const { drawn, now, was, shown, until, long } of this.living ) {

			const of = 1 - ( until - this.steps + 1 - part ) / long;
			drawn.carried.show( of );
			for ( let k = 0; k < 3; k ++ ) shown[ k ] = was[ k ] + ( now[ k ] - was[ k ] ) * of;

		}

	}

	/** What grows on them, the nearest to `eye` first; their hair comes thin, and thicker as pictures ask for it. Done once everybody has what the last picture asked for. */
	async dress( eye: () => Readonly<Vec> ): Promise<void> {

		// ( those of a kind share what grows on them )
		const there = this.living.filter( ( b ) => b.drawn.visible ), waits = [ ...new Set( there.map( ( b ) => b.drawn.breed ) ) ].map( ( breed ) => there.filter( ( b ) => b.drawn.breed === breed ) ), { burns } = this;
		const far = ( kind: Living[] ): number => { const e = eye(); return Math.min( ...kind.map( ( { shown } ) => Math.hypot( shown[ 0 ] - e[ 0 ], shown[ 1 ] - e[ 1 ], shown[ 2 ] - e[ 2 ] ) ) ); };
		while ( waits.length ) {

			waits.sort( ( a, b ) => far( b ) - far( a ) );
			const kind = waits.pop()!, { name, drawn: { breed } } = kind[ 0 ], [ coat, ...laid ] = await Promise.all( [ coatOf( name ), fileOf( `${ name }.laid` ), fileOf( `${ name }.plume` ) ] );
			if ( coat ) await breed.wears( coat );
			for ( const file of laid ) {

				if ( ! file ) continue;
				const read = readLaid( file );
				this.beasts.lay( breed, read );
				for ( const { drawn } of kind ) {

					const fire = this.beasts.burns( drawn, read );
					if ( fire ) burns.push( { kind: fire, free: true, sunlit: SUNLIT, when: - 1 } );

				}

			}
			this.happens?.happen( [ ...burns ] );

		}
		await this.beasts.settle();

	}

	/** Gives back what they have on the card. Nothing of theirs may be on its way any more ( `dress` ). */
	destroy(): void { for ( const one of this.guests ) one.destroy(); }

}
