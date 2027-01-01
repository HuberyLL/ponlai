// The feathers of a bird of fire that burn: where their shafts are at each step of its motion, as the fire asks that runs along them
// ( effects/ablaze.ts, effects/Live.ts ).
import type { Fires } from '../effects/ablaze.ts';
import { Live } from '../effects/Live.ts';
import { ROWS, type Carried } from './Carried.ts';
import { QUILL, QUILL_ROW, type LaidFile } from './LaidFile.ts';

/** points to a line, and how large each fire's eddies are ( m ) */
const POINTS = 9, SIZES: Fires<number> = { wings: 0.9, tail: 0.8, crest: 0.3 };
/** numbers to a point: where it is at rest, which way its feather faces there, and by how much each of four bones carries it */
const EACH = 14;

/** What of a line a bone holds, in the order of `EACH`. */
interface Lines { live: Live; rest: Float32Array }

export class Burning {

	readonly fires: Fires<Live>;
	private readonly all: readonly Lines[];

	constructor( { head: { burns }, plates }: LaidFile, private readonly carried: Carried ) {

		const view = new DataView( plates.buffer, plates.byteOffset, plates.byteLength ), lines = ( name: keyof Fires<Live> ): Lines => {

			const feathers = burns![ name ], rest = new Float32Array( feathers.length * POINTS * EACH );
			feathers.forEach( ( [ feather, from ], n ) => {

				for ( let k = 0; k < POINTS; k ++ ) {

					const row = ( from + ( 1 - from ) * k / ( POINTS - 1 ) ) * ( QUILL.along - 1 ), low = Math.min( Math.floor( row ), QUILL.along - 2 ), part = row - low, o = ( n * POINTS + k ) * EACH;
					const a = ( ( feather * QUILL.along + low ) * QUILL.across + ( QUILL.across - 1 ) / 2 ) * QUILL_ROW, b = a + QUILL.across * QUILL_ROW, near = part < 0.5 ? a : b;
					for ( let c = 0; c < 3; c ++ ) {

						rest[ o + c ] = view.getFloat32( a + c * 4, true ) * ( 1 - part ) + view.getFloat32( b + c * 4, true ) * part;
						rest[ o + 3 + c ] = view.getInt16( near + 12 + c * 2, true ) / 32767;

					}
					for ( let c = 0; c < 4; c ++ ) { rest[ o + 6 + c ] = plates[ near + 20 + c ]; rest[ o + 10 + c ] = plates[ near + 24 + c ] / 255; }

				}

			} );
			return { live: new Live( 2 * feathers.length, POINTS, SIZES[ name ] * ( carried.shape?.large ?? 1 ) ), rest };

		};
		const all = { wings: lines( 'wings' ), tail: lines( 'tail' ), crest: lines( 'crest' ) };
		this.all = Object.values( all );
		this.fires = { wings: all.wings.live, tail: all.tail.live, crest: all.crest.live };
		// ( nobody may have looked at it yet, and where it is comes with being shown )
		carried.show( 1 );
		this.goOn();
		carried.after = () => this.goOn();

	}

	/** One more step of the bird's: `carried` shows where it has come to. */
	private goOn(): void {

		const { rows } = this.carried;
		for ( const { live, rest } of this.all ) live.goOn( ( at, off, from ) => {

			// ( each line twice, for it burns to both sides of the feather )
			const half = rest.length / EACH * 3;
			for ( let p = 0, to = from; p < rest.length; p += EACH, to += 3 ) for ( let r = 0; r < 3; r ++ ) {

				let where = 0, faces = 0;
				for ( let b = 0; b < 4; b ++ ) {

					const share = rest[ p + 10 + b ], o = rest[ p + 6 + b ] * ROWS + r * 4;
					if ( share === 0 ) continue;
					where += share * ( rows[ o ] * rest[ p ] + rows[ o + 1 ] * rest[ p + 1 ] + rows[ o + 2 ] * rest[ p + 2 ] + rows[ o + 3 ] );
					faces += share * ( rows[ o ] * rest[ p + 3 ] + rows[ o + 1 ] * rest[ p + 4 ] + rows[ o + 2 ] * rest[ p + 5 ] );

				}
				at[ to + r ] = at[ to + half + r ] = where;
				off[ to + r ] = faces;

			}
			// ( as long as 1: a bone may stretch what it carries )
			for ( let to = from; to < from + half; to += 3 ) {

				const long = Math.hypot( off[ to ], off[ to + 1 ], off[ to + 2 ] ) || 1;
				for ( let r = 0; r < 3; r ++ ) off[ to + half + r ] = - ( off[ to + r ] /= long );

			}

		} );

	}

	/** Tells the fires which second a picture is of: the last step is that of the pose it is on its way to. */
	at( second: number ): void { for ( const { live } of this.all ) live.live.latest = second + this.carried.ahead; }

}
