// The graphics of the pages that the frame graph draws: the quality settings of every layer they build, and the tier an address asks for.
import { RENDER_GRAPHICS } from '../packages/render/frame.ts';
import { DEFAULT_QUALITY, createGraphics, isQualityTier, type QualityTier } from '../packages/render/setup.ts';
import type { PageSettingsQuery } from './AppSettings.ts';

export const GRAPHICS = createGraphics( [ RENDER_GRAPHICS ] );

/** `?quality`, else the reference tier. */
export function tierOf( query: PageSettingsQuery ): QualityTier {

	const asked = query.get( 'quality' );
	return isQualityTier( asked ) ? asked : DEFAULT_QUALITY;

}
