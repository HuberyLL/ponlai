// A talk, face to face: what the other says, what might be answered, and what the answer changed.
import type { Interface } from '../../packages/ui/index.ts';
import { always, amount, changed, choice, rim, say, when, words, type Option } from '../../packages/ui/sentences.ts';
import type { Show } from './Show.ts';

interface Turn { says: string; /** seconds to answer in, when it will not wait */ hurry?: number; answers: { says: string; note?: string; barred?: string; to: string; trust?: number; told?: string }[] }

export function talk(): Show {

	const turns: Record<string, Turn> = {
		start: { says: '你昨晚也看见了吧，海上那盏灯。我数过，它停了三次。', answers: [ { says: '看见了，停在礁石那边。', to: 'reef', trust: 12, told: '阿沅记下了你说的话' }, { says: '没有，我睡得早。', to: 'doubt', trust: - 8 }, { says: '别去管它，对谁都好。', note: '说服 62%', to: 'doubt' }, { says: '把夜珠拿给她看', barred: '你身上没有夜珠', to: 'reef' } ] },
		reef: { says: '那就是冲着我们来的。潮水还有一刻钟就退，去不去，你现在说。', hurry: 7, answers: [ { says: '走，现在就去。', to: 'go', trust: 10, told: '阿沅会跟你一起去' }, { says: '等天亮。', to: 'doubt' } ] },
		doubt: { says: '你每次说谎，都会先看一眼地上。', answers: [ { says: '好吧，我看见了。', to: 'reef', trust: 6 }, { says: '（什么也不说）', to: 'start' } ] },
		go: { says: '拿上绳子。礁石上滑，摔下去可没人捞你。', answers: [ { says: '知道了。', to: 'start' } ] },
	};
	const now = { turn: turns.start, since: 0, trust: 46, ui: null as Interface | null };
	/** the answers wait until the words have been said */
	const heard = () => now.since > 0.4 + now.turn.says.length * 0.06;
	const answer = ( i: number, ui: Interface | null ) => {

		const a = now.turn.answers[ i ];
		if ( ! a || a.barred ) return;
		now.trust = Math.min( 100, now.trust + ( a.trust ?? 0 ) );
		if ( a.told ) ui?.tell( a.told, { sort: 'good' } );
		Object.assign( now, { turn: turns[ a.to ], since: 0 } );

	};
	const answers = (): Option[] => now.turn.answers.map( ( a, i ) => ( { id: String( i ), name: a.says, note: a.note, key: String( i + 1 ), barred: a.barred === undefined ? undefined : () => a.barred! } ) );
	const replies = choice( answers, () => null, ( id ) => answer( Number( id ), now.ui ), { left: () => now.turn.hurry === undefined ? null : 1 - ( now.since - 2.6 ) / now.turn.hurry } ), spot = ( id: string ) => () => now.ui?.stands( id ) ?? [ 1180, 500 ] as const;

	return {
		back: 'near', frames: 1, eye: 0,
		sayings: [
			say( words( () => now.turn.says, 'speech', '阿沅' ), always, rim( 'bottom' ) ),
			say( replies, when( heard ), rim( 'right' ) ),
			say( amount( '信任', () => now.trust, { most: 100, sort: 'trust' } ), changed( 3 ), rim( 'top-left' ) ),
		],
		script: [ [ 4.4, ( u ) => { u.press(); u.release(); } ], [ 5.7, ( u ) => { u.press(); u.release(); } ], [ 9.9, ( u ) => { u.press(); u.release(); } ] ],
		path: [ [ 0, () => [ 1180, 620 ] ], [ 2.2, () => [ 1180, 620 ] ], [ 2.9, spot( '2' ) ], [ 3.4, spot( '2' ) ], [ 4, spot( '3' ) ], [ 4.7, spot( '3' ) ], [ 5.4, spot( '0' ) ], [ 8.6, spot( '0' ) ], [ 9.1, spot( '1' ) ], [ 9.6, spot( '0' ) ], [ 11, spot( '0' ) ] ],
		step( _t, dt, ui ) {

			now.ui = ui;
			now.since += dt;
			if ( now.turn.hurry && now.since > 2.6 + now.turn.hurry ) answer( now.turn.answers.length - 1, ui );

		},
		press( key, ui ) { if ( now.turn.answers[ Number( key ) - 1 ] ) ui.pick( replies, String( Number( key ) - 1 ) ); },
	};

}
