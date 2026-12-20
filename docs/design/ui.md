# Game UI (蜃光, "mirage light")

The interface of the game, the page at `/`: what the player sees over the scene, built in
`packages/game/ui/` (`GameUi.ts` and its parts) and, for the screens around play,
`packages/game/front/`. This page is its spec: each decision says what it is, why, what to
avoid and how it shows on screen. How the code gets there is in each module's header comment. The
game behind it: [Game design](game-design.md).

- [Scope now](#scope-now)
- [Principles](#principles)
  - [Screen and world](#screen-and-world)
  - [Veils](#veils)
  - [Palette](#palette)
  - [Colour vision](#colour-vision)
  - [Type](#type)
  - [Words](#words)
  - [Button states](#button-states)
  - [Keyboard and screen readers](#keyboard-and-screen-readers)
- [Components](#components)
  - [Top row](#top-row)
  - [Pointing and selecting](#pointing-and-selecting)
  - [The information card](#the-information-card)
  - [Items](#items)
  - [Marks](#marks)
  - [Explanations](#explanations)
  - [Alerts](#alerts)
  - [Minds unreachable](#minds-unreachable)
  - [Events](#events)
  - [近事, the day's words](#近事-the-days-words)
  - [Words and thoughts over heads](#words-and-thoughts-over-heads)
  - [传音, the speak bar](#传音-the-speak-bar)
  - [Build bar](#build-bar)
  - [纪事, the record](#纪事-the-record)
- [The front end](#the-front-end)
  - [Loading](#loading)
  - [Title](#title)
  - [Pause](#pause)
  - [Settings](#settings)
- [Motion](#motion)
- [Ink](#ink)
- [Rules for the code](#rules-for-the-code)

## Scope now

- **Build the framework, not the content.** The game's buildings, resources and record entries are
  not settled, so every list the interface shows is data (a table of rows): the build bar's roster,
  the resources its costs name, the weather kinds, the record's kinds of entry, the icons. Later
  work only adds rows; adding a building, a resource, a weather kind or a record entry never
  touches the components. Each list ships with a few placeholder rows that show every state the
  component draws (buildable, not yet buildable, short of a material, no icon yet).
- **Out of scope for now**: a sound page in the settings (the game has no sound yet); a gamepad;
  the placement of any building in the world but the chest (it belongs to the 3D scene:
  `packages/game/Placement.ts`); telling time in 时辰 (the clock reads `08:00` until that is
  decided). The English page is a full translation, kept complete with the Chinese
  (`packages/game/ui/i18n/i18n.ts`), and laid out with the Chinese page's measures, untuned.
- **No save menu.** The player has no save or load control and no sign that the game was saved.
  The app saves the game itself and resumes it when the page loads (`packages/game/save.ts` says
  when); the title's 继续 is that resume.
- **The islanders' minds**: in a player's page the islanders think with their body and brain, the
  models asked by the server the page came from; the test mode and an automated browser play with
  the stand-in (`packages/game/sim/standin.ts`), which has no mind to answer with
  (`packages/game/LiveMinds.ts`; [Minds unreachable](#minds-unreachable)). On the dev server only,
  the `scriptedMinds` URL option gives the islanders minds that speak and think from a script
  (`packages/game/ScriptedMinds.ts`), to build and judge what follows without a model.
- **Weather**: only the kept weathers are shown, because the auto-weather chain picks only them
  (`packages/render/sky/Weather.ts`): 晴 (clear) and 少云 (fair), each with a night face (the moon).
  多云 and 阴 (the parked cloudy and overcast) keep their rows, 多云 with its night face (the moon
  behind cloud), so a parked sky loaded by name still has a kind to show as. The other parked kinds
  (雨, 风暴, 雾) join as rows when their weathers return.
- **Resources**: bamboo (竹) is a material.

## Principles

The interface is a mirage over the sea: hidden in mist until needed, then it surfaces.

- **Chinese** is the language the interface is designed and written in. Another language is a
  translation of every word. An English version is made separately; avoid mixing it with the
  Chinese once released.
- **No frames.** No borders, boxes or panels. A soft mist shadow (黛 at low alpha, blurred) holds
  the text up off the scene. Behind it a veil dims the scene ([Veils](#veils)).
- **Every line is a brush stroke**: a sharp entry, a full middle, a tapering exit and a slight
  curve. Icons, dividers, bars, rings and leader lines all follow it. Within one figure, keep the
  weight contrast (a solid axis against a faint paper edge). Strokes are drawn in code, their width
  varying along the path, and the long ones are inked as a brush leaves them ([Ink](#ink)).
- **Icons are the buttons**: white line art with no label on the button (`aria-label` names it for
  screen readers). On hover the icon turns 精白, with a faint stroke rising beneath it.
- **No ornaments**: no corner pieces, dots, glints or extra connecting lines.
- **Go deeper, not wider**: each layer says one thing more, and nothing lists everything at once.
  At rest, only what is urgent shows over a head; the pointer lights a thing up and names it; a
  click opens its card; the pointer on the card explains a piece; the name opens the record.
- **Status is a thin brush bar** with a white icon before it and no number: its exact value is in
  its explanation. The bar's fill blends from its own colour to 朱 as it runs low toward its
  danger line, the same 朱 for all.
- **One colour means one grade everywhere**: 朱 someone in danger now, 墨 what cannot be undone (a
  death, on an ink ground under 缟), 金 what the islanders achieved, 缟 the rest
  ([Events](#events)). Running low has no colour of its own. The icons over a head, the card, the
  events and the record agree.
- **An icon is for what can turn urgent** or must be told at a glance. What only informs (the
  attributes) is a word and a number.
- **An item is its picture**, not an icon: the thing itself as it lies on the island
  ([Items](#items)). Icons stay for states (hunger, thirst, cold, a fire out) and for buttons.
- **Numbers are exact** where they show: `08:00`, a need of `74`, progress in percent. The islanders
  perceive numbers too, so the player reads what they read.
- **Calligraphy only for big moments**: the day (第一日), names and the record's title.
  Everything else is in the running text.
- **Only the player's voice is 精白**; every other white is 缟.

### Screen and world

The player watches the island from behind the screen, as its maker, and the camera is their eye.
So what is about the whole island, or the player's to work, stays on the screen: the top row, the
weather, the events, the speak bar, the build bar, the record and the explanations. What belongs to
one islander or one thing stands in the world, in the camera's perspective: its highlight, its
card, the icons over a head, the speech, and the words in flight: an islander's to whom they said
them, and the player's, which leave the screen and fly into the world to the listener.

- Nothing in the scene hides the interface, what stands in the world included: words and cards pass
  in front of trees. An islander behind a tree shows through it as a faint shape while highlighted.
- What stands in the world is sized from its place on screen within limits, so a far islander's
  words and card stay readable.

### Veils

A veil holds what is behind words down so they read, and no shape of it is seen
(`packages/game/ui/Veil.ts`).

- It puts the scene's brightness through a tone curve: highlights come down (white sand to a middle
  grey), darks stay as they are. The colour is scaled by the same share, never curved channel by
  channel, which turns sunlit sand green and moonlit sand brown.
- It falls to nothing over a wide smooth edge. Under a card and an explanation the scene is also
  blurred a little; at the screen's edges it is not, since a blurred strip of meadow reads as fog.
- Avoid a fixed dark pool: on bright ground it reads as a smudge, in a grove as a black patch.

### Palette

The colours are Chinese traditional colours. Their values are written once, in
`packages/game/ui/Palette.ts`.

| Colour | Role |
| --- | --- |
| 缟 gao | the main white: text and icons |
| 月白 yuebai | the sheen inside a white |
| 精白 jingbai | the player's words only |
| 黛 dai | the mist shadow under text |
| 苍 cang | labels and inactive choices |
| 金 jin | the stroke under what is chosen, and what the islanders achieved (a feat) |
| 杏黄 xinghuang | the satiety bar |
| 霁青 jiqing | the hydration bar |
| 丁香 dingxiang | the energy bar |
| 晴蓝 qinglan, 丹 dan | the cold and the hot end of the temperature's scale |
| 天水碧 tianshuibi | the shallows on the loading screen's map |
| 象牙 xiangya | sand on the loading screen's map |
| 竹青 zhuqing | a tree's bar; meadow on the loading screen's map |
| 朱 zhu | someone in danger now: the alerts over a head, a bar at its danger line, their events; shortages |
| 墨 mo (漆黑) | what cannot be undone, a death: an ink ground under 缟 |

Large words take a gradient (精白 to 缟 to 月白) with a hairline 黛 shadow; small text is flat 缟.

### Colour vision

The settings' 色盲模式 replaces the state colours that a colour-blind player would confuse, in play
and in the menus alike. The need bars are equally light, so a dichromat could not tell some of them
from each other, nor a bar from one that has run low.

| Mode | Replaces |
| --- | --- |
| 红色盲, 绿色盲 (red-green) | 朱 with 雪青 for danger and shortages, 杏黄 with 琥珀 for satiety, 霁青 with 碧色 for hydration, 丁香 with 蕈紫 for energy, 丹 with 琥珀 for the hot end |
| 蓝色盲 (blue-yellow) | 杏黄 with 缃色 for satiety, 丁香 with 雪青 for energy |

- Each pair of state colours stays clearly apart under the simulated vision and under normal vision,
  so a player who shares the screen still reads them (`tools/game/verify-palette.mjs` holds the
  measure): danger from the grades' other colours and from each need bar it turns, the bars from
  each other.
- 墨, 金 and 缟, the other grades, are told apart by lightness and form, not hue, so they need no
  replacing: each pair stays clearly apart in lightness under every vision (the same tool).
- The other colours stay: the whites, 黛 and 苍 are told apart by lightness and place, and the
  loading screen's map is not a state. 金's two uses never meet: a thin stroke under what is chosen,
  and a feat in the events.
- Avoid a full-screen filter in place of it: the game's colour coding is in the interface, which a
  filter on the scene does not reach.

### Type

The type has three layers:

- **Calligraphy**: Ma Shan Zheng (马善政, OFL) for the day, names and the record's title.
- **Running text**: LXGW WenKai GB (霞鹜文楷 GB, OFL), loaded in slices by `unicode-range`, so a
  page loads only the slices its characters need: the islanders may say anything.
- **Numerals and Latin**: our own brush fonts, drawn with the icons' brush (`PonlaiBrush.woff2`
  for text, `PonlaiBrushDisplay.woff2` from 24 px up, in `public/fonts/`). They come first in every
  font stack and cover only digits, Latin and the middle dot, so every digit and Latin letter in any
  text switches to the brush while Chinese falls through to the fonts after them. Their figures are
  tabular, so a changing number never shifts its neighbours.

Avoid faked bold or italic: the browser never synthesises a style (`font-synthesis: none`).
Labels are 苍, with wider letter spacing. The declarations and the stacks are in
`packages/game/ui/ui.css`.

### Words

- Write what the player reads as games do: modern standard language, short, neutral in tone. A state
  is a noun or a short phrase (休息中, 体温过低), an effect names what changes (移动和工作速度降低),
  a fix says what to do (进食可以恢复).
- Avoid speech and dialect (歇着, 身子, 手越巧), literary words and jokes. The calligraphy and the
  names of the world's own things (蓬莱) carry the style, not the sentences. The interface's own
  parts have plain names: 纪事 (the record), 近事 (the day's words), 传音 (the speak bar: only the
  player speaks across the island), 意图 (what an islander means to do).
- Use one word for one thing everywhere: 健康, 饱食, 水分, 精力, 体温, 移动速度, 工作速度, 负重.
- Avoid a number in an explanation that the thing it explains shows already.

### Button states

Normal (缟), hover (精白, with a faint stroke beneath), pressed (it sinks and dims), disabled
(faint, no pointer), selected (one 金 stroke beneath). In a set of exclusive choices (pause and
play), the current one is 缟 and the others 苍.

### Keyboard and screen readers

- Every control takes the keyboard's focus and has an `aria-label`.
- The keyboard's focus shows as the pointer's hover does (精白, the stroke beneath), never as a
  frame, which the interface has none of.
- While the record is open, no key but its own reaches the page.
- Text fits its longest likely value at 1920 x 1080 CSS pixels.

## Components

### Top row

At the left, the day and time (`第一日` in calligraphy, `08:00` in the brush numerals), then pause
and play, with no speed control, since the game runs at one speed. At the centre, the weather. At
the right, the record's scroll icon (纪事). There is no row of the island's resources: items are
where they lie, in a bag, a chest or on the ground, and the game is fine-grained enough that a
count for the whole island would mislead.

#### Weather forecast

- It reads as a phone's hourly forecast: the weather now as a large icon with the air's temperature,
  a divider, then five columns, every third hour of the day, each its hour, its weather and its
  air. It opens nothing more.
- The live "now" icon is one drawing in parts that morphs when the weather turns: a cloud slides
  in and the sun shrinks behind it through a mask; at sunset the sun sinks and the moon rises.
- As an hour comes, its column leaves at the left, the others move up and a new one enters.
- The forecast is the weather's own future, not a guess: it is the game's weather read ahead,
  which is seeded, so the future is known and stays the same across a save and its load
  (`packages/game/sim/weather.ts`). It counts in game hours.

### Pointing and selecting

- The pointer lights up an islander, a building, items on the ground, a tree, a shrub, an outcrop or
  a bamboo grove, faintly and at once, with its name and one line beside it: beside an islander's
  head, else beside the pointer. The meadow's plants and the ground answer nothing.
- Avoid a wait before the light or the name: it reads as lag. A pointer crossing a wood lights each
  tree it is on, one at a time, and the name changes in place.
- What grows as one stand is one thing (a bamboo grove, by any of its clumps): it lights up, is
  selected, is marked and shows its card whole. The rules say what grows so
  (`packages/game/sim/resources.ts`, `patchOf`); trees, shrubs and outcrops stand alone.
- The pointer meets a plant by its shape, its stem as the wind bends it and its crown, so what lights
  up is what lies under the pointer (`packages/island/world/ResourceHighlight.ts`).
- A click selects it: its light grows to the full one and its card opens. A click elsewhere or Esc
  lets go. A selected islander is also the one the player's words go to; Shift and a click adds
  another listener, or takes one out ([传音](#传音-the-speak-bar)).
- **The highlight is light on the thing itself** (`packages/render/post/Highlight.ts`): its own
  pixels grow brighter and keep their texture, more so toward the silhouette, with a faint wide
  glow. A grove takes less of it than a lone tree, so its stems and leaves keep their colours. Avoid
  an outline: a thin pale line reads as a sticker's edge, and on leaves as noise.

### The information card

The card is one flat upright sheet that stands on the island beside what it speaks of
(`packages/game/ui/Card.ts`).

- It opens facing the viewer and keeps its heading in the world as the camera goes round, so its
  depth is the place's own; past a limit it turns along, to be read. Avoid any turn or fold for
  show. It follows an islander, and stays still while the pointer is on it.
- Everything lies on two lines: the icons on one, what each says on the other. From the top: the
  name, with the illness icon beside it; what they are doing; what they mean to do (意图, a small 苍
  word on the icons' line, then the whole of what their mind last wrote, two lines at most, the
  rest shown while the pointer is on it; no row until their mind first writes one); health,
  thicker; satiety, hydration and energy; the body's temperature; what they carry, each kind in its
  cell ([Items](#items)).
- **The temperature** has two ends, not a full and an empty: a thermometer, then a bar coloured from
  cold (晴蓝) through 缟 to hot (丹), with a short stroke where the islander stands. Normal is the
  middle.
- **A thing's card** has the same shape, smaller: items in their cells; a chest's room taken and
  what it holds; a tree's size among its kind (a young tree growing back after it was felled, the
  size it has now); a grove's culms, all its clumps' together; what a resource of the land gives now
  (a grove, all of it), each item in its cell. Its line says who is building, bringing materials,
  gathering, felling or on the way, else what it waits for (等待采集, 等待材料, 等待建造); a bed's, who
  is asleep in it, else what it is for.
- **A facility** (a campfire) is drawn by what it runs on, its supply, not by what it is: a gauge of
  what it holds of the supply against the most it holds, led by the supply's icon (fuel: a flame
  over crossed sticks); the pointer on it explains how long that lasts. Its line says 燃烧中 or
  已熄灭, else who is adding fuel or on the way (等待添柴 while it is marked); while it is out, the
  supply's out icon stands in 缟 beside its name. Then each item that gives the supply in its cell,
  with what the island has of it in its chests and on the ground (a kind the island has none of
  faint, its count 0 in 苍). Its action is 添柴, which marks it to be fed until full, and once
  marked 取消. The supplies' icons and words are data (`packages/game/ui/data/supplies.ts`), so a
  facility that runs on another supply has its own gauge, icons and words from one row there. A
  lit campfire shows a low flame among its sticks; one out, cold stones and ash.
- **A site** waiting for materials shows what it still needs, each material in its cell with its
  count (what it needs less what was brought). A count turns 朱 where the island lacks it: more is
  needed than lies in the chests and on the ground. Once it
  has them all, it shows its progress instead, so a site waiting reads apart from one being built.
- **Actions**: last, what the player can do with the thing, each a button of an icon and a word on
  the icons' line, set apart from the counts above by a little air and a short faint stroke beneath
  it at rest, which hover and focus lengthen and light ([Button states](#button-states)). A
  resource of the land offers one per way of taking from it: its name (采集), which marks it to be
  taken ([Marks](#marks)), and once marked 取消 with the × icon, which clears the mark. The ways,
  their words and icons are data (`packages/game/ui/data/ways.ts`), so a way the rules add shows
  with no change to the card. Where the rules refuse a mark, no action shows, and the reason does
  in 苍 where a few words say it: 暂无可采 (nothing left now), 无法到达 (no way there); a young tree
  says it is still growing (幼树，还在长大) and offers nothing.
- Its name opens the islander's page in the record.
- The card is the last islander clicked's, one added with Shift included
  ([传音](#传音-the-speak-bar)).

### Items

An item is shown as itself: the heap it lies in on the island, drawn small, in a cell of its own
(`packages/game/ui/ItemCell.ts`). The look follows RimWorld's and Oxygen Not Included's item slots,
in the mist's terms.

- **The picture** is the item's own model on the island (`packages/game/view/Pieces.ts`), a small
  heap of it, drawn from one view in one light (`packages/game/view/ItemThumbs.ts`): from a little
  above, the light from the upper left, near enough that a long thing's near end shows larger, and a
  long thing (a log, a culm, a branch) laid along the diagonal so it reads in a small square. A kind
  the rules add has its picture from its row in the models' table, with no drawing of its own. The
  pictures are drawn on the CPU on first use, in milliseconds, so they add no wait to the load.
- **The cell has no frame**: the picture stands on the card's mist with a soft dark shadow under it,
  the count at its lower right in the brush numerals. One kind is one cell; cells run along a row and
  wrap, so many kinds never widen the card. What a holder takes is still its weight: a chest's room
  bar says how full it is, not its cells.
- **A shortage** turns the count 朱.
- **The pointer** on a cell lights the picture and the count (精白; a short count stays 朱) and
  explains it: the item's name, what its place says of it (carried, stored, still needed and
  whether the island lacks it, what a resource gives), what it is good for (吃下能解渴、充饥;
  放进火堆能烧约 40 分钟), and its weight (每个 1.5 公斤，共 3 公斤). The count is on the cell, so it
  is not said again.
- The build bar's costs show each material as its picture too, smaller, beside its count.
- Avoid a frame, a tile or a pale plate behind the picture: the mist holds it, and a plate reads as
  a product's inventory grid.

### Marks

A resource the player marked to be taken carries a small icon of its way of taking (采集: a basket;
砍伐: a log)
standing over it in the world (`packages/game/ui/Marks.ts`), read from the game camera, until the
mark ends. A bamboo grove is marked whole and carries one icon, on the clump pointed at, and once
that is cut on the nearest still to be taken; its card shows 取消.

- It is quiet: 缟 with the mist shadow, sized from its place on screen within limits, with no motion
  but a fade as it comes and goes, so many marks at once stay calm. Over what is pointed at or
  selected it turns 精白, as the thing lights up.
- It stands on the thing, not over it: its foot is three quarters of the way up the thing, at most
  1.5 m above the ground. That is on a shrub's leaves or a stone's top, and on a tree or a clump low
  on the trunk, which from the game camera lies within the crown while the crown's top may be out
  of the frame.
- Avoid a ring or a tint on the thing itself: the highlight is the pointer's and the selection's.

### Explanations

The pointer on a piece of the card, or of the record's page, explains it beside it
(`packages/game/ui/Explain.ts`): its name (a bar's with its exact value), then how it stands now in
one sentence and, only when something is wrong, what puts it right. A word with a fine stroke under
it has an explanation of its own. It says what lasts or is left, never a rate or a formula, and
nothing the rules do not do yet.

### Alerts

What puts an islander in danger stands over the head as 朱 icons, selected or not: a critical
need, too cold, too hot, ill, or near death. They keep one fixed order, never fewer, small and close
in a row on the head ([Words and thoughts over heads](#words-and-thoughts-over-heads)), each with
its own thin dark edge, as the words have, and no dark pool behind the row. What is in danger
decides from the rules' own lines (`packages/game/ui/Body.ts`), so the card (its bars at their
danger line, the illness icon beside the name), the head and the events agree in 朱. Nothing shows
for a need that is only low.

A built facility out of what it runs on (a campfire with no fuel, one just built included) has its
supply's out icon over it in the alerts' place and size but in 缟: it is the island's news, not
someone in danger. It stands at all times while it is so, until someone gives it some
(`packages/game/ui/Outages.ts`).

### Minds unreachable

When the islanders' models cannot be reached (a few failed questions in a row of either model, each
already asked again), the game stops and two lines stand at the top centre over a 黛 mist:
连不上思考用的模型，岛民没法思考 in 朱, then 游戏已暂停，连上后会自动继续
(`packages/game/ui/MindsDown.ts`). When the server that asks them has spent its limit, the lines
say so instead: 思考用的模型花费到了上限（5 美元），岛民没法思考, with the limit, then
游戏已暂停，重启服务器或调高上限后会自动继续. The stand-in never takes over. While they stand, the
pause key and the menu's 继续 do not start the game; once the models answer again the lines fade
and the game goes on as the player last had it, paused or running.

### Events

What the player should know runs down the right edge under the record's icon, the newest at the
bottom (`packages/game/ui/Events.ts`).

- **Four grades**, by what each asks of the player, each its colour and the brush shape round its
  icon, so a glance tells them apart without the colour:

  | Grade | Colour, shape | What | How long it stays |
  | --- | --- | --- | --- |
  | Loss | 缟 on a drop of 墨 | what cannot be undone: someone died | until looked at or cleared |
  | Danger | 朱, a triangle | someone in danger now: a critical need, too cold, too hot, ill, near death | while it is so |
  | Feat | 金, a lozenge | what the islanders achieved: a building finished | until looked at or cleared, or three game hours |
  | News | 缟, the icon alone | the island's news: a fire lit, out (熄灭了) or low on fuel (缺柴) | an hour of game time, or until cleared |

- A new one says its sentence for a few seconds, then folds to its icon; the pointer opens it
  again. A feat's sentence holds a little longer and its icon lights once as it comes, with no more
  ceremony: nothing pops up over the scene.
- The same thing happening to several islanders, or at several places, is one icon with a count,
  and its sentence names them (阿青、小禾口渴; past three, 阿青、小禾等 4 人).
- **A click is a look**: the camera flies to the first it is about and selects them (a building:
  its card opens); each click goes on to the next. A loss or a feat goes once each of its islanders
  or places has been looked at.
- **A right click clears** a loss, a feat or news without a look, as strategy games do. A danger
  cannot be cleared: it stays, gives a small shake, and goes only when what it is about is put right.
- The column holds at most eight. Past that the oldest news goes first, then the oldest feat; a
  loss or a danger is never pushed out.
- What goes or is cleared stays in the record. The sentence has no hint of the clicks: the game has
  no key hints in play.

### 近事, the day's words

The bottom left corner keeps what was said today, to read back: the islanders' words and the
player's, and each islander's intent when it changes (`packages/game/ui/TalkLog.ts`). Nothing else
comes here: what happened is the events' ([Events](#events)), and the record keeps everything and
every earlier day.

- **A row**: who (缟; the player: 你), whom it was said to, small and in 苍 (对阿青, 对岛主; none
  when said to everyone near; over the head, whom is not written), then the words, cut with an
  ellipsis. The player's words are 精白. An intent's row has no whom, and its
  words are smaller, a cooler white and dimmer, as a thought over a head is, so it reads apart from
  words without a label.
- **Dense**: rows lie 20 px apart. A speaker's rows in a row stand under one name, the later ones
  set in a little; the same words said again to the same listeners are one row with ×N.
- **At rest**: the last six rows, each older one a little dimmer. Once the island has been quiet for
  a game hour, they fold away and only 近事 and today's count stay, small and in 苍, so old words do
  not hold the corner. A paused game holds it still.
- **The pointer on it** opens it upward to the whole day, each row with its time, small and light;
  the wheel scrolls it, and the camera keeps still. A new row keeps the place of a player reading
  higher up; at the newest, the list follows it. The pointer on a row shows its words whole.
- A click on a row takes the camera to the islander who said it and selects them.
- **Today only**: a new day starts empty; a game loaded mid-day shows that day's rows, read from
  the record.
- **The veil** under it is smaller and fainter than the other edges' ([Veils](#veils)): a quarter
  ellipse from the screen's corner through a faint curve, so it is no grey patch on white sand; each
  row carries a tighter dark shadow of its own.

### Words and thoughts over heads

Only three things stand over a head: the alerts, words said and thoughts. Words and thoughts take
turns, one thing at a time (`packages/game/ui/People.ts`).

- **A stack on the head**: everything stands over the crown as drawn, wherever the pose puts the
  head (standing, sitting, lying), offset along the screen's up so the camera's pitch never squeezes
  the gaps. Bottom up: the alerts' row, only while there are alerts, then the line (words said, or a
  thought). What is not there takes no room: with no alerts the line sits on the head; with them the
  row sits on the head and the line on the row. When the row comes or goes, the line eases to its
  new place in about a fifth of a second, never jumping. A line that would lie on a neighbour's
  alerts rises over them, by at most a row.
- **Sized by the figure**: every size is a share of the figure's standing height on screen, within
  limits, so the stack keeps its proportions at every distance: the air between the layers 0.06 of
  it (2 to 5 px), an icon 0.24 (11 to 16 px), the words 0.4 (16 to 24 px). A thought is smaller (at
  least 14 px). From afar the words have a wider dark under them, and a line holds up to a third
  longer.
- **One thing at a time**: words said, or a thought, never stacked. A thought waits for the words
  said before it to go; a newer line takes the place of one that has not come out yet.
- **One thing in one spot**: words never climb over other words. A line whose place another's words
  hold waits to come out until the place is clear; after 6 s it goes only to 近事. Words said waiting
  for a thought make the thought melt at once. What is out keeps its place, and the selected
  islander's line goes first. Two lines out whose islanders walk together melt the thought, else
  the later line, at once. (`UiShared.looks.crowd`: `wait`, or `drop`, which sends such a line to
  近事 at once.) Rows of alerts may overlap, the nearer over the farther; none moves.
- **Clear of the screen's parts**: words that would lie over the top row, a card or the screen's
  top edge move aside by at most a character; with no room they do not show while in the way.
- **Far off, nothing**: an islander whose figure stands under about 18 px on screen (zoomed out past
  the game's distance) has no words over the head, unless selected; the alerts still show.
- **An islander speaks**: the characters pop out above the head one at a time. The line holds 2.5 s
  plus 0.3 s per character. A character comes out of the mouth small and edge on, and swings open to
  face the viewer as it takes its place.
- **Then it melts or flies**: words said to everyone near melt away character by character, each
  rising, turning aside and blurring. Words said to some fly to them: a character leaves about every
  55 ms along an arc bowing upward into the listener's head, following the head as it walks, and
  sinks in, shrinking and fading. To several, the line is cut into runs across the listeners left
  to right as they stand on screen. To the player, the words fly into the speak bar. Toward a
  listener off screen they go a short way and fade, never across the screen. A near listener's
  flight is shorter (about 0.5 s up to 1.3 s, by the way on screen). Whom a line was said to is
  written in 近事 and the record, not over the head.
- **A new line while one shows**: the old one melts quickly, all at once, and does not fly; its
  characters already in the air fly on.
- **A thought**: when an islander's mind writes a new intent (not the same words again), its first
  words are typed out over the head a character at a time, in a form apart from words said, and an
  ellipsis where it is cut; the whole is on the card, in 近事 and in the record. A diary entry or a
  note goes only to the record. By default it is smaller and dimmer than words, in a cooler white,
  up to 16 characters, held 4 s. The form, the number of characters and how long it holds are still
  being compared (`UiShared.looks`, the console's `__PONLAI__.game.ui.looks`): beside the default,
  in brackets in 苍, or smaller and dimmer with two small rings trailing to the head.
- Nothing shows while a mind thinks; the player's words land on the islander and are gone.
- A reaction (a nod, a shake of the head, a smile, a frown) is a row in the record only.

### 传音, the speak bar

The player talks to the islanders in words, through the speak bar at the bottom centre. Only the
player speaks across the island; islanders speak to those near them.

- The bar has brush strokes fading outwards on both sides. It unfolds from the middle as
  characters are typed, holds about 27 characters (560 px) and then scrolls left with a fade. Enter
  sends; the bar stays open, and each character that flies away makes room for the next. The caret
  is a single brush stroke. The placeholder reads 传音.
- **Listeners**: the names above the bar are whom the words go to, side by side; no name is
  everyone. A click on an islander makes them the listener; Shift and a click adds another, or takes
  one out; a click elsewhere or Esc leaves none. One asleep shows dim, with 睡着了 beside the name, so
  the player sees at once that they will not hear.
- **@ in the bar** opens a short list of names over it, narrowed by the letters after the @; a
  click, or the arrows and Enter, adds that name as a click would, and takes the @ and its letters
  out of the line.
- **Typing**: while the player writes, the islanders wait for the words: the bar tells the game at
  each change of the field's text, and that the player stopped when the field empties, loses the
  focus or the page is hidden, or a line is sent; the game stops waiting by itself ten seconds after
  the last character.
- **To one islander, the words fly**: from the first character on, one leaves the bar about every
  0.08 s (pausing a little at punctuation) and travels about 1.3 s along an arc on the listener's
  left into their head, shrinking and fading as it goes. Each character's arc and sway differ a
  little. The end point follows the head every frame, so the words turn when the islander walks.
  Avoid a hit effect: a character sinks into the head and is gone. (The flight is shared with an
  islander's words to a listener: `packages/game/ui/WordFlight.ts`.)
- **The words leave the screen for the world** ([Screen and world](#screen-and-world)): a
  character lifts off the glass toward the player, its top tipping out, then dives into the scene to
  the head, turning in the air as a leaf does.
- **To several, or to everyone**: the line is cut into runs, left to right across the listeners in
  view, and the runs fly at once. With fewer characters than listeners, the outer listeners take
  them. Every listener named thinks at once.

### Build bar

The mallet at the bottom right opens the build bar and closes it again. While the bar is open,
the speak bar fades aside, and an unsent line stays in its field. The bar is two tiers drawn as
brush strokes leftward from the mallet.

- **Groups** (tier 1): a fixed handful, 最近使用 (recently placed) nearest the mallet, a magnifier at
  the far left.
- **Buildings** (tier 2): the chosen group's buildings, in small groups separated by space, with a
  tiny 苍 name under the stroke; the group's name in calligraphy at the head. About 8 are in view
  (600 px), and the rest scroll (the wheel, brush arrows at the ends, ←/→). A fade shows at an edge
  only where more lies that way.
- **Search**: the magnifier or `/` opens it, and it matches name, use, group, small group and
  search words across all groups. Avoid opening it on any key: a Chinese input method would lose
  the first letter.
- **Keys**: 1–9 pick from what is in view. Esc clears the search, then the choice, then closes the
  bar. Enter closes it and returns to talking. The bar's keys come before the speak bar's.
- **Chosen**: the building lifts, with one 金 stroke between icon and line, and its name, use,
  cost (each material its picture: [Items](#items)) and hours float above. A material the island
  lacks (counted in its chests and its piles on
  the ground) shows in 朱, with a line that the islanders will gather it: a shortage informs and
  never stops the placing.

**The roster is data**, one row per building:

| Field | Example |
| --- | --- |
| name | 草棚 |
| group · small group | 住所 · 住 |
| icon | brush line art; the 未绘 ("not drawn") glyph until drawn |
| cost | 木 6, 叶 8 |
| hours | 3 (person-hours: one person 3 h, two about 1.5 h) |
| use | 遮风挡雨，可供 2 人睡眠 |
| search words | 屋, 睡 |
| buildable | not yet buildable: faint and unclickable |

Today's rows (`packages/game/ui/data/buildings.ts`) are an example of scale, not content: their
names and costs are tentative. Placing the chosen building hands over to the game's placement in
the scene.

### 纪事, the record

The record opens from the scroll icon at the top right, over the dimmed, stopped world. The rest
of the interface hides. Esc or × closes it, and ←/→ step the days.

- **Left**: 蓬莱 (the whole island) pinned on top, then every islander who has landed. The list
  scrolls past about 7 names, with no scrollbar; a fade shows at an edge only where more names lie
  beyond.
- **A page** is one column in time order, filtered by whom it is about, never split by kind. Each
  row has the game time, who, and the words (the player's 精白, an islander's 缟) or a deed.
- **蓬莱's page** logs everything that happened and every word said: landings, deaths, buildings,
  needs, hand-overs, reactions and all the words, the player's and the islanders'.
- **An islander's page** is their life from landing on: what they did (not resting or dozing,
  which fill most of a day and say nothing; the same deed again and again, one after another, is
  one row with ×N; one that failed says so), the words they said and
  the words they heard or that were said to them, each intent their mind wrote (in a cooler white,
  dimmer), when they wrote in their diary, noted someone, rewrote a document of their own or
  disabled part of what they may do, and the island's deeds. Beside it, a large brush silhouette
  (the list's person icon drawn big; no portraits), their name, age and four attributes, which
  explain themselves under the pointer. What changes by the hour (health, the needs, the
  temperature) is the card's alone. Landing (登岛) is a log entry.
- **What their mind keeps** is folded under the attributes in four words (自述, 日记, 印象, 行动池);
  a click opens one in the attributes' place and a second click folds it again. 自述 holds the
  three documents they write about themselves under their titles (我是谁, 我从哪来, 我要到哪去);
  日记 what they made of the days they merged, then each entry since by its day; 印象 each note by
  whom or what it is of; 行动池 every row of what they may do, in its sentence, a disabled one dim
  and struck through. What is empty says so.
- It is read-only: the islanders write it, the player reads it.
- **River of days**: one ink drop per day, always seven in view, the rest reached by the wheel,
  brush arrows (shown only where more lie) or ←/→. Days slide in and out, and the chosen day is
  ringed. A person's river starts at their landing. Above a drop stands the day's notable
  happening, in its grade's colour (a death first, in 缟 on ink; a landing as a boat; a building as
  the mallet in 金; a critical need in 朱; 蓬莱 groups landings as N人登岛, with +N for more). The
  day's rows of those kinds take the same colours. Below it stand that day's weather icon and name:
  the kind that held longest that day.

## The front end

The screens around play, in their order: loading, the title, a new world, play, the pause menu,
the settings.
They follow the principles above: no frames, the mist shadow under text, choices as words in 缟
with one 金 stroke under the chosen one and the others 苍, calligraphy for the name and the
screens' headings only. Each choice is a key of the catalogue; the graphics options are data (each
layer's, merged in `app/Graphics.ts`: `packages/render/GraphicsOptions.ts`,
`packages/island/IslandQuality.ts`), so a new option is a row there and its words here.

### Loading

- Before the title alone (a plain visit, which loads no world), a plain dark screen: no name, no
  bar, since nothing there is a world's load. The whole title (its backdrop, the name, the choices)
  comes in together in a short fade once the backdrop's first frame is drawn.
- Loading a world: in the middle the island's map seen from above, its edge dissolving into the
  screen's sea, in a box of fixed size so nothing moves before the map is known or as it fills in;
  the title's own mark, smaller (its calligraphy and gradient with the hairline 黛 shadow, no
  glow), upright beside the box's top left; beneath the box the world's seed and size
  (种子 tide-moon 中), one brush stroke that fills with the load, and one line in 苍: the step under
  way in plain words, with its count where it has one, and the exact percentage. The steps: 准备
  (until the land is known), 生成地形 128 / 331 (the world's chunks; 载入地形 when they come from
  the cache), 启动渲染, 布置天光, 铺展地面, 构建岛屿, 种植草木, 铺开海面, 编译着色器 42 / 97 (the
  warm-up's compiles), 进入世界.
- The map fills in as the world is generated: the land's outline first, faint, then each chunk's
  tile as it arrives, nearest the island view's pivot first, in the colours of its ground (the sea
  天水碧 in the shallows fading into the screen's dark with depth, sand 象牙, meadow 竹青, rock
  苍), lit by its relief. A world from the cache draws whole at once.
- The progress is real: the stroke moves only when a piece of the load completes (a chunk, a stage,
  a compile), each piece at its measured share of the load, and never between and never back. A
  new world and a world from the cache have shares of their own, since reading the chunks takes a
  second where generating them takes most of the wait. Avoid a timer or a spinner: a slow step
  reads as slow.
- The same screen covers a new world, 继续 from the title alone, and the reload a setting asks for;
  the title's choice puts the world's face over the page at once, before the reload.

### Title

- The name 蓬莱 upright (vertical writing) at the left third, large, over a soft 黛 mist; the
  choices beside it: 继续 (only when a save exists), 新游戏, 设置.
- A save this version cannot read (another version of the game or of the world's generator, or
  damaged) shows one line in 朱 under the choices saying so; it is never deleted unseen.
- A visit opens on the title alone, before any world: behind it the open sea and the sky, live, in
  the island's look on a clear afternoon. The camera floats low over the water and drifts slowly,
  the sun to the right of the middle, so its glitter lies away from the name; the waves, the clouds
  and the sun move. No world is generated until the player picks one: 继续 and a new world each
  reload into it, behind the loading screen.
- The title's backdrop before any world is one replaceable part: a pre-rendered loop of the sea is
  meant to replace the live sea, which then stays as its fallback.
- After play's 返回标题, the title stands over the loaded world: the island lives behind it, the sea
  moves, the camera turns slowly round the island, the time of day stands still. 继续 returns to
  play at once.
- Choosing to play sinks the title into the mist and surfaces the game's interface.

### New world

- 新游戏 opens it. The heading 新世界 and a long stroke, then rows in the settings' form: 大小
  (小, 中, 大, each with its flat land's area); 种子, a field whose placeholder says that an empty
  seed is random; then the names, each a field filled with the game's own: 你的名字 (what the
  islanders call the player, 岛主 by default), 岛的名字 (蓬莱), and one row for each islander
  (第一位岛民 and on). A line beneath says the names cannot be changed once the game begins. At the
  foot the keys' hints, 创建 and 返回.
- A name may not be empty, longer than twelve characters, or another person's (the player's and
  the islanders' are all people's names; the island may share one). 创建 then stays: the line
  beneath says which name and why, in 朱, and the focus goes to that field.
- 创建 asks first when a save exists (one slot): the new world replaces it. The question's focus
  starts on 取消, so a second Enter never overwrites the save. A seed and size that name the world
  on screen start over without a reload; any other reloads the page into the loading screen.
- Keys: ↑/↓ between the rows and the foot, ←/→ the size, Enter in a field creates, Esc goes back.

### Pause

- Esc in play, when no part of the interface takes it (a selection, the build bar, the record),
  opens it. The world dims and stands still.
- The heading 暂停 in calligraphy, then 继续, 设置, 返回标题. 返回标题 saves first. Esc resumes.
- Low at the left, the world's seed in figures and its size, with 复制, which copies the seed (or
  selects it where the clipboard is not allowed) and says so for two seconds.

### Settings

The settings read as a game's: pages by subject, one line per setting, its name at the left and its
control at the right. Avoid a line of explanation under a setting: its name and its choices say
what it is.

- A 黛 mist lies over the left and clears to the right, where the live island shows what a change
  does. The heading 设置 with the pages beside it, one long stroke beneath; the rows in one column
  under small 苍 section names; at the foot the keys' hints at the left and, at the right, 恢复默认,
  应用 (only with a change waiting) and 返回. A list longer than the window scrolls, with a stroke
  at its right and its ends fading.
- The pages, in their order:
  - 显示: the display mode, the resolution, the dynamic resolution, the frame rate (auto, or the
    display's refresh and its halves, thirds and quarters at 30 fps or above, named by their
    rates), then under 画面 the brightness, its calibration, HDR, HDR's peak and paper white, the
    performance readout.
  - 画质: the preset and the detection, then the graphics options by 图像, 阴影, 光照, 场景 and 效果.
  - 操控: the camera's pan, rotation and zoom speeds, the turn's inversion and the pan at the
    screen's edge.
  - 键位: each action's two keys.
  - 游戏: the autosave, the pause when the window loses the focus, the islanders' model, the
    language, the interface's scale, the clock's format, then under 辅助功能 the colour-blind mode
    ([Colour vision](#colour-vision)).
- The pages list what is data: the graphics options (`app/Graphics.ts`, every layer's) and the
  player's settings (`packages/game/settings/PlayerSettings.ts`). A new one is a row there and its
  words in the catalogue.
- A row with choices is a stepper: the choice between two arrows, a short stroke beneath for each
  choice with the current one lit. It does not wrap under ←/→; a click on the words does, so a
  switch takes one click. A range is a slider: a stroke with a knob, its number, and a faint tick at
  the standard value. A key is a cell over a thin stroke, which waits for a key when taken.
- The row in hand takes a faint band, a 金 stroke at its left and 金 in its control. The pointer
  takes a row as ↑/↓ do.
- 分辨率 lists sizes in pixels: the standard heights below the screen's own, each with the screen's
  aspect (1920 × 1080), and the screen's own size, the default. A size below it is scaled to it.
- There is no anti-aliasing option: the game runs its TAA. 超分 is an option of its own, the share
  of the resolution rendered: 原生, 质量 (1.5 times per axis), 平衡 (1.7), 性能 (2), 超级性能 (3).
  锐化 scales the output's sharpening.
- The presets are 低, 中, 高 and 极高, as a game's are: each option a preset sets has those four
  levels, and a preset is the same level of every one of them (超分: 性能, 平衡, 质量, 原生). An
  option that is a switch elsewhere has four levels too, the lowest 关; 各向异性过滤 names its
  levels by their ratio (2× to 16×).
- A preset sets the options of 画质 but 锐化 and the lens's effects (泛光, 镜头光晕, 暗角, 景深, 动态模糊,
  胶片颗粒, 色差), which are tastes, and none of 显示, which is the display's and not the machine's
  strength. 景深, 动态模糊, 胶片颗粒 and 色差 are off by default. 自定义 shows while
  the options differ from every preset (超级性能 is no preset's) and cannot be chosen.
- 自动检测 measures the machine again as a first visit does; it asks first, as it resets the display
  and the graphics and reloads.
- A setting that another one leaves nothing to do reads as off, dimmed, and takes no choice: 接触阴影
  and 环境光遮蔽 without 草地阴影 (its 关), 镜头光晕 without 泛光, the edge's speed without the
  edge.
- A setting applies at once, as a game's does, a preset and the language included; nothing waits
  for a reload, so the foot has no 应用.
- 恢复默认 puts one page back, and asks first. A question stands over a deeper mist with the page
  faded behind it; Esc takes its last answer, the one that changes nothing.
- A key belongs to one action: binding it takes it from the other, and an action left with no key
  shows its cells in 朱. Esc, Tab, the function keys and the modifiers but Shift are the browser's
  and cannot be bound.
- Every speed and sensitivity runs from 1 to 100 with 50 the standard, each 25 more or less twice or
  half of it. The standard values are the game as it is without settings.
- 语言: 自动, then each language by its own name (中文, English). 自动 takes the first of the
  browser's languages, which follow the system's, that the game has; with none, English. A change
  rewrites every word on the screen at once, the menu's included, the page and the row in hand kept.
- HDR's rows show on a display that reports a high dynamic range. HDR takes a reload, so a change
  asks first (重新载入 or 稍后, which keeps it for the next load); the peak, in % of SDR white, and
  the paper white act at once, and on an SDR load read as off.
- 亮度校准 hides the menu and shows the pattern alone, the line saying what to do, one slider and
  下一步 or 完成 and 返回 at the foot: first a mark just above black, the brightness set until it is
  barely seen; on an HDR load then a mark at the peak set on a bright square, the peak raised until
  the mark is lost in it. 返回 puts back what it found.
- 岛民思考用的模型 is the language model every islander without one of their own thinks with, by
  its product name: those the server the page came from has a key for, Claude Sonnet the default;
  Claude Opus only in a development build.
  Where the page plays with the stand-in it reads as off. A model chosen that the server has no key
  for falls back to the default.
- 界面缩放 scales the interface in play only, so the menu that sets it stays still under the hand.
- Keys: Q/E turn the pages, ↑/↓ between rows and on to the foot, ←/→ change the row's value, Enter
  takes, Esc goes back. Closing the menu gives the focus back to the choice that opened it.
- The performance readout, when on, is small 缟 lines in a bottom corner: the left in play, whose
  right holds the mallet, and the right on the screens, whose left holds the hints. 帧率 shows the
  rate alone; 详细 adds the frame's time, the 1% low, the GPU's time and the rendered size.

## Motion

Each component's motion is given with it above (Top row, the card, Speaking, Build bar, the record).
Besides those:

- The card rises a little as it opens, its pieces in turn from the top; words fade, and nothing
  jumps.
- The build bar's two strokes unfold leftward from the mallet; a change of group replaces the top
  tier.

## Ink

The long strokes are inked as a brush leaves them: the record's strokes, the build bar's, the
speak bar's and the top row's dividers.

- A stroke keeps its outline exactly as drawn, and the ink only leaves it. Its tail runs dry from
  halfway (飞白: streaks of bare paper along the stroke, the tip parting into threads), three
  quarters dry at the exit. A few thin gaps of bare paper run through it, its edge is drunk in a
  little by the paper, and the ink thins slightly after the first press.
- A stroke is ink or paper. Avoid a lighter grey of ink in lines or patches: on the dark scene it
  reads as a stain.
- How dry a stroke runs comes with its length in widths: a short stroke never runs out of ink, so
  an icon's strokes stay as drawn, and icons and ticks are not inked. A thin stroke dries half as
  much, since its streaks would be crumbs. The gaps, the edge and the tone show only on a stroke
  wide enough on screen to hold them.
- A bar on the card is a gauge and is not inked: its ends say the value and the whole.

## Rules for the code

- The interface reads the simulation and acts only through `Game`'s methods, and asks the
  simulation for a game rule (a refusal, a cost check) instead of repeating it
  ([Architecture rules](../reference/architecture-rules.md), rules 3 and 6).
- It writes the DOM only where it changed, and changes the canvas only by the highlight, whose
  passes run only while something is pointed at or selected, so paused frames stay bit-identical.
  What stands in the world is DOM too, laid into the scene through the camera
  (`packages/game/ui/Space.ts`). What is drawn in the 3D scene itself (the placement ring) raises a
  scene event when it changes on a paused page (`packages/game/Placement.ts`).
- Every word the player reads is a key of the catalogue, never a string in code
  (`packages/game/ui/i18n/i18n.ts` has the rules).
