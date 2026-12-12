import 'dart:async';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/board_view.dart';
import '../game/sudoku.dart';
import '../services/progress.dart';

(List<int>, List<int>) _makePuzzle((int, int) args) =>
    generatePuzzle(Difficulty.values[args.$1], Random(args.$2));

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, this.newGame});

  /// Start a new game of this difficulty, or continue the saved one.
  final Difficulty? newGame;

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> with WidgetsBindingObserver {
  SudokuGame? _game;
  int? _selected;
  bool _notes = false;
  bool _paused = false;
  bool _over = false;
  Timer? _timer;
  final _board = GlobalKey<BoardViewState>();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final saved = Progress.instance.savedGame;
    if (widget.newGame == null && saved != null) {
      _game = saved;
    } else {
      _generate(widget.newGame ?? Difficulty.easy);
    }
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    final g = _game;
    if (g != null && !g.won && !g.lost) Progress.instance.savedGame = g;
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _paused = state != AppLifecycleState.resumed;
    if (_paused && _game != null) Progress.instance.savedGame = _game;
  }

  void _tick() {
    final g = _game;
    if (g == null || _paused || _over) return;
    setState(() => g.seconds++);
    if (g.seconds % 10 == 0) Progress.instance.savedGame = g;
  }

  void _newGame(Difficulty d) {
    setState(() {
      _game = null;
      _selected = null;
      _over = false;
    });
    _generate(d);
  }

  Future<void> _generate(Difficulty d) async {
    final (puzzle, solution) = await compute(_makePuzzle, (
      d.index,
      DateTime.now().microsecondsSinceEpoch,
    ));
    if (!mounted) return;
    final g = SudokuGame(difficulty: d, solution: solution, puzzle: puzzle);
    Progress.instance.savedGame = g;
    setState(() => _game = g);
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  // ---------------------------------------------------------------- input

  void _digit(int v) {
    final g = _game, i = _selected;
    if (g == null || i == null || _over) return;
    if (g.given[i] || g.values[i] == g.solution[i]) return;
    if (_notes) {
      setState(() => g.toggleNote(i, v));
      _haptic(HapticFeedback.selectionClick);
      _save();
      return;
    }
    final ok = g.enter(i, v);
    if (ok) {
      _haptic(HapticFeedback.lightImpact);
      _board.currentState?.pop(i);
      final groups = g.completedBy(i);
      if (groups.isNotEmpty) {
        _board.currentState?.flash(groups);
        _haptic(HapticFeedback.mediumImpact);
      }
    } else {
      _haptic(HapticFeedback.heavyImpact);
      _board.currentState?.shake(i);
    }
    setState(() {});
    _save();
    _checkEnd();
  }

  void _erase() {
    final g = _game, i = _selected;
    if (g == null || i == null || _over) return;
    setState(() => g.erase(i));
    _save();
  }

  void _undo() {
    final g = _game;
    if (g == null || _over) return;
    final i = g.undo();
    if (i != null) setState(() => _selected = i);
    _save();
  }

  void _hint() {
    final g = _game;
    if (g == null || _over) return;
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
    final i = g.hint(_selected);
    if (i == null) return;
    p.hints = p.hints - 1;
    _board.currentState?.pop(i);
    final groups = g.completedBy(i);
    if (groups.isNotEmpty) _board.currentState?.flash(groups);
    _haptic(HapticFeedback.mediumImpact);
    setState(() => _selected = i);
    _save();
    _checkEnd();
  }

  void _save() {
    final g = _game;
    if (g != null) Progress.instance.savedGame = g;
  }

  void _checkEnd() {
    final g = _game!;
    if (g.won) {
      _over = true;
      Progress.instance.recordWin(g.difficulty, g.seconds);
      Progress.instance.savedGame = null;
      Future.delayed(const Duration(milliseconds: 900), () {
        if (mounted) _showWin();
      });
    } else if (g.lost) {
      _over = true;
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted) _showLost();
      });
    }
  }

  // --------------------------------------------------------------- dialogs

  /// New game after a natural break (interstitial is policy-capped).
  void _afterGame(Difficulty d) {
    final p = Progress.instance;
    p.gamesFinished = p.gamesFinished + 1;
    void go() => _newGame(d);
    if (p.gamesFinished > firstInterstitialAfterGames) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  Future<void> _showWin() async {
    final g = _game!;
    _haptic(HapticFeedback.heavyImpact);
    final best = Progress.instance.bestTime(g.difficulty);
    final record = best == g.seconds;
    final again = await showGameDialog<bool>(
      context: context,
      dismissible: false,
      icon: Icons.emoji_events_rounded,
      title: record ? 'NEW RECORD!' : 'SOLVED!',
      titleColor: GameColors.sun,
      message:
          '${g.difficulty.label} · ${formatTime(g.seconds)}\n'
          'Mistakes ${g.mistakes}/${SudokuGame.maxMistakes}',
      actions: (ctx) => [
        ChunkyButton(
          label: 'NEW GAME',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'Home',
          icon: Icons.home_rounded,
          color: GameColors.sky,
          height: 52,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (!mounted) return;
    if (again == true) {
      _afterGame(g.difficulty);
    } else {
      Progress.instance.gamesFinished = Progress.instance.gamesFinished + 1;
      Navigator.of(context).pop();
    }
  }

  Future<void> _showLost() async {
    final g = _game!;
    final choice = await showGameDialog<String>(
      context: context,
      dismissible: false,
      icon: Icons.heart_broken_rounded,
      iconColor: GameColors.coral,
      title: 'GAME OVER',
      titleColor: GameColors.coral,
      message: g.secondChanceUsed
          ? 'You made ${SudokuGame.maxMistakes} mistakes.'
          : 'You made ${SudokuGame.maxMistakes} mistakes.\n'
                'Watch a short video to keep playing!',
      actions: (ctx) => [
        if (!g.secondChanceUsed)
          ChunkyButton(
            label: 'Second Chance',
            icon: Icons.ondemand_video_rounded,
            color: GameColors.lime,
            fontSize: 21,
            onPressed: () => Navigator.of(ctx).pop('chance'),
          ),
        ChunkyButton(
          label: 'New Game',
          icon: Icons.refresh_rounded,
          color: GameColors.sky,
          height: 52,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop('new'),
        ),
      ],
    );
    if (!mounted) return;
    if (choice == 'chance') {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          if (!mounted) return;
          setState(() {
            g.mistakes--;
            g.secondChanceUsed = true;
            _over = false;
          });
          _save();
        },
        onClosed: () {
          if (mounted && g.lost) {
            Future.delayed(const Duration(milliseconds: 300), _showLost);
          }
        },
      );
      if (!shown) {
        _snack('No video available. Try again soon.');
        Future.delayed(const Duration(milliseconds: 600), _showLost);
      }
    } else {
      Progress.instance.savedGame = null;
      _afterGame(g.difficulty);
    }
  }

  // ----------------------------------------------------------------- build

  @override
  Widget build(BuildContext context) {
    final g = _game;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: g == null
              ? const Center(child: CircularProgressIndicator())
              : _buildGame(g),
        ),
      ),
    );
  }

  Widget _buildGame(SudokuGame g) {
    final hints = Progress.instance.hints;
    return Column(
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
              HudChip(child: Text(g.difficulty.label)),
              const Spacer(),
              HudChip(
                child: Row(
                  children: [
                    const Icon(
                      Icons.close_rounded,
                      size: 18,
                      color: GameColors.coral,
                    ),
                    const SizedBox(width: 3),
                    Text('${g.mistakes}/${SudokuGame.maxMistakes}'),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              HudChip(child: Text(formatTime(g.seconds))),
            ],
          ),
        ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(10, 12, 10, 8),
            child: BoardView(
              key: _board,
              game: g,
              selected: _selected,
              onSelect: (i) {
                _haptic(HapticFeedback.selectionClick);
                setState(() => _selected = i);
              },
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceEvenly,
            children: [
              _Tool(
                label: 'Undo',
                child: ChunkyIconButton(
                  icon: Icons.undo_rounded,
                  size: 52,
                  color: GameColors.sky,
                  onPressed: g.canUndo && !_over ? _undo : null,
                ),
              ),
              _Tool(
                label: 'Erase',
                child: ChunkyIconButton(
                  icon: Icons.backspace_rounded,
                  size: 52,
                  color: GameColors.peach,
                  onPressed: _over ? null : _erase,
                ),
              ),
              _Tool(
                label: _notes ? 'Notes ON' : 'Notes',
                child: ChunkyIconButton(
                  icon: Icons.edit_rounded,
                  size: 52,
                  color: _notes ? GameColors.sun : GameColors.disabled,
                  onPressed: _over
                      ? null
                      : () => setState(() => _notes = !_notes),
                ),
              ),
              _Tool(
                label: 'Hint',
                child: ChunkyIconButton(
                  icon: Icons.lightbulb_rounded,
                  size: 52,
                  color: GameColors.sun,
                  badge: hints > 0
                      ? Text('$hints')
                      : const Icon(Icons.play_arrow_rounded),
                  badgeColor: hints > 0 ? GameColors.coral : GameColors.lime,
                  onPressed: _over ? null : _hint,
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 10, 8, 10),
          child: LayoutBuilder(
            builder: (context, c) {
              final w = (c.maxWidth - 8 * 5) / 9;
              return Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  for (var v = 1; v <= 9; v++)
                    Opacity(
                      opacity: g.placed(v) >= 9 ? 0.25 : 1,
                      child: ChunkyButton(
                        label: '$v',
                        width: w,
                        height: 58,
                        fontSize: 28,
                        depth: 5,
                        radius: 14,
                        color: Colors.white,
                        textColor: const Color(0xFF1B2440),
                        onPressed: g.placed(v) >= 9 || _over
                            ? null
                            : () => _digit(v),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
        const MavBannerAd(),
      ],
    );
  }
}

class _Tool extends StatelessWidget {
  const _Tool({required this.label, required this.child});
  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        child,
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
        ),
      ],
    );
  }
}
