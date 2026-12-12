import 'package:material_ui/material_ui.dart';

enum HeadShape { round, ghost, alien, square }

enum Extra { none, santa, police, alien, clown, vampire, zombie, monster }

/// How a character is drawn.
class Look {
  const Look({
    required this.skin,
    required this.head,
    required this.bgTop,
    required this.bgBottom,
    this.outfit,
    this.extra = Extra.none,
    this.eyeGlow,
    this.fangs = false,
    this.angryBrows = false,
  });

  final Color skin;
  final HeadShape head;
  final Color bgTop;
  final Color bgBottom;

  /// Shoulders color; null = no body (e.g. ghost).
  final Color? outfit;
  final Extra extra;

  /// Glowing eyes without pupils.
  final Color? eyeGlow;
  final bool fangs;
  final bool angryBrows;
}

/// One line the character says. [scare] triggers a jump-scare.
class Line {
  const Line(this.text, {this.scare = false});
  final String text;
  final bool scare;
}

class Character {
  const Character({
    required this.id,
    required this.name,
    required this.tagline,
    required this.look,
    required this.pitch,
    required this.rate,
    required this.lines,
    this.premium = false,
  });

  final String id;
  final String name;
  final String tagline;
  final Look look;

  /// TTS voice settings (pitch 0.5–2.0, rate 0–1).
  final double pitch;
  final double rate;
  final List<Line> lines;

  /// Premium characters unlock for 24h with a rewarded video.
  final bool premium;
}

const characters = <Character>[
  Character(
    id: 'santa',
    name: 'Santa Claus',
    tagline: 'Calling from the North Pole',
    look: Look(
      skin: Color(0xFFFFD2B5),
      head: HeadShape.round,
      bgTop: Color(0xFF7A1C2B),
      bgBottom: Color(0xFF2B0A12),
      outfit: Color(0xFFD7263D),
      extra: Extra.santa,
    ),
    pitch: 0.75,
    rate: 0.42,
    lines: [
      Line(
        'Ho ho ho! Hello there! It is Santa, calling all the way from the North Pole!',
      ),
      Line('I have been checking my list. Twice!'),
      Line('So tell me. Have you been naughty, or nice this year?'),
      Line('Hmm. The elves told me something interesting about you.'),
      Line(
        'Be kind, listen to your family, and maybe I will bring something special.',
      ),
      Line('Rudolph says hi! Merry Christmas! Ho ho ho!'),
    ],
  ),
  Character(
    id: 'ghost',
    name: 'Boo the Ghost',
    tagline: 'Lives in your attic',
    look: Look(
      skin: Color(0xFFF2F4FF),
      head: HeadShape.ghost,
      bgTop: Color(0xFF1C2340),
      bgBottom: Color(0xFF05070F),
      eyeGlow: Color(0xFF111111),
    ),
    pitch: 0.5,
    rate: 0.33,
    lines: [
      Line('Hellooo. I can see you.'),
      Line('Why are you in my house?'),
      Line('I have been watching you all day.'),
      Line('Do not turn around.'),
      Line('Boo!', scare: true),
      Line('Ha ha ha. Got you. See you tonight.'),
    ],
  ),
  Character(
    id: 'alien',
    name: 'Captain Zorp',
    tagline: 'From planet Glorbon',
    look: Look(
      skin: Color(0xFF8BE36B),
      head: HeadShape.alien,
      bgTop: Color(0xFF13294B),
      bgBottom: Color(0xFF050B1A),
      outfit: Color(0xFF9AA5B8),
      extra: Extra.alien,
      eyeGlow: Color(0xFF0B0D1A),
    ),
    pitch: 1.9,
    rate: 0.6,
    lines: [
      Line('Greetings, human! This is Captain Zorp, from planet Glorbon!'),
      Line('We have been studying your planet. Your snacks are delicious.'),
      Line('Our spaceship is parked right above your house.'),
      Line('Take me to your leader. Or to your fridge.'),
      Line('Zorp out! Beep boop!'),
    ],
  ),
  Character(
    id: 'police',
    name: 'Officer Duke',
    tagline: 'Prank Patrol department',
    look: Look(
      skin: Color(0xFFE8B48C),
      head: HeadShape.round,
      bgTop: Color(0xFF1D3B6E),
      bgBottom: Color(0xFF0A1630),
      outfit: Color(0xFF1F4E9A),
      extra: Extra.police,
      angryBrows: true,
    ),
    pitch: 0.85,
    rate: 0.48,
    lines: [
      Line(
        'Hello. This is Officer Duke from the Prank Patrol. Do you have a moment?',
      ),
      Line('We received a report. About someone being way too awesome.'),
      Line('I am going to need you to stay right where you are.'),
      Line('Also, did you eat the last cookie? We have witnesses.'),
      Line('Just kidding! You are free to go. Have a great day!'),
    ],
  ),
  Character(
    id: 'zombie',
    name: 'Zed the Zombie',
    tagline: 'Hungry. Very hungry.',
    premium: true,
    look: Look(
      skin: Color(0xFF8FB97A),
      head: HeadShape.square,
      bgTop: Color(0xFF2C3A1E),
      bgBottom: Color(0xFF0B1006),
      outfit: Color(0xFF6B5A44),
      extra: Extra.zombie,
    ),
    pitch: 0.6,
    rate: 0.3,
    lines: [
      Line('Braaains. Hello? Is this the pizza place?'),
      Line('I am so hungry. What is for dinner?'),
      Line('Can I come over? I promise I will not bite. Much.'),
      Line('I am right outside your door!', scare: true),
      Line('Okay, bye. Save me a sandwich.'),
    ],
  ),
  Character(
    id: 'clown',
    name: 'Giggles',
    tagline: 'Wants to play a game',
    premium: true,
    look: Look(
      skin: Color(0xFFFFF7EE),
      head: HeadShape.round,
      bgTop: Color(0xFF3B1240),
      bgBottom: Color(0xFF12040F),
      outfit: Color(0xFF7B2FBF),
      extra: Extra.clown,
      angryBrows: true,
    ),
    pitch: 1.4,
    rate: 0.42,
    lines: [
      Line('Hee hee hee! Hello, my friend! Want to see a magic trick?'),
      Line('I can see you. Look out the window.'),
      Line('Let us play a game. Hide and seek!'),
      Line('Found you!', scare: true),
      Line('Hee hee. Sweet dreams!'),
    ],
  ),
  Character(
    id: 'vampire',
    name: 'Count Fang',
    tagline: 'Only calls at night',
    premium: true,
    look: Look(
      skin: Color(0xFFE6E2F0),
      head: HeadShape.round,
      bgTop: Color(0xFF2A0A14),
      bgBottom: Color(0xFF080205),
      outfit: Color(0xFF151018),
      extra: Extra.vampire,
      fangs: true,
      angryBrows: true,
    ),
    pitch: 0.7,
    rate: 0.38,
    lines: [
      Line('Good evening. I have been expecting you.'),
      Line('What a lovely neck you have. I mean, what a lovely necklace.'),
      Line('The night is young. Shall we talk until sunrise?'),
      Line('Do you have any garlic in your house? Please say no.'),
      Line('Farewell. Until tomorrow night. Ha ha ha.'),
    ],
  ),
  Character(
    id: 'monster',
    name: 'Gloop',
    tagline: 'The monster under your bed',
    premium: true,
    look: Look(
      skin: Color(0xFF9B6BE8),
      head: HeadShape.square,
      bgTop: Color(0xFF241246),
      bgBottom: Color(0xFF0A0518),
      outfit: Color(0xFF7D4FD0),
      extra: Extra.monster,
      fangs: true,
    ),
    pitch: 0.5,
    rate: 0.45,
    lines: [
      Line('Rawr! Hello! I am the monster under your bed!'),
      Line('Do you have any socks? I love eating socks.'),
      Line('Do not look under the bed tonight.'),
      Line('Rawr!', scare: true),
      Line('Just kidding. I am a friendly monster. Good night!'),
    ],
  ),
];
