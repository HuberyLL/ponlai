"""Ways to wear the hair, thrown with dice. A kind is a range of numbers for tools/people/hairdo.py, not a
drawing: two people of one kind still differ in the parting, in how high it is tied, in its length and
fullness. What is wrong with one is wrong with its kind's range, or with hairdo.py's rules.
"""

import numpy as np

def deal( sex, rg, kind=None ):
	"""One way to wear it: of the kind asked for, or of any, each as often as it is meant to be seen"""
	u = lambda a, b, d=3: round( float( rg.uniform( a, b ) ), d )
	pick = lambda *k: k[ int( rg.integers( len( k ) ) ) ]
	some = lambda p: bool( rg.uniform() < p )
	kinds = WOMAN if sex == 'woman' else MAN
	if kind is None:
		often = np.array( [ f for f, _ in kinds.values() ] )
		kind = str( rg.choice( list( kinds ), p=often / often.sum() ) )
	return dict( kind=kind, **kinds[ kind ][ 1 ]( u, pick, some ) )

sided = lambda u, pick, a, b: round( pick( 1, -1 ) * u( a, b ), 3 )

def two( u, x, y, z, **k ):
	return [ dict( side=sg, at=[ round( sg * x, 3 ), y, z ], out=[ sg, 0, 0 ], **k ) for sg in ( 1, -1 ) ]

wisps = lambda u, pick, some: [
	[
		'wisps',
		pick(
			[ [ 1, 1 ], [ -1, 3 ] ], [ [ 1, 1 ], [ -1, 1 ] ], [ [ 1, 3 ], [ -1, 4 ] ],
			[ [ -1, 3 ], [ 1, 3 ] ]
		)
	]
] if some( .75 ) else []

def half( u, pick, some ):
	L = u( .40, .54 )
	p = sided( u, pick, .05, .9 )
	return dict(
		part=p, long=[ L ] * 3, ahead=u( .25, .6 ),
		ties=[
			dict(
				of='upper', at=[ 0, u( -.02, .18 ), -1 ], **{ 'as': 'tail' }, long=round( L * .97, 3 ),
				full=u( .7, 1. )
			)
		],
		wear=wisps( u, pick, some )
		+ ( [ [ 'flowers', [ pick( .92, -.92 ), .36, -.05 ], 3, 2.1 ] ] if some( .4 ) else [] )
	)

def hightail( u, pick, some ):
	return dict(
		ties=[
			dict(
				at=[ 0, u( .45, .74 ), -.78 ], **{ 'as': 'tail' }, long=u( .36, .54 ), full=u( .45, .7 ),
				girth=u( .78, .92 )
			)
		],
		wear=[ [ 'wisps', [ [ 1, 1 ], [ -1, 1 ] ] ] ] if some( .5 ) else []
	)

def lowtail( u, pick, some ):
	return dict(
		part=sided( u, pick, .1, 1.1 ),
		ties=[
			dict(
				at=[ 0, u( -.34, .02 ), -1 ], **{ 'as': 'tail' }, long=u( .34, .50 ), girth=u( .72, .88 ),
				full=u( .7, 1. )
			)
		],
		wear=wisps( u, pick, some )
	)

def twinplaits( u, pick, some ):
	L = u( .34, .48 )
	s = u( .92, 1.12 )
	return dict(
		part=u( -.15, .15 ),
		ties=two(
			u, u( .56, .68 ), u( -.50, -.25 ), -.55, **{ 'as': 'plait' }, long=L, fwd=1, size=s, girth=.64
		),
		wear=wisps( u, pick, some )
	)

def oneplait( u, pick, some ):
	p = sided( u, pick, .1, 1. ) if some( .5 ) else None
	return dict(
		**( dict( part=p ) if p is not None else {} ),
		ties=[
			dict(
				at=[ 0, u( -.36, -.05 ), -.95 ], **{ 'as': 'plait' }, long=u( .42, .56 ), girth=.86,
				full=u( .5, .9 ), size=u( 1.05, 1.3 )
			)
		],
		wear=wisps( u, pick, some ) if p is not None else [ [ 'band', 7.7 ] ] if some( .5 ) else []
	)

def shoulderplait( u, pick, some ):
	sg = pick( 1, -1 )
	return dict(
		part=round( -sg * u( .3, 1.1 ), 3 ),
		ties=[
			dict(
				at=[ round( sg * .50, 3 ), u( -.52, -.38 ), -.74 ], **{ 'as': 'plait' }, long=u( .40, .50 ),
				fwd=1, girth=.84, full=u( .8, 1.05 ), size=u( 1.1, 1.3 )
			)
		],
		wear=wisps( u, pick, some )
	)

def rings( u, pick, some ):
	L = u( .40, .50 )
	return dict(
		part=0., long=[ L ] * 3, ahead=u( .3, .6 ),
		ties=two(
			u, u( .40, .54 ), .80, u( -.42, -.22 ), of='upper', **{ 'as': 'loops' }, size=u( .85, 1.1 ),
			tall=u( 1.05, 1.5 ), lean=u( .2, .5 ), girth=.60
		),
		wear=(
			[ [ 'flowers', [ .46, .78, .30 ], 1, 1.8 ], [ 'flowers', [ -.46, .78, .30 ], 1, 1.8 ] ]
			if some( .6 ) else []
		)
		+ wisps( u, pick, some )
	)

def twobuns( u, pick, some ):
	return dict(
		part=u( -.1, .1 ),
		ties=two( u, u( .58, .72 ), u( .52, .74 ), -.28, **{ 'as': 'knot' }, size=u( .9, 1.15 ), girth=.62 ),
		wear=wisps( u, pick, some )
	)

def lowknot( u, pick, some ):
	return dict(
		part=sided( u, pick, .1, 1. ),
		ties=[
			dict(
				at=[ pick( 0, 0, .22, -.22 ), u( -.26, .02 ), -1 ], **{ 'as': 'knot' }, size=u( 1.3, 1.65 ),
				girth=.86, full=u( .8, 1.1 ), **( dict( pin=pick( 1, -1 ) ) if some( .7 ) else {} )
			)
		],
		wear=wisps( u, pick, some )
		+ ( [ [ 'flowers', [ pick( .80, -.80 ), .05, -.55 ], 3, 1.9 ] ] if some( .4 ) else [] )
	)

def bob( u, pick, some ):
	y = u( -11.5, -6.8 )
	return dict(
		part=sided( u, pick, .3, 1.6 ), long=[ .30, .28, .26 ], cut=y, ahead=.9,
		**( dict( fringe=u( 5.5, 6.4 ) ) if some( .4 ) else {} )
	)

def fringed( u, pick, some ):
	L = u( .38, .52 )
	return dict( part=0., long=[ L ] * 3, fringe=u( 5.6, 6.4 ), ahead=u( .35, .7 ), thick=u( .8, 1.2 ) )

def crownknot( u, pick, some ):
	L = u( .38, .50 )
	return dict(
		part=sided( u, pick, .05, .6 ), long=[ L ] * 3, ahead=u( .25, .55 ),
		ties=[
			dict(
				of='upper', at=[ 0, u( .72, .92 ), -.45 ], **{ 'as': pick( 'knot', 'knot', 'loops' ) },
				size=u( 1.05, 1.3 ), girth=.62, count=2, tall=1.15, lean=.55, pin=pick( 1, -1 )
			)
		],
		wear=wisps( u, pick, some )
	)

def loose( u, pick, some ):
	L = u( .36, .54 )
	return dict(
		part=sided( u, pick, .2, 1.3 ), long=[ L ] * 3, ahead=u( .4, .8 ), full=u( .85, 1.15 ),
		wear=[ [ 'temple', pick( [ 1 ], [ -1 ], [ 1, -1 ], [ 1, 1, -1 ] ), 'shell', .26 ] ] if some( .7 )
		else []
	)

def locs( u, pick, some ):
	return dict( part=u( -.4, .4 ), locs=int( u( 120, 170 ) ), plaitlong=u( .28, .44 ), ahead=u( .3, .7 ) )

def rowslocs( u, pick, some ):
	return dict(
		rows=int( u( 12, 18 ) ), locs=int( u( 72, 96 ) ), plaitlong=u( .26, .42 ),
		wear=[ [ 'band', 7.6 ] ] if some( .4 ) else []
	)

def swept( u, pick, some ):
	L = u( .30, .44 )
	return dict(
		part=sided( u, pick, .6, 1.8 ), comb='back', long=[ L, L, round( L * .95, 3 ) ], ahead=u( .35, .6 ),
		wear=[ [ 'temple', pick( [ 1 ], [ -1 ], [ 1, -1 ] ), None, .24 ] ] if some( .4 ) else []
	)

def topknot( u, pick, some ):
	return dict(
		ties=[
			dict(
				at=[ 0, u( .74, .90 ), u( -.62, -.40 ) ], **{ 'as': 'knot' }, size=u( .88, 1.12 ),
				full=u( .36, .55 ), girth=.80, **( dict( pin=pick( 1, -1 ) ) if some( .7 ) else {} )
			)
		]
	)

def halfknot( u, pick, some ):
	L = u( .26, .40 )
	return dict(
		comb='back', long=[ L ] * 3, ahead=u( .3, .55 ),
		ties=[
			dict(
				of='upper', at=[ 0, u( .60, .88 ), -.60 ], **{ 'as': 'knot' }, size=u( .80, 1. ),
				full=u( .4, .6 ), girth=.60
			)
		]
	)

def crop( u, pick, some ):
	t = u( .028, .050 )
	return dict(
		comb='grown', long=[ t, u( .009, .016 ), .010 ], stand=u( .40, .60 ), fade=[ u( 6.0, 7.2 ), 10.2 ],
		taper=[ 2.6, 12.2 ]
	)

def foretop( u, pick, some ):
	return dict(
		comb='fore', long=[ u( .045, .062 ), u( .009, .014 ), .010 ], stand=u( .25, .40 ),
		fade=[ 6.6, 10. ], taper=[ 2.6, 12.2 ]
	)

def buzz( u, pick, some ):
	t = u( .006, .012 )
	return dict( long=[ t, round( t * .75, 4 ), round( t * .7, 4 ) ] )

def undertail( u, pick, some ):
	t = u( .0025, .0045 )
	return dict(
		comb='back', long=[ t, t, t ],
		ties=[
			dict(
				of='crown', at=[ 0, u( .62, .88 ), -.60 ], **{ 'as': pick( 'knot', 'tail', 'plait' ) },
				long=u( .20, .34 ), size=.85, full=.42, girth=.54, spread=0
			)
		]
	)

def shortback( u, pick, some ):
	return dict(
		part=sided( u, pick, .8, 2.4 ), comb='back', long=[ u( .075, .11 ), u( .035, .055 ), .040 ],
		stand=u( .15, .30 ), fade=[ 5.6, 9. ]
	)

def mantail( u, pick, some ):
	return dict(
		ties=[
			dict(
				at=[ 0, u( -.30, .40 ), -1 ], **{ 'as': 'tail' }, long=u( .20, .36 ), full=u( .4, .65 ),
				girth=u( .66, .80 )
			)
		],
		wear=[ [ 'band', 7.9 ] ] if some( .35 ) else []
	)

def manbraid( u, pick, some ):
	return dict(
		ties=[
			dict(
				at=[ 0, u( -.35, .10 ), -.97 ], **{ 'as': 'plait' }, long=u( .30, .46 ), full=u( .4, .6 ),
				girth=.78, size=u( .85, 1.1 )
			)
		],
		wear=[ [ 'band', 7.9 ] ] if some( .35 ) else []
	)

def rowstail( u, pick, some ):
	return dict( rows=int( u( 13, 19 ) ), locs=int( u( 60, 84 ) ), plaitlong=u( .16, .32 ) )

# how often each is seen, and its range
WOMAN = dict(
	half=( .16, half ), hightail=( .08, hightail ), lowtail=( .08, lowtail ),
	twinplaits=( .08, twinplaits ), oneplait=( .07, oneplait ), shoulderplait=( .07, shoulderplait ),
	rings=( .06, rings ), twobuns=( .05, twobuns ), lowknot=( .09, lowknot ), bob=( .05, bob ),
	fringed=( .05, fringed ), crownknot=( .07, crownknot ), loose=( .09, loose ), locs=( .03, locs ),
	rowslocs=( .04, rowslocs )
)
MAN = dict(
	swept=( .16, swept ), topknot=( .13, topknot ), halfknot=( .12, halfknot ), crop=( .08, crop ),
	foretop=( .05, foretop ), buzz=( .05, buzz ), undertail=( .09, undertail ),
	shortback=( .08, shortback ), mantail=( .09, mantail ), manbraid=( .07, manbraid ),
	rowstail=( .04, rowstail ), locs=( .04, locs )
)
