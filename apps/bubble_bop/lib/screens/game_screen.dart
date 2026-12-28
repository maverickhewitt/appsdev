import 'dart:math' as math;

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/bubble_game.dart';
import '../game/hex_grid.dart';
import '../game/level.dart';
import '../game/levels.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/bop_dialog.dart';
import '../widgets/bubble_art.dart';
import '../widgets/bubble_field.dart';
import '../widgets/field_scene.dart';
import '../widgets/tool_button.dart';

enum _Next { more, again, onward, leave }

/// Plays one level, or the endless mode when [level] is null.
class GameScreen extends StatefulWidget {
  const GameScreen({super.key, this.level});
  final int? level;

  @override
  State<GameScreen> createState() => GameScreenState();
}

class GameScreenState extends State<GameScreen> {
  late final FieldScene scene;
  bool _dialogOpen = false;

  /// Best score before this run, so beating it can be celebrated.
  int _oldBest = 0;

  BubbleGame get game => scene.game;
  bool get _endless => widget.level == null;

  @override
  void initState() {
    super.initState();
    final p = Progress.instance;
    _oldBest = p.bestScore;
    final saved = p.savedGame(endless: _endless);
    final resumed = saved != null && (_endless || saved.levelIndex == _level);
    scene = FieldScene(
      resumed ? saved : _newGame(),
      onLanded: _onLanded,
      onSettled: _onSettled,
    );
    if (!resumed) _announceGoal();
    if (!p.helpSeen) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _help());
    }
  }

  late int _level = widget.level ?? 0;

  BubbleGame _newGame() => _endless
      ? BubbleGame.endless(DateTime.now().microsecondsSinceEpoch)
      : BubbleGame.level(_level, levels[_level]);

  @override
  void dispose() {
    scene.dispose();
    super.dispose();
  }

  void _announceGoal() {
    if (_endless) return;
    final n = game.totalStars;
    scene.announce(
      game.level!.goal == Goal.clear
          ? 'Pop every bubble!'
          : n == 1
          ? 'Free the star!'
          : 'Free $n stars!',
    );
  }

  void _start() {
    if (!mounted) return;
    setState(() {
      _oldBest = Progress.instance.bestScore;
      scene.start(_newGame());
      _announceGoal();
    });
    Progress.instance.saveGame(game);
  }

  // ------------------------------------------------------------------ Play

  void _onLanded(Landing landing) {
    final p = Progress.instance;
    // Save the result at once; the app may be closed during the animation.
    p.saveGame(game);
    if (landing.kind > Kind.colors) p.addPower(landing.kind, -1);
    if (_endless) {
      p.recordScore(game.score);
    } else if (game.status == GameStatus.won) {
      p.recordLevel(_level, game.starRating);
    }
    if (game.status == GameStatus.won) Fx.play(Sfx.win);
    if (game.status == GameStatus.overflow) Fx.play(Sfx.lose);
    setState(() {});
  }

  void _swap() {
    if (_dialogOpen || !scene.swap()) return;
    Progress.instance.saveGame(game);
    setState(() {});
  }

  Future<void> _tapPower(int kind) async {
    if (_dialogOpen || !scene.canFire) return;
    final p = Progress.instance;
    if (game.power == kind) {
      setState(() => game.togglePower(kind));
      scene.fxPulse.beat();
      return;
    }
    if (p.powers(kind) <= 0) {
      await _offerPower(kind);
      return;
    }
    loadPower(kind);
  }

  /// Puts a stored power bubble into the launcher. It is used up when fired.
  void loadPower(int kind) {
    if (!mounted || !scene.canFire) return;
    setState(() => game.togglePower(kind));
    Fx.play(Sfx.bonus, volume: 0.6);
    Fx.medium();
    scene.fxPulse.beat();
  }

  Future<void> _offerPower(int kind) async {
    final rainbow = kind == Kind.rainbow;
    final earned = await _dialog<bool>(
      title: rainbow ? 'RAINBOW' : 'FIREBALL',
      dismissible: true,
      children: (ctx) => [
        BubbleIcon(kind, size: 84),
        const SizedBox(height: 10),
        DialogText(
          rainbow
              ? 'Pops every color it touches. Free shot!'
              : 'Blasts everything around it. Free shot!',
        ),
        const SizedBox(height: 16),
        VideoButton(
          label: 'CHARGE ONE',
          onReward: () {
            // Kept in the store even if this dialog is gone by now.
            Progress.instance.addPower(kind, 1);
            if (ctx.mounted) Navigator.of(ctx).pop(true);
          },
        ),
        const SizedBox(height: 10),
        ChunkyButton(
          label: 'NOT NOW',
          color: GameColors.sky,
          height: 48,
          fontSize: 19,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    if (earned == true) loadPower(kind);
    setState(() {});
  }

  // --------------------------------------------------------------- Dialogs

  Future<T?> _dialog<T>({
    required String title,
    required List<Widget> Function(BuildContext ctx) children,
    bool dismissible = false,
  }) async {
    setState(() => _dialogOpen = true);
    final result = await showBopDialog<T>(
      context: context,
      title: title,
      children: children,
      dismissible: dismissible,
    );
    if (mounted) setState(() => _dialogOpen = false);
    return result;
  }

  Future<void> _help() async {
    // Not during a shot, or its result dialog would be missed.
    if (!mounted || _dialogOpen || scene.flight != null) return;
    if (game.status != GameStatus.playing) return;
    setState(() => _dialogOpen = true);
    await showHelp(context);
    Progress.instance.helpSeen = true;
    if (mounted) setState(() => _dialogOpen = false);
  }

  Future<void> _confirmRestart() async {
    if (_dialogOpen || scene.flight != null) return;
    if (game.status != GameStatus.playing) return;
    if (game.shotsUsed == 0) {
      _start();
      return;
    }
    final yes = await _dialog<bool>(
      title: 'START OVER?',
      dismissible: true,
      children: (ctx) => [
        DialogText(
          _endless
              ? 'Your score of ${game.score} ends here.'
              : 'The level begins again from the first shot.',
        ),
        const SizedBox(height: 16),
        ChunkyButton(
          label: 'START OVER',
          height: 54,
          fontSize: 21,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        const SizedBox(height: 10),
        ChunkyButton(
          label: 'KEEP PLAYING',
          color: GameColors.sky,
          height: 48,
          fontSize: 19,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (yes != true || !mounted) return;
    _start();
  }

  Future<void> _onSettled() async {
    // Called while a frame is being built.
    await WidgetsBinding.instance.endOfFrame;
    if (!mounted || _dialogOpen) return;
    final next = switch (game.status) {
      GameStatus.won => await _showWin(),
      GameStatus.outOfShots => await _showOutOfShots(),
      GameStatus.overflow => await _showOverflow(),
      GameStatus.playing => null,
    };
    if (!mounted || next == null) return;
    switch (next) {
      case _Next.more:
        continueWithShots();
      case _Next.again:
        MavAds.instance.showInterstitial(onDone: _start);
      case _Next.onward:
        MavAds.instance.showInterstitial(
          onDone: () {
            _level++;
            _start();
          },
        );
      case _Next.leave:
        Navigator.of(context).pop();
    }
  }

  /// The reward of the +5 shots video.
  void continueWithShots() {
    if (!mounted) return;
    setState(game.addShots);
    Progress.instance.saveGame(game);
    scene.announce('+${BubbleGame.extraShots} shots!');
    scene.onWake?.call();
  }

  Widget _choice(
    BuildContext ctx,
    String label,
    _Next value, {
    IconData? icon,
    Color? color,
    bool big = false,
  }) => Padding(
    padding: const EdgeInsets.only(top: 10),
    child: ChunkyButton(
      label: label,
      icon: icon,
      color: color,
      height: big ? 58 : 48,
      fontSize: big ? 24 : 19,
      onPressed: () => Navigator.of(ctx).pop(value),
    ),
  );

  Future<_Next?> _showWin() {
    final last = _level == levels.length - 1;
    final left = game.shotsLeft;
    return _dialog<_Next>(
      title: last ? 'ALL LEVELS DONE!' : 'LEVEL CLEAR!',
      children: (ctx) => [
        StarRow(game.starRating),
        const SizedBox(height: 6),
        OutlinedText('${game.score}', size: 34),
        const SizedBox(height: 6),
        DialogText(
          left == 0
              ? 'Cleared with your last shot!'
              : '$left ${left == 1 ? 'shot' : 'shots'} left: '
                    '+${left * BubbleGame.shotLeftPoints} points',
        ),
        const SizedBox(height: 6),
        if (!last)
          _choice(
            ctx,
            'NEXT LEVEL',
            _Next.onward,
            icon: Icons.play_arrow_rounded,
            big: true,
          ),
        _choice(ctx, 'PLAY AGAIN', _Next.again, color: GameColors.sky),
        _choice(ctx, 'LEAVE', _Next.leave, color: GameColors.lilac),
      ],
    );
  }

  Future<_Next?> _showOutOfShots() => _dialog<_Next>(
    title: 'OUT OF SHOTS',
    children: (ctx) => [
      DialogText(
        game.level!.goal == Goal.stars
            ? '${game.starsLeft} of ${game.totalStars} stars still trapped.'
            : '${game.grid.bubbles} '
                  '${game.grid.bubbles == 1 ? 'bubble' : 'bubbles'} to go.',
      ),
      const SizedBox(height: 14),
      VideoButton(
        label: '+${BubbleGame.extraShots} SHOTS',
        onReward: () {
          if (ctx.mounted) Navigator.of(ctx).pop(_Next.more);
        },
      ),
      _choice(ctx, 'TRY AGAIN', _Next.again, big: true),
      _choice(ctx, 'LEAVE', _Next.leave, color: GameColors.lilac),
    ],
  );

  Future<_Next?> _showOverflow() {
    final record = _endless && game.score > _oldBest;
    return _dialog<_Next>(
      title: record ? 'NEW BEST!' : (_endless ? 'GAME OVER' : 'TOO LOW!'),
      children: (ctx) => [
        if (_endless) ...[
          OutlinedText('${game.score}', size: 44),
          const SizedBox(height: 6),
          DialogText(
            record
                ? 'Your best run so far!'
                : 'Best score: ${Progress.instance.bestScore}',
          ),
        ] else
          const DialogText('The bubbles reached the line.'),
        const SizedBox(height: 6),
        _choice(
          ctx,
          _endless ? 'PLAY AGAIN' : 'TRY AGAIN',
          _Next.again,
          icon: Icons.replay_rounded,
          big: true,
        ),
        _choice(ctx, 'LEAVE', _Next.leave, color: GameColors.lilac),
      ],
    );
  }

  // ---------------------------------------------------------------- Layout

  @override
  Widget build(BuildContext context) => Scaffold(
    body: GameBackground(
      child: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 6),
              child: _topBar(),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(10, 0, 10, 8),
              child: _statusBar(),
            ),
            Expanded(
              child: LayoutBuilder(
                builder: (context, box) => _field(FieldGeometry(box.biggest)),
              ),
            ),
            const MavBannerAd(),
          ],
        ),
      ),
    ),
  );

  Widget _topBar() => Row(
    children: [
      ToolButton(
        icon: Icons.arrow_back_rounded,
        tooltip: 'Back',
        onPressed: () => Navigator.of(context).maybePop(),
      ),
      const SizedBox(width: 8),
      Expanded(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: OutlinedText(
            _endless ? 'ENDLESS' : 'LEVEL ${_level + 1}',
            size: 28,
          ),
        ),
      ),
      const SizedBox(width: 8),
      ToolButton(
        icon: Icons.replay_rounded,
        tooltip: 'Start over',
        color: GameColors.peach,
        onPressed: _confirmRestart,
      ),
      const SizedBox(width: 8),
      ToolButton(
        icon: Icons.question_mark_rounded,
        tooltip: 'How to play',
        color: GameColors.sky,
        onPressed: _help,
      ),
    ],
  );

  Widget _chip(Widget icon, String text) => Flexible(
    child: SizedBox(
      height: 38,
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: HudChip(
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [icon, const SizedBox(width: 6), Text(text)],
          ),
        ),
      ),
    ),
  );

  Widget _statusBar() {
    final stars = game.level?.goal == Goal.stars;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        if (_endless)
          _chip(
            const Icon(
              Icons.emoji_events_rounded,
              color: GameColors.sun,
              size: 22,
            ),
            '${math.max(_oldBest, game.score)}',
          )
        else if (stars)
          _chip(
            const BubbleIcon(Kind.star, size: 26),
            '${game.totalStars - game.starsLeft}/${game.totalStars}',
          )
        else
          _chip(
            const Icon(
              Icons.bubble_chart_rounded,
              color: Color(0xFF7DE3F4),
              size: 24,
            ),
            '${game.grid.bubbles} left',
          ),
        const SizedBox(width: 6),
        _chip(
          const Icon(Icons.bolt_rounded, color: GameColors.sun, size: 22),
          '${game.score}',
        ),
        if (!_endless) ...[
          const SizedBox(width: 6),
          // The rating still within reach.
          Flexible(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              child: StarRow(
                game.level!.starsFor(
                  game.shotsUsed + (game.status == GameStatus.won ? 0 : 1),
                ),
                size: 34,
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _field(FieldGeometry g) {
    final button = math.min(46.0, 3.15 * g.scale);
    return Stack(
      children: [
        Positioned.fill(
          child: BubbleField(
            scene: scene,
            shapes: Progress.instance.shapes,
            enabled: !_dialogOpen,
            onSwap: _swap,
          ),
        ),
        Positioned(
          left: g.origin.dx + 0.5 * g.scale,
          top: g.origin.dy + 24.3 * g.scale,
          width: 4.6 * g.scale,
          height: 4.1 * g.scale,
          child: IgnorePointer(child: _counter()),
        ),
        for (final (i, kind) in const [Kind.rainbow, Kind.fireball].indexed)
          Positioned(
            left: g.origin.dx + (14.6 + 3.65 * i) * g.scale,
            top: g.origin.dy + 25 * g.scale,
            width: button,
            height: button,
            child: _PowerButton(
              kind: kind,
              count: Progress.instance.powers(kind),
              loaded: game.power == kind,
              onTap: () => _tapPower(kind),
            ),
          ),
      ],
    );
  }

  Widget _counter() {
    final number = _endless ? game.untilRow : game.shotsLeft;
    final low = _endless ? number <= 1 || nearDanger(game) : number <= 3;
    return FittedBox(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          OutlinedText(
            '$number',
            size: 40,
            color: low ? const Color(0xFFFF8FA8) : Colors.white,
          ),
          Text(
            _endless ? 'to new row' : (number == 1 ? 'shot' : 'shots'),
            style: const TextStyle(
              color: ink,
              fontSize: 17,
              height: 1.1,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _PowerButton extends StatelessWidget {
  const _PowerButton({
    required this.kind,
    required this.count,
    required this.loaded,
    required this.onTap,
  });

  final int kind;
  final int count;
  final bool loaded;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final name = kind == Kind.rainbow ? 'Rainbow' : 'Fireball';
    return Semantics(
      button: true,
      excludeSemantics: true,
      onTap: onTap,
      label: loaded
          ? 'Take the $name out'
          : count > 0
          ? 'Load $name, $count left'
          : 'Charge $name with a video',
      child: GestureDetector(
        key: ValueKey('power-$kind'),
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: FittedBox(
          clipBehavior: Clip.none,
          child: SizedBox.square(
            dimension: 60,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: loaded ? GameColors.sun : const Color(0xFFA5F3FC),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: ink, width: 3.5),
                    boxShadow: const [
                      BoxShadow(color: ink, offset: Offset(0, 4)),
                    ],
                  ),
                  child: BubbleIcon(kind, size: 42),
                ),
                Positioned(
                  right: -6,
                  top: -9,
                  child: Container(
                    width: 27,
                    height: 27,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: GameColors.sun,
                      shape: BoxShape.circle,
                      border: Border.all(color: ink, width: 2.5),
                    ),
                    child: loaded
                        ? const Icon(Icons.close_rounded, size: 17, color: ink)
                        : count > 0
                        ? FittedBox(
                            child: Text(
                              '$count',
                              textScaler: TextScaler.noScaling,
                              style: const TextStyle(
                                fontSize: 15,
                                height: 1.1,
                                color: ink,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          )
                        : const Icon(
                            Icons.ondemand_video_rounded,
                            size: 15,
                            color: ink,
                          ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
