// steps.wgsl: how a look goes through the clouds: how long its steps are, and when it ends.

const WALK = 1.5;			// cells
const STRIDES = 6u;
const NEAREST = 5.0;		// m, the shortest step
const EVEN = 0.0025;		// a step as a share of the distance
const DIM = 0.002;			// behind so much cloud no light of the clouds shows
const GONE = 1e-6;			// and behind this not even the sun's face
