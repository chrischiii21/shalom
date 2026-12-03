/**
 * A starter library of public-domain hymns (words published before 1929; authors long deceased), with simple chord charts.
 * Only public-domain lyrics belong here: copyrighted songs are entered by each church under its own CCLI licence.
 */
export interface StarterHymn {
  title: string;
  artist: string;
  originalKey: string;
  bpm: number;
  timeSig: string;
  chordPro: string;
}

export const STARTER_HYMNS: StarterHymn[] = [
  {
    title: 'Amazing Grace',
    artist: 'John Newton (1779)',
    originalKey: 'G',
    bpm: 72,
    timeSig: '3/4',
    chordPro: `Verse 1
A[G]mazing [G7]grace! How [C]sweet the [G]sound
That [G]saved a wretch like [D]me!
I [G]once was [G7]lost, but [C]now am [G]found;
Was [Em]blind, but [D]now I [G]see.

Verse 2
'Twas [G]grace that [G7]taught my [C]heart to [G]fear,
And [G]grace my fears re[D]lieved;
How [G]precious [G7]did that [C]grace ap[G]pear
The [Em]hour I [D]first be[G]lieved.

Verse 3
Through [G]many [G7]dangers, [C]toils and [G]snares,
I [G]have already [D]come;
'Tis [G]grace hath [G7]brought me [C]safe thus [G]far,
And [Em]grace will [D]lead me [G]home.

Verse 4
When [G]we've been [G7]there ten [C]thousand [G]years,
Bright [G]shining as the [D]sun,
We've [G]no less [G7]days to [C]sing God's [G]praise
Than [Em]when we'd [D]first be[G]gun.
`,
  },
  {
    title: 'Holy, Holy, Holy',
    artist: 'Reginald Heber (1826)',
    originalKey: 'D',
    bpm: 84,
    timeSig: '4/4',
    chordPro: `Verse 1
[D]Holy, holy, [Bm]holy! [G]Lord God Al[D]mighty!
[D]Early in the [Bm]morning our [E]song shall rise to [A]Thee;
[D]Holy, holy, [Bm]holy, [G]merciful and [D]mighty!
[G]God in three [D]Persons, [A]blessed Trin[D]ity!

Verse 2
[D]Holy, holy, [Bm]holy! [G]All the saints a[D]dore Thee,
[D]Casting down their [Bm]golden crowns a[E]round the glassy [A]sea;
[D]Cherubim and [Bm]seraphim [G]falling down be[D]fore Thee,
[G]Which wert, and [D]art, and [A]evermore shalt [D]be.

Verse 3
[D]Holy, holy, [Bm]holy! [G]Lord God Al[D]mighty!
[D]All Thy works shall [Bm]praise Thy name, in [E]earth, and sky, and [A]sea;
[D]Holy, holy, [Bm]holy, [G]merciful and [D]mighty!
[G]God in three [D]Persons, [A]blessed Trin[D]ity!
`,
  },
  {
    title: 'It Is Well with My Soul',
    artist: 'Horatio G. Spafford (1873)',
    originalKey: 'C',
    bpm: 76,
    timeSig: '4/4',
    chordPro: `Verse 1
When [C]peace, like a [F]river, at[C]tendeth my way,
When [Am]sorrows like [D7]sea billows [G]roll;
What[C]ever my [F]lot, Thou hast [C]taught me to say,
It is [F]well, it is [G7]well with my [C]soul.

Chorus
It is [G]well with my [C]soul,
It is [F]well, it is [G7]well with my [C]soul.

Verse 2
Though [C]Satan should [F]buffet, though [C]trials should come,
Let [Am]this blest as[D7]surance con[G]trol,
That [C]Christ has re[F]garded my [C]helpless estate,
And hath [F]shed His own [G7]blood for my [C]soul.

Verse 3
My [C]sin, oh, the [F]bliss of this [C]glorious thought!
My [Am]sin, not in [D7]part but the [G]whole,
Is [C]nailed to the [F]cross, and I [C]bear it no more,
Praise the [F]Lord, praise the [G7]Lord, O my [C]soul!

Verse 4
And, [C]Lord, haste the [F]day when my [C]faith shall be sight,
The [Am]clouds be rolled [D7]back as a [G]scroll;
The [C]trump shall re[F]sound, and the [C]Lord shall descend,
Even [F]so, it is [G7]well with my [C]soul.
`,
  },
  {
    title: 'Blessed Assurance',
    artist: 'Fanny J. Crosby (1873)',
    originalKey: 'D',
    bpm: 66,
    timeSig: '9/8',
    chordPro: `Verse 1
[D]Blessed as[G]surance, [D]Jesus is mine!
Oh, what a [E]foretaste of [A]glory di[E7]vine[A]!
[D]Heir of sal[G]vation, [D]purchase of God,
[G]Born of His [D]Spirit, [A]washed in His [D]blood.

Chorus
[D]This is my story, [G]this is my [D]song,
Praising my Savior [E]all the day [A]long;
[D]This is my story, [G]this is my [D]song,
[G]Praising my [D]Savior [A]all the day [D]long.

Verse 2
[D]Perfect sub[G]mission, [D]perfect delight,
Visions of [E]rapture now [A]burst on my [E7]sight[A];
[D]Angels de[G]scending [D]bring from above
[G]Echoes of [D]mercy, [A]whispers of [D]love.

Verse 3
[D]Perfect sub[G]mission, [D]all is at rest,
I in my [E]Savior am [A]happy and [E7]blest[A],
[D]Watching and [G]waiting, [D]looking above,
[G]Filled with His [D]goodness, [A]lost in His [D]love.
`,
  },
  {
    title: 'Come, Thou Fount of Every Blessing',
    artist: 'Robert Robinson (1758)',
    originalKey: 'D',
    bpm: 92,
    timeSig: '3/4',
    chordPro: `Verse 1
[D]Come, Thou Fount of [G]every [D]blessing,
Tune my heart to [A]sing Thy [D]grace;
Streams of mercy, [G]never [D]ceasing,
Call for songs of [A]loudest [D]praise.
[D]Teach me some me[Bm]lodious [A]sonnet,
[D]Sung by flaming [Bm]tongues a[A]bove;
[D]Praise the mount! I'm [G]fixed up[D]on it,
Mount of Thy re[A]deeming [D]love.

Verse 2
[D]Here I raise my [G]Eben[D]ezer;
Hither by Thy [A]help I'm [D]come;
And I hope, by [G]Thy good [D]pleasure,
Safely to ar[A]rive at [D]home.
[D]Jesus sought me [Bm]when a [A]stranger,
[D]Wandering from the [Bm]fold of [A]God;
[D]He, to rescue [G]me from [D]danger,
Interposed His [A]precious [D]blood.

Verse 3
[D]O to grace how [G]great a [D]debtor
Daily I'm con[A]strained to [D]be!
Let Thy goodness, [G]like a [D]fetter,
Bind my wandering [A]heart to [D]Thee.
[D]Prone to wander, [Bm]Lord, I [A]feel it,
[D]Prone to leave the [Bm]God I [A]love;
[D]Here's my heart, O [G]take and [D]seal it,
Seal it for Thy [A]courts a[D]bove.
`,
  },
  {
    title: 'The Old Rugged Cross',
    artist: 'George Bennard (1913)',
    originalKey: 'G',
    bpm: 64,
    timeSig: '6/8',
    chordPro: `Verse 1
On a [G]hill far away stood an [G7]old rugged [C]cross,
The [A7]emblem of suffering and [D]shame;
And I [G]love that old cross where the [G7]dearest and [C]best
For a [D]world of lost sinners was [G]slain.

Chorus
So I'll [D]cherish the old rugged [G]cross,
Till my [C]trophies at last I lay [G]down;
I will [G]cling to the old rugged [C]cross,
And ex[G]change it some [D]day for a [G]crown.

Verse 2
Oh, that [G]old rugged cross, so de[G7]spised by the [C]world,
Has a [A7]wondrous attraction for [D]me;
For the [G]dear Lamb of God left His [G7]glory a[C]bove
To [D]bear it to dark Calva[G]ry.
`,
  },
  {
    title: 'Be Thou My Vision',
    artist: 'Irish hymn, tr. Mary E. Byrne (1905), versified by Eleanor H. Hull (1912)',
    originalKey: 'D',
    bpm: 80,
    timeSig: '3/4',
    chordPro: `Verse 1
[D]Be Thou my [G]Vision, O [D]Lord of my heart;
[G]Naught be all [D]else to me, [Bm]save that Thou [A]art;
[D]Thou my best [Bm]Thought, by [G]day or by [A]night,
[G]Waking or [D]sleeping, Thy [A]presence my [D]light.

Verse 2
[D]Be Thou my [G]Wisdom, and [D]Thou my true Word;
[G]I ever [D]with Thee and [Bm]Thou with me, [A]Lord;
[D]Thou my great [Bm]Father, [G]I Thy true [A]son;
[G]Thou in me [D]dwelling, and [A]I with Thee [D]one.

Verse 3
[D]High King of [G]Heaven, my [D]victory won,
[G]May I reach [D]Heaven's joys, O [Bm]bright Heaven's [A]Sun!
[D]Heart of my [Bm]own heart, what[G]ever be[A]fall,
[G]Still be my [D]Vision, O [A]Ruler of [D]all.
`,
  },
  {
    title: 'What a Friend We Have in Jesus',
    artist: 'Joseph M. Scriven (1855)',
    originalKey: 'G',
    bpm: 88,
    timeSig: '4/4',
    chordPro: `Verse 1
[G]What a friend we [C]have in [G]Jesus,
All our sins and [D]griefs to [G]bear!
[G]What a privi[C]lege to [G]carry
Everything to [D]God in [G]prayer!
[D]O what peace we [G]often forfeit,
[A]O what needless [D]pain we bear,
[G]All because we [C]do not [G]carry
Everything to [D]God in [G]prayer!

Verse 2
[G]Have we trials [C]and temp[G]tations?
Is there trouble [D]any[G]where?
[G]We should never [C]be dis[G]couraged;
Take it to the [D]Lord in [G]prayer.
[D]Can we find a [G]friend so faithful
[A]Who will all our [D]sorrows share?
[G]Jesus knows our [C]every [G]weakness;
Take it to the [D]Lord in [G]prayer.
`,
  },
];
