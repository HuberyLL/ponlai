// The island page's part of the scene jump: its scene options, its camera and its histories.
//
// The jump's contract is in packages/render/assemble/SceneJump.ts. The tools read SCENE_OPTIONS
// from this file (tools/kit/parity/adhoc.mjs). The land's `seed`, generated once, must equal the
// page's. The GUI's time preset follows the query's on the art-review page only: in the game the
// game owns the clock.
import type { RenderParts, SceneJumpContent } from '../packages/render/index.ts';
import { registerIslandHistories, type IslandParts } from '../packages/island/index.ts';
import type { PageParts } from './Page.ts';
import { cameraMode } from './CameraViews.ts';

export const SCENE_OPTIONS = [ 'weather', 'wind', 'windDir', 'preset', 'hour', 'moon', 't', 'dist', 'polar', 'az', 'camera', 'clouds', 'dayLength', 'paused', 'clock' ];

export function islandJump( render: RenderParts, island: IslandParts, page: PageParts ): SceneJumpContent {

	const { controls } = island;
	return {
		sceneOptions: SCENE_OPTIONS,
		histories: () => registerIslandHistories( render, island ),
		async jump( query ) {

			page.timeView.preset = query.get( 'preset' ) ?? 'golden-hour';
			page.framing.poseIslandView( query );
			controls.clearInput();
			page.setCameraMode( 'orbit' );
			page.setCameraView( 'island' );
			if ( cameraMode( query ) === 'free' ) page.setCameraMode( 'free' );

		},
	};

}
