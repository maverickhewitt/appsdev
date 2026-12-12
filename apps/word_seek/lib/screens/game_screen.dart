import 'dart:math';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/puzzle.dart';
import '../game/word_grid.dart';
import '../services/progress.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late Puzzle _puzzle;
  Cell? _hint;
  PlacedWord? _hintWord;
  bool _locked = false;
  int _gridKey = 0;
  final _rnd = Random();

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _puzzle = generateLevel(level);
    _hint = null;
    _hintWord = null;
    _locked = false;
    _gridKey++;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _onFound(PlacedWord w) {
    _haptic(HapticFeedback.mediumImpact);
    setState(() {
      if (identical(w, _hintWord)) {
        _hint = null;
        _hintWord = null;
      }
    });
    if (_puzzle.solved) {
      Progress.instance.level = _level + 1;
      setState(() => _locked = true);
      Future.delayed(const Duration(milliseconds: 700), () {
        if (mounted) _showWin();
      });
    }
  }

  void _useHint() {
    if (_locked) return;
    final p = Progress.instance;
    if (p.hints <= 0) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          p.hints = p.hints + 3;
          if (mounted) setState(() {});
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    if (_hintWord != null && !_hintWord!.found) return; // already showing
    final left = _puzzle.words.where((w) => !w.found).toList();
    if (left.isEmpty) return;
    final w = left[_rnd.nextInt(left.length)];
    p.hints = p.hints - 1;
    _haptic(HapticFeedback.selectionClick);
    setState(() {
      _hintWord = w;
      _hint = w.cells.first;
    });
  }

  Future<void> _showWin() async {
    _haptic(HapticFeedback.heavyImpact);
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: 'LEVEL $_level\nCOMPLETE!',
      titleColor: GameColors.sun,
      message: 'You found all ${_puzzle.words.length} words!',
      actions: (ctx) => [
        ChunkyButton(
          label: 'NEXT',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    void next() => setState(() => _startLevel(_level + 1));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: next);
    } else {
      next();
    }
  }

  @override
  Widget build(BuildContext context) {
    final hints = Progress.instance.hints;
    final style = GameStyle.of(context);
    final found = _puzzle.words.where((w) => w.found).length;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      size: 46,
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 10),
                    HudChip(child: Text('Level $_level')),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.lightbulb_rounded,
                      size: 46,
                      color: GameColors.sun,
                      tooltip: 'Hint',
                      badge: hints > 0
                          ? Text('$hints')
                          : const Icon(Icons.play_arrow_rounded),
                      badgeColor: hints > 0
                          ? GameColors.coral
                          : GameColors.lime,
                      onPressed: _locked ? null : _useHint,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              OutlinedText(
                _puzzle.theme.toUpperCase(),
                size: 34,
                color: GameColors.sun,
              ),
              Text(
                '$found / ${_puzzle.words.length} found',
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: Colors.white70,
                ),
              ),
              Expanded(
                flex: 5,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
                  child: Center(
                    child: AspectRatio(
                      aspectRatio: 1,
                      child: GamePanel(
                        padding: const EdgeInsets.all(10),
                        child: WordGrid(
                          key: ValueKey(_gridKey),
                          puzzle: _puzzle,
                          hint: _hint,
                          enabled: !_locked,
                          onFound: _onFound,
                          onMiss: () => _haptic(HapticFeedback.selectionClick),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Expanded(
                flex: 2,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(14, 0, 14, 8),
                  child: Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (var i = 0; i < _puzzle.words.length; i++)
                        _WordChip(
                          word: _puzzle.words[i].word,
                          found: _puzzle.words[i].found,
                          color: wordColors[i % wordColors.length],
                          outline: style.outline,
                        ),
                    ],
                  ),
                ),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

class _WordChip extends StatelessWidget {
  const _WordChip({
    required this.word,
    required this.found,
    required this.color,
    required this.outline,
  });
  final String word;
  final bool found;
  final Color color;
  final Color outline;

  @override
  Widget build(BuildContext context) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 250),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: found ? color : Colors.white.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: found ? outline : Colors.white.withValues(alpha: 0.25),
          width: 2.5,
        ),
      ),
      child: Text(
        word,
        style: TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w700,
          letterSpacing: 1,
          color: found ? outline : Colors.white,
          decoration: found ? TextDecoration.lineThrough : null,
          decorationThickness: 2.5,
        ),
      ),
    );
  }
}
