"""A person's build out of its causes, for everybody alike. The card has only tall ( cm ); leg, shoulder,
hip, bone ( each -1 to 1, the usual spread ); fat ( 0 to 1, .3 lean ); fit ( 0 to 1, .5 the bodies of
base.py ); and age ( years ).

Out of them come the lengths of the bones, the breadth of limbs and trunk, the strength of every muscle,
where fat lies and how the person stands. No one sets a waist by hand: it follows. Lengths are shares of
the base body's, places metres on it ( stance.py ).
"""

from surface import *
import stance

# how tall the two accepted bodies stand
H0 = dict( man=1.836, woman=1.762 )

def old( age ):
	return float( ss( 38., 82., np.float64( age ) ) )

def grown( age ):
	"""How much of an adult's strength a body has: none of the muscle's relief before the age when it comes
	"""
	return float( ss( 12., 20., np.float64( age ) ) )

# a child's body: by age the share of its height that the head takes, that the legs take, its breadth at
# the shoulders; the rest follows. Heights are the usual ones of children everywhere
YEARS = ( 3., 4., 6., 8., 10., 12., 14., 16., 18. )
TALL = dict(
	man=( 95., 103., 116., 128., 139., 150., 164., 173.5, 176.5 ),
	woman=( 94., 102., 115., 127.5, 139., 152., 160., 162.5, 163. )
)
CROTCH = ( .395, .415, .438, .455, .465, .472, .475, .478, .480 )
SHOULDER = ( .226, .224, .221, .220, .222, .226, .238, .252, .264 )
HIPS = dict(
	man=( .180, .178, .177, .178, .182, .187, .190, .192, .194 ),
	woman=( .180, .178, .178, .180, .186, .195, .206, .213, .216 )
)
# breadths at the hips and the waist, shares of the height
WAIST = ( .176, .170, .161, .155, .151, .150, .151, .154, .158 )
# over the rounds of the shoulders
BROAD = dict(
	man=( .258, .255, .248, .246, .247, .250, .256, .263, .268 ),
	woman=( .257, .254, .247, .245, .246, .249, .252, .254, .255 )
)
_base = []

def breadth( b, p, lo, hi, arm=False ):
	"""How broad build() makes the man's body between two heights of the unmoved one: the trunk, or over
	both shoulders
	"""
	if not _base:
		g = stance.reach( 'male' )
		V = np.load( DATA + 'body-male.npz' )[ 'v2' ].astype( float )
		_base.extend( ( V, g ) )
	V, g = _base
	k = ( V[ :, 2 ] > lo ) & ( V[ :, 2 ] < hi ) & ( ( ( g > .56 ) & ( g < .74 ) ) if arm else ( g > .72 ) )
	return 2 * float(
		np.percentile(
			abs( stance.Stance( 'male', b, p[ 'stand' ], p[ 'cut' ] ).build( V[ k ], g[ k ] )[ :, 0 ] ),
			99.7
		)
	)

def small( sex, c, p ):
	"""The build of someone not yet grown, on the man's base body. The head stays as large as an adult's
	here and the whole figure is made smaller at the end ( ages.headsize ): so the body is asked for in
	shares of it
	"""
	import ages
	g = lambda k, d=0.: float( c.get( k, d ) )
	age = g( 'age', 8 )
	at = lambda t: float( np.interp( age, YEARS, t ) )
	end = g( 'tall', 176. if sex == 'man' else 163. )
	H = at( TALL[ sex ] ) * (
		end / TALL[ sex ][ -1 ]
	) ** min( 1., ( age / 18 ) ** .6 ) / 100 / ages.headsize( age )
	b = dict( p[ 'build' ] )
	zs = lambda q, z=0.: stance.Stance( 'male', q, p[ 'stand' ], p[ 'cut' ] ).heights()( z )
	top = H0[ 'man' ] + zs( b )
	share = at( CROTCH ) + .010 * g( 'leg' )
	lo, hi = .40, 1.4
	for _ in range( 36 ):
		# the legs' share by the crotch, the whole by the trunk
		leg = ( lo + hi ) / 2
		a, z = .35, 1.5
		for _ in range( 36 ):
			tr = ( a + z ) / 2
			q = dict( b, trunk=tr, leg=leg )
			if top - zs( q ) < H:
				a = tr
			else:
				z = tr
		if ( zs( q, .815 ) - zs( q ) ) / H < share:
			lo = leg
		else:
			hi = leg
	r = H / H0[ 'man' ]
	fat, thin = max( 0., g( 'fat', .3 ) - .3 ) / .7, max( 0., .3 - g( 'fat', .3 ) ) / .3
	w = at( SHOULDER ) / .286 * r * ( 1 + .03 * g( 'shoulder' ) )
	soft = 1 + .10 * fat - .05 * thin + .03 * g( 'bone' )
	b.update(
		trunk=tr, leg=leg, wide=b[ 'wide' ] * w * 1.04, deep=b[ 'deep' ] * r * 1.00,
		hip=b[ 'hip' ] * ( .70 + .30 * r ) * .98, waist=b[ 'waist' ] * 1.06,
		thigh=b[ 'thigh' ] * r * .93 * soft, shin=b[ 'shin' ] * r * .90 * soft,
		arm=b[ 'arm' ] * r * .82 * soft, upper=b[ 'upper' ] * r * .99, fore=b[ 'fore' ] * r * .97,
		hand=b[ 'hand' ] * r * 1.03, palm=r * 1.05, sole=.30 + .73 * r, apart=r, ball=.97 * r ** 1.1,
		yoke=1.
	)
	for key, share, zone in (
		( 'wide', BROAD[ sex ], ( 1.28, 1.35, True ) ), ( 'waist', WAIST, ( 1.03, 1.07 ) ),
		( 'hip', HIPS[ sex ], ( .80, .94 ) ), ( 'waist', WAIST, ( 1.03, 1.07 ) )
	):
		# as broad as children of that age are, not as a narrowed man
		lo, hi, want = .4, 1.9, at( share ) * H * (
			1 + .05 * fat - .03 * thin + ( .03 * g( 'shoulder' ) if key == 'wide' else 0 )
		)
		for _ in range( 18 ):
			b[ key ] = ( lo + hi ) / 2
			lo, hi = ( b[ key ], hi ) if breadth( b, p, *zone ) < want else ( lo, b[ key ] )
	m = grown( age )
	return dict(
		build=b, muscle={ k: v * .35 * m for k, v in p[ 'muscle' ].items() }, relief=-.62 + .9 * m,
		stand=dict(
			arml=p[ 'stand' ][ 'arml' ], armr=p[ 'stand' ][ 'armr' ], legl=( 5.5, -1, 2, -1, 5 ),
			legr=( 5.5, -1, 2, -1, 5 )
		),
		fat=.55 * fat - .2 * thin, girth=.70 + .22 * m, slope=1.2,
		under={
			k: ( .10 if k != 'bone' else .35 )
			for k in ( 'scm', 'scmc', 'bone', 'above', 'between', 'below', 'notch', 'larynx', 'ring' )
		},
		scale=round( ages.headsize( age ), 4 )
	)

def frame( sex, c, p ):
	"""What of the person p ( the sex's accepted body ) changes for the causes c; returns the new entries"""
	g = lambda k, d=0.: float( c.get( k, d ) )
	b, m = dict( p[ 'build' ] ), dict( p[ 'muscle' ] )
	fat, fit, age = g( 'fat', .3 ), g( 'fit', .5 ), g( 'age', 27 )
	e = old( age )
	bone, leg = g( 'bone' ), g( 'leg' )
	# the back sinks together with the years
	H = g( 'tall', 100 * H0[ sex ] ) / 100 - .035 * e
	zs = lambda q: stance.Stance( p[ 'body' ], q, p[ 'stand' ], p[ 'cut' ] ).heights()( 0. )
	top = H0[ sex ] + zs( b )
	lo, hi = .70, 1.25

	def of( s ):
		return dict(
			b, trunk=b[ 'trunk' ] * s * ( 1 - .030 * leg ), leg=b[ 'leg' ] * s * ( 1 + .036 * leg )
		)

	for _ in range( 40 ):
		s = ( lo + hi ) / 2
		if top - zs( of( s ) ) < H:
			lo = s
		else:
			hi = s
	b = of( s )
	d = s - 1
	a = max( 0., fat - .3 ) / .7
	thin = max( 0., .3 - fat ) / .3
	strong = ( fit / .5 ) ** 1.1 * ( 1 - .55 * e )
	limb = 1 + .62 * d + .055 * bone + .05 * ( fit - .5 ) - .05 * thin - .06 * e
	for k in ( 'upper', 'fore', 'hand' ):
		b[ k ] *= 1 + .92 * d + .012 * leg
	for k in ( 'thigh', 'shin', 'arm' ):
		b[ k ] *= limb
	b[ 'shin' ] *= 1 + .02 * bone
	b[ 'wide' ] *= 1 + .72 * d + .042 * g( 'shoulder' ) + .015 * bone + .03 * ( fit - .5 ) - .025 * e
	b[ 'hip' ] *= 1 + .10 * d + .052 * g( 'hip' ) + .02 * bone
	b[ 'waist' ] *= 1 + .02 * bone + .035 * e
	b[ 'deep' ] *= 1 + .60 * d + .025 * bone
	if 'bust' in b:
		b[ 'bust' ] *= 1 + .55 * a - .25 * thin
	m = {
		k: v * strong * ( 1 - ( .95 if k in ( 'belly', 'side' ) else .50 ) * min( 1., 1.3 * a ) )
		for k, v in m.items() if k != 'trap'
	} | ( { 'trap': m[ 'trap' ] * ( .6 + .4 * strong ) } if 'trap' in m else {} )
	out = dict(
		build=b, muscle=m,
		relief=p[ 'relief' ] * ( .45 + .55 * min( 1.5, strong ) ) * ( 1 - .55 * a ) * ( 1 + .35 * thin )
		+ .10 * e,
		fat=( fat - .3 ) / .7,
		girth=p.get( 'girth', 1. )
		* ( 1 + .13 * a - .05 * thin + .05 * ( fit - .5 ) - .03 * e + .03 * bone ),
		slope=p.get( 'slope', 0. ) + .5 * e
	)
	if a > 0:
		# the arms of a stout one hang further from the sides
		out[ 'stand' ] = dict( p[ 'stand' ] ) | {
			k: ( p[ 'stand' ][ k ][ 0 ] - 6. * a, ) + tuple( p[ 'stand' ][ k ][ 1: ] ) for k in ( 'arml', 'armr' )
		}
	if e > .02:
		# with the years the back rounds, the head goes forward, the knees do not straighten
		out[ 'stoop' ] = 9. * e
		st = dict( out.get( 'stand', p[ 'stand' ] ) )
		st[ 'legl' ] = tuple( v + q for v, q in zip( st[ 'legl' ], ( 0, -3 * e, 6 * e, -3 * e, 0 ) ) )
		st[ 'legr' ] = tuple( v + q for v, q in zip( st[ 'legr' ], ( 0, -3 * e, 6 * e, -3 * e, 0 ) ) )
		out[ 'stand' ] = st
	return out

# where fat lies: the place on the base bodies ( metres, both sides ), how far it reaches, how thick at
# fat 1 on a woman and on a man
SITES = (
	( ( 0, -.105, .985 ), ( .135, .11, .095 ), .054, .040 ),
	( ( 0, -.115, 1.060 ), ( .135, .11, .130 ), .022, .066 ),
	( ( .150, .010, 1.005 ), ( .070, .115, .075 ), .030, .040 ),
	( ( .165, .020, .865 ), ( .070, .115, .095 ), .032, .016 ),
	( ( .080, .115, .865 ), ( .105, .085, .090 ), .030, .020 ),
	( ( .165, .000, .720 ), ( .075, .115, .130 ), .024, .012 ),
	( ( .045, .010, .745 ), ( .055, .105, .105 ), .016, .010 ),
	( ( .110, .010, .600 ), ( .110, .110, .120 ), .012, .007 ),
	( ( .085, -.105, 1.210 ), ( .080, .065, .070 ), .020, .018 ),
	( ( .085, .100, 1.270 ), ( .105, .065, .105 ), .012, .016 ),
	( ( .090, .080, 1.080 ), ( .100, .065, .080 ), .018, .022 ),
	( ( .155, .030, 1.180 ), ( .055, .085, .080 ), .014, .018 )
)

def layer( body, V, N, g, amount ):
	"""How much further out each point of the unmoved body lies for its fat ( metres along the normal );
	below 0: what a thin one lacks. g: the way along the skin to the nearest hand's tip
	"""
	q = np.stack( [ abs( V[ :, 0 ] ), V[ :, 1 ], V[ :, 2 ] ], 1 )
	d = stance.J[ body ][ 'd' ]
	k = 2 if body == 'female' else 3
	arm = 1 - ss( .60 + d, .74 + d, g )
	up = np.zeros( len( V ) )
	for s in SITES:
		up += s[ k ] * np.exp(
			-( ( ( q - np.array( s[ 0 ] ) ) / np.array( s[ 1 ] ) ) ** 2 ).sum( 1 ) ** 1.15
		) * ( 1 - arm )
	up += arm * (
		.013 * np.exp( -( ( g - ( .56 + d ) ) / .085 ) ** 2 )
		+ .006 * np.exp( -( ( g - ( .36 + d ) ) / .080 ) ** 2 )
	)
	leg = 1 - ss( .62, .80, V[ :, 2 ] )
	up += leg * .0075 * np.exp(
		-( ( V[ :, 2 ] - .34 ) / .11 ) ** 2
	) + .0022 * ( 1 - arm ) * ss( .12, .3, V[ :, 2 ] )
	return amount * up if amount >= 0 else amount * np.minimum( up * .62, .0085 )

# the same on the face: places on the mean face ( cm ), reach, how far it comes out at fat 1, how far it
# falls in on a very thin one
FACE = (
	( ( 5.0, -1.0, 7.8 ), ( 2.3, 2.6, 2.7 ), .40, -.10 ),
	( ( 4.5, -2.8, 8.0 ), ( 1.7, 1.7, 2.0 ), .16, -.24 ),
	( ( 4.9, -5.2, 6.2 ), ( 2.2, 2.0, 2.8 ), .50, -.12 ),
	( ( 0., -8.7, 7.4 ), ( 3.4, 1.7, 3.0 ), .80, -.10 ),
	( ( 4.0, -7.4, 4.4 ), ( 2.4, 1.9, 2.8 ), .52, -.10 ),
	( ( 1.4, -6.6, 10.4 ), ( 2.0, 1.4, 1.6 ), .12, -.03 ),
	( ( 6.5, 4.8, 5.4 ), ( 1.6, 2.2, 2.0 ), .08, -.13 ), ( ( 1.6, .2, 11. ), ( 1.0, 1.0, 1.2 ), .06, .0 ),
	( ( 3.4, 5.0, 9.4 ), ( 1.8, .8, 1.2 ), .06, -.05 )
)

def face( V, M, N, a ):
	"""The head's points V ( cm ) with the fat of the face; M: their places on the mean face, N: the head's
	even normals
	"""
	q = np.stack( [ abs( M[ :, 0 ] ), M[ :, 1 ], M[ :, 2 ] ], 1 )
	up = np.zeros( len( V ) )
	for at, r, full, thin in FACE:
		up += ( full * a if a >= 0 else -thin * a ) * np.exp( -( ( ( q - at ) / r ) ** 2 ).sum( 1 ) )
	return V + N * ( up * ss( -10.5, -8.6, M[ :, 1 ] ) )[ :, None ]
