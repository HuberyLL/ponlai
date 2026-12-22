// The app's own parts: what the GUI, camera views, frame, scene jump and diagnostics share.
import type GUI from 'lil-gui';
import type { FrameStats, PipelineSettings, SceneFrame, Shared } from '../packages/render/index.ts';
import type { WeatherName, WindLevel } from '../packages/render/weather.ts';
import type { QualityTier } from '../packages/render/setup.ts';
import type { QualityDetector } from './QualityDetect.ts';
import type { Front, Game } from '../packages/game/index.ts';
import type { IslandFraming } from '../packages/island/index.ts';
import type { CameraView } from './CameraViews.ts';
import type { QualityChoice, QualityLines } from './QualityDetect.ts';

export interface PageParts {
	ground: { soil: boolean };
	qualityChoice: QualityChoice;
	shared: Shared;
	reloadWithQuality: ( tier: QualityTier | null ) => void;
	GAME: boolean;
	game: Game | null;
	front: Front | null;
	/** whether the camera turns slowly round the island behind the title (Frame.ts) */
	titleTurn: boolean;
	gui: GUI;
	S: PipelineSettings;
	cameraSettings: { mode: string };
	reviewView: { camera: CameraView };
	applyOrbitLimit: () => void;
	setCameraMode: ( mode: string ) => void;
	setCameraView: ( view: CameraView ) => void;
	framing: IslandFraming;
	environmentLook: { exposure: boolean };
	autoQuality: QualityLines;
	frameStats: FrameStats;
	weatherEffects: { rain: boolean; wetness: boolean };
	weatherView: { preset: WeatherName; seconds: number };
	windView: { level: WindLevel; heading: number };
	shownWind: string;
	timeView: { preset: string };
	hazeF: GUI;
	H: { near: number; far: number; growth: number; fogExtinction: number; albedo: number; anisotropy: number; gain: number; ambientFloor: number; ambientSoftness: number; blend: number; restFrames: number; jitter: boolean; tricubic: boolean; densityAA: boolean; sky: boolean; debug: number };
	resize: () => void;
	/** from the frame's setup on */
	frame: SceneFrame;
	/** null where the load does not measure the GPU */
	detector: QualityDetector | null;
}
