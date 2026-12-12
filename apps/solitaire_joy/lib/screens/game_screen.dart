import 'dart:async';
import 'dart:math';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/klondike.dart';
import '../game/table_view.dart';
import '../services/progress.dart';
import '../theme.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, this.newGameDraw3});

  /// Start a new game (draw 3 if true), or continue the saved one (null).
  final bool? newGameDraw3;

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> with WidgetsBindingObserver {
  late Klondike _game;
  bool _paused = false;
  bool _over = false;
  bool _autoFinishing = false;
  bool _stuckShown = false;
  Move? _hint;
  Timer? _timer;
  Timer? _hintTimer;
  final _table = GlobalKey<TableViewState>();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final saved = Progress.instance.savedGame;
    if (widget.newGameDraw3 == null && saved != null && !saved.won) {
      _game = saved;
    } else {
      _game = _deal(widget.newGameDraw3 ?? false);
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => _table.currentState?.animateDeal(),
      );
    }
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  Klondike _deal(bool draw3) {
    final g = Klondike(draw3: draw3)..deal(Random());
    final p = Progress.instance;
    p.played = p.played + 1;
    p.savedGame = g;
    return g;
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _hintTimer?.cancel();
    if (!_game.won) Progress.instance.savedGame = _game;
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _paused = state != AppLifecycleState.resumed;
    if (_paused && !_game.won) Progress.instance.savedGame = _game;
  }

  void _tick() {
    if (_paused || _over || _game.moves == 0) return;
    setState(() => _game.seconds++);
    if (_game.seconds % 10 == 0) _save();
  }

  void _save() => Progress.instance.savedGame = _game;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _clearHint() {
    _hintTimer?.cancel();
    _hint = null;
  }

  // --------------------------------------------------------------- moves

  void _changed() {
    _haptic(HapticFeedback.selectionClick);
    _clearHint();
    _stuckShown = false;
    setState(() {});
    _save();
    _checkState();
  }

  void _invalid() => _haptic(HapticFeedback.lightImpact);

  void _checkState() {
    final g = _game;
    if (g.won) {
      _win();
    } else if (g.canAutoFinish && !_autoFinishing) {
      _autoFinish();
    } else if (!g.hasMoves && !_stuckShown) {
      _stuckShown = true;
      Future.delayed(const Duration(milliseconds: 500), () {
        if (mounted && !_game.hasMoves && !_over) _showStuck();
      });
    }
  }

  Future<void> _autoFinish() async {
    _autoFinishing = true;
    while (mounted && _game.autoStep() != null) {
      _haptic(HapticFeedback.selectionClick);
      setState(() {});
      await Future<void>.delayed(const Duration(milliseconds: 90));
    }
    _autoFinishing = false;
    if (mounted && _game.won) _win();
  }

  void _undo() {
    if (_over || _autoFinishing) return;
    if (_game.undo()) {
      _clearHint();
      _stuckShown = false;
      setState(() {});
      _save();
    }
  }

  void _showHint() {
    if (_over || _autoFinishing) return;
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
    if (!_game.hasMoves) {
      _snack('No moves left. Try Undo or a new game.');
      return;
    }
    final m = _game.hint();
    p.hints = p.hints - 1;
    _hintTimer?.cancel();
    setState(() => _hint = m ?? (stockPile, 1, wastePile));
    if (m == null && _game.stock.isEmpty) _snack('Tap the deck to flip it.');
    _hintTimer = Timer(const Duration(milliseconds: 2400), () {
      if (mounted) setState(() => _hint = null);
    });
  }

  // ------------------------------------------------------------- endings

  void _win() {
    if (_over) return;
    _over = true;
    Progress.instance.recordWin(_game.draw3, _game.seconds);
    Progress.instance.savedGame = null;
    Future.delayed(const Duration(milliseconds: 700), () {
      if (mounted) _showWin();
    });
  }

  /// New game after a natural break (interstitial is policy-capped).
  void _afterGame(bool draw3) {
    final p = Progress.instance;
    p.gamesFinished = p.gamesFinished + 1;
    void go() {
      if (!mounted) return;
      setState(() {
        _game = _deal(draw3);
        _over = false;
        _stuckShown = false;
        _clearHint();
      });
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => _table.currentState?.animateDeal(),
      );
    }

    if (p.gamesFinished > firstInterstitialAfterGames) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  Future<void> _showWin() async {
    final g = _game;
    _haptic(HapticFeedback.heavyImpact);
    final record = Progress.instance.bestTime(g.draw3) == g.seconds;
    final again = await showGameDialog<bool>(
      context: context,
      dismissible: false,
      icon: Icons.emoji_events_rounded,
      title: record ? 'NEW RECORD!' : 'YOU WIN!',
      titleColor: GameColors.sun,
      message:
          '${g.draw3 ? 'Draw 3' : 'Draw 1'} · ${formatTime(g.seconds)}\n'
          '${g.moves} moves',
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
      _afterGame(g.draw3);
    } else {
      Progress.instance.gamesFinished = Progress.instance.gamesFinished + 1;
      Navigator.of(context).pop();
    }
  }

  Future<void> _showStuck() async {
    final choice = await showGameDialog<String>(
      context: context,
      icon: Icons.block_rounded,
      iconColor: GameColors.peach,
      title: 'NO MOVES',
      titleColor: GameColors.peach,
      message:
          'There are no useful moves left.\nUndo a few steps or deal again.',
      actions: (ctx) => [
        if (_game.canUndo)
          ChunkyButton(
            label: 'Undo',
            icon: Icons.undo_rounded,
            color: GameColors.sky,
            onPressed: () => Navigator.of(ctx).pop('undo'),
          ),
        ChunkyButton(
          label: 'New Game',
          icon: Icons.refresh_rounded,
          color: GameColors.lime,
          height: 52,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop('new'),
        ),
      ],
    );
    if (!mounted) return;
    if (choice == 'undo') {
      _undo();
    } else if (choice == 'new') {
      _afterGame(_game.draw3);
    }
  }

  Future<void> _confirmNew() async {
    if (_over || _autoFinishing) return;
    final ok = await showGameDialog<bool>(
      context: context,
      icon: Icons.refresh_rounded,
      title: 'NEW GAME?',
      message: 'This game will be lost.',
      actions: (ctx) => [
        ChunkyButton(
          label: 'Deal Again',
          icon: Icons.style_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'Keep Playing',
          color: GameColors.sky,
          height: 52,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (ok == true && mounted) _afterGame(_game.draw3);
  }

  // ----------------------------------------------------------------- build

  @override
  Widget build(BuildContext context) {
    final g = _game;
    final hints = Progress.instance.hints;
    final busy = _over || _autoFinishing;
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
                    HudChip(child: Text(g.draw3 ? 'Draw 3' : 'Draw 1')),
                    const Spacer(),
                    HudChip(child: Text('Moves ${g.moves}')),
                    const SizedBox(width: 8),
                    HudChip(child: Text(formatTime(g.seconds))),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(2, 10, 2, 4),
                  child: TableView(
                    key: _table,
                    game: g,
                    hint: _hint,
                    enabled: !busy,
                    backColor: cardBackColor,
                    onChanged: _changed,
                    onInvalid: _invalid,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 0, 18, 8),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    _Tool(
                      label: 'New',
                      child: ChunkyIconButton(
                        icon: Icons.style_rounded,
                        size: 52,
                        color: GameColors.lime,
                        onPressed: busy ? null : _confirmNew,
                      ),
                    ),
                    _Tool(
                      label: 'Undo',
                      child: ChunkyIconButton(
                        icon: Icons.undo_rounded,
                        size: 52,
                        color: GameColors.sky,
                        onPressed: g.canUndo && !busy ? _undo : null,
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
                        badgeColor: hints > 0
                            ? GameColors.coral
                            : GameColors.lime,
                        onPressed: busy ? null : _showHint,
                      ),
                    ),
                  ],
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
