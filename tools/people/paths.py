"""Where the numbers of people lie, and how a step says what it does.

DATA: the library everybody is made from, and what one step leaves for the next. CARDS: the people as
cards and faces, one JSON file each. OUT: the finished files. make.py sets them for the steps it starts.
"""

import json
import os
import time
from pathlib import Path

ROOT = Path( __file__ ).resolve().parents[ 2 ]
_folder = lambda name, default: str( Path( os.environ.get( name ) or ROOT / default ).resolve() ) + '/'
DATA = _folder( 'PEOPLE_DATA', 'artifacts/people/library' )
CARDS = _folder( 'PEOPLE_CARDS', 'game/content/people' )
OUT = _folder( 'PEOPLE_OUT', 'artifacts/people/files' )

_start = time.time()

def say( *words ):
	print( f'{time.time() - _start:.1f}s', *words, flush=True )

def card( name ):
	"""The card of one person"""
	return json.loads( Path( CARDS, 'cards', f'{name}.json' ).read_text() )

def face( name ):
	"""A face of the library, as numbers"""
	return json.loads( Path( CARDS, 'faces', f'{name}.json' ).read_text() )
