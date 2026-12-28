import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/flask_game.dart';
import '../game/levels.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/flask_board.dart';
import '../widgets/flask_paint.dart';
import '../widgets/stars_row.dart';
import 'help_screen.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.level});
  final int level;

  @override
  State<GameScreen> createState() => GameScreenState();
}

class GameScreenState extends State<GameScreen>
    with SingleTickerProviderStateMixin {
  late final BoardAnimator _animator;
  late FlaskGame _game;
  int? _selected;
  bool _won = false;
  bool _stuck = false;

  /// A pour was made since the last check for dead ends.
  bool _unchecked = false;
  bool _dialogOpen = false;

  @visibleForTesting
  FlaskGame get game => _game;

  @override
  void initState() {
    super.initState();
    _animator = BoardAnimator(
      this,
      onPoured: () => Fx.play(Sfx.pour, volume: 0.6),
      onCorked: (_) {
        Fx.play(Sfx.clear);
        Fx.medium();
      },
      onIdle: _settled,
    );
    _load(widget.level);
    WidgetsBinding.instance.addPostFrameCallback((_) => _introduceMystery());
  }

  @override
  void dispose() {
    _animator.dispose();
    super.dispose();
  }

  void _load(int number) {
    final level = levelFor(number);
    _game =
        FlaskGame.fromJson(Progress.instance.savedGame(number), level) ??
        FlaskGame(level);
    _selected = null;
    _won = false;
    _stuck = _game.hasHistory && _game.isStuck;
    _unchecked = false;
    _animator.reset();
  }

  void _save() => Progress.instance.saveGame(
    _game.level.number,
    _game.hasHistory || _game.extraTube ? _game.toJson() : null,
  );

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  // ------------------------------------------------------------------- Moves

  void _select(int? i) {
    setState(() => _selected = i);
    _animator.selected = i;
  }

  void _tap(int i) {
    if (_won || _dialogOpen) return;
    final from = _selected;
    if (from == null) {
      if (_game.canLift(i)) {
        _animator.finish(i);
        Fx.play(Sfx.tap, volume: 0.5);
        Fx.light();
        _select(i);
      } else if (_game.done(i)) {
        _animator.shake(i);
      }
      return;
    }
    if (from == i) {
      Fx.play(Sfx.tap, volume: 0.4);
      _select(null);
      return;
    }
    final hidden = _game.hidden[from];
    final pour = _game.pour(from, i);
    if (pour == null) {
      if (_game.canLift(i)) {
        // Probably wants to pour this one instead.
        _animator.finish(i);
        Fx.play(Sfx.tap, volume: 0.5);
        Fx.light();
        _select(i);
      } else {
        Fx.play(Sfx.error, volume: 0.5);
        _animator.shake(i);
        _select(null);
      }
      return;
    }
    Fx.light();
    _unchecked = true;
    _won = _game.isWon;
    if (_won) {
      // Saved right away: the player may leave during the last animation.
      Progress.instance.completeLevel(
        _game.level.number,
        _game.level.starsFor(_game.moves),
      );
    } else {
      _save();
    }
    _animator.fly(_game, pour, hiddenBefore: hidden);
    _select(null);
  }

  void _undo() {
    if (_won || _dialogOpen) return;
    if (_game.hasHistory && _game.undos == 0) {
      _videoForUndos();
      return;
    }
    final pour = _game.undo();
    if (pour == null) return;
    Fx.play(Sfx.whoosh, volume: 0.5);
    _animator.fly(_game, pour, hiddenBefore: _game.hidden[pour.to], undo: true);
    _select(null);
    _save();
    // Only the note changes here; the dialog waits for the next pour.
    _unchecked = false;
    setState(() => _stuck = _game.isStuck);
  }

  void _restart() {
    setState(() {
      _game.restart();
      _selected = null;
      _stuck = false;
      _unchecked = false;
    });
    _animator.reset();
    Fx.play(Sfx.whoosh);
    _save();
  }

  // ----------------------------------------------------------------- Rewards

  void _video(VoidCallback reward) {
    final shown = MavAds.instance.showRewarded(onReward: reward);
    if (!shown) _snack('No video available. Try again soon.');
  }

  void _videoForUndos() => _video(rewardUndos);
  void _videoForTube() {
    if (!_won && !_dialogOpen && !_game.extraTube) _video(rewardTube);
  }

  @visibleForTesting
  void rewardUndos() {
    if (!mounted) return;
    setState(_game.refillUndos);
    _save();
    Fx.play(Sfx.bonus);
  }

  @visibleForTesting
  void rewardTube() {
    if (!mounted || !_game.addTube()) return;
    setState(() => _stuck = _game.isStuck);
    _animator.popIn();
    _save();
    Fx.play(Sfx.bonus);
  }

  // ----------------------------------------------------------------- Dialogs

  /// The board stopped moving.
  void _settled() {
    if (!mounted || _dialogOpen) return;
    if (_won) {
      _showWin();
    } else if (_unchecked) {
      _unchecked = false;
      final stuck = _game.isStuck;
      if (stuck != _stuck) setState(() => _stuck = stuck);
      if (stuck) _showStuck();
    }
  }

  Future<T?> _dialog<T>(Future<T?> Function() show) async {
    _dialogOpen = true;
    final result = await show();
    _dialogOpen = false;
    return mounted ? result : null;
  }

  Future<void> _showWin() async {
    final level = _game.level;
    final stars = level.starsFor(_game.moves);
    Fx.play(Sfx.win);
    Fx.heavy();
    final next = await _dialog(
      () => showGameDialog<bool>(
        context: context,
        title: 'SORTED!',
        titleColor: GameColors.sun,
        message:
            'Level ${level.number} in ${_game.moves} pours'
            '${stars < 3 ? '\n3 stars: ${level.threeStarMoves} or fewer' : ''}',
        actions: (ctx) => [
          StarsRow(stars, size: 56),
          ChunkyButton(
            label: 'NEXT LEVEL',
            icon: Icons.play_arrow_rounded,
            fontSize: 22,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
          Row(
            children: [
              Expanded(
                child: ChunkyButton(
                  label: 'Replay',
                  color: GameColors.sky,
                  height: 48,
                  fontSize: 17,
                  onPressed: () => Navigator.of(ctx).pop(false),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ChunkyButton(
                  label: 'Menu',
                  color: GameColors.sky,
                  height: 48,
                  fontSize: 17,
                  onPressed: () => Navigator.of(ctx).pop(),
                ),
              ),
            ],
          ),
        ],
      ),
    );
    if (!mounted) return;
    if (next == null) {
      Navigator.of(context).pop();
    } else if (next) {
      MavAds.instance.showInterstitial(
        onDone: () {
          if (!mounted) return;
          setState(() => _load(level.number + 1));
          _introduceMystery();
        },
      );
    } else {
      setState(() => _load(level.number));
    }
  }

  Future<void> _showStuck() async {
    Fx.play(Sfx.lose, volume: 0.6);
    final choice = await _dialog(
      () => showGameDialog<VoidCallback>(
        context: context,
        title: 'STUCK!',
        titleColor: GameColors.coral,
        message: 'No pour can win from here.',
        dismissible: true,
        actions: (ctx) => [
          ChunkyButton(
            label: _game.undos > 0 ? 'Undo (${_game.undos} left)' : '+3 undos',
            icon: _game.undos > 0
                ? Icons.undo_rounded
                : Icons.ondemand_video_rounded,
            height: 52,
            fontSize: 19,
            onPressed: () => Navigator.of(ctx).pop(_undo),
          ),
          if (!_game.extraTube)
            ChunkyButton(
              label: '+1 tube',
              icon: Icons.ondemand_video_rounded,
              color: GameColors.mint,
              height: 52,
              fontSize: 19,
              onPressed: () => Navigator.of(ctx).pop(_videoForTube),
            ),
          ChunkyButton(
            label: 'Start over',
            icon: Icons.replay_rounded,
            color: GameColors.peach,
            height: 52,
            fontSize: 19,
            onPressed: () => Navigator.of(ctx).pop(_restart),
          ),
        ],
      ),
    );
    choice?.call();
  }

  Future<void> _confirmRestart() async {
    if (_won || _dialogOpen || !_game.hasHistory) return;
    final yes = await _dialog(
      () => showGameDialog<bool>(
        context: context,
        title: 'START OVER?',
        message: 'All flasks go back to how they were.',
        dismissible: true,
        actions: (ctx) => [
          ChunkyButton(
            label: 'Start over',
            icon: Icons.replay_rounded,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
          ChunkyButton(
            label: 'Keep playing',
            color: GameColors.sky,
            height: 50,
            fontSize: 18,
            onPressed: () => Navigator.of(ctx).pop(false),
          ),
        ],
      ),
    );
    if (yes == true) _restart();
  }

  Future<void> _introduceMystery() async {
    final p = Progress.instance;
    if (!mounted || !_game.level.mystery || p.mysterySeen) return;
    p.mysterySeen = true;
    await _dialog(
      () => showGameDialog<void>(
        context: context,
        icon: Icons.question_mark_rounded,
        iconColor: GameColors.lilac,
        title: 'MYSTERY!',
        message: 'Hidden layers show their color when they reach the top.',
        dismissible: true,
        actions: (ctx) => [
          ChunkyButton(
            label: 'Got it',
            onPressed: () => Navigator.of(ctx).pop(),
          ),
        ],
      ),
    );
  }

  // ------------------------------------------------------------------ Layout

  String get _note {
    if (_won) return '';
    if (_stuck) return 'No pour can win from here. Undo or start over.';
    if (_game.level.number == 1) {
      if (_selected != null) {
        return 'Now tap the same color, or an empty flask';
      }
      return _game.moves == 0
          ? 'Tap a flask to pick it up'
          : 'Fill each flask with a single color';
    }
    if (_game.level.mystery) return 'Reach a hidden layer to see its color';
    return '';
  }

  Widget _score() {
    final level = _game.level;
    final moves = _game.moves;
    final stars = level.starsFor(moves);
    final limit = switch (stars) {
      3 => ' / ${level.threeStarMoves}',
      2 => ' / ${level.twoStarMoves}',
      _ => '',
    };
    return HudChip(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          StarsRow(stars),
          const SizedBox(width: 8),
          Text('$moves$limit pours'),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final undos = _game.undos;
    return Scaffold(
      body: LabBackground(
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
                      tooltip: 'Back',
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          'Level ${_game.level.number}',
                          size: 30,
                          color: _game.level.mystery
                              ? GameColors.lilac
                              : Colors.white,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.question_mark_rounded,
                      size: 46,
                      tooltip: 'How to play',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const HelpScreen(),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.replay_rounded,
                      size: 46,
                      tooltip: 'Start over',
                      color: GameColors.peach,
                      onPressed: _game.hasHistory ? _confirmRestart : null,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14),
                child: FittedBox(fit: BoxFit.scaleDown, child: _score()),
              ),
              const SizedBox(height: 8),
              // Always there, so the board does not jump.
              SizedBox(
                height: 24,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      _note,
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: ink,
                      ),
                    ),
                  ),
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(8, 0, 8, 4),
                  child: FlaskBoard(
                    game: _game,
                    animator: _animator,
                    symbols: Progress.instance.patterns,
                    onTap: _tap,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Row(
                  children: [
                    Expanded(
                      child: ChunkyButton(
                        label: undos > 0 ? 'Undo $undos' : '+3 undo',
                        icon: undos > 0
                            ? Icons.undo_rounded
                            : Icons.ondemand_video_rounded,
                        height: 52,
                        fontSize: 18,
                        onPressed: _game.hasHistory ? _undo : null,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: ChunkyButton(
                        label: '+1 tube',
                        icon: Icons.ondemand_video_rounded,
                        color: GameColors.mint,
                        height: 52,
                        fontSize: 18,
                        onPressed: _game.extraTube ? null : _videoForTube,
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
