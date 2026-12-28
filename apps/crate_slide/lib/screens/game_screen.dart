import 'dart:async';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/packs.dart';
import '../game/slide_game.dart';
import '../game/solver.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/star_row.dart';
import '../widgets/tool_button.dart';
import '../widgets/warehouse_background.dart';
import '../widgets/yard_view.dart';
import 'help.dart';
import 'levels_screen.dart';

/// Decides how the crates of a level look.
int yardSeed(LevelPack pack, int index) => packs.indexOf(pack) * 100 + index;

enum _After { next, replay, levels }

class GameScreen extends StatefulWidget {
  const GameScreen({
    super.key,
    required this.pack,
    required this.index,
    this.fromLevels = false,
  });

  final LevelPack pack;
  final int index;

  /// Opened from the level list, so leaving goes back there.
  final bool fromLevels;

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late LevelPack _pack;
  late int _index;
  late SlideGame _game;
  SlideMove? _hint;

  /// A dialog is open or the golden crate is leaving.
  bool _busy = false;
  bool _newBest = false;
  LevelPack? _opened;

  /// The very first level shows each next move for free.
  bool get _guided => _pack == packs.first && _index == 0;

  @override
  void initState() {
    super.initState();
    _load(widget.pack, widget.index);
    if (!Progress.instance.seenHelp) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _help());
    }
  }

  void _load(LevelPack pack, int index) {
    final p = Progress.instance;
    _pack = pack;
    _index = index;
    _game = SlideGame.restore(pack.levels[index], p.savedGame(pack, index));
    _hint = _guided ? _game.hint() : null;
    _busy = false;
    _newBest = false;
    _opened = null;
    p.setLastPlayed(pack, index);
  }

  void _save() => Progress.instance.saveGame(
    _pack,
    _index,
    _game.solved || _game.moves == 0 ? null : _game.save(),
  );

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _slide(int crate, int to) {
    if (_busy || !_game.slide(crate, to)) return;
    if (_game.solved) {
      _win();
    } else {
      Fx.play(Sfx.slide);
      Fx.light();
    }
    _save();
    setState(() => _hint = _guided ? _game.hint() : null);
  }

  /// Saved at once; the dialog waits until the golden crate is outside.
  void _win() {
    _busy = true;
    final p = Progress.instance;
    final closed = packs.where((x) => !p.isPackOpen(x)).firstOrNull;
    _newBest = p.recordWin(_pack, _index, _game.moves);
    if (closed != null && p.isPackOpen(closed)) _opened = closed;
    Fx.play(Sfx.whoosh);
    Fx.heavy();
  }

  void _undo() {
    if (_busy || !_game.undo()) return;
    Fx.play(Sfx.tick);
    _save();
    setState(() => _hint = _guided ? _game.hint() : null);
  }

  Future<void> _help() async {
    if (_busy || !mounted) return;
    setState(() => _busy = true);
    await showHelp(context);
    Progress.instance.seenHelp = true;
    if (mounted) setState(() => _busy = false);
  }

  /// Dialogs do not scroll, so small phones go without the big picture.
  IconData? _dialogIcon(IconData icon) =>
      MediaQuery.sizeOf(context).height < 620 ? null : icon;

  Future<void> _restart() async {
    if (_busy || _game.moves == 0) return;
    // A few moves are quickly made again; ask before throwing away more.
    if (_game.moves > 5) {
      setState(() => _busy = true);
      final sure = await showGameDialog<bool>(
        context: context,
        icon: _dialogIcon(Icons.replay_rounded),
        iconColor: GameColors.peach,
        title: 'START OVER?',
        message: 'All crates go back to where they were.',
        dismissible: true,
        actions: (ctx) => [
          ChunkyButton(
            label: 'START OVER',
            onPressed: () => Navigator.of(ctx).pop(true),
          ),
          ChunkyButton(
            label: 'KEEP PLAYING',
            color: GameColors.mint,
            height: 50,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop(false),
          ),
        ],
      );
      if (!mounted) return;
      setState(() => _busy = false);
      if (sure != true) return;
    }
    Fx.play(Sfx.whoosh);
    setState(() {
      _game.restart();
      _hint = _guided ? _game.hint() : null;
    });
    _save();
  }

  void _askHint() {
    // Never charge twice for the same arrow.
    if (_busy || _hint != null) return;
    final p = Progress.instance;
    if (p.hints <= 0) {
      _offerHints();
      return;
    }
    final hint = _game.hint();
    if (hint == null) return;
    p.hints = p.hints - 1;
    Fx.play(Sfx.bonus);
    setState(() => _hint = hint);
  }

  Future<void> _offerHints() async {
    setState(() => _busy = true);
    final watch = await showGameDialog<bool>(
      context: context,
      icon: _dialogIcon(Icons.lightbulb_rounded),
      title: 'OUT OF HINTS',
      message:
          'Watch a short video to get ${Progress.hintsPerVideo} more. '
          'Each hint shows the best next move.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'GET ${Progress.hintsPerVideo} HINTS',
          icon: Icons.ondemand_video_rounded,
          fontSize: 21,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'NOT NOW',
          color: GameColors.mint,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (!mounted) return;
    setState(() => _busy = false);
    if (watch != true) return;
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        Progress.instance.addVideoHints();
        if (!mounted) return;
        setState(() {});
        _snack('${Progress.hintsPerVideo} hints added.');
      },
    );
    if (!shown) _snack('No video available. Try again soon.');
  }

  Future<void> _showResult() async {
    final p = Progress.instance;
    final moves = _game.moves, par = _game.level.par;
    final next = p.after(_pack, _index);
    final waiting = packs.where((x) => !p.isPackOpen(x)).firstOrNull;
    final note = _opened != null
        ? '${_opened!.name} pack is open!'
        : next == null && waiting != null
        ? '${waiting.starsNeeded - p.totalStars} more stars open '
              '${waiting.name}.'
        : next == null
        ? 'That was the last yard!'
        : _newBest
        ? 'New best!'
        : moves > par
        ? 'Best ${p.bestMoves(_pack, _index)}'
        : null;
    Fx.play(Sfx.win);
    final choice = await showGameDialog<_After>(
      context: context,
      title: moves == par ? 'PERFECT!' : 'CLEARED!',
      titleColor: GameColors.sun,
      actions: (ctx) => [
        StarRow(count: _game.stars, size: 62, animate: true),
        Text(
          '$moves ${moves == 1 ? 'move' : 'moves'}  ·  Par $par',
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w700),
        ),
        if (note != null)
          Text(
            note,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w700,
              color: GameColors.sun,
            ),
          ),
        if (next != null)
          ChunkyButton(
            label: 'NEXT',
            icon: Icons.play_arrow_rounded,
            onPressed: () => Navigator.of(ctx).pop(_After.next),
          ),
        Row(
          children: [
            Expanded(
              child: ChunkyButton(
                label: 'REPLAY',
                height: 48,
                fontSize: 17,
                color: GameColors.peach,
                onPressed: () => Navigator.of(ctx).pop(_After.replay),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ChunkyButton(
                label: 'LEVELS',
                height: 48,
                fontSize: 17,
                color: GameColors.mint,
                onPressed: () => Navigator.of(ctx).pop(_After.levels),
              ),
            ),
          ],
        ),
      ],
    );
    if (!mounted) return;
    switch (choice) {
      case _After.next:
        MavAds.instance.showInterstitial(
          onDone: () {
            if (mounted) setState(() => _load(next!.$1, next.$2));
          },
        );
      case _After.replay:
        setState(() => _load(_pack, _index));
      case _After.levels:
        if (widget.fromLevels) {
          Navigator.of(context).pop();
        } else {
          unawaited(
            Navigator.of(context).pushReplacement(
              MaterialPageRoute<void>(
                builder: (_) => LevelsScreen(pack: _pack),
              ),
            ),
          );
        }
      case null: // system back button
        Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    final best = p.bestMoves(_pack, _index);
    return Scaffold(
      body: WarehouseBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                child: Row(
                  children: [
                    ToolButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Back',
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: OutlinedText(
                          '${_pack.name} ${_index + 1}',
                          size: 28,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ToolButton(
                      icon: Icons.question_mark_rounded,
                      tooltip: 'How to play',
                      onPressed: _help,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14),
                child: Row(
                  children: [
                    _chip(Text('Moves ${_game.moves}')),
                    const SizedBox(width: 8),
                    // Stars the player still gets when leaving now.
                    _chip(
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          StarRow(count: _game.stars, size: 21),
                          const SizedBox(width: 8),
                          Text('Par ${_game.level.par}'),
                        ],
                      ),
                      flex: 6,
                    ),
                    const SizedBox(width: 8),
                    _chip(Text(best == 0 ? 'Best –' : 'Best $best')),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 14, 12, 8),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 560),
                      child: YardView(
                        game: _game,
                        seed: yardSeed(_pack, _index),
                        enabled: !_busy,
                        hint: _busy ? null : _hint,
                        onSlide: _slide,
                        onExited: _showResult,
                      ),
                    ),
                  ),
                ),
              ),
              if (_guided)
                const Padding(
                  padding: EdgeInsets.fromLTRB(20, 0, 20, 8),
                  child: Text(
                    'Follow the arrows to the exit',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: YardColors.ink,
                    ),
                  ),
                ),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  ToolButton(
                    icon: Icons.undo_rounded,
                    tooltip: 'Undo',
                    caption: 'Undo',
                    size: 58,
                    color: GameColors.sky,
                    onPressed: _game.canUndo ? _undo : null,
                  ),
                  const SizedBox(width: 10),
                  ToolButton(
                    icon: Icons.replay_rounded,
                    tooltip: 'Restart',
                    caption: 'Restart',
                    size: 58,
                    color: GameColors.peach,
                    onPressed: _game.moves > 0 && !_game.solved
                        ? _restart
                        : null,
                  ),
                  const SizedBox(width: 10),
                  ToolButton(
                    icon: Icons.lightbulb_rounded,
                    tooltip: 'Hint',
                    caption: 'Hint',
                    size: 58,
                    color: YardColors.gold,
                    badge: p.hints > 0
                        ? Text('${p.hints}')
                        : const Icon(Icons.ondemand_video_rounded),
                    onPressed: _askHint,
                  ),
                ],
              ),
              const SizedBox(height: 10),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _chip(Widget child, {int flex = 4}) => Expanded(
    flex: flex,
    child: Center(
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: HudChip(child: child),
      ),
    ),
  );
}
