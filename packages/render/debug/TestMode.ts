// The test mode's one switch, read once at load, which history-dependent effects obey.
//
// docs/reference/test-mode.md says what the mode is and how each effect obeys it. The clips load
// with `testMode=0`: they step the clock and show what moves.

import { settings } from '../Settings.ts';

const query = settings;

export const TEST_MODE = query.has( 'paused' ) && query.get( 'testMode' ) !== '0';
