"""What the dice give somebody to have on: a beard, hair on the body, clothes and ornaments, and what is
drawn on the skin. Read by deal.py. The words are those of tools/people: beard.py, fur.py, wardrobe.py,
ink.py. Whoever is not grown up wears a dress, always.
"""

import numpy as np

def beard( rg, age=30 ):
	"""A man's beard, or none: the young seldom have one, on the old it is long"""
	u = lambda a, b: round( float( rg.uniform( a, b ) ), 4 )
	a = rg.uniform()
	q = np.interp( age, ( 17, 24, 35, 55, 75 ), ( .05, .32, .55, .72, .85 ) )
	if a > q:
		return None
	k = str(
		rg.choice(
			( 'shade', 'lip', 'goat', 'short', 'full', 'long' ),
			p=( lambda p: p / p.sum() )(
				np.array( [ .34, .13, .20, .20, .08, .05 ] ) if age < 40
				else np.array( [ .14, .10, .20, .24, .16, .16 ] ) if age < 60
				else np.array( [ .04, .04, .16, .18, .22, .36 ] )
			)
		)
	)
	# the men of this world are thinly bearded on the cheeks
	thick = u( .42, .95 )
	return dict(
		kind=k,
		**dict(
			shade=dict(
				lip=.8 * thick, chin=.8 * thick, jaw=.5 * thick, cheek=.14 * thick, neck=.3 * thick,
				long=u( .0012, .0030 )
			),
			lip=dict( lip=thick, chin=.12, long=[ u( .007, .014 ), .002, .002 ] ),
			goat=dict(
				lip=.85 * thick, chin=thick, jaw=.05, long=[ u( .006, .010 ), u( .012, .045 ), .004 ]
			),
			short=dict(
				lip=.9 * thick, chin=thick, jaw=.65 * thick, cheek=.16 * thick, neck=.3,
				long=[ u( .006, .009 ), u( .008, .016 ), u( .006, .011 ) ]
			),
			full=dict(
				lip=thick, chin=thick, jaw=.75 * thick, cheek=.22 * thick, neck=.4,
				long=[ u( .012, .018 ), u( .035, .07 ), u( .018, .035 ) ]
			),
			long=dict(
				lip=.9 * thick, chin=thick, jaw=.32 * thick, cheek=.05 * thick, neck=.3,
				long=[ u( .02, .05 ), u( .10, .19 ), u( .03, .08 ) ]
			)
		)[ k ]
	)

def fur( rg, age, sex ):
	"""How much hair grows on the body: little on most"""
	return 0. if sex == 'woman' or age < 17 else round(
		float(
			np.clip( .62 * rg.uniform() ** 1.6 + .06 + ( .30 if rg.uniform() < .10 else 0. ), 0, 1 )
			* min( 1., ( age - 15 ) / 9 )
		),
		3
	)

# the cloth, what is woven into it, the sash, what is woven into that, the cloth round the chest: colours
# that one plant or two give, light against dark
SCHEME = (
	( 'indigo', 'hemp', 'hemp', 'indigo', 'indigo' ), ( 'hemp', 'indigo', 'indigo', 'hemp', 'hemp' ),
	( 'walnut', 'hemp', 'ochre', 'walnut', 'hemp' ), ( 'madder', 'hemp', 'hemp', 'smoke', 'madder' ),
	( 'sky', 'indigo', 'hemp', 'indigo', 'sky' ), ( 'smoke', 'hemp', 'madder', 'hemp', 'smoke' ),
	( 'moss', 'hemp', 'ochre', 'smoke', 'hemp' ), ( 'ochre', 'walnut', 'walnut', 'hemp', 'ochre' ),
	( 'plum', 'hemp', 'sky', 'hemp', 'plum' ), ( 'indigo', 'sky', 'madder', 'hemp', 'sky' ),
	( 'hemp', 'madder', 'madder', 'hemp', 'hemp' ), ( 'walnut', 'ochre', 'indigo', 'hemp', 'walnut' )
)

def clothes( sex, rg, age, scheme ):
	"""What somebody wears; a child its dress, in the lighter colours"""
	u = lambda a, b, d=3: round( float( rg.uniform( a, b ) ), d )
	pick = lambda *k: k[ int( rg.integers( len( k ) ) ) ]
	some = lambda p: bool( rg.uniform() < p )
	if age < 18:
		d, e = pick(
			( 'hemp', 'indigo' ), ( 'hemp', 'madder' ), ( 'sky', 'hemp' ), ( 'ochre', 'hemp' ),
			( 'hemp', 'walnut' )
		)
		return dict( dress=dict( dye=d, pattern='border', second=e ) )
	a = SCHEME[ scheme % len( SCHEME ) ]
	at = pick( 1, -1 ) * u( .35, .85 )
	w = dict(
		hips=dict(
			long_=u( .30, .46 ) if sex == 'man' else u( .36, .62 ), at=at % ( 2 * np.pi ), dye=a[ 0 ],
			pattern=pick( 'plain', 'border', 'border', 'stripes', 'lozenge' ), second=a[ 1 ],
			slit=u( .06, .22 )
		),
		sash=dict(
			high=u( .042, .070 ), dye=a[ 2 ], pattern=pick( 'meander', 'lozenge', 'stripes', 'waves' ),
			second=a[ 3 ], at=( at + .1 ) % ( 2 * np.pi ), tails=[ u( .20, .36 ), u( .16, .30 ) ]
		)
	)
	if sex == 'woman':
		w[ 'chest' ] = dict(
			dye=a[ 4 ], pattern=pick( 'plain', 'plain', 'border', 'stripes' ),
			second=a[ 1 ] if a[ 1 ] != a[ 4 ] else a[ 0 ]
		)
	if some( .65 ):
		w[ 'neck' ] = dict( what=pick( 'huang', 'shells', 'beads' ), drop=u( .07, .12 ) )
	w[ 'ears' ] = pick(
		[ 1, -1 ], [ 1, -1 ], [ 1 ], []
	) if sex == 'woman' else pick( [], [], [ -1 ], [ 1, -1 ] )
	w[ 'arms' ] = [
		a for a in (
			dict( g0=.232, sg=pick( 1, -1 ), stone=True ) if some( .4 ) else None,
			dict( g0=.215, sg=pick( 1, -1 ), kind='cord2', r=.0024, turns=int( pick( 2, 3, 5 ) ) )
			if some( .5 ) else None,
			dict( g0=.545, sg=pick( 1, -1 ), kind="cord2", r=.0034, turns=int( pick( 2, 3 ) ) )
			if some( .35 ) else None
		) if a
	]
	return w

def rows( kind, rg ):
	"""A band, the same upward as downward: strings outside, a run of figures within"""
	s = [ [ 'line', .22 ], [ 'gap', .16 ] ]
	e = [ [ 'gap', .16 ], [ 'line', .22 ] ]
	fine = [
		[ 'line', .12 ], [ 'gap', .16 ], [ 'dots', .42 ], [ 'gap', .14 ], [ 'line', .12 ], [ 'gap', .18 ]
	]
	back = fine[ ::-1 ]
	return dict(
		water=s + [ [ 'water', 2.6 ] ] + e, thunder=s + fine + [ [ 'spiral', 1.9 ] ] + back + e,
		cloud=s + [ [ 'cloud', 2.0 ] ] + e,
		teeth=[
			[ 'teeth', 1.15 ], [ 'gap', .14 ], [ 'line', .16 ], [ 'gap', .16 ], [ 'dots', .42 ],
			[ 'gap', .16 ], [ 'line', .16 ], [ 'gap', .14 ], [ 'teeth2', 1.15 ]
		],
		lozenge=s + fine[ :2 ] + [ [ 'lozenge', 1.8 ] ] + fine[ :2 ][ ::-1 ] + e,
		strings=[ [ 'line', .20 ], [ 'gap', .34 ], [ 'line', .20 ], [ 'gap', .34 ], [ 'line', .20 ] ],
		scales=s
		+ [
			q for i in range( 3 ) for q in ( [ 'scale' if i % 2 == 0 else 'scaleb', 1.7 ], [ 'gap', -.10 ] )
		]
		+ e
	)[ kind ]

def tall( r ):
	return sum( h for _, h in r )

def cap( kind ):
	# rings about the shoulder's point, wider as they go out
	if kind == 'scales':
		return [ [ 'gap', 2.0 ], [ 'line', .18 ], [ 'gap', .12 ] ] + [
			q for i in range( 5 )
			for q in ( [ 'scale' if i % 2 == 0 else 'scaleb', 1.75 ], [ 'gap', -.10 ] )
		]
	return [
		[ 'gap', 1.6 ], [ 'dots', .5 ], [ 'gap', .25 ], [ 'line', .2 ], [ 'gap', .3 ], [ 'cloud', 2.2 ],
		[ 'gap', .3 ], [ 'line', .2 ], [ 'gap', .2 ], [ 'water', 2.6 ], [ 'gap', .2 ], [ 'line', .2 ],
		[ 'gap', .15 ], [ 'teeth2', 1.2 ]
	]

def piece( on, side, kind, rg, at=None ):
	r = rows( kind, rg ) if on != 'cap' else cap( kind )
	mid = at if at is not None else dict( arm=52., fore=37., calf=34., thigh=66., cap=0. )[ on ]
	return dict(
		on=on, side=side, at=mid - ( tall( r ) / 2 if on != 'cap' else 0 ), rows=r,
		**(
			{ 'round': 26. } if on == 'fore' else { 'round': 52. } if on == 'thigh' else { 'round': 35. }
			if on == 'calf' else {}
		)
	)

def ink( rg, age, sex ):
	"""What somebody has had drawn: the first when grown up, more with the years; a fifth of all have none
	"""
	pick = lambda *k: k[ int( rg.integers( len( k ) ) ) ]
	if age < 16 or rg.uniform() < .2:
		return []
	n = 1 + int( rg.uniform() < .55 ) + int( age > 35 and rg.uniform() < .6 )
	side = pick( 1, -1 )
	first = pick( 'thunder', 'cloud', 'water', 'scales', 'teeth', 'lozenge' )
	places = [ 'cap', 'arm', 'fore', 'calf' ] if sex == 'man' else [ 'arm', 'fore', 'calf', 'arm' ]
	rg.shuffle( places )
	out = []
	for i, on in enumerate( dict.fromkeys( places[ :n ] ) ):
		kind = first if i == 0 else pick( 'strings', first, 'water', 'teeth' )
		kind = pick( 'scales', 'cloud' ) if on == 'cap' else kind
		out.append( piece( on, side, kind, rg ) )
		if on in ( 'fore', 'calf' ) and rg.uniform() < .5:
			out.append( piece( on, -side, 'strings', rg ) )
		if on == 'cap':
			out.append( piece( 'arm', side, 'strings', rg, 48. ) )
	return out
