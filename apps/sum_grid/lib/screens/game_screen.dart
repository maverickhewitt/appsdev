import 'dart:async';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/daily.dart';
import '../game/generator.dart';
import '../game/session.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/notebook.dart';
import '../widgets/play_field.dart';
import 'how_to_screen.dart';

class GameScreen extends StatefulWidget {
  const GameScreen.endless(Difficulty this.difficulty, {super.key})
    : day = null;
  const GameScreen.daily(DateTime this.day, {super.key}) : difficulty = null;

  final Difficulty? difficulty;

  /// Set for a Daily Challenge.
  final DateTime? day;

  @override
  State<GameScreen> createState() => GameScreenState();
}

class GameScreenState extends State<GameScreen> with WidgetsBindingObserver {
  final _field = GlobalKey<PlayFieldState>();
  late Session _session;
  late final Timer _timer;
  late final ValueNotifier<int> _seconds;

  /// A daily counts for the streak if it was opened on its own day, even when
  /// it is finished just after midnight.
  late final bool _onTime;

  Set<int> _marked = const {};
  Set<int> _hinted = const {};
  String? _message;
  bool _solved = false;
  bool _leaving = false;

  Session get session => _session;
  Difficulty get _difficulty =>
      widget.difficulty ?? dailyDifficulty(widget.day!);
  String get _slot => widget.day != null
      ? Progress.dailySlot(widget.day!)
      : Progress.endlessSlot(widget.difficulty!);

  @override
  void initState() {
    super.initState();
    _session = _load();
    _seconds = ValueNotifier(_session.seconds);
    _onTime = widget.day != null && dayKey(widget.day!) == dayKey(clock());
    WidgetsBinding.instance.addObserver(this);
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  Session _load() {
    final p = Progress.instance;
    final saved = p.session(_slot);
    if (saved != null) return saved;
    final day = widget.day;
    return Session(
      day != null
          ? dailyPuzzle(day)
          : endlessPuzzle(_difficulty, p.number(_difficulty)),
    );
  }

  void _tick() {
    // Reading help or watching a video does not count as playing.
    final state = WidgetsBinding.instance.lifecycleState;
    if (_solved ||
        (state != null && state != AppLifecycleState.resumed) ||
        !(ModalRoute.of(context)?.isCurrent ?? true)) {
      return;
    }
    _seconds.value = ++_session.seconds;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) _save();
  }

  void _save() {
    if (_solved) return;
    // An untouched puzzle is made again from its number; nothing to keep.
    if (_session.filled == 0 &&
        _session.hintsUsed == 0 &&
        !Progress.instance.hasSession(_slot)) {
      return;
    }
    Progress.instance.saveSession(_slot, _session);
  }

  @override
  void dispose() {
    _save();
    WidgetsBinding.instance.removeObserver(this);
    _timer.cancel();
    _seconds.dispose();
    super.dispose();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      // Short, because it covers the buttons.
      SnackBar(content: Text(text), duration: const Duration(seconds: 2)),
    );

  // ------------------------------------------------------------------ moves

  void _moved(MoveResult? r, {Sfx sound = Sfx.place}) {
    if (r == null || _solved) return;
    setState(() {
      _marked = const {};
      _hinted = const {};
      _message = null;
    });
    if (r.newlyWrong.isNotEmpty) {
      _field.currentState?.shake(r.newlyWrong);
      Fx.play(Sfx.error);
      Fx.medium();
    } else if (r.newlyRight.isNotEmpty) {
      Fx.play(Sfx.clear);
      Fx.medium();
    } else {
      Fx.play(sound);
      Fx.light();
    }
    _save();
    if (_session.isSolved) _win();
  }

  Future<void> _restart() async {
    if (_solved || !_session.hasLoose) return;
    final yes = await showGameDialog<bool>(
      context: context,
      icon: Icons.replay_rounded,
      iconColor: Pal.tile,
      title: 'START OVER?',
      message: 'Your tiles go back to the tray.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'START OVER',
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'KEEP PLAYING',
          color: GameColors.sky,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (yes == true && mounted) _moved(_session.clear(), sound: Sfx.whoosh);
  }

  // ---------------------------------------------------------------- helpers

  /// Spends a free helper, or offers a video when there are none left.
  void _spendOrWatch({
    required int left,
    required VoidCallback spend,
    required VoidCallback reward,
  }) {
    if (left > 0) return spend();
    final shown = MavAds.instance.showRewarded(onReward: reward);
    if (!shown) _snack('No video available. Try again soon.');
  }

  void _onHint() {
    if (_solved) return;
    final p = Progress.instance;
    _spendOrWatch(
      left: p.hints,
      spend: () {
        p.hints--;
        applyHint();
      },
      reward: applyHint,
    );
  }

  /// Places a proven tile. Also the reward for watching a video.
  void applyHint() {
    if (!mounted || _solved) return;
    final hint = _session.useHint();
    if (hint == null) return;
    setState(() {
      _marked = const {};
      _hinted = hint.equations.toSet();
      _message = hint.text;
    });
    Fx.play(Sfx.bonus);
    Fx.medium();
    _save();
    if (_session.isSolved) _win();
  }

  void _onCheck() {
    if (_solved) return;
    if (_session.filled == 0) {
      setState(() => _message = 'Place some tiles first, then check them.');
      return;
    }
    final p = Progress.instance;
    _spendOrWatch(
      left: p.checks,
      spend: () {
        p.checks--;
        applyCheck();
      },
      reward: applyCheck,
    );
  }

  /// Marks misplaced tiles. Also the reward for watching a video.
  void applyCheck() {
    if (!mounted || _solved) return;
    _session.checksUsed++;
    final wrong = _session.wrongCells;
    setState(() {
      _marked = wrong;
      _hinted = const {};
      _message = switch (wrong.length) {
        0 => 'No mistakes so far. Keep going!',
        1 => 'One tile is in the wrong place.',
        final n => '$n tiles are in the wrong place.',
      };
    });
    Fx.play(wrong.isEmpty ? Sfx.bonus : Sfx.error);
    Fx.medium();
    _save();
  }

  // -------------------------------------------------------------------- win

  Future<void> _win() async {
    if (_solved) return;
    setState(() => _solved = true);
    final p = Progress.instance;
    final day = widget.day;
    final time = _session.seconds;
    // Saved before the party, so closing the app now loses nothing.
    var record = false;
    if (day != null) {
      p.finishDaily(day, onTime: _onTime);
    } else {
      record = p.finishEndless(_difficulty, time);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _field.currentState?.celebrate();
    });
    Fx.play(Sfx.win);
    Fx.heavy();
    await Future<void>.delayed(const Duration(milliseconds: 1300));
    if (!mounted) return;

    final helped = _session.hintsUsed + _session.checksUsed > 0;
    final lines = [
      'Time ${formatTime(time)}${record ? ', a new best!' : ''}',
      if (!helped) 'Solved with no help',
      if (day != null && _onTime)
        p.streak == 1 ? 'Streak started: 1 day' : 'Streak: ${p.streak} days',
      if (day == null && (p.best(_difficulty) ?? time) < time)
        'Best ${formatTime(p.best(_difficulty)!)}',
    ];
    final next = await showGameDialog<bool>(
      context: context,
      icon: day != null
          ? Icons.local_fire_department_rounded
          : Icons.emoji_events_rounded,
      iconColor: Pal.tile,
      title: day != null ? 'DAILY DONE!' : 'SOLVED!',
      titleColor: GameColors.sun,
      message: lines.join('\n'),
      actions: (ctx) => [
        if (day == null)
          ChunkyButton(
            label: 'NEXT PUZZLE',
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
        ChunkyButton(
          label: day == null ? 'HOME' : 'DONE',
          color: day == null ? GameColors.sky : null,
          height: day == null ? 50 : 62,
          fontSize: day == null ? 20 : 24,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (!mounted || _leaving) return;
    _leaving = true;
    MavAds.instance.showInterstitial(
      onDone: () {
        if (!mounted) return;
        if (next == true) {
          _nextPuzzle();
        } else {
          Navigator.of(context).pop();
        }
      },
    );
  }

  void _nextPuzzle() => setState(() {
    _session = _load();
    _seconds.value = 0;
    _marked = _hinted = const {};
    _message = null;
    _solved = _leaving = false;
  });

  // --------------------------------------------------------------------- ui

  String get _title {
    final day = widget.day;
    if (day != null) return 'Daily ${day.day}/${day.month}';
    return '${_difficulty.label} ${Progress.instance.number(_difficulty) - (_solved ? 1 : 0)}';
  }

  Widget _tool({
    required IconData icon,
    required String label,
    required VoidCallback? onPressed,
    required Color color,
    int? free,
  }) => Expanded(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ChunkyIconButton(
          icon: icon,
          size: 48,
          color: color,
          tooltip: label,
          onPressed: onPressed,
          badge: free == null
              ? null
              : free > 0
              ? Text('$free', textScaler: TextScaler.noScaling)
              : const Icon(Icons.ondemand_video_rounded),
          badgeColor: free == 0 ? GameColors.lime : GameColors.sun,
        ),
        const SizedBox(height: 2),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(label, style: pageText.copyWith(fontSize: 13)),
        ),
      ],
    ),
  );

  Widget _messageStrip() {
    final text = _message;
    return SizedBox(
      height: 46,
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 200),
        child: Container(
          key: ValueKey(text),
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 3),
          decoration: text == null
              ? null
              : BoxDecoration(
                  color: GameColors.sun,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Pal.dark, width: 2.5),
                ),
          child: LayoutBuilder(
            // Long explanations shrink instead of being cut off.
            builder: (context, box) => FittedBox(
              fit: BoxFit.scaleDown,
              child: ConstrainedBox(
                constraints: BoxConstraints(maxWidth: box.maxWidth * 1.12),
                child: Text(
                  text ?? 'Fill every blank. Use each tile once.',
                  textAlign: TextAlign.center,
                  style: pageText.copyWith(fontSize: 15, height: 1.15),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: Notebook(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 6),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.arrow_back_rounded,
                      size: 44,
                      tooltip: 'Back',
                      // Leaving is handled by the result dialog once solved.
                      onPressed: _solved
                          ? null
                          : () => Navigator.of(context).maybePop(),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FittedBox(
                        alignment: Alignment.centerLeft,
                        fit: BoxFit.scaleDown,
                        child: Row(
                          children: [
                            HudChip(
                              color: difficultyColor(_difficulty),
                              child: Text(
                                _title,
                                style: const TextStyle(color: Pal.dark),
                              ),
                            ),
                            if (p.showTimer) ...[
                              const SizedBox(width: 8),
                              HudChip(
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.timer_rounded,
                                      size: 20,
                                      color: GameColors.sun,
                                    ),
                                    const SizedBox(width: 5),
                                    ValueListenableBuilder(
                                      valueListenable: _seconds,
                                      builder: (_, s, _) => Text(formatTime(s)),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.question_mark_rounded,
                      size: 44,
                      tooltip: 'How to play',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const HowToScreen(),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: _messageStrip(),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(8, 6, 8, 8),
                  child: PlayField(
                    key: _field,
                    session: _session,
                    enabled: !_solved,
                    marked: _marked,
                    hinted: _hinted,
                    onPick: () => Fx.play(Sfx.tap, volume: 0.5),
                    onPlace: (tile, cell) => _moved(_session.place(tile, cell)),
                    onTakeBack: (cell) =>
                        _moved(_session.takeBack(cell), sound: Sfx.slide),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(8, 6, 8, 6),
                child: Row(
                  children: [
                    _tool(
                      icon: Icons.undo_rounded,
                      label: 'Undo',
                      color: GameColors.sky,
                      onPressed: _session.canUndo && !_solved
                          ? () => _moved(_session.undo(), sound: Sfx.slide)
                          : null,
                    ),
                    _tool(
                      icon: Icons.replay_rounded,
                      label: 'Restart',
                      color: GameColors.peach,
                      onPressed: _session.hasLoose && !_solved
                          ? _restart
                          : null,
                    ),
                    _tool(
                      icon: Icons.fact_check_rounded,
                      label: 'Check',
                      color: GameColors.mint,
                      free: p.checks,
                      onPressed: _solved ? null : _onCheck,
                    ),
                    _tool(
                      icon: Icons.lightbulb_rounded,
                      label: 'Hint',
                      color: Pal.tile,
                      free: p.hints,
                      onPressed: _solved ? null : _onHint,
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
