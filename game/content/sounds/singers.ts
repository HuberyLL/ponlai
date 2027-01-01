// Who is heard in the land, where and when ( packages/world/heard/Singers.ts ).
import type { Singer } from '../../../packages/world/index.ts';

const step = ( a: number, b: number, v: number ): number => Math.min( 1, Math.max( 0, ( v - a ) / ( b - a ) ) );

export const SINGERS = {
	songbird: { many: 5, likes: ( { wooded } ) => 0.15 + 0.85 * step( 0.1, 0.5, wooded ), hours: [ 4.8, 18.8 ], every: 14, sits: 9, far: 90 },
	warbler: { many: 4, likes: ( { wooded, over } ) => over < 1.5 ? 0 : 0.3 + 0.7 * step( 0.1, 0.5, wooded ), hours: [ 5.4, 17.5 ], every: 19, sits: 5, far: 80 },
	owl: { many: 0.35, likes: ( { wooded } ) => step( 0.35, 0.7, wooded ), hours: [ 20.5, 4.2 ], every: 34, sits: 10, far: 220 },
	cricket: { many: 14, likes: ( { wooded, over } ) => over < 2.2 ? 0 : 1 - 0.7 * step( 0.2, 0.7, wooded ), hours: [ 18.8, 3.5 ], every: 7, sits: 0.1, far: 45, rain: 0.05 },
	frog: { many: 2.5, likes: ( { over, wooded } ) => step( 0.6, 1.5, over ) * step( 12, 6, over ) * ( 1 - step( 0.4, 0.8, wooded ) ), hours: [ 19.4, 2.5 ], every: 11, sits: 0.05, far: 90, rain: 0.9 },
} as const satisfies Readonly<Record<string, Singer>>;
