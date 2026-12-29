import 'dart:async';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/boards.dart';
import '../game/crown_game.dart';
import '../game/daily.dart';
import '../game/logic.dart';
import '../game/puzzle.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../widgets/board_painter.dart';
import '../widgets/board_view.dart';
import '../widgets/confetti.dart';
import '../widgets/pieces.dart';
import 'help_screen.dart';
import 'settings_screen.dart';

/// Plays one board of a pack, or the Daily Crown.
class GameScreen extends StatefulWidget {
  const GameScreen.board({
    super.key,
    required int this.size,
    required this.index,
  }) : day = null;
  const GameScreen.daily({super.key, required int this.day})
    : size = null,
      index = 0;

  final int? size;
  final int index;
  final int? day;

  @override
  State<GameScreen> createState() => GameScreenState();
}

/// Public so tests can run what a watched video grants.
class GameScreenState extends State<GameScreen> with WidgetsBindingObserver {
  static const hintsPerVideo = 2;

  late int _index = widget.index;
  late CrownGame _game;
  late String _grade;
  late final Timer _timer;
  late final ValueNotifier<int> _seconds;

  bool _solved = false;
  bool _asking = false;
  Hint? _hint;
  Set<int> _fixed = const {};
  String? _note;

  /// Marks for which a hint was already paid: seeing it again is free.
  String? _paidMarks;

  @visibleForTesting
  CrownGame get game => _game;

  bool get _daily => widget.day != null;
  int get _size => _game.puzzle.size;
  String get _key =>
      _daily ? Progress.dailyKey : Progress.boardKey(widget.size!, _index);

  @override
  void initState() {
    super.initState();
    _load();
    _seconds = ValueNotifier(_game.seconds);
    WidgetsBinding.instance.addObserver(this);
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
    if (!Progress.instance.seenHelp) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        Progress.instance.seenHelp = true;
        if (mounted) _push(const HelpScreen());
      });
    }
  }

  void _load() {
    final day = widget.day;
    final puzzle = day != null
        ? Daily.puzzle(day, dailyBoards)
        : CrownPuzzle.parse(boardPacks[widget.size!]![_index]);
    final save = Progress.instance.savedGame(_key);
    final usable = day == null || (save is Map && save['d'] == day);
    _game =
        (usable ? CrownGame.fromSave(puzzle, save) : null) ?? CrownGame(puzzle);
    _grade = Logic.grade(puzzle);
    _solved = false;
    _hint = null;
    _fixed = const {};
    _note = null;
    _paidMarks = null;
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) _save();
  }

  @override
  void dispose() {
    _save();
    WidgetsBinding.instance.removeObserver(this);
    _timer.cancel();
    _seconds.dispose();
    super.dispose();
  }

  void _tick() {
    // The clock stands still behind dialogs, other screens and in background.
    final life = WidgetsBinding.instance.lifecycleState;
    if (_solved ||
        ModalRoute.of(context)?.isCurrent == false ||
        (life != null && life != AppLifecycleState.resumed)) {
      return;
    }
    _game.tick();
    _seconds.value = _game.seconds;
  }

  void _save() {
    if (_solved) return;
    Progress.instance.saveGame(
      _key,
      _game.isEmpty && !_game.assisted
          ? null
          : {..._game.toSave(), if (_daily) 'd': widget.day!},
    );
  }

  Future<void> _push(Widget screen) async {
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  // ------------------------------------------------------------------- marks

  /// Runs a change of the marks, then looks for rule breaks and the win.
  void _change(void Function() change, {bool save = true}) {
    if (_solved) return;
    final before = _game.conflicts.length;
    setState(() {
      _hint = null;
      _fixed = const {};
      _note = null;
      change();
    });
    if (_game.conflicts.length > before) {
      Fx.play(Sfx.error);
      Fx.heavy();
    }
    if (_game.isSolved) {
      _win();
    } else if (save) {
      _save();
    }
  }

  void _tap(int cell) => _change(() {
    _game.tap(cell, autoCross: Progress.instance.autoCross);
    if (_game[cell] == Mark.crown) {
      Fx.play(Sfx.place);
      Fx.medium();
    } else {
      Fx.play(Sfx.tap);
      Fx.light();
    }
  });

  void _strokeStart(int cell) => _change(() {
    _game.beginStroke(cell);
    Fx.light();
  }, save: false);

  void _stroke(int cell) {
    if (_solved || !_game.strokeTo(cell)) return;
    setState(() {});
    Fx.play(Sfx.tick, volume: 0.5);
    Fx.light();
  }

  void _strokeEnd() {
    _game.endStroke();
    setState(() {});
    _save();
  }

  void _undo() {
    Fx.play(Sfx.slide);
    _change(_game.undo);
  }

  void _clear() {
    Fx.play(Sfx.whoosh);
    _change(() {
      _game.clear();
      _note = 'Board cleared. Undo brings it back.';
    });
  }

  // ------------------------------------------------------------------- hints

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(content: Text(text), duration: const Duration(seconds: 2)),
    );

  void _askHint() {
    if (_solved || _hint != null) return;
    final p = Progress.instance;
    if (_paidMarks == _game.toSave()['m']) return showHint(free: true);
    if (p.hints > 0) return showHint();
    final shown = MavAds.instance.showRewarded(onReward: grantHints);
    if (!shown) _snack('No video available. Try again soon.');
  }

  /// Reward of the hint video: a few hints, the first one shown at once.
  @visibleForTesting
  void grantHints() {
    Progress.instance.hints += hintsPerVideo;
    if (mounted) showHint();
  }

  @visibleForTesting
  void showHint({bool free = false}) {
    final hint = _solved ? null : _game.hint();
    if (hint == null) return;
    if (!free) Progress.instance.hints--;
    _game.assisted = true;
    Fx.play(Sfx.bonus);
    Fx.light();
    setState(() {
      _paidMarks = _game.toSave()['m'] as String;
      _hint = hint;
      _fixed = const {};
      _note = null;
    });
    _save();
  }

  void _applyHint(Hint hint) {
    Fx.play(hint.action == HintAction.placeCrown ? Sfx.place : Sfx.pop);
    _change(() => _game.applyHint(hint));
  }

  /// Dialogs leave out their big icon on very short screens.
  bool get _tall => MediaQuery.sizeOf(context).height > 620;

  Future<void> _askCheck() async {
    if (_solved || _asking) return;
    _asking = true;
    final go = await showGameDialog<bool>(
      context: context,
      icon: _tall ? Icons.fact_check_rounded : null,
      title: 'CHECK BOARD?',
      message:
          'Watch a short video to remove every wrong crown and ×. '
          'No mistakes? You get a free hint.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'CHECK',
          icon: Icons.ondemand_video_rounded,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'KEEP PLAYING',
          color: GameColors.lilac,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    _asking = false;
    if (go != true || !mounted) return;
    final shown = MavAds.instance.showRewarded(onReward: checkBoard);
    if (!shown) _snack('No video available. Try again soon.');
  }

  /// Reward of the check video.
  @visibleForTesting
  void checkBoard() {
    if (!mounted || _solved) {
      // The board is gone, but the video was watched: pay with a hint.
      Progress.instance.hints++;
      return;
    }
    late Set<int> wrong;
    _change(() {
      wrong = _game.fixMistakes();
      _fixed = wrong;
      _note = switch (wrong.length) {
        0 => 'No mistakes so far! You got a free hint.',
        1 => '1 mistake removed.',
        final n => '$n mistakes removed.',
      };
    });
    if (wrong.isEmpty) Progress.instance.hints++;
    Fx.play(Sfx.bonus);
  }

  // --------------------------------------------------------------------- win

  Future<void> _win() async {
    // Record first, so closing the app during the party loses nothing.
    _solved = true;
    final p = Progress.instance;
    p.saveGame(_key, null);
    final result = _daily
        ? p.recordDaily(widget.day!, _game.seconds, assisted: _game.assisted)
        : p.recordSolve(_size, _index, _game.seconds, assisted: _game.assisted);
    Fx.play(Sfx.win);
    Fx.heavy();
    setState(() {});
    await Future<void>.delayed(const Duration(milliseconds: 1500));
    if (!mounted) return;

    final next = _daily ? null : p.nextBoard(_size, from: _index);
    final best = result?.best;
    final streak = p.streak;
    final goNext = await showGameDialog<bool>(
      context: context,
      icon: !_tall
          ? null
          : result?.newBest ?? false
          ? Icons.emoji_events_rounded
          : Icons.verified_rounded,
      title: _daily ? 'DAILY SOLVED!' : 'BOARD SOLVED!',
      titleColor: GameColors.sun,
      message: [
        'Time ${formatTime(_game.seconds)}',
        if (result?.newBest ?? false)
          'New best for $_size×$_size!'
        else if (best != null)
          'Best $_size×$_size time ${formatTime(best)}',
        if (_game.assisted) 'Best times count without help.',
        if (_daily && result != null)
          'Streak: $streak ${streak == 1 ? 'day' : 'days'}  ·  +1 hint',
      ].join('\n'),
      actions: (ctx) => [
        if (next != null)
          ChunkyButton(
            label: 'NEXT BOARD',
            icon: Icons.play_arrow_rounded,
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
        ChunkyButton(
          label: 'DONE',
          color: next == null ? null : GameColors.lilac,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (!mounted) return;
    // The natural break between solved boards.
    MavAds.instance.showInterstitial(
      onDone: () {
        if (!mounted) return;
        if (goNext == true && next != null) {
          setState(() {
            _index = next;
            _load();
          });
          _seconds.value = _game.seconds;
        } else {
          Navigator.of(context).pop();
        }
      },
    );
  }

  // ---------------------------------------------------------------------- UI

  BoardScene get _scene => BoardScene(
    size: _size,
    regions: _game.puzzle.regions,
    marks: {
      for (var i = 0; i < _game.puzzle.cellCount; i++)
        if (_game[i] != Mark.empty) i: _game[i],
    },
    softCrosses: Progress.instance.autoCross ? _game.ruledOut : const {},
    conflicts: _game.conflicts,
    fixed: _fixed,
    hint: _hint,
  );

  Widget _chip(Widget icon, Widget text) => HudChip(
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [icon, const SizedBox(width: 6), text],
    ),
  );

  Widget _tool(
    IconData icon,
    String label,
    Color color,
    VoidCallback? onPressed, {
    Widget? badge,
    Color? badgeColor,
  }) => Expanded(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ChunkyIconButton(
          icon: icon,
          color: color,
          tooltip: label,
          badge: badge,
          badgeColor: badgeColor,
          onPressed: onPressed,
        ),
        const SizedBox(height: 2),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            label,
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
          ),
        ),
      ],
    ),
  );

  Widget _controls() {
    final conflict = _game.conflictText;
    final hints = Progress.instance.hints;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          height: 30,
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              conflict ??
                  _note ??
                  'Tap: ×   ·   Tap again: crown   ·   Drag: many ×',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: conflict == null
                    ? Colors.white
                    : const Color(0xFFFFC2CC),
              ),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            _tool(
              Icons.undo_rounded,
              'Undo',
              GameColors.sky,
              _game.canUndo && !_solved ? _undo : null,
            ),
            _tool(
              Icons.cleaning_services_rounded,
              'Clear',
              GameColors.peach,
              _game.isEmpty || _solved ? null : _clear,
            ),
            _tool(
              Icons.fact_check_rounded,
              'Check',
              GameColors.mint,
              _game.isEmpty || _solved ? null : _askCheck,
              badge: const Icon(Icons.ondemand_video_rounded),
            ),
            _tool(
              Icons.lightbulb_rounded,
              'Hint',
              GameColors.sun,
              _solved ? null : _askHint,
              badgeColor: Colors.white,
              badge: hints > 0
                  ? Text('$hints')
                  : const Icon(Icons.ondemand_video_rounded),
            ),
          ],
        ),
      ],
    );
  }

  Widget _hintPanel(Hint hint) => GamePanel(
    padding: const EdgeInsets.fromLTRB(14, 12, 14, 10),
    radius: 22,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          hint.text,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 15,
            height: 1.2,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: ChunkyButton(
                label: 'Do it',
                height: 40,
                fontSize: 18,
                radius: 16,
                depth: 5,
                onPressed: () => _applyHint(hint),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ChunkyButton(
                label: 'Got it',
                color: GameColors.lilac,
                height: 40,
                fontSize: 18,
                radius: 16,
                depth: 5,
                onPressed: () => setState(() => _hint = null),
              ),
            ),
          ],
        ),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final hint = _hint;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Stack(
            children: [
              Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                    child: Row(
                      children: [
                        ChunkyIconButton(
                          icon: Icons.arrow_back_rounded,
                          tooltip: 'Back',
                          size: 44,
                          onPressed: () => Navigator.of(context).pop(),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Column(
                              children: [
                                OutlinedText(
                                  _daily
                                      ? 'DAILY CROWN'
                                      : '$_size×$_size  No. ${_index + 1}',
                                  size: 25,
                                  color: GameColors.sun,
                                ),
                                Text(
                                  _daily ? '$_size×$_size  ·  $_grade' : _grade,
                                  style: const TextStyle(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        ChunkyIconButton(
                          icon: Icons.question_mark_rounded,
                          tooltip: 'How to play',
                          size: 44,
                          onPressed: () => _push(const HelpScreen()),
                        ),
                        const SizedBox(width: 8),
                        ChunkyIconButton(
                          icon: Icons.settings_rounded,
                          tooltip: 'Settings',
                          size: 44,
                          onPressed: () => _push(const SettingsScreen()),
                        ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 8, 14, 4),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Row(
                        children: [
                          _chip(
                            const Icon(
                              Icons.timer_rounded,
                              size: 21,
                              color: GameColors.sky,
                            ),
                            ValueListenableBuilder(
                              valueListenable: _seconds,
                              builder: (_, s, _) => Text(formatTime(s)),
                            ),
                          ),
                          const SizedBox(width: 10),
                          _chip(
                            const CrownIcon(size: 23),
                            Text('${_game.crowns.length}/$_size'),
                          ),
                          if (Progress.instance.bestTime(_size)
                              case final best?) ...[
                            const SizedBox(width: 10),
                            _chip(
                              const Icon(
                                Icons.emoji_events_rounded,
                                size: 21,
                                color: GameColors.sun,
                              ),
                              Text(formatTime(best)),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
                      child: Center(
                        child: AspectRatio(
                          aspectRatio: 1,
                          child: BoardView(
                            key: ValueKey(_key),
                            scene: _scene,
                            enabled: !_solved,
                            solved: _solved,
                            onTap: _tap,
                            onStrokeStart: _strokeStart,
                            onStroke: _stroke,
                            onStrokeEnd: _strokeEnd,
                          ),
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
                    child: hint == null ? _controls() : _hintPanel(hint),
                  ),
                  const MavBannerAd(),
                ],
              ),
              if (_solved) const Positioned.fill(child: Confetti()),
            ],
          ),
        ),
      ),
    );
  }
}
