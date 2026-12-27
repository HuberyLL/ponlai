"""Where the hair begins, in cm on the mean face, for a man and for a woman ( a look's `line` ). LINE: from
the middle of the forehead over the temple to the ear's top, where rows of plaits start. EDGE: the same
with the short hair before the ear, then close over the ear and behind it down to the nape: what the bare
skin follows. The person's left; the right is its mirror.
"""

import numpy as np

LINE = dict(
	his=np.array(
		[
			( 0, 10.15, 9.55 ), ( 1.40, 10.25, 9.40 ), ( 2.80, 10.15, 8.90 ), ( 4.05, 9.60, 8.25 ),
			( 4.95, 8.60, 7.70 ), ( 5.60, 7.50, 7.15 ), ( 6.15, 6.60, 6.30 ), ( 6.70, 5.95, 5.10 ),
			( 7.10, 5.55, 3.80 ), ( 7.45, 5.55, 2.40 )
		]
	),
	her=np.array(
		[
			( 0, 9.85, 9.70 ), ( 1.30, 9.86, 9.58 ), ( 2.60, 9.58, 9.18 ), ( 3.90, 8.92, 8.60 ),
			( 4.95, 7.95, 7.92 ), ( 5.70, 6.90, 7.15 ), ( 6.25, 6.00, 6.15 ), ( 6.72, 5.30, 5.00 ),
			( 7.10, 4.75, 3.75 ), ( 7.42, 4.72, 2.45 ), ( 7.50, 5.10, 1.35 ), ( 7.40, 5.45, .25 )
		]
	)
)
BEFORE_EAR = dict(
	# the sideburn
	his=[
		( 6.45, 5.10, 5.60 ), ( 6.70, 3.80, 4.80 ), ( 6.85, 2.40, 4.20 ), ( 6.95, 1.60, 3.75 ),
		( 7.05, 1.70, 3.15 ), ( 7.20, 3.00, 2.85 ), ( 7.50, 3.95, 2.05 )
	],
	her=[ ( 6.62, 5.15, 5.15 ), ( 6.95, 4.45, 4.15 ), ( 7.25, 4.05, 3.05 ), ( 7.50, 3.95, 2.00 ) ]
)
BEHIND_EAR = [
	( 7.70, 4.10, 1.00 ), ( 7.75, 4.15, .00 ), ( 7.60, 3.90, -1.10 ), ( 7.35, 2.90, -2.15 ),
	( 7.00, 1.00, -2.75 ), ( 6.00, -2.60, -4.50 ), ( 3.00, -5.40, -6.00 ), ( 0, -6.00, -6.40 )
]
EDGE = { k: np.concatenate( [ LINE[ k ][ :7 ], BEFORE_EAR[ k ], BEHIND_EAR ] ) for k in LINE }
