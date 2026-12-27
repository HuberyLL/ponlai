"""The two bodies every grown person is changed from, and what of a face is the sex's and not the person's.

BODY: how strongly the sculpted relief stands out, the muscles' strength ( stance.py has their places ),
the navel ( height, half width, half height, depth, metres ), the limbs' proportions against the base
mesh, how one stands ( degrees ), the height at which head and body meet ( `cut` ), the neck's girth.
FACE: everything that looks.py does not work out from the card.
"""

BODY = dict(
	man=dict(
		body='male', relief=.75,
		muscle=dict(
			delt=.55, deltf=.60, biceps=.65, triceps=.65, fore=1.25, forein=1.15, quad=.9, vast=.9, tear=.5,
			ham=.9, inner=.6, calfin=1., calfout=1., shin=.6, pec=.52, pecup=1.05, lat=.95, trap=.80,
			blade=.7, spine=.8, glute=.9, side=.45, belly=.80
		),
		navel=( 1.018, .0056, .0074, .0065 ),
		build=dict(
			trunk=1.02, leg=1.175, thigh=.95, shin=1.02, wide=1.00, hip=.93, waist=.88, deep=1.02,
			upper=1.14, fore=1.19, hand=1.14, arm=.94
		),
		stand=dict(
			arml=( 16, 2, -7, 2, 1, 14, 38 ), armr=( 14, -4, -12, 3, 1, 18, 46 ), legl=( 3.5, -5, 8, -3, 8 ),
			legr=( 3, 1, 2, -1, 8 ), pelvis=( 0, -.006, -2. )
		),
		cut=1.428, girth=1., back=.007
	),
	woman=dict(
		body='female', relief=.60,
		muscle=dict(
			delt=.50, deltf=.35, biceps=.35, triceps=.40, fore=.55, forein=.45, quad=.55, vast=.60, tear=.25,
			ham=.60, inner=.5, calfin=.70, calfout=.55, shin=.2, pec=0., pecup=.35, lat=.45, trap=.15,
			blade=.35, spine=.6, glute=.7, side=0., belly=.30
		),
		navel=( .990, .0046, .0078, .0080 ),
		build=dict(
			trunk=1.00, leg=1.165, thigh=.94, shin=.98, wide=1.02, hip=.90, waist=.98, deep=.98, bust=.62,
			upper=1.11, fore=1.16, hand=1.09, arm=1.00
		),
		stand=dict(
			arml=( 14, 4, -10, 2, 12, 20, 46 ), armr=( 13, -1, -15, 3, 11, 26, 56 ), legl=( 2, -7, 11, -4, 6 ),
			legr=( -1.5, 1, 0, 0, 4 ), pelvis=( -3., -.010, 3. )
		),
		cut=1.4145, girth=.84, back=.007
	)
)

# noise: which way the fields of the skin's own unevenness are mixed; eye: how much larger than the mean's;
# ear: head.ears; traits: traits.py; irisr: the iris's radius, cm; kappa: how far outward of its line of
# sight an eye's axis lies, degrees; fine, specks: how strong the pores and small dark points are; lash:
# how long, above and below, cm; lashes: lashes.py
FACE = dict(
	man=dict(
		line='his', noise=4, eye=1.06, moves={},
		ear=dict( lift=.20, tip=.60, turn=-16., back=.5, slim=.45, out=.05, size=.92, narrow=.06 ),
		expression=dict( mouthClose=.02, mouthSmile=.08 ),
		traits=dict( under=26, dorsum=.05, crisp=( .6, .4 ) ),
		irisr=.60, pupil=.34, kappa=3., fine=1., specks=1., gloss=.16, sclera=( .47, .39, .335 ),
		fleshtone=( .36, .145, .110 ), lash=( .58, .24 ),
		lashes=dict(
			upper=230, lower=44, r=( .0047, .0020 ), curl=.42, wet=.36, dip=.06, loose=.10, wing=.05
		),
		brow=dict( n=1900, long=( .55, 1.05 ), r=.0029, tame=.35, stand=.65, under=.26 ),
		browhue=( .95, .25 ),
		skin=dict( lipsoft=.10, uplip=0., blush=0., lids=1., rim=.55, part=None, parting=( .42, .62 ), under=0. )
	),
	woman=dict(
		line='her', noise=1, eye=1.07, moves={},
		ear=dict( lift=.20, tip=.60, turn=-16., back=.5, slim=.45, out=.0, size=.88, narrow=.08 ),
		expression=dict( mouthClose=.02, mouthSmile=.10 ),
		traits=dict(
			under=24, dorsum=.05, crisp=( .7, .5 ), plate=( 10, .95, .035 ), soft=.09, ridge=0., roll=.008,
			margin=( 1., .60, .40, .55, .12, .070 ), corner=( 5.2, 1.4, .180, .095, .075, .056 )
		),
		irisr=.625, pupil=.34, kappa=4., fine=.90, specks=.35, gloss=.26, sclera=( .52, .445, .390 ),
		fleshtone=( .43, .195, .150 ), lash=( .70, .26 ),
		lashes=dict(
			upper=260, lower=50, r=( .0050, .0020 ), curl=.58, wet=.40, dip=.04, loose=.09, wing=.26
		),
		brow=dict( n=1750, long=( .46, .84 ), r=.0025, tame=.45, stand=.60, under=.26 ),
		browhue=( .95, .22 ),
		skin=dict( lipsoft=.08, uplip=.10, blush=.20, lids=.55, rim=.42, part=None, parting=( .060, .62 ), under=.92 )
	)
)

def anybody():
	"""A man with the mean face, for what is the same for everybody ( mesh, atlas, bones, shared.py )"""
	return dict(
		FACE[ 'man' ], **BODY[ 'man' ], name='anybody', sex='man', shape=None, age=27., fat=0., uneven=0.,
		seed=1, nod=( 0., 0., 0. ), chin=1.456, slope=.8, slim=0., tuck=0., under={},
		traits=dict(
			FACE[ 'man' ][ 'traits' ],
			lid=(
				( -45.5, -13 ), ( -27, 8 ), ( 2, 19 ), ( 35, 15.5 ), ( 62.5, -4 ), ( 41, -14.5 ), ( 4, -21.5 ),
				( -28, -20 )
			)
		)
	)
