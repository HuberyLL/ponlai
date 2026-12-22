import { t } from './i18n/i18n.ts';

// A time of day as the player reads it: on the 24-hour clock, or on the 12-hour one by the settings.

export interface ClockWords { digits: string; half: string }

const two = ( n: number ) => String( n ).padStart( 2, '0' );

export function clockWords( hour: number, minute: number, format: string ): ClockWords {

	if ( format !== '12' ) return { digits: `${ two( hour ) }:${ two( minute ) }`, half: '' };
	return { digits: `${ hour % 12 === 0 ? 12 : hour % 12 }:${ two( minute ) }`, half: hour < 12 ? t( 'top.am' ) : t( 'top.pm' ) };

}
