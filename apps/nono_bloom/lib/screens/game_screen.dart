import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/nono_game.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/art.dart';
import '../widgets/board.dart';
import '../widgets/help.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.puzzle});

  final Puzzle puzzle;

  @override
  State<GameScreen> createState() => GameScreenState();
}

@visibleForTesting
class GameScreenState extends State<GameScreen>
    with SingleTickerProviderStateMixin {
  late NonoGame game;
  late BoardFx _fx;
  late final _reveal = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2400),
  );
  bool _crossMode = false;
  bool _won = false;
  bool _showResult = false;
  bool _dialogOpen = false;
  bool _leaving = false;
  String? _unlocked; // pack opened by this win

  Puzzle get _puzzle => widget.puzzle;
  Progress get _progress => Progress.instance;

  @override
  void initState() {
    super.initState();
    _fx = BoardFx();
    game = _progress.savedGame(_puzzle) ?? _fresh();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!_progress.seenHelp) {
        _progress.seenHelp = true;
        await _help();
      }
      if (mounted && game.isOut) _showFail();
    });
  }

  NonoGame _fresh() =>
      NonoGame(_puzzle.picture, autoCross: _progress.autoCross);

  @override
  void dispose() {
    _reveal.dispose();
    _fx.dispose();
    super.dispose();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _save() {
    if (!_won) _progress.saveGame(_puzzle, game);
  }

  Future<void> _help() async {
    if (_dialogOpen) return;
    _dialogOpen = true;
    await showHelp(context);
    _dialogOpen = false;
  }

  // ----------------------------------------------------------------- play

  bool _paint(int cell, Brush brush) {
    final n = game.size;
    final lines = [cell ~/ n, n + cell % n];
    final wasDone = [for (final l in lines) game.lineDone(l)];
    final result = game.paint(cell, brush);
    switch (result) {
      case PaintResult.none:
        return true;
      case PaintResult.mistake:
        _fx.mistake(cell);
        Fx.play(Sfx.error);
        Fx.heavy();
        setState(() {}); // hearts
        _save();
        if (game.isOut) _showFail();
        return false;
      case PaintResult.changed:
        if (brush == Brush.fill) {
          _afterFill(cell, lines, wasDone);
        } else {
          Fx.play(Sfx.tap, volume: .5);
          Fx.light();
        }
        return !_won;
    }
  }

  void _afterFill(int cell, List<int> lines, List<bool> wasDone) {
    _fx.pop(cell);
    var finished = false;
    for (var i = 0; i < lines.length; i++) {
      if (!wasDone[i] && game.lineDone(lines[i])) {
        _fx.line(lines[i]);
        finished = true;
      }
    }
    if (game.isWon) {
      _win();
      return;
    }
    Fx.play(finished ? Sfx.pop : Sfx.place, volume: finished ? .8 : .5);
    finished ? Fx.medium() : Fx.light();
  }

  Future<void> _win() async {
    if (_won) return;
    final wereOpen = packs.where(_progress.isPackOpen).toSet();
    _progress.recordWin(_puzzle, game.stars);
    _unlocked = packs
        .where((k) => _progress.isPackOpen(k) && !wereOpen.contains(k))
        .firstOrNull
        ?.label;
    setState(() => _won = true);
    Fx.play(Sfx.win);
    Fx.heavy();
    try {
      await _reveal.forward().orCancel;
    } on TickerCanceled {
      return; // left the screen
    }
    if (mounted) setState(() => _showResult = true);
  }

  // ---------------------------------------------------------------- hints

  void _hintPressed() {
    if (_won || _dialogOpen || game.isOut) return;
    if (_progress.hints > 0) {
      _progress.hints--;
      revealCell();
      return;
    }
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (mounted) revealCell();
      },
    );
    if (!shown) _snack('No video available. Try again soon.');
  }

  /// The hint itself: a free one or the reward for a video.
  @visibleForTesting
  void revealCell() {
    final before = [for (var l = 0; l < game.size * 2; l++) game.lineDone(l)];
    final cell = game.hint();
    if (cell == null) return;
    final n = game.size, lines = [cell ~/ n, n + cell % n];
    _fx.hint(cell);
    _afterFill(cell, lines, [for (final l in lines) before[l]]);
    if (!_won) Fx.play(Sfx.bonus);
    setState(() {});
    _save();
  }

  // ----------------------------------------------------------------- fail

  Future<void> _showFail() async {
    if (_dialogOpen || !mounted) return;
    _dialogOpen = true;
    Fx.play(Sfx.lose);
    final choice = await showGameDialog<String>(
      context: context,
      // The dialog cannot scroll: no icon on very short phones.
      icon: MediaQuery.sizeOf(context).height < 620
          ? null
          : Icons.heart_broken_rounded,
      iconColor: Bloom.heart,
      title: 'OUT OF HEARTS',
      titleColor: GameColors.coral,
      message: 'Watch a video to get all hearts back?',
      actions: (ctx) => [
        ChunkyButton(
          label: 'GET 3 HEARTS',
          icon: Icons.ondemand_video_rounded,
          color: GameColors.sun,
          height: 56,
          fontSize: 21,
          onPressed: () => Navigator.of(ctx).pop('hearts'),
        ),
        ChunkyButton(
          label: 'START OVER',
          icon: Icons.replay_rounded,
          color: GameColors.mint,
          height: 50,
          fontSize: 19,
          onPressed: () => Navigator.of(ctx).pop('restart'),
        ),
        ChunkyButton(
          label: 'LEAVE',
          color: GameColors.peach,
          height: 46,
          fontSize: 18,
          onPressed: () => Navigator.of(ctx).pop('leave'),
        ),
      ],
    );
    _dialogOpen = false;
    if (!mounted) return;
    switch (choice) {
      case 'hearts':
        final shown = MavAds.instance.showRewarded(
          onReward: restoreHearts,
          onClosed: () {
            // Closed early: the choice is still open.
            if (mounted && game.isOut) _showFail();
          },
        );
        if (!shown) {
          _snack('No video available. Try again soon.');
          _showFail();
        }
      case 'restart':
        _progress.clearSave(_puzzle);
        setState(() => game = _fresh());
      default:
        _leave();
    }
  }

  /// The reward for a video after the last mistake.
  @visibleForTesting
  void restoreHearts() {
    game.restoreHearts();
    _save();
    if (!mounted) return;
    Fx.play(Sfx.bonus);
    setState(() {});
  }

  // ------------------------------------------------------------- go on

  /// A solved puzzle is the only place for an interstitial.
  void _afterWin(VoidCallback go) {
    if (_leaving) return;
    _leaving = true;
    MavAds.instance.showInterstitial(
      onDone: () {
        if (mounted) go();
      },
    );
  }

  void _leave() {
    if (_won) {
      _afterWin(() => Navigator.of(context).pop());
    } else if (!_leaving) {
      _leaving = true;
      _save();
      Navigator.of(context).pop();
    }
  }

  void _next(Puzzle next) => _afterWin(
    () => Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => GameScreen(puzzle: next)),
    ),
  );

  // ---------------------------------------------------------------- build

  String get _title {
    final day = _puzzle.day;
    if (day != null) return 'Daily ${day.day}/${day.month}';
    final p = _puzzle.picture, pack = packOf(p);
    return '${pack.label}  #${pack.pictures.indexOf(p) + 1}';
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: _leaving || !_won,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) _leave();
    },
    child: Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              _topBar(),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(6, 8, 6, 8),
                  child: NonoBoard(
                    key: ValueKey(game),
                    game: game,
                    crossMode: _crossMode,
                    enabled: !_won && !_dialogOpen && !game.isOut,
                    fx: _fx,
                    reveal: _reveal,
                    onPaint: _paint,
                    onStrokeEnd: _save,
                  ),
                ),
              ),
              AnimatedSize(
                duration: const Duration(milliseconds: 300),
                curve: Curves.easeOut,
                alignment: Alignment.topCenter,
                child: _showResult ? _result() : _controls(),
              ),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _topBar() => Padding(
    padding: const EdgeInsets.fromLTRB(10, 8, 10, 0),
    child: Row(
      children: [
        ChunkyIconButton(
          icon: Icons.arrow_back_rounded,
          tooltip: 'Back',
          size: 44,
          onPressed: _leave,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Align(
            alignment: Alignment.centerLeft,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: HudChip(child: Text(_title)),
            ),
          ),
        ),
        const SizedBox(width: 6),
        Semantics(
          label: '${game.hearts} hearts left',
          child: HudChip(
            color: Bloom.cream,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (var i = 0; i < NonoGame.maxHearts; i++)
                  AnimatedSwitcher(
                    duration: const Duration(milliseconds: 250),
                    transitionBuilder: (child, a) =>
                        ScaleTransition(scale: a, child: child),
                    child: Icon(
                      i < game.hearts
                          ? Icons.favorite_rounded
                          : Icons.favorite_border_rounded,
                      key: ValueKey(i < game.hearts),
                      size: 24,
                      color: i < game.hearts
                          ? Bloom.heart
                          : const Color(0xFFB9A79C),
                    ),
                  ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 8),
        ChunkyIconButton(
          icon: Icons.question_mark_rounded,
          tooltip: 'How to play',
          size: 44,
          color: GameColors.sky,
          onPressed: _won ? null : _help,
        ),
      ],
    ),
  );

  Widget _controls() {
    final hints = _progress.hints;
    return IgnorePointer(
      ignoring: _won,
      child: AnimatedOpacity(
        duration: const Duration(milliseconds: 250),
        opacity: _won ? 0 : 1,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
          child: Row(
            children: [
              Expanded(child: _modeButton('FILL', Icons.stop_rounded, false)),
              const SizedBox(width: 8),
              Expanded(child: _modeButton('CROSS', Icons.close_rounded, true)),
              const SizedBox(width: 14),
              ChunkyIconButton(
                icon: Icons.lightbulb_rounded,
                tooltip: 'Reveal a square',
                size: 54,
                color: GameColors.sun,
                badge: hints > 0
                    ? Text('$hints')
                    : const Icon(Icons.ondemand_video_rounded),
                badgeColor: Colors.white,
                onPressed: _hintPressed,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _modeButton(String label, IconData icon, bool cross) {
    final on = _crossMode == cross;
    return Semantics(
      selected: on,
      child: ChunkyButton(
        label: label,
        icon: icon,
        height: 52,
        fontSize: 18,
        radius: 18,
        haptics: false,
        color: on
            ? (cross ? Bloom.terracotta : const Color(0xFF6FD98A))
            : const Color(0xFFDDE8CC),
        textColor: on ? Bloom.ink : const Color(0xFF5B7059),
        onPressed: () {
          if (on) return;
          Fx.play(Sfx.tick, volume: .5);
          Fx.light();
          setState(() => _crossMode = cross);
        },
      ),
    );
  }

  Widget _result() {
    final next = _progress.nextPicture(
      from: _puzzle.isDaily ? null : packOf(_puzzle.picture),
    );
    final streak = _progress.streak(Progress.clock());
    final note = _unlocked != null
        ? '$_unlocked pictures are open now!'
        : _puzzle.isDaily
        ? 'Daily streak: $streak ${streak == 1 ? 'day' : 'days'}'
        : game.mistakes == 0
        ? 'No mistakes. Perfect bloom!'
        : 'Added to your gallery';
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: OutlinedText(
                    _puzzle.picture.name,
                    size: 30,
                    color: GameColors.sun,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Stars(game.stars, size: 26),
            ],
          ),
          const SizedBox(height: 2),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              note,
              style: const TextStyle(
                color: Bloom.ink,
                fontSize: 17,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: ChunkyButton(
                  label: next == null ? 'DONE' : 'BACK',
                  height: 52,
                  fontSize: 18,
                  color: GameColors.mint,
                  onPressed: _leave,
                ),
              ),
              if (next != null) ...[
                const SizedBox(width: 10),
                Expanded(
                  flex: 2,
                  child: ChunkyButton(
                    label: 'NEXT',
                    icon: Icons.play_arrow_rounded,
                    height: 52,
                    onPressed: () => _next(Puzzle.gallery(next)),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}
