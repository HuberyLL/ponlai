// The ready shots: the views a game is played in, a talk between two, and the film's moves.
//
// Each is data for the camera (Shot.ts says what the numbers mean). They are where a view of one's own
// starts: `{ ...SHOTS.shoulder, fov: 48 }`.
import { BUILT, LEAVES } from './Sight.ts';
import type { Shot } from './Shot.ts';

// ---- played in

/** From above on a group and its ground, sinking and flattening as it comes closer, until the horizon
 * stands over the people: the manner of Baldur's Gate 3. */
export const tactical: Shot = {
	name: 'tactical', point: 0.7, unit: 'metres', size: 11.6, fov: 40, from: 'world', yaw: 0,
	pitch: { far: 50, near: 12 }, y: { far: 0, near: - 0.2 },
	hand: { turn: true, zoom: [ 5.8, 33 ], pan: true, tilt: { up: { far: 0, near: 32 }, down: { far: 12, near: 25 } } },
	follow: { along: 0.35, rise: 0.5 },
	blocked: { through: LEAVES | BUILT, by: 'higher' },
	arrive: 1,
};

/** Behind someone who walks, beside their shoulder. */
export const shoulder: Shot = {
	name: 'shoulder', point: 0.8, unit: 'heights', size: 2, fov: 52, from: 'world', yaw: 0,
	pitch: 9, x: { far: - 0.12, near: - 0.36 }, y: { far: - 0.02, near: 0.1 },
	hand: { turn: 'behind', zoom: [ 0.9, 4.5 ], tilt: { up: 55, down: 62 } },
	follow: { along: 0.16, rise: 0.22 },
	blocked: { through: LEAVES },
	arrive: 0.8,
};

/** Someone's own eyes. */
export const eyes: Shot = {
	name: 'eyes', point: 0.93, ahead: 0.1, size: 0, fov: 68, from: 'world', yaw: 0, pitch: 0,
	hand: { turn: 'behind', tilt: { up: 85, down: 85 } },
	follow: { along: 0, rise: 0.12 },
	arrive: 0.6,
};

// ---- a talk: the first subject is the one looked at, the second the one whose shoulder it is over
//
// The camera stays on one side of the line between the two, so that each keeps their side of the frame
// and looks the same way in every shot: cut to the other side of it, they would seem to look past each
// other.

/** Over the second's shoulder on the first, who stands to the right. */
export const overShoulder: Shot = {
	name: 'over the shoulder', point: 0.88, size: 0.62, fov: 30, x: 0.3, y: 0.22,
	beside: { of: 1, point: 0.86, x: - 0.62, y: 0.1, pitch: [ - 12, 14 ] },
	follow: { along: 0.5, rise: 0.5 }, opening: 0.04, sway: 0.004, arrive: 'cut',
};

/** The same on the other one of the two, who stands to the left. */
export const overShoulderBack: Shot = {
	...overShoulder, name: 'over the other shoulder', x: - 0.3,
	beside: { of: 1, point: 0.86, x: 0.62, y: 0.1, pitch: [ - 12, 14 ] },
};

/** The face alone, a little from the side: of the one to the right, who looks to the left. */
export const closeUp: Shot = {
	name: 'close-up', point: 0.91, size: 0.24, fov: 24, from: 'facing', yaw: - 156, pitch: 2, x: 0.14, y: 0.2,
	follow: { along: 0.4, rise: 0.4 }, opening: 0.045, sway: 0.004, arrive: 'cut',
};

/** The same of the one to the left. */
export const closeUpBack: Shot = { ...closeUp, name: 'close-up, the other', yaw: 156, x: - 0.14 };

/** Two people (together) from the side, both whole. */
export const twoShot: Shot = {
	name: 'two', point: 0.55, size: 1.5, fov: 30, from: 'facing', yaw: 90, pitch: 4, y: - 0.04,
	follow: { along: 0.5, rise: 0.5 }, opening: 0.04, sway: 0.003, arrive: 'cut',
};

// ---- a film's moves

/** In on someone, slowly. */
export const pushIn: Shot = {
	...closeUp, name: 'push in', sway: 0.003,
	keys: [ { at: 0, size: 1.5, pitch: 5, y: 0.1 }, { at: 6, size: 0.34, pitch: 2, y: 0.24 } ],
};

/** Round someone. */
export const orbit: Shot = {
	name: 'orbit', point: 0.62, size: 1.35, fov: 35, from: 'facing', y: - 0.05, opening: 0.04,
	keys: [ { at: 0, yaw: 130, pitch: 2 }, { at: 9, yaw: 330, pitch: 12 } ],
	arrive: 'cut',
};

/** Up and away from someone, until the land lies round them. */
export const crane: Shot = {
	name: 'crane', point: 0.6, size: 1.2, fov: 40, from: 'facing', yaw: 20,
	keys: [ { at: 0, size: 1.2, pitch: - 4, y: - 0.1 }, { at: 8, size: 14, pitch: 34, y: - 0.25 } ],
	blocked: { through: LEAVES }, arrive: 'cut',
};

/** The dolly zoom: the subject keeps its size while the land behind it swells. */
export const vertigo: Shot = {
	name: 'dolly zoom', point: 0.85, size: 0.8, from: 'facing', yaw: 172, pitch: 1, y: 0.1, fov: 20,
	keys: [ { at: 0, fov: 14 }, { at: 1, fov: 14 }, { at: 5, fov: 68 } ],
	arrive: 'cut',
};

/** Two people one behind the other; what is sharp passes from the near one to the far one and back. */
export const rackFocus: Shot = {
	...overShoulder, name: 'rack focus', size: 0.8, fov: 26, opening: 0.07,
	keys: [ { at: 0, focus: 1 }, { at: 1.5, focus: 1 }, { at: 2.6, focus: 0 }, { at: 5, focus: 0 }, { at: 6.1, focus: 1 } ],
};

/** Along a way through a place (a travelling subject), looking ahead of itself with the sky in a third of
 * the frame. */
export const travel: Shot = {
	name: 'travel', point: 0, unit: 'metres', size: 0, fov: 45, from: 'facing', yaw: 0, pitch: 6,
	follow: { along: 0.3, rise: 0.6, turn: 1.2 }, arrive: 1.5,
};
