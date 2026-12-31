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

/// One line the character says. [scare] triggers a jump-scare. [answer] is
/// what they say back if the friend talks after this line; it must fit
/// whatever the friend said, because the app hears *that* they spoke, not what.
class Line {
  const Line(this.text, {this.scare = false, this.answer});
  final String text;
  final bool scare;
  final String? answer;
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
    required this.replies,
    required this.nudge,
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

  /// Said back when the friend talks and the line has no [Line.answer].
  final List<String> replies;

  /// Said once if the friend stays silent.
  final String nudge;

  /// Every spoken text with its recorded clip (made by scripts/make_voices.py,
  /// which reads this file and relies on the same names).
  Map<String, String> get clips => {
    for (final (i, l) in lines.indexed) ...{
      'voices/${id}_line$i.ogg': l.text,
      if (l.answer != null) 'voices/${id}_answer$i.ogg': l.answer!,
    },
    for (final (i, r) in replies.indexed) 'voices/${id}_reply$i.ogg': r,
    'voices/${id}_nudge.ogg': nudge,
  };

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
      Line(
        'So tell me. Have you been naughty, or nice this year?',
        answer: 'Hmm! That is exactly what someone on the naughty list would say! Ho ho ho!',
      ),
      Line(
        'And what would you like for Christmas?',
        answer:
            'Oh my! The elves are going to need a much bigger sack for that!',
      ),
      Line(
        'Be kind, listen to your family, and maybe I will bring something special.',
      ),
      Line('Rudolph says hi! Merry Christmas! Ho ho ho!'),
    ],
    replies: [
      'Ho ho ho! You do make me laugh!',
      'Is that so? Let me write that down in my big book.',
      'Wonderful! Mrs. Claus will love to hear that.',
    ],
    nudge: 'Hello? Speak up, my friend! It is very windy up here.',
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
      Line(
        'Why are you in my house?',
        answer: 'Your house? I have lived here for three hundred years.',
      ),
      Line(
        'I have been watching you all day.',
        answer: 'Shhh. They can hear you too.',
      ),
      Line('Do not turn around.'),
      Line(
        'Boo!',
        scare: true,
        answer: 'Ha ha ha! You should have seen your face!',
      ),
      Line('Ha ha ha. Got you. See you tonight.'),
    ],
    replies: [
      'Oooh. Your voice gives me the chills.',
      'I heard that. I hear everything.',
      'Interesting. Very, very interesting.',
    ],
    nudge: 'So quiet. Are you scared?',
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
      Line(
        'Greetings, human! This is Captain Zorp, from planet Glorbon!',
        answer: 'Fascinating! It makes noises with its face!',
      ),
      Line('We have been studying your planet. Your snacks are delicious.'),
      Line(
        'Our spaceship is parked right above your house.',
        answer: 'Do not worry! We paid for parking!',
      ),
      Line(
        'Take me to your leader. Or to your fridge.',
        answer: 'Excellent answer, human! Beaming down now!',
      ),
      Line('Zorp out! Beep boop!'),
    ],
    replies: [
      'Beep boop! Translating! Error! Human makes no sense!',
      'Ha! On my planet, that is a very rude thing to say!',
      'Incredible! I will report this to the mothership!',
    ],
    nudge: 'Human? Is your mouth broken? Please make a sound!',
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
        answer: 'Good. Because this is very serious business.',
      ),
      Line(
        'We received a report. About someone being way too awesome.',
        answer: 'Uh huh. That is what they all say.',
      ),
      Line('I am going to need you to stay right where you are.'),
      Line(
        'Also, did you eat the last cookie? We have witnesses.',
        answer: 'A likely story! There are crumbs on your shirt!',
      ),
      Line('Just kidding! You are free to go. Have a great day!'),
    ],
    replies: [
      'Slow down, slow down. I am writing this all down.',
      'Interesting. Can anyone confirm that?',
      'Copy that. Dispatch, we have got a funny one here.',
    ],
    nudge: 'Hello? You have the right to remain silent, but this is awkward.',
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
      Line(
        'Braaains. Hello? Is this the pizza place?',
        answer: 'No pizza? Then I will take braaains.',
      ),
      Line(
        'I am so hungry. What is for dinner?',
        answer: 'Mmm. That sounds almost as good as brains.',
      ),
      Line(
        'Can I come over? I promise I will not bite. Much.',
        answer: 'Great. I walk slowly. See you in three days.',
      ),
      Line(
        'I am right outside your door!',
        scare: true,
        answer: 'Ha ha! I smelled that scream from here!',
      ),
      Line('Okay, bye. Save me a sandwich.'),
    ],
    replies: [
      'Uuugh. Talk slower. My ears fell off.',
      'Mmm. You sound delicious.',
      'Good point. You must have a big, juicy brain.',
    ],
    nudge: 'Are you a zombie too?',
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
      Line(
        'Hee hee hee! Hello, my friend! Want to see a magic trick?',
        answer: 'Ta da! I made your homework disappear!',
      ),
      Line(
        'I can see you. Look out the window.',
        answer: 'Hee hee! Too slow! You missed me!',
      ),
      Line(
        'Let us play a game. Hide and seek!',
        answer: 'No peeking! I am counting to ten!',
      ),
      Line(
        'Found you!',
        scare: true,
        answer: 'Hee hee hee! What a lovely scream!',
      ),
      Line('Hee hee. Sweet dreams!'),
    ],
    replies: [
      'Hee hee hee! You are funnier than me!',
      'Honk honk! That is the silliest thing I ever heard!',
      'Oh, I like you! Do you want a balloon?',
    ],
    nudge: 'Why so quiet? Did a pie hit your face?',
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
      Line(
        'Good evening. I have been expecting you.',
        answer: 'Ah, such manners. How delightful.',
      ),
      Line(
        'What a lovely neck you have. I mean, what a lovely necklace.',
        answer: 'Do not be shy. I only bite on weekends.',
      ),
      Line(
        'The night is young. Shall we talk until sunrise?',
        answer: 'Splendid. But I must be in my coffin by six.',
      ),
      Line(
        'Do you have any garlic in your house? Please say no.',
        answer: 'Blah! Do not even say that word!',
      ),
      Line('Farewell. Until tomorrow night. Ha ha ha.'),
    ],
    replies: [
      'Fascinating. In four hundred years, I have never heard that.',
      'Ha ha ha! You amuse me, mortal.',
      'Your voice makes my bats dance.',
    ],
    nudge: 'Silence. Just like my castle. I like it.',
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
      Line(
        'Rawr! Hello! I am the monster under your bed!',
        answer: 'Hey! Not so loud! I just woke up!',
      ),
      Line(
        'Do you have any socks? I love eating socks.',
        answer: 'Yum! Extra stinky ones, please!',
      ),
      Line(
        'Do not look under the bed tonight.',
        answer: 'It is very messy down here. I am embarrassed.',
      ),
      Line('Rawr!', scare: true, answer: 'Ha ha ha! Got you! Best scare ever!'),
      Line('Just kidding. I am a friendly monster. Good night!'),
    ],
    replies: [
      'Ha ha! You talk funny! I like you!',
      'Really? Tell me more! I have no friends down here.',
      'Rawr! That means I agree!',
    ],
    nudge: 'Hello? Did you fall asleep? That is my favorite part!',
  ),
];
