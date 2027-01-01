// What each beast does in a fight: three spells out of those there are for a body like its own ( packages/beasts/Casts.ts ), and how it
// keeps off whoever has come right up to it ( packages/beasts/Moves.ts ).
//
// The first spell is the quick one, the second takes the ground before it or all round it, and the third is the great one: the longest
// gathering, for him to see it coming, and the most that comes of it. What they are made of, and which they are, is what the 山海经 says of the
// beast, where it says anything; how long each gathers itself is with how it bears itself ( Bearing.ts ), so only what is its own beside that
// is told here. How a spell looks, of whatever it is made, is drawn elsewhere.
import type { Tuned } from '../../../packages/beasts/index.ts';

/** What a spell is made of. */
export type Essence = 'metal' | 'wood' | 'water' | 'fire' | 'blaze' | 'earth' | 'wind' | 'thunder' | 'ice' | 'poison';
export type Cast = Tuned & { of: Essence };
export type Fights = readonly [ quick: Cast, broad: Cast, great: Cast, close: Tuned ];
const casts = ( of: Essence, quick: string, broad: string, great: string, close: string, a: Partial<Cast> = {}, b: Partial<Cast> = {}, c: Partial<Cast> = {}, d: Partial<Tuned> = {} ): Fights => [ { does: quick, of, ...a }, { does: broad, of, ...b }, { does: great, of, ...c }, { does: close, ...d } ];

export const FIGHTS: Readonly<Record<string, Fights>> = {

	// ---- on paws
	baihu: casts( 'metal', 'palms', 'rakes', 'hovers', 'swipe', {}, {}, { slow: 1.1 } ),   // the west and its metal: an army stops at its roar
	qiongqi: casts( 'wind', 'darts', 'rakes', 'tempest', 'bite', {}, {}, { much: 1.1 }, { much: 1.15 } ),   // it eats men from the head down, and has wings to be there first
	taowu: casts( 'earth', 'whips', 'rakes', 'quakes', 'swipe', {}, { of: 'wind' }, { much: 1.1 }, { slow: 0.9 } ),   // it cannot be taught and never gives way
	kaiming: casts( 'blaze', 'rakes', 'sings', 'storm', 'bite', {}, { of: 'metal', much: 1.1 }, { of: 'thunder', slow: 1.15 } ),   // nine heads that look east from the nine gates, and call one after another
	luwu: casts( 'metal', 'fans', 'quakes', 'storm', 'swipe', {}, { of: 'earth' }, { of: 'thunder', slow: 1.15 }, { slow: 1.1 } ),   // it keeps the nine parts of heaven, and has nine tails
	tianwu: casts( 'water', 'darts', 'quakes', 'hovers', 'bite', {}, {}, { slow: 1.2 } ),   // the lord of the waters, on eight legs
	zouwu: casts( 'wind', 'whips', 'fans', 'hovers', 'swipe', { slow: 0.9 }, { much: 1.1 }, {}, { slow: 0.85 } ),   // a thousand miles in a day; its tail is longer than itself
	zheng: casts( 'metal', 'beams', 'fans', 'sings', 'pounce', {}, {}, { much: 1.1 } ),   // one horn, five tails, "its voice as struck stone"
	mengji: casts( 'ice', 'pearl', 'fans', 'quakes', 'bite', {}, {}, {}, { slow: 0.9 } ),   // "it is good at lying low"
	mafu: casts( 'water', 'pearl', 'rakes', 'sings', 'swipe', {}, {}, { of: 'poison' } ),   // its voice is an infant's; who comes to it is eaten
	zhi: casts( 'water', 'darts', 'rakes', 'swallows', 'bite', { slow: 0.9 }, {}, {}, { times: 2, slow: 0.85 } ),   // it eats men; its tail is an ox's, its voice a dog's bark
	yayu: casts( 'poison', 'darts', 'rakes', 'hovers', 'bite', {}, {}, { slow: 1.1 }, { much: 1.15 } ),
	taotie: casts( 'earth', 'pearl', 'quakes', 'swallows', 'bite', {}, {}, { of: 'wind', slow: 1.25, much: 1.15 }, { much: 1.25, slow: 1.1 } ),   // all that is before it goes into its mouth
	suanni: casts( 'fire', 'pearl', 'rakes', 'hovers', 'swipe', {}, { of: 'blaze' }, { slow: 1.15 } ),   // a lion that loves smoke and fire
	baize: casts( 'metal', 'beams', 'sings', 'storm', 'stamp', {}, { of: 'wood' }, { of: 'thunder', slow: 1.2 }, { much: 0.9 } ),   // it knows the names of eleven thousand spirits, and calls them
	pixiu: casts( 'metal', 'pearl', 'beams', 'swallows', 'bite' ),   // what it has swallowed, gold or silver, it keeps
	bixie: casts( 'thunder', 'beams', 'rakes', 'tempest', 'swipe', {}, { of: 'wind' }, { of: 'wind', much: 1.1 } ),   // it stands before gates, and no evil goes by it
	nian: casts( 'fire', 'palms', 'quakes', 'hovers', 'swipe', {}, { of: 'earth' }, { much: 1.1 }, { slow: 1.1, much: 1.1 } ),
	hou: casts( 'blaze', 'pearl', 'sings', 'hovers', 'bite', { slow: 0.9 }, { of: 'fire' }, { slow: 1.1, much: 1.1 }, { slow: 0.9 } ),   // it fights dragons in the air
	diting: casts( 'earth', 'pearl', 'sings', 'quakes', 'bite', {}, {}, { slow: 1.15 } ),   // its ear is on the ground
	huodou: casts( 'fire', 'darts', 'rakes', 'swallows', 'bite', { slow: 0.85 }, {}, {}, { times: 2, slow: 0.85 } ),   // a black hound that eats fire
	yazi: casts( 'metal', 'palms', 'fans', 'hovers', 'bite', { much: 1.1 }, { slow: 0.9 }, {}, { much: 1.2 } ),   // a dragon's son who pays back each look
	longzhi: casts( 'fire', 'darts', 'fans', 'sings', 'bite', {}, {}, { of: 'poison' } ),   // nine heads, nine tails, an infant's voice
	jiuwei: casts( 'blaze', 'pearl', 'sings', 'fans', 'pounce', {}, { of: 'poison' }, { slow: 1.2 } ),   // it calls as a child does, and eats who comes
	zhujian: casts( 'wind', 'beams', 'fans', 'sings', 'sweep', { of: 'thunder' }, {}, { much: 1.15 }, { slow: 0.9 } ),   // "it is good at shouting"; one eye in its brow, and it goes with its tail in its mouth
	jiao: casts( 'earth', 'tosses', 'beams', 'quakes', 'bite', {}, { of: 'wood' }, { of: 'wood' } ),   // a hound with an ox's horns: where it is seen the harvest is good
	congcong: casts( 'wind', 'darts', 'rakes', 'quakes', 'bite', { slow: 0.8 }, {}, { of: 'earth' }, { times: 2, slow: 0.8 } ),
	huan: casts( 'thunder', 'beams', 'fans', 'sings', 'swipe', {}, { of: 'wind' }, { slow: 1.2 } ),   // one eye, three tails; its voice drowns a hundred others
	feifei: casts( 'wood', 'palms', 'fans', 'sings', 'swipe', {}, {}, { much: 0.85 }, { much: 0.85 } ),   // who keeps it is never sad
	chenghuang: casts( 'blaze', 'beams', 'rakes', 'hovers', 'bite', {}, {}, { slow: 1.1 } ),   // who rides it lives two thousand years
	zhuru: casts( 'fire', 'darts', 'rakes', 'fans', 'bite', { slow: 0.85 }, {}, {}, { slow: 0.85 } ),   // a fox with a fish's fins: where it is seen the land is dry
	tianma: casts( 'wind', 'tosses', 'hovers', 'storm', 'bite', {}, {}, { of: 'thunder' } ),   // "when it sees men it flies"
	geju: casts( 'earth', 'darts', 'rakes', 'sings', 'bite', {}, {}, { of: 'poison' }, { much: 1.1 } ),
	tiangou: casts( 'metal', 'darts', 'sings', 'swallows', 'pounce', {}, {}, { slow: 1.2, much: 1.15 }, { far: 1.3 } ),   // it eats the moon
	xibian: casts( 'fire', 'pearl', 'fans', 'hovers', 'bite', {}, {}, {}, { times: 2 } ),
	bibi: casts( 'fire', 'darts', 'sings', 'tempest', 'bite' ),   // a fox that cannot fly with its wings; where it is seen the land is dry
	qiuyu: casts( 'poison', 'pearl', 'quakes', 'sings', 'bite', {}, { slow: 1.2 } ),   // "when it sees men it lies as if asleep"; where it is seen there are locusts
	ershu: casts( 'wind', 'darts', 'fans', 'hovers', 'bite', {}, { much: 1.1 } ),   // it flies by its tail
	feishu: casts( 'wind', 'palms', 'fans', 'hovers', 'kick' ),   // it flies by the hair of its back
	yutu: casts( 'ice', 'pearl', 'quakes', 'hovers', 'kick' ),   // the moon's own; it pounds its mortar there

	// ---- apes
	zhuyan: casts( 'blaze', 'palms', 'quakes', 'storm', 'swipe', {}, { of: 'earth' }, { slow: 1.1, much: 1.1 }, { much: 1.1 } ),   // where it is seen there is great war
	xingxing: casts( 'wood', 'palms', 'quakes', 'sings', 'swipe', { slow: 0.85 }, {}, {}, { times: 2, slow: 0.85 } ),   // it calls whom it meets by name
	jufu: casts( 'earth', 'palms', 'quakes', 'storm', 'swipe' ),   // "it is good at throwing": what comes down is rock
	changyou: casts( 'water', 'palms', 'rakes', 'storm', 'swipe', {}, {}, {}, { slow: 0.9 } ),   // where it is seen there is a great flood
	yonghe: casts( 'earth', 'palms', 'rakes', 'sings', 'bite', {}, { of: 'wind' } ),
	huahuai: casts( 'wood', 'palms', 'sings', 'quakes', 'swipe' ),   // its voice is wood being hewn

	// ---- on hoofs
	qilin: casts( 'thunder', 'beams', 'hovers', 'storm', 'charge', {}, { of: 'blaze' }, { slow: 1.15 }, { much: 0.8 } ),   // it treads on no living thing, until it has to
	xiezhi: casts( 'metal', 'beams', 'quakes', 'storm', 'charge', { much: 1.15 }, { of: 'earth' }, { of: 'thunder', slow: 1.15 }, { much: 1.15 } ),   // it knows who is in the wrong, and turns its horn to him
	lushu: casts( 'wood', 'tosses', 'quakes', 'sings', 'kick' ),   // "its voice as a song"
	jiuselu: casts( 'water', 'beams', 'sings', 'hovers', 'rear', { of: 'wood' }, { of: 'wood' }, { slow: 1.1 } ),
	fuzhu: casts( 'water', 'beams', 'quakes', 'storm', 'stamp', { much: 0.9 }, {}, { slow: 1.15 }, { much: 0.85 } ),   // four horns; the water rises to where it calls
	yingzhao: casts( 'wind', 'tosses', 'sings', 'tempest', 'rear', {}, {}, { much: 1.1 } ),   // it goes round the four seas, and its call is heard there
	shuhu: casts( 'wind', 'whips', 'quakes', 'tempest', 'charge', {}, { much: 1.1 }, {}, { much: 1.2 } ),   // "it likes to lift men up"
	lu: casts( 'water', 'whips', 'rakes', 'quakes', 'sweep', {}, {}, { slow: 1.1 }, { slow: 1.1 } ),   // an ox of the waters with a snake's tail and wings under its ribs
	bo: casts( 'thunder', 'beams', 'sings', 'storm', 'bite', { much: 1.1 }, {}, {}, { much: 1.1 } ),   // "it eats tigers and leopards"; its voice is a drum
	jiliang: casts( 'blaze', 'tosses', 'rakes', 'hovers', 'kick' ),   // its eyes are as gold
	huanshu: casts( 'metal', 'beams', 'quakes', 'hovers', 'charge', { slow: 0.85 }, { of: 'earth' }, {}, { slow: 0.85 } ),   // one horn, as if it were cut from stone
	si: casts( 'earth', 'tosses', 'beams', 'quakes', 'charge', {}, { of: 'thunder', slow: 1.1 }, { much: 1.15 }, { much: 1.15 } ),
	kuiniu: casts( 'earth', 'beams', 'storm', 'quakes', 'charge', {}, { of: 'thunder' }, { slow: 1.2, much: 1.15 } ),
	zhuhuai: casts( 'wind', 'beams', 'rakes', 'sings', 'bite', { of: 'earth' } ),   // it eats men; its voice is wild geese
	xiqu: casts( 'poison', 'beams', 'rakes', 'sings', 'bite' ),   // it eats men; its voice is an infant's
	aoyin: casts( 'wood', 'beams', 'quakes', 'storm', 'charge' ),   // four horns, "its hair as a cape of straw"
	fei: casts( 'poison', 'beams', 'rakes', 'hovers', 'sweep', {}, {}, { slow: 1.25 }, { slow: 1.1 } ),   // where it walks water dries and grass dies
	maoniu: casts( 'ice', 'beams', 'quakes', 'storm', 'charge' ),
	dangkang: casts( 'wood', 'tosses', 'quakes', 'sings', 'bite' ),   // it calls its own name, and it is a good year
	wenlin: casts( 'wind', 'darts', 'rakes', 'storm', 'bite', {}, {}, { much: 1.1 } ),   // where it is seen there is a great wind
	heyu: casts( 'water', 'darts', 'rakes', 'quakes', 'bite', { much: 1.1 }, {}, {}, { much: 1.15 } ),
	bingfeng: casts( 'poison', 'darts', 'rakes', 'quakes', 'bite' ),   // whoever is behind it is before it
	lili: casts( 'earth', 'pearl', 'rakes', 'quakes', 'kick', { slow: 0.85 }, {}, {}, { slow: 0.85 } ),   // spurs on its feet; where it is seen the earth is moved
	haozhi: casts( 'metal', 'tosses', 'quakes', 'fans', 'bite' ),   // its quills are as long as a hairpin, and it lets them go
	xianyang: casts( 'earth', 'beams', 'rakes', 'hovers', 'charge' ),
	conglong: casts( 'wood', 'tosses', 'rakes', 'hovers', 'rear', { slow: 0.9 }, { of: 'wind' }, {}, { slow: 0.9 } ),
	tulou: casts( 'metal', 'beams', 'rakes', 'quakes', 'bite', {}, { of: 'earth' }, { of: 'earth', much: 1.1 } ),   // a ram with four horns that eats men
	boyi: casts( 'blaze', 'pearl', 'sings', 'fans', 'charge' ),   // nine tails, and its eyes on its back: who wears its skin fears nothing

	// ---- under a shell
	xuanwu: casts( 'ice', 'pearl', 'quakes', 'hovers', 'braces', {}, { of: 'water' }, { of: 'water', much: 0.8 } ),   // the north and its water
	baxia: casts( 'earth', 'pearl', 'rakes', 'quakes', 'bite', {}, { of: 'water' } ),   // it carries what nobody else can
	xuangui: casts( 'water', 'darts', 'sings', 'hovers', 'bite', {}, { of: 'wood' } ),   // its voice is wood being split

	// ---- on one leg
	kui: casts( 'thunder', 'rakes', 'quakes', 'storm', 'butt', {}, { of: 'water', much: 1.1 }, { slow: 1.1 } ),   // wind and rain come with it; its voice is thunder

	// ---- birds
	phoenix: casts( 'blaze', 'pearl', 'plumes', 'hallows', 'talons', {}, { of: 'fire' }, { of: 'fire', slow: 1.1 } ),
	zhuque: casts( 'fire', 'brushes', 'rakes', 'hallows', 'talons', {}, { of: 'blaze' }, { slow: 1.15 } ),   // the south and its fire
	qingluan: casts( 'wood', 'darts', 'sings', 'plumes', 'peck' ),
	bifang: casts( 'fire', 'darts', 'rakes', 'storm', 'peck', { slow: 0.9 }, { of: 'blaze' }, { slow: 1.1 }, { slow: 0.9 } ),   // where it is seen there are strange fires
	jinwu: casts( 'fire', 'pearl', 'hallows', 'storm', 'talons', {}, {}, { slow: 1.15, much: 1.1 } ),   // the crow that carries the sun
	jingwei: casts( 'earth', 'darts', 'plumes', 'hallows', 'peck', { slow: 0.85 }, { of: 'water' }, { of: 'water' }, { times: 2 } ),   // stones from the western hills, until the sea is full
	chongming: casts( 'metal', 'brushes', 'sings', 'storm', 'talons', { slow: 0.9 }, {}, { of: 'blaze' }, { times: 2, slow: 0.9 } ),   // it drives off tigers, wolves and all evil
	dijiang: casts( 'fire', 'hallows', 'sings', 'plumes', 'talons', {}, {}, { slow: 1.1 } ),   // faceless, "it knows song and dance"
	jiufeng: casts( 'poison', 'darts', 'sings', 'rakes', 'peck', {}, {}, { slow: 1.15 } ),   // nine heads
	dae: casts( 'metal', 'brushes', 'storm', 'hallows', 'talons', { much: 1.1 }, {}, {}, { much: 1.1 } ),   // where it is seen there is great war
	gudiao: casts( 'poison', 'pearl', 'sings', 'hallows', 'peck', { much: 1.1 }, {}, { of: 'wind' }, { much: 1.15 } ),   // an eagle with a horn; its voice is an infant's, and it eats men
	qique: casts( 'metal', 'brushes', 'rakes', 'plumes', 'talons', { slow: 0.85 }, {}, {}, { slow: 0.85 } ),   // a cock on a tiger's claws
	zhuniao: casts( 'metal', 'darts', 'sings', 'hallows', 'talons' ),   // it calls its own name
	yong: casts( 'fire', 'darts', 'rakes', 'storm', 'talons' ),   // four eyes; the world is dry where it is seen
	tuofei: casts( 'thunder', 'pearl', 'hallows', 'storm', 'peck', { of: 'ice' }, { of: 'ice' } ),   // who wears its feathers does not fear thunder
	qizhong: casts( 'poison', 'darts', 'rakes', 'hallows', 'peck' ),   // where it is seen there is a plague
	yuanchu: casts( 'blaze', 'pearl', 'sings', 'plumes', 'peck' ),
	yiniao: casts( 'wood', 'brushes', 'plumes', 'hallows', 'peck', {}, {}, { of: 'wind', slow: 1.2, much: 1.1 } ),   // together they shade a district
	baiye: casts( 'ice', 'pearl', 'rakes', 'sings', 'talons' ),
	shengyu: casts( 'water', 'darts', 'hallows', 'storm', 'peck' ),   // it eats fish, and brings the flood
	fuxi: casts( 'metal', 'brushes', 'sings', 'hallows', 'talons', { slow: 0.85 }, {}, {}, { times: 2, slow: 0.85 } ),   // a fighting cock: where it is seen there is war
	danghu: casts( 'wind', 'brushes', 'sings', 'plumes', 'peck' ),   // it flies with its whiskers
	qitu: casts( 'blaze', 'darts', 'rakes', 'sings', 'peck' ),   // three heads, and it likes to laugh
	sanqing: casts( 'wood', 'pearl', 'storm', 'hallows', 'talons', {}, {}, { slow: 1.1 } ),   // they bring the Queen Mother her food
	biyi: casts( 'water', 'brushes', 'plumes', 'storm', 'peck' ),   // where the two are seen there is a great flood
	juju: casts( 'fire', 'darts', 'rakes', 'plumes', 'peck' ),
	qinggeng: casts( 'wood', 'darts', 'sings', 'hallows', 'peck' ),   // it keeps off the plague
	guanguan: casts( 'wind', 'brushes', 'plumes', 'sings', 'peck', { of: 'wood' }, { of: 'wood' } ),   // its voice is men shouting at one another

	// ---- dragons, in the air
	loong: casts( 'thunder', 'pearl', 'rings', 'storm', 'claw', {}, { of: 'water' }, { slow: 1.1 } ),   // the east: clouds, and rain out of them
	yinglong: casts( 'water', 'pearl', 'rings', 'storm', 'lunge', {}, { of: 'wind', much: 1.1 }, { slow: 1.1 } ),   // it killed Chiyou and Kuafu, and holds the rain
	zhulong: casts( 'blaze', 'pearl', 'rakes', 'rings', 'lunge', {}, { of: 'ice' }, { slow: 1.1 } ),   // its breath is winter and summer; it opens its eyes, and it is day
	leishen: casts( 'thunder', 'darts', 'flings', 'storm', 'claw', {}, {}, { much: 1.1 } ),   // it drums on its belly, and that is thunder
	jiaolong: casts( 'water', 'darts', 'flings', 'rings', 'lunge' ),   // it drags down who stands at the water
	tengshe: casts( 'wind', 'pearl', 'rakes', 'rings', 'lunge', { of: 'poison' } ),   // it goes in a mist of its own
	feiyi: casts( 'fire', 'darts', 'rakes', 'rings', 'lunge', {}, { of: 'blaze' } ),   // where it is seen the world is dry
	mingshe: casts( 'metal', 'flings', 'rakes', 'storm', 'lash' ),   // its voice is struck stone
	suanyu: casts( 'poison', 'darts', 'flings', 'storm', 'claw', {}, { of: 'wind' } ),   // where it is seen there is fear

	// ---- fish, and what they become
	kun: casts( 'water', 'pearl', 'storm', 'rings', 'lash', {}, {}, { slow: 1.1 } ),
	chiwen: casts( 'water', 'darts', 'flings', 'rakes', 'lunge' ),   // a dragon's son that spouts water on fires
	haoyu: casts( 'fire', 'darts', 'flings', 'rings', 'lunge' ),   // where it is seen the land is dry
	heluo: casts( 'water', 'darts', 'storm', 'flings', 'ram' ),   // one head and ten bodies; its voice is a dog's bark
	chiru: casts( 'water', 'pearl', 'rakes', 'rings', 'lunge' ),
	luoyu: casts( 'water', 'darts', 'rings', 'storm', 'ram' ),   // where it is seen there is a flood
	wenyao: casts( 'wind', 'darts', 'flings', 'rings', 'lunge' ),
	xixi: casts( 'fire', 'pearl', 'rakes', 'rings', 'lunge' ),   // who keeps it has no fire in his house: it has it all

	// ---- on their belly
	bashe: casts( 'poison', 'pearl', 'rakes', 'quakes', 'strike', {}, {}, { of: 'earth', much: 1.1 }, { much: 1.1 } ),   // "it eats elephants, and after three years it spits out the bones"
	xiangliu: casts( 'poison', 'darts', 'quakes', 'rakes', 'strike', {}, {}, { slow: 1.15 } ),   // what it spits on is a swamp from then on
	yanwei: casts( 'blaze', 'darts', 'rakes', 'storm', 'strike', {}, {}, { of: 'thunder', slow: 1.15 } ),   // when it hears wagons it holds up both its heads and stands
	huashe: casts( 'water', 'pearl', 'rakes', 'storm', 'strike' ),   // where it is seen there is a great flood
	ranyi: casts( 'water', 'darts', 'rakes', 'quakes', 'strike' ),   // who eats it has no bad dreams

};
