/// A themed collection of clean, funny party questions.
class QuestionPack {
  const QuestionPack({
    required this.id,
    required this.name,
    required this.emoji,
    required this.premium,
    required this.questions,
  });

  final String id;
  final String name;
  final String emoji;
  final bool premium;
  final List<String> questions;
}

const questionPacks = <QuestionPack>[
  QuestionPack(
    id: 'classic',
    name: 'Classic Pranks',
    emoji: '🎯',
    premium: false,
    questions: [
      'Did you actually read the last group chat message?',
      'Have you ever pretended your phone died to leave early?',
      'Did you secretly eat someone else\'s snack from the fridge?',
      'Have you ever laughed at a joke you did not understand?',
      'Do you sing dramatically when nobody is watching?',
      'Have you ever blamed a weird noise on the chair?',
      'Did you practice your cool face in the mirror today?',
      'Have you ever waved back at someone waving behind you?',
      'Do you stalk your own old posts just to laugh at them?',
      'Have you ever said "I\'m on my way" while still in bed?',
      'Did you ever drop food and still eat it within five seconds?',
      'Have you ever faked a cough to hide a laugh?',
    ],
  ),
  QuestionPack(
    id: 'friends',
    name: 'Bestie Secrets',
    emoji: '🤝',
    premium: false,
    questions: [
      'Are you the funniest person in this room right now?',
      'Have you ever borrowed a hoodie and never returned it?',
      'Did you ever peek at a surprise meant for you?',
      'Would you share your last french fry with your best friend?',
      'Have you ever muted the group chat for a whole week?',
      'Did you secretly google how to look smarter before a hangout?',
      'Have you ever taken 20 selfies just to send one casual photo?',
      'Do you think you could survive a zombie outbreak longer than me?',
      'Have you ever rehearsed an argument in the shower?',
      'Did you forget a friend\'s birthday and play it cool?',
      'Have you ever pretended to like a song just to fit in?',
      'Would you actually keep a secret for an entire year?',
    ],
  ),
  QuestionPack(
    id: 'food',
    name: 'Snack Crimes',
    emoji: '🍕',
    premium: false,
    questions: [
      'Have you ever eaten dessert before dinner like a rebel?',
      'Do you secretly like pineapple on pizza?',
      'Have you ever eaten cereal straight out of the box at midnight?',
      'Did you take the biggest slice while pretending not to notice?',
      'Have you ever hidden snacks so nobody else would find them?',
      'Do you lick the spoon and put it right back in the sink?',
      'Have you ever ordered food because cooking felt impossible?',
      'Did you ever burn toast and scrape off the black parts?',
      'Have you ever finished a whole bag of chips in one sitting?',
      'Would you trade your favorite snack for a million pennies?',
      'Have you ever eaten cold pizza straight from the fridge for breakfast?',
      'Did you ever blame a sibling or pet for missing cookies?',
    ],
  ),
  QuestionPack(
    id: 'wild',
    name: 'Party Chaos',
    emoji: '🎉',
    premium: true,
    questions: [
      'Have you ever walked into a room and instantly forgotten why?',
      'Did you ever trip on flat ground and check your shoe like it broke?',
      'Have you ever talked to a pet like it pays rent?',
      'Do you check behind the shower curtain just in case?',
      'Have you ever tried to push a clearly labeled PULL door twice?',
      'Did you ever tell a tiny fib just to make a story funnier?',
      'Have you ever stayed up way too late watching random videos?',
      'Do you secretly believe you could win a reality TV show?',
      'Have you ever typed a huge reply and deleted the whole thing?',
      'Did you ever dance in the kitchen while waiting for the microwave?',
      'Have you ever lost your sunglasses while wearing them?',
      'Would you press a mystery red button with no label?',
    ],
  ),
  QuestionPack(
    id: 'school_work',
    name: 'Daily Excuses',
    emoji: '💼',
    premium: true,
    questions: [
      'Have you ever set five alarms and snoozed all five of them?',
      'Did you ever nod seriously while having zero idea what was said?',
      'Have you ever finished a big task five minutes before the deadline?',
      'Do you have more than thirty browser tabs open right now?',
      'Have you ever pretended to be busy just to avoid a chore?',
      'Did you ever look at the clock and immediately forget the time?',
      'Have you ever written a to-do list just to cross off "wake up"?',
      'Have you ever smiled at your phone to look popular in public?',
      'Did you ever blame Wi-Fi lag for a late reply?',
      'Have you ever opened the fridge three times hoping new food spawned?',
      'Did you ever study or prep for ten minutes and call it a day?',
      'Have you ever sent a risky text and thrown your phone onto the bed?',
    ],
  ),
];

/// Returns all questions from the selected pack, or every unlocked pack.
List<String> questionsForPack(String packId) {
  final pack = questionPacks.firstWhere(
    (p) => p.id == packId,
    orElse: () => questionPacks.first,
  );
  return pack.questions;
}

/// 20 themed Party Round names that loop endlessly with increasing level numbers.
const partyRoundTitles = <String>[
  'Warm-Up Check',
  'Snack Patrol',
  'Bestie Audit',
  'Alibi Inspector',
  'Midnight Habits',
  'Group Chat Court',
  'Fib Factory',
  'Secret Files',
  'Chaos Detector',
  'Excuse Lab',
  'Honesty Test',
  'Vibe Check',
  'Mystery Scanner',
  'Bluff Buster',
  'Truth Trial',
  'Pulse Patrol',
  'Story Stretcher',
  'Wild Card',
  'Giggle Gauge',
  'Master Polygraph',
];
