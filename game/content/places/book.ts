// The places of the realm that the Classic of Mountains and Seas tells of, and who lives there.
//
// The book gives a bearing and a distance to everything in it, and the land was made by them ( packages/terrain/recipes/realm.ts ). So
// what stands here is how the land lies, seen from the middle of the world: nobody is put down on these points. Whoever settles at
// one of them looks for the best ground round about it ( sites.ts ).

/** Seen from the middle of the world: which way, degrees from east round by south, and how far, kilometres. `shaped`: the ground there has the shape of something, and ordinary people keep away from it. */
export interface Told { name: string; way: number; far: number; shaped?: boolean }
const at = ( name: string, way: number, far: number, shaped = false ): Told => ( { name, way, far, ...shaped && { shaped } } );

export const PLACES = {
	// --- within the four seas
	kunlun: at( 'Kunlun', 230, 18, true ),                  // the lower capital of the lord of heaven, eight hundred miles square
	jiumen: at( 'Jiumen', 237, 10.2, true ),                // its nine gates to the east
	jiujing: at( 'Jiujing', 225, 11.9, true ),              // and its nine wells with sills of jade
	xuanpu: at( 'Xuanpu', 219, 20.2, true ),                // the garden that hangs
	nanyuan: at( 'Nanyuan', 183, 10.5, true ),              // the southern abyss, three hundred fathoms
	zhongdi: at( 'Zhongdi', 238, 23.9, true ),              // the terraces of all the lords, over the blood of the nine-headed
	ruoshui: at( 'Ruoshui', 177, 15.6 ),                    // the water that carries nothing
	jianmu: at( 'Jianmu', 258, 5.4 ),                       // the tree by which one goes up to heaven and comes down
	yanhuo: at( 'Yanhuo', 176, 24.7, true ),                // the mountain of fire: what is thrown on it burns
	taihua: at( 'Taihua', 201, 25.9 ),                      // cut four-square, five thousand fathoms, no bird or beast lives on it
	xiaoci: at( 'Xiaoci', 193, 24.9 ),                      // white jade above, red copper below
	mishan: at( 'Mishan', 213, 27.6 ),                      // where the jade boils up as a white cream
	daze: at( 'Daze', 309, 8.7 ),                           // the great marsh where birds shed their feathers
	heshan: at( 'Heshan', 321, 14.5 ),                      // the mountain with five bends, nine waters meet in it
	jishi: at( 'Jishi', 296, 23.7 ),                        // the stones that Yu piled up, and the river goes in under them
	shimen: at( 'Shimen', 309, 19.9, true ),                // the gate of stone that the river comes out of
	heshui: at( 'Heshui', 296, 16.1 ),
	congji: at( 'Congji', 308, 23, true ),                  // the deep where the river's lord rides two dragons
	langya: at( 'Langya', 326, 27.1, true ),                // the terrace in the sea
	fajiu: at( 'Fajiu', 261, 19.6 ),                        // where the jingwei carries wood and stones from
	huaijiang: at( 'Huaijiang', 243, 25.7 ),                // the level garden of the lord of heaven
	jizhou: at( 'Jizhou', 283, 12.6 ),                      // the field where the daughter of the sky fought
	zouwu: at( 'Linshi', 275, 23.1 ),                       // the woods of the five-coloured tiger
	duguang: at( 'Duguang', 149, 16.1 ),                    // all grains grow there of themselves; it is the middle of heaven and earth
	fengshi: at( 'Fengshi', 159, 18.1, true ),              // three hundred miles four-square, with a mountain in its middle
	shushu: at( 'Shushu', 158, 23.5, true ),                // where the murderer is bound to a tree
	zhaoshan: at( 'Zhaoshan', 141, 20.1, true ),            // where one climbs to heaven and comes back
	dongting: at( 'Dongting', 121, 16.1 ),                  // where the daughters of the lord go about
	jiuqiu: at( 'Jiuqiu', 122, 5.1, true ),                 // nine hills with water round them
	basheshan: at( 'Basheshan', 101, 13.5, true ),          // the bones of an elephant, and who ate it
	fengshan: at( 'Fengshan', 124, 21, true ),              // nine bells that know when frost falls
	jingshan: at( 'Jingshan', 106, 20.1 ),
	zhaoyao: at( 'Zhaoyao', 117, 26.1 ),                    // the first mountain of the book, above the western sea; much cinnamon grows there
	danxue: at( 'Danxue', 91, 30.3, true ),                 // the cinnabar cave; a bird lives there as a cock in five colours
	leize: at( 'Leize', 63, 13.5 ),                         // the marsh of thunder
	qingqiu: at( 'Qingqiu', 46, 23.9 ),                     // on its sunny side is jade, on its shady side blue earth
	kuaiji: at( 'Kuaiji', 49, 19 ),                         // four-square, gold and jade on it
	hengshan: at( 'Hengshan', 65, 26 ),
	xiongshan: at( 'Xiongshan', 24, 20.3 ),                 // its cave opens in summer and shuts in winter
	wangzi: at( 'Wangzi', 23, 11.4, true ),
	xiuyu: at( 'Xiuyu', 2, 5.2, true ),                     // the board on which the lord plays
	longzhi: at( 'Fuli', 4, 20.6 ),                         // the mountain of the nine-headed fox
	qingyao: at( 'Qingyao', 353, 10.6 ),                    // the secret city of the lord of heaven
	taishan: at( 'Taishan', 342, 20.5 ),                    // jade on it and gold below
	chaoyang: at( 'Chaoyang', 344, 27.3 ),                  // the valley of the morning sun; its god is lord of the waters
	yujiao: at( 'Yujiao', 16, 29, true ),                   // the earth that grows of itself
	hongni: at( 'Hongni', 3, 27.6, true ),                  // the rainbows, each with two heads
	// --- beyond the eastern sea
	penglai: at( 'Penglai', 341, 36.5, true ),              // a mountain in the sea
	daxie: at( 'Daxie', 342, 44.3, true ),
	guye: at( 'Guye', 350, 37.5 ),                          // no grass and no trees, much water
	tanggu: at( 'Tanggu', 3, 37.5, true ),                  // ten suns bathe there
	liubo: at( 'Liubo', 355, 40.5, true ),                  // seven thousand miles out in the sea; on it is a beast as an ox with one foot
	dahe: at( 'Dahe', 23, 36.5, true ),                     // the gulf without a floor
	dushuo: at( 'Dushuo', 12, 40.1, true ),                 // the peach tree whose boughs wind three thousand miles, and the gate of ghosts
	daren: at( 'Daren', 31, 45, true ),                     // the hall of the great people
	hexu: at( 'Hexu', 22, 46 ), mingxing: at( 'Mingxing', 11, 45 ), juling: at( 'Juling', 0, 46 ), nieyao: at( 'Nieyao', 348, 44.5 ), yitian: at( 'Yitian', 336, 45.5 ), heming: at( 'Heming', 330, 47.5 ), // where sun and moon come out
	youdu: at( 'Youdu', 322, 41.5 ),                        // the dark capital, where the black water rises
	feidi: at( 'Feidi', 325, 37.3 ),                        // the waste of the one-eyed ox: where it goes, water dries and grass dies
	fuyu: at( 'Fuyu', 313, 49.4, true ),                    // the tomb of Zhuanxu
	xiongli: at( 'Xiongli', 314, 56.9, true ),              // the mound at the corner of the wilds where the winged dragon lives
	// --- beyond the northern sea
	zhongshan: at( 'Zhongshan', 271, 39 ),                  // who lives there opens his eyes and it is day
	tiangui: at( 'Tiangui', 270, 46.5 ),                    // the pole of the north; the sea flows in at the north of it
	zhangwei: at( 'Zhangwei', 251, 43.5 ),
	pingqiu: at( 'Pingqiu', 250, 36.8, true ),              // two mountains with a high valley between, and two hills in that
	xunmu: at( 'Xunmu', 259, 27.2, true ),                  // a tree a thousand miles long
	kuafu: at( 'Kuafu', 295, 32.9, true ),                  // he ran a race with the sun
	denglin: at( 'Denglin', 302, 37.5 ),                    // and his stick became a wood
	// --- beyond the western sea
	buzhou: at( 'Buzhou', 221, 41.5 ),                      // the mountain that does not close
	qiongqi: at( 'Gui', 213, 34.7 ),                        // where the winged tiger eats men, from the head
	fangshan: at( 'Fangshan', 205, 41.9 ),                  // the gate by which sun and moon go in and out
	yushan: at( 'Yushan', 192, 37.2 ),                      // the mountain of jade, where the queen of the west lives
	lingshan: at( 'Lingshan', 184, 30.4 ),                  // ten shamans go up and down there, and a hundred herbs are on it
	yumen: at( 'Yumen', 180, 37.5 ), xuanyuan: at( 'Xuanyuan', 166, 37.3 ),
	sanwei: at( 'Sanwei', 157, 38.3 ),                      // three green birds live there
	liusha: at( 'Liusha', 140, 39 ),                        // the running sands
	changyang: at( 'Changyang', 144, 43.5, true ),          // the head of him who fights on without it is buried there
	woye: at( 'Woye', 128, 40 ),                            // phoenixes' eggs are its food and sweet dew its drink
	tianshan: at( 'Tianshan', 127, 47.6, true ),            // on it a god as a yellow sack, who knows song and dance
	tianmu: at( 'Tianmu', 139, 56, true ),                  // the field where the nine songs were brought down
	longshan: at( 'Longshan', 197, 42 ), riyue: at( 'Riyue', 187, 43 ), aoju: at( 'Aoju', 173, 42.5, true ), changyangxi: at( 'Changyangxi', 163, 43 ), dahuang: at( 'Dahuang', 154, 44.5 ), // where they go in
	yanzhou: at( 'Yanzhou', 167, 44.7, true ),              // the island of the birds that sing
	// --- beyond the southern sea
	cangwu: at( 'Cangwu', 88, 43.8 ),                       // the hill where Shun is buried, in the sun
	congyuan: at( 'Congyuan', 81, 46, true ),               // the deep where Shun bathed
	shilin: at( 'Shilin', 104, 41 ),
	tiantai: at( 'Tiantai', 97, 36.5 ),                     // the sea runs into it
	wushan: at( 'Wushan', 69, 42.8 ),                       // the medicines of the lord, eight rooms of them
	songshan: at( 'Songshan', 75, 42.8, true ),             // the shackles that Chiyou threw off became a maple wood
	junshan: at( 'Junshan', 77, 35.2, true ),
	ganyuan: at( 'Ganyuan', 56, 40.4, true ),               // where Xihe bathes the suns
	shouhua: at( 'Shouhua', 97, 40.7, true ),               // where Yi shot him with the chisel teeth
} as const satisfies Record<string, Told>;
export type PlaceName = keyof typeof PLACES;

/** Where a place lies, metres from the middle of the world. */
export const whereIs = ( { way, far }: Pick<Told, 'way' | 'far'> ): [ number, number ] => [ 1000 * far * Math.cos( way * Math.PI / 180 ), 1000 * far * Math.sin( way * Math.PI / 180 ) ];

/** What the great beasts keep to themselves: who, where, and how strong the spring of spirit energy is that it lies on. `seeks`: the book names no one place on this land, and it takes the best of a wide country: tall ground, bare ground, or woods. */
export const LORDS: readonly { place: PlaceName; beast: string; spring: number; seeks?: 'tall' | 'waste' | 'open'; reach?: number }[] = [
	{ place: 'kunlun', beast: 'luwu', spring: 1 }, { place: 'jiumen', beast: 'kaiming', spring: 1 }, { place: 'zhongshan', beast: 'zhulong', spring: 1 }, { place: 'xiongli', beast: 'yinglong', spring: 1 },
	{ place: 'danxue', beast: 'phoenix', spring: 1 }, { place: 'tianshan', beast: 'dijiang', spring: 1 }, { place: 'tanggu', beast: 'jinwu', spring: 1 }, { place: 'zhongdi', beast: 'xiangliu', spring: 1 },
	{ place: 'huaijiang', beast: 'yingzhao', spring: 1 }, { place: 'chaoyang', beast: 'tianwu', spring: 1 }, { place: 'leize', beast: 'leishen', spring: 1 },
	{ place: 'tiangui', beast: 'jiufeng', spring: 1, seeks: 'tall', reach: 6000 },
	{ place: 'qingqiu', beast: 'jiuwei', spring: 0.7 }, { place: 'jishi', beast: 'taotie', spring: 0.7 }, { place: 'liubo', beast: 'kui', spring: 0.7 }, { place: 'ruoshui', beast: 'yayu', spring: 0.7 },
	{ place: 'taihua', beast: 'feiyi', spring: 0.7 }, { place: 'basheshan', beast: 'bashe', spring: 0.7 }, { place: 'woye', beast: 'qingluan', spring: 0.7 }, { place: 'cangwu', beast: 'yanwei', spring: 0.7 },
	{ place: 'qiongqi', beast: 'qiongqi', spring: 0.7, seeks: 'tall', reach: 8000 }, { place: 'xiaoci', beast: 'zhuyan', spring: 0.7, seeks: 'tall', reach: 5500 }, { place: 'feidi', beast: 'fei', spring: 0.7, seeks: 'waste', reach: 7000 },
	{ place: 'longzhi', beast: 'longzhi', spring: 0.7, seeks: 'tall', reach: 5500 }, { place: 'zouwu', beast: 'zouwu', spring: 0.7, seeks: 'open', reach: 7000 },
];
/** Springs at places that no great beast keeps to itself. */
export const SPRINGS: readonly [ PlaceName, number ][] = [ [ 'yushan', 0.5 ], [ 'sanwei', 0.5 ], [ 'qingyao', 0.5 ], [ 'xuanyuan', 0.5 ], [ 'youdu', 0.5 ], [ 'buzhou', 0.5 ], [ 'jiujing', 0.9 ] ];

// The countries of the book. Those of the lands beyond the seas stand in it in rings, each to the north, or to the east, of the one
// before it, and that is how their bearings come about. One country is one place here, a small walled town or a large village:
// of each the book has a line or two and one thing that is its own.
const land = ( name: string, way: number, far: number, tells: string, wide = 350 ): Told & { tells: string; wide: number } => ( { name, way, far, tells, wide } );
export const NATIONS: Readonly<Record<string, Told & { tells: string; /** how far it would like to reach, metres */ wide: number }>> = {
	junzi: land( 'Junzi', 13, 28.3, 'they wear caps and swords, have two striped tigers beside them, and give way to one another', 420 ),
	qingqiu: land( 'Qingqiu', 46, 23.9, 'they eat the five grains and wear silk; foxes with nine tails live near', 380 ),
	heichi: land( 'Heichi', 7, 36.3, 'black of teeth; they eat rice, and snakes with it' ),
	yushiqie: land( 'Yushiqie', 344, 38, 'black; a snake in either hand, a green one at the left ear and a red one at the right' ),
	maomin: land( 'Maomin', 334, 44.9, 'hair grows on all of their bodies', 250 ),
	daren: land( 'Daren', 31, 45, 'great people, who sit and hew boats; their market is called a hall', 450 ),
	xiaoren: land( 'Xiaoren', 22, 46, 'small people, nine inches tall', 220 ),
	yumin: land( 'Yumin', 46, 40, 'long of head, and feathers grow on them', 250 ),
	luanmin: land( 'Luanmin', 48, 43.4, 'their young come out of eggs', 250 ),
	changbi: land( 'Changbi', 61, 47.4, 'they fish in the sea with long arms, a fish in either hand', 260 ),
	zhourao: land( 'Zhourao', 63, 43.8, 'short and small, with caps and belts', 260 ),
	busi: land( 'Busi', 77, 43.5, 'black; they live long and do not die' ),
	zhi: land( 'Zhi', 103, 42.6, 'they wear what they have not woven and eat what they have not sown; the phoenix dances there' ),
	sanmiao: land( 'Sanmiao', 99, 36.9, 'they go one behind the other' ),
	womin: land( 'Womin', 128, 40, 'they eat the eggs of phoenixes and drink sweet dew', 400 ),
	zhangfu: land( 'Zhangfu', 147, 36.9, 'all of them men, with caps and swords' ),
	xuanyuan: land( 'Xuanyuan', 166, 37.3, 'who dies young there has lived eight hundred years', 400 ),
	nvzi: land( 'Nvzi', 176, 34.6, 'all of them women, with water round them', 300 ),
	wuxian: land( 'Wuxian', 184, 30.4, 'shamans, a green snake in the right hand and a red one in the left; they go up to heaven from there', 280 ),
	baimin: land( 'Baimin', 198, 39.5, 'white of body, their hair hangs loose', 300 ),
	sushen: land( 'Sushen', 220, 39.4, 'they have a tree whose bark is their clothes when a good ruler comes', 300 ),
	changgu: land( 'Changgu', 220, 46.2, 'long of leg, their hair hangs loose', 250 ),
	nieer: land( 'Nieer', 280, 33, 'they hold their ears in both hands and have two striped tigers; they live out in the water of the sea', 250 ),
	kuafu: land( 'Kuafu', 295, 32.9, 'great of body, a green snake in the right hand and a yellow one in the left', 300 ),
	quanrong: land( 'Quanrong', 224, 28.3, 'men as hounds; they have a white horse with a red mane', 300 ),
	diren: land( 'Diren', 214, 5.4, 'the face of a man and the body of a fish, without feet', 250 ),
	ba: land( 'Ba', 113, 11.4, 'black snakes with green heads live west of it, that eat elephants', 420 ),
	fengshi: land( 'Fengshi', 159, 18.1, 'its town is three hundred miles four-square, with a mountain in the middle', 420 ),
};

/** The trees and herbs that have one home in the book: what grows ( game/content/plants ), near which place, and how far round that it may look for ground. `by`: what it has to stand by. */
export const HOLY: readonly { plant: string; way: number; far: number; reach: number; by?: 'river' | 'sea' | 'slope' | 'high' }[] = [
	{ plant: 'jianmu', ...PLACES.jianmu, reach: 2500 },
	{ plant: 'fusang', ...PLACES.tanggu, reach: 1500, by: 'sea' },
	{ plant: 'xunmu', way: 292, far: 21, reach: 2500, by: 'river' },                      // above the river, to the north-west
	{ plant: 'ruomu', way: 214, far: 26.5, reach: 2500, by: 'river' },                    // between the black water and the green
	{ plant: 'sanzhu', ...PLACES.leize, way: 88, far: 19, reach: 3000, by: 'river' },      // on the red water
	{ plant: 'langgan', way: 234, far: 10.6, reach: 900 }, { plant: 'busi', way: 236, far: 18, reach: 1500 }, { plant: 'muhe', ...PLACES.kunlun, reach: 1800, by: 'high' }, { plant: 'shatang', way: 222, far: 19, reach: 2000, by: 'slope' },
	{ plant: 'migu', ...PLACES.zhaoyao, reach: 2500, by: 'slope' }, { plant: 'zhuyu', ...PLACES.zhaoyao, reach: 2500 },
	{ plant: 'dinu', way: 70, far: 24, reach: 2500, by: 'slope' },                        // the mountain west of Heng
	{ plant: 'yaocao', way: 2, far: 9, reach: 2500, by: 'slope' }, { plant: 'jiarong', way: 4, far: 13, reach: 2500, by: 'slope' }, // east of the board, in one row of mountains
	{ plant: 'denglin', ...PLACES.denglin, reach: 2500 }, { plant: 'fengmu', ...PLACES.songshan, reach: 1500 }, { plant: 'dijun', ...PLACES.fuyu, reach: 2000 }, { plant: 'old-peach', ...PLACES.yushan, reach: 2500 },
];
