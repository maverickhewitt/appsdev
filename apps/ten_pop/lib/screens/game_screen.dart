import 'dart:async';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/game.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/board_view.dart';
import '../widgets/confetti.dart';
import '../widgets/help_dialog.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.mode});
  final GameMode mode;

  @override
  State<GameScreen> createState() => GameScreenState();
}

class GameScreenState extends State<GameScreen> {
  final _board = GlobalKey<BoardViewState>();
  final _progress = Progress.instance;
  late TenPopGame _game;
  int? _selected;
  (int, int)? _hint;
  Timer? _later;
  bool _dialogOpen = false;
  bool _confetti = false;

  bool get _daily => widget.mode == GameMode.daily;

  @visibleForTesting
  TenPopGame get game => _game;

  @override
  void initState() {
    super.initState();
    final saved = _progress.savedGame(widget.mode);
    _game = saved ?? _freshGame();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      if (!_progress.seenHelp) {
        _progress.seenHelp = true;
        await _dialog(() => showHelp(context));
        if (!mounted) return;
      }
      if (saved == null) {
        _board.currentState?.playNew(0);
      } else {
        _checkStuck();
      }
    });
  }

  @override
  void dispose() {
    _later?.cancel();
    super.dispose();
  }

  TenPopGame _freshGame() => _daily
      ? TenPopGame.daily(today)
      : TenPopGame.stage(_progress.stage, startScore: _progress.runScore);

  void _startFresh() {
    _later?.cancel();
    _board.currentState?.snap();
    setState(() {
      _game = _freshGame();
      _selected = null;
      _hint = null;
      _confetti = false;
    });
    _board.currentState?.playNew(0);
    Fx.play(Sfx.whoosh, volume: .5);
  }

  /// Runs a dialog with the board locked.
  Future<T?> _dialog<T>(Future<T?> Function() show) async {
    _dialogOpen = true;
    try {
      return await show();
    } finally {
      _dialogOpen = false;
    }
  }

  bool get _locked => _dialogOpen || _game.isCleared;

  // ---- Playing

  void _tapCell(int i) {
    if (_locked) return;
    final first = _selected;
    if (first == null) {
      Fx.play(Sfx.tap, volume: .5);
      Fx.light();
      setState(() => _selected = i);
      return;
    }
    if (first == i) {
      setState(() => _selected = null);
      return;
    }
    final result = _game.tryMatch(first, i);
    if (result != null) {
      _matched(result);
    } else if (_game.board.cells[first] == _game.board.cells[i] ||
        _game.board.cells[first] + _game.board.cells[i] == 10) {
      // The right numbers, but something stands between them.
      _game.breakCombo();
      Fx.play(Sfx.error, volume: .5);
      Fx.medium();
      _board.currentState?.playBlocked(first, i);
      setState(() => _selected = null);
    } else {
      Fx.play(Sfx.tap, volume: .5);
      Fx.light();
      setState(() => _selected = i);
    }
  }

  void _matched(MatchResult result) {
    _progress.record(_game);
    if (result.removedRows.isEmpty) {
      Fx.play(result.combo > 4 ? Sfx.bonus : Sfx.pop);
      Fx.light();
    } else {
      Fx.play(Sfx.clear);
      Fx.medium();
    }
    _board.currentState?.playMatch(result);
    setState(() {
      _selected = null;
      _hint = null;
    });
    if (_game.isCleared) {
      _later?.cancel();
      _later = Timer(
        const Duration(milliseconds: 700),
        () => _win(result.clearBonus),
      );
    } else {
      _checkStuck();
    }
  }

  void _undo() {
    if (_locked) return;
    _later?.cancel();
    _board.currentState?.snap();
    setState(() {
      _game.undo();
      _selected = null;
      _hint = null;
    });
    _progress.record(_game);
    Fx.play(Sfx.slide, volume: .5);
  }

  void _addRows() {
    if (_locked || (_board.currentState?.isSliding ?? false)) return;
    if (_game.charges <= 0) {
      _offerVideo(
        title: 'More rows?',
        message:
            'You have used all your + charges. Watch a video to get '
            '${TenPopGame.adCharges} more.',
        onReward: grantCharges,
      );
      return;
    }
    final from = _game.addRows();
    if (from == null) return;
    _progress.record(_game);
    setState(() {
      _selected = null;
      _hint = null;
    });
    _board.currentState?.playNew(from);
    Fx.play(Sfx.whoosh);
    Fx.medium();
    _checkStuck();
  }

  void _showHint() {
    if (_locked || (_board.currentState?.isSliding ?? false)) return;
    final shown = _hint;
    if (shown != null) {
      _board.currentState?.playHint(shown.$1, shown.$2);
      return;
    }
    if (_game.needsRows) {
      _snack('No pairs right now. Add rows to go on.');
      return;
    }
    if (_progress.hints <= 0) {
      _offerVideo(
        title: 'More hints?',
        message: 'Watch a video to get ${Progress.adHints} hints.',
        onReward: grantHints,
      );
      return;
    }
    final pair = _game.findHint();
    if (pair == null) return;
    _progress.useHint();
    _game.breakCombo();
    _progress.record(_game);
    setState(() {
      _selected = null;
      _hint = pair;
    });
    _board.currentState?.playHint(pair.$1, pair.$2);
    Fx.play(Sfx.bonus, volume: .6);
  }

  // ---- Rewards

  /// Runs when a video is finished, even if the player has left the screen.
  @visibleForTesting
  void grantHints() {
    _progress.grantHints();
    if (mounted) setState(() {});
  }

  @visibleForTesting
  void grantCharges() {
    _game.grantCharges();
    _progress.record(_game);
    if (mounted) setState(() {});
  }

  void _watchVideo(VoidCallback onReward) {
    if (!MavAds.instance.showRewarded(onReward: onReward)) {
      _snack('No video available. Try again soon.');
    }
  }

  Future<void> _offerVideo({
    required String title,
    required String message,
    required VoidCallback onReward,
  }) async {
    final yes = await _dialog(
      () => showGameDialog<bool>(
        context: context,
        title: title,
        message: message,
        actions: (ctx) => [
          ChunkyButton(
            label: 'Watch video',
            icon: Icons.smart_display_rounded,
            height: 54,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
          ChunkyButton(
            label: 'Not now',
            color: GameColors.mint,
            height: 48,
            fontSize: 18,
            onPressed: () => Navigator.of(ctx).pop(false),
          ),
        ],
      ),
    );
    if (mounted && yes == true) _watchVideo(onReward);
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..clearSnackBars()
    ..showSnackBar(
      SnackBar(content: Text(text), duration: const Duration(seconds: 2)),
    );

  // ---- Endings

  /// Game over: no pair on the board and no way to add rows.
  void _checkStuck() {
    if (!_game.isStuck) return;
    _later?.cancel();
    _later = Timer(const Duration(milliseconds: 1000), () {
      if (mounted && !_dialogOpen && _game.isStuck) _gameOver();
    });
  }

  Future<void> _gameOver() async {
    Fx.play(Sfx.lose, volume: .6);
    final choice = await _dialog(
      () => showGameDialog<String>(
        context: context,
        title: 'No moves left',
        message:
            '${_game.board.liveCount} numbers to go. '
            'Score ${_game.score}, best $_best.',
        actions: (ctx) => [
          ChunkyButton(
            label: 'Get ${TenPopGame.adCharges} + charges',
            icon: Icons.smart_display_rounded,
            height: 52,
            fontSize: 19,
            onPressed: () => Navigator.of(ctx).pop('video'),
          ),
          if (_game.canUndo)
            ChunkyButton(
              label: 'Undo',
              icon: Icons.undo_rounded,
              color: GameColors.sky,
              height: 48,
              fontSize: 18,
              onPressed: () => Navigator.of(ctx).pop('undo'),
            ),
          ChunkyButton(
            label: 'Play again',
            icon: Icons.replay_rounded,
            color: GameColors.mint,
            height: 48,
            fontSize: 18,
            onPressed: () => Navigator.of(ctx).pop('again'),
          ),
        ],
      ),
    );
    if (!mounted) return;
    switch (choice) {
      case 'video':
        _watchVideo(grantCharges);
      case 'undo':
        _undo();
      case 'again':
        _playAgain();
    }
  }

  void _playAgain() {
    // Locked until the ad closes, so nothing can be tapped underneath it.
    _dialogOpen = true;
    MavAds.instance.showInterstitial(
      onDone: () {
        _dialogOpen = false;
        if (!_daily) _progress.endRun();
        if (mounted) _startFresh();
      },
    );
  }

  Future<void> _confirmRestart() async {
    if (_locked) return;
    final yes = await _dialog(
      () => showGameDialog<bool>(
        context: context,
        title: 'Start over?',
        message: _daily
            ? "Today's board starts again and your score goes back to 0."
            : 'Stage ${_game.id} starts again and your score goes back to 0.',
        actions: (ctx) => [
          ChunkyButton(
            label: 'Start over',
            icon: Icons.replay_rounded,
            height: 54,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
          ChunkyButton(
            label: 'Keep playing',
            color: GameColors.mint,
            height: 48,
            fontSize: 18,
            onPressed: () => Navigator.of(ctx).pop(false),
          ),
        ],
      ),
    );
    if (mounted && yes == true) _playAgain();
  }

  Future<void> _win(int bonus) async {
    if (!mounted) return;
    Fx.play(Sfx.win);
    Fx.heavy();
    setState(() => _confetti = true);
    final streak = _progress.streakOn(_game.id);
    final next = await _dialog(
      () => showGameDialog<bool>(
        context: context,
        icon: Icons.emoji_events_rounded,
        title: _daily ? 'Daily cleared!' : 'Stage ${_game.id} clear!',
        message:
            'Score ${_game.score}, best $_best.\n'
            'Board bonus +$bonus.'
            '${_daily ? '\nDaily streak: $streak.' : ''}',
        actions: (ctx) => [
          ChunkyButton(
            label: _daily ? 'Play again' : 'Next stage',
            icon: _daily ? Icons.replay_rounded : Icons.skip_next_rounded,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
          ChunkyButton(
            label: 'Home',
            icon: Icons.home_rounded,
            color: GameColors.mint,
            height: 50,
            fontSize: 19,
            onPressed: () => Navigator.of(ctx).pop(false),
          ),
        ],
      ),
    );
    if (!mounted) return;
    if (next == true) {
      MavAds.instance.showInterstitial(
        onDone: () {
          if (mounted) _startFresh();
        },
      );
    } else {
      Navigator.of(context).pop();
    }
  }

  int get _best => _daily ? _progress.dailyBest : _progress.bestScore;

  // ---- Layout

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: GameBackground(
        child: Stack(
          children: [
            SafeArea(
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 560),
                  child: Column(
                    children: [
                      _header(),
                      const SizedBox(height: 8),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(8, 0, 8, 6),
                          child: GamePanel(
                            padding: EdgeInsets.zero,
                            radius: 18,
                            color: AppColors.card,
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(14),
                              child: Padding(
                                // Room for the raised and hinted tiles.
                                padding: const EdgeInsets.all(4),
                                child: BoardView(
                                  key: _board,
                                  board: _game.board,
                                  selected: _selected,
                                  hint: _hint,
                                  colored: _progress.pairColors,
                                  onTapCell: _tapCell,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                      _status(),
                      _tools(),
                      const MavBannerAd(),
                    ],
                  ),
                ),
              ),
            ),
            if (_confetti)
              Positioned.fill(
                child: Confetti(
                  onDone: () => setState(() => _confetti = false),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _header() => Padding(
    padding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
    child: Row(
      children: [
        ChunkyIconButton(
          icon: Icons.arrow_back_rounded,
          size: 44,
          tooltip: 'Back',
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        const SizedBox(width: 6),
        Expanded(
          // The chips have a fixed height, so their text does not scale.
          child: MediaQuery.withNoTextScaling(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: Row(
                children: [
                  HudChip(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          _daily ? 'Daily' : 'Stage ${_game.id}',
                          style: const TextStyle(fontSize: 16, height: 1.1),
                        ),
                        Text(
                          _daily
                              ? 'Streak ${_progress.streakOn(today)}'
                              : 'Score ×${_game.multiplier}',
                          style: const TextStyle(
                            fontSize: 12,
                            height: 1.1,
                            color: GameColors.sun,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  HudChip(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '${_game.score}',
                          key: const Key('score'),
                          style: const TextStyle(fontSize: 17, height: 1.1),
                        ),
                        Text(
                          'Best $_best',
                          style: const TextStyle(
                            fontSize: 12,
                            height: 1.1,
                            color: GameColors.sun,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(width: 6),
        ChunkyIconButton(
          icon: Icons.question_mark_rounded,
          size: 44,
          tooltip: 'How to play',
          onPressed: () {
            if (!_locked) _dialog(() => showHelp(context));
          },
        ),
        const SizedBox(width: 6),
        ChunkyIconButton(
          icon: Icons.replay_rounded,
          size: 44,
          tooltip: 'Start over',
          onPressed: _confirmRestart,
        ),
      ],
    ),
  );

  Widget _status() {
    final left = _game.board.liveCount;
    final text = _game.isCleared
        ? 'Board clear!'
        : _game.isStuck
        ? 'No pairs and no + charges left'
        : _game.needsRows
        ? 'No pairs left. Tap Add rows!'
        : '$left numbers left'
              '${_game.combo > 1 ? '  ·  Combo ${_game.combo}' : ''}';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(
          text,
          style: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w700,
            color: AppColors.ink,
          ),
        ),
      ),
    );
  }

  Widget _tools() {
    final hints = _progress.hints;
    final charges = _game.charges;
    const video = Icon(Icons.smart_display_rounded, color: AppColors.ink);
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          ChunkyIconButton(
            icon: Icons.undo_rounded,
            color: GameColors.sky,
            size: 54,
            tooltip: 'Undo',
            onPressed: _game.canUndo ? _undo : null,
          ),
          const SizedBox(width: 12),
          ChunkyIconButton(
            icon: Icons.lightbulb_rounded,
            color: GameColors.sun,
            size: 54,
            tooltip: 'Hint',
            badge: hints > 0 ? Text('$hints') : video,
            badgeColor: Colors.white,
            onPressed: _showHint,
          ),
          const SizedBox(width: 18),
          Expanded(
            child: ChunkyButton(
              label: 'Add rows',
              icon: Icons.add_rounded,
              height: 50,
              fontSize: 20,
              radius: 18,
              trailing: charges > 0
                  ? CircleAvatar(
                      radius: 14,
                      backgroundColor: AppColors.ink,
                      child: Text(
                        '$charges',
                        textScaler: TextScaler.noScaling,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    )
                  : video,
              onPressed: _addRows,
            ),
          ),
        ],
      ),
    );
  }
}
