import 'dart:math';

import 'questions.dart';

/// Verdict produced by a simulated lie detector scan.
enum ScanVerdict { truth, lie, suspicious }

/// Secret prank control setting chosen before a friend scans.
enum PrankOverride {
  /// Fair random outcome (party game mode).
  auto,

  /// Secretly forces the next scan to report TRUTH.
  forceTruth,

  /// Secretly forces the next scan to report LIE!
  forceLie,

  /// Secretly forces the next scan to report SUSPICIOUS.
  forceSuspicious,
}

/// Complete humorous analysis shown after a scan completes.
class ScanResult {
  const ScanResult({
    required this.verdict,
    required this.confidencePercent,
    required this.bpm,
    required this.headline,
    required this.funnyNote,
  });

  final ScanVerdict verdict;
  final int confidencePercent;
  final int bpm;
  final String headline;
  final String funnyNote;
}

/// Outcome of a 2-Player simultaneous lie/sync duel.
class DuelResult {
  const DuelResult({
    required this.p1Verdict,
    required this.p2Verdict,
    required this.syncPercent,
    required this.headline,
    required this.summary,
  });

  final ScanVerdict p1Verdict;
  final ScanVerdict p2Verdict;
  final int syncPercent;
  final String headline;
  final String summary;
}

/// A 5-question Party Round (endless levels).
class PartyRoundData {
  const PartyRoundData({
    required this.roundNumber,
    required this.title,
    required this.questions,
  });

  final int roundNumber;
  final String title;
  final List<String> questions;
}

/// Funny polygraph certificate awarded at the end of a Party Round.
class PartyRank {
  const PartyRank({required this.title, required this.subtitle});

  final String title;
  final String subtitle;
}

/// Pure, deterministic-testable simulation engine for Truth Buzz.
class ScannerEngine {
  ScannerEngine([Random? random]) : _rnd = random ?? Random();

  final Random _rnd;

  static const _truthHeadlines = [
    '100% TRUTH!',
    'TOTALLY HONEST!',
    'PURE ANGEL!',
    'VERIFIED REAL!',
  ];

  static const _truthNotes = [
    'Pulse steady as a sleeping cat. No fib detected!',
    'Cool, calm, and completely honest — impressive!',
    'Zero sweat, zero stutter. Certified truth-teller!',
    'The needle barely wiggled. You can trust them!',
  ];

  static const _lieHeadlines = [
    'BIG FAT LIE!',
    'PANTS ON FIRE!',
    'BUSTED!',
    'TOTAL FIB!',
  ];

  static const _lieNotes = [
    'Heart rate spiked off the chart! Nice try!',
    'Alarm bells ringing! That story is super fishy!',
    'The polygraph needle almost snapped in half!',
    'Caught red-handed! Tell us the real story!',
  ];

  static const _susHeadlines = [
    'SUPER SHADY...',
    'HOLD ON A SEC!',
    'HALF-TRUTH!',
    'VERY SUSPICIOUS!',
  ];

  static const _susNotes = [
    'Hmm... you are definitely leaving out the best part!',
    'The scanner is squinting really hard at that answer.',
    'Not a full lie, not the whole truth. Spill the rest!',
    'The needle is spinning in circles. Ask a follow-up!',
  ];

  /// Evaluates a single-player fingerprint scan.
  ScanResult evaluateScan({PrankOverride override = PrankOverride.auto}) {
    final ScanVerdict verdict;
    switch (override) {
      case PrankOverride.forceTruth:
        verdict = ScanVerdict.truth;
      case PrankOverride.forceLie:
        verdict = ScanVerdict.lie;
      case PrankOverride.forceSuspicious:
        verdict = ScanVerdict.suspicious;
      case PrankOverride.auto:
        final roll = _rnd.nextInt(100);
        if (roll < 44) {
          verdict = ScanVerdict.truth;
        } else if (roll < 86) {
          verdict = ScanVerdict.lie;
        } else {
          verdict = ScanVerdict.suspicious;
        }
    }

    switch (verdict) {
      case ScanVerdict.truth:
        return ScanResult(
          verdict: verdict,
          confidencePercent: 86 + _rnd.nextInt(14),
          bpm: 64 + _rnd.nextInt(18),
          headline: _truthHeadlines[_rnd.nextInt(_truthHeadlines.length)],
          funnyNote: _truthNotes[_rnd.nextInt(_truthNotes.length)],
        );
      case ScanVerdict.lie:
        return ScanResult(
          verdict: verdict,
          confidencePercent: 84 + _rnd.nextInt(16),
          bpm: 112 + _rnd.nextInt(36),
          headline: _lieHeadlines[_rnd.nextInt(_lieHeadlines.length)],
          funnyNote: _lieNotes[_rnd.nextInt(_lieNotes.length)],
        );
      case ScanVerdict.suspicious:
        return ScanResult(
          verdict: verdict,
          confidencePercent: 51 + _rnd.nextInt(25),
          bpm: 88 + _rnd.nextInt(22),
          headline: _susHeadlines[_rnd.nextInt(_susHeadlines.length)],
          funnyNote: _susNotes[_rnd.nextInt(_susNotes.length)],
        );
    }
  }

  /// Evaluates a 2-Player simultaneous duel scan.
  DuelResult evaluateDuel() {
    final p1 = evaluateScan().verdict;
    final p2 = evaluateScan().verdict;
    final int sync;
    final String headline;
    final String summary;

    if (p1 == ScanVerdict.truth && p2 == ScanVerdict.truth) {
      sync = 88 + _rnd.nextInt(12);
      headline = 'HONEST DUO!';
      summary = 'Both players passed the vibe check with flying colors!';
    } else if (p1 == ScanVerdict.lie && p2 == ScanVerdict.lie) {
      sync = 72 + _rnd.nextInt(20);
      headline = 'DOUBLE TROUBLE!';
      summary = 'Both players are fibbing! Partners in crime detected!';
    } else if (p1 == ScanVerdict.lie && p2 == ScanVerdict.truth) {
      sync = 25 + _rnd.nextInt(30);
      headline = 'PLAYER 1 BUSTED!';
      summary = 'Player 2 kept it real while Player 1 set off the buzzer!';
    } else if (p1 == ScanVerdict.truth && p2 == ScanVerdict.lie) {
      sync = 25 + _rnd.nextInt(30);
      headline = 'PLAYER 2 BUSTED!';
      summary = 'Player 1 told the truth while Player 2 tried to bluff!';
    } else {
      sync = 48 + _rnd.nextInt(26);
      headline = 'SHADY VIBES!';
      summary = 'Somebody is hiding a secret — scan again to settle it!';
    }

    return DuelResult(
      p1Verdict: p1,
      p2Verdict: p2,
      syncPercent: sync,
      headline: headline,
      summary: summary,
    );
  }

  /// Generates a deterministic 5-question Party Round for any 1-based level.
  static PartyRoundData generatePartyRound(int roundNumber) {
    final safeRound = roundNumber < 1 ? 1 : roundNumber;
    final title =
        partyRoundTitles[(safeRound - 1) % partyRoundTitles.length];
    final all = <String>[
      for (final p in questionPacks) ...p.questions,
    ];
    final rnd = Random(safeRound * 9973 + 31);
    final pool = List<String>.of(all)..shuffle(rnd);
    return PartyRoundData(
      roundNumber: safeRound,
      title: title,
      questions: pool.take(5).toList(growable: false),
    );
  }

  /// Awards a funny rank based on how many truths vs lies occurred in a round.
  static PartyRank rankForRound({
    required int truths,
    required int lies,
    required int total,
  }) {
    if (truths >= total) {
      return const PartyRank(
        title: 'Certified Angel',
        subtitle: 'Not a single fib! Pure honesty badge earned.',
      );
    }
    if (lies >= total) {
      return const PartyRank(
        title: 'Master Fibber',
        subtitle: 'Five alarms in a row — legendary prank round!',
      );
    }
    if (lies > truths) {
      return const PartyRank(
        title: 'Pants on Fire',
        subtitle: 'More buzzers than chimes — super suspicious!',
      );
    }
    if (truths > lies) {
      return const PartyRank(
        title: 'Smooth Talker',
        subtitle: 'Mostly honest... with just a tiny bit of mystery.',
      );
    }
    return const PartyRank(
      title: 'Mystery Wildcard',
      subtitle: 'Half truth, half bluff — nobody can read you!',
    );
  }
}
