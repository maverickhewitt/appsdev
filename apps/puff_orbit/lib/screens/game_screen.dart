import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';

import '../game/art.dart';
import '../game/puzzle.dart';
import '../services/progress.dart';
import '../theme.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});
  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen>
    with SingleTickerProviderStateMixin {
  final progress = Progress.instance;
  late int level = progress.level;
  late Puzzle puzzle = Puzzle(level);
  late String board = puzzle.start;
  final history = <String>[];
  int? moving;
  int? hint;
  late final animation = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 280),
  );

  @override
  void dispose() {
    animation.dispose();
    super.dispose();
  }

  Future<void> _spin(int hub) async {
    if (moving != null || board == puzzle.goal) return;
    if (progress.vibration) HapticFeedback.selectionClick();
    setState(() {
      moving = hub;
      hint = null;
    });
    await animation.forward(from: 0);
    if (!mounted) return;
    setState(() {
      history.add(board);
      board = spin(board, hub);
      moving = null;
    });
    if (board != puzzle.goal) return;
    progress.level = level + 1;
    final next = await showGameDialog<bool>(
      context: context,
      title: history.length == puzzle.par ? 'Perfect!' : 'Matched!',
      icon: Icons.emoji_events_rounded,
      message:
          'Level $level complete\nTurns: ${history.length}    Best possible: ${puzzle.par}',
      actions: (ctx) => [
        ChunkyButton(
          label: 'Next level',
          color: GameColors.mint,
          onPressed: () => Navigator.pop(ctx, true),
        ),
        ChunkyButton(
          label: 'Home',
          color: GameColors.lilac,
          onPressed: () => Navigator.pop(ctx, false),
        ),
      ],
    );
    if (!mounted) return;
    if (next != true) {
      Navigator.pop(context);
      return;
    }
    MavAds.instance.showInterstitial(
      onDone: () {
        if (!mounted) return;
        setState(() {
          level = progress.level;
          puzzle = Puzzle(level);
          board = puzzle.start;
          history.clear();
        });
      },
    );
  }

  void _hint() {
    if (progress.hints > 0) {
      setState(() {
        progress.hints--;
        hint = puzzle.hints[board];
      });
      return;
    }
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        progress.hints += 3;
        if (mounted) setState(() {});
      },
    );
    if (!shown) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No ad available. Try again later.')),
      );
    }
  }

  bool get tutorial => level == 1 && history.isEmpty;

  Widget _hub(int index) {
    final lit = hint == index || (tutorial && index == 0);
    return Positioned(
      left: 74.0 + index % 2 * 100,
      top: 74.0 + index ~/ 2 * 100,
      child: Semantics(
        button: true,
        label:
            'Spin ${const ['top left', 'top right', 'bottom left', 'bottom right'][index]} clockwise',
        child: GestureDetector(
          onTap: () => _spin(index),
          behavior: HitTestBehavior.opaque,
          child: Container(
            width: 52,
            height: 52,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: lit ? GameColors.sun : Colors.white,
              border: Border.all(color: appStyle.outline, width: 3),
              boxShadow: [
                BoxShadow(color: appStyle.outline, offset: const Offset(0, 3)),
                if (lit)
                  const BoxShadow(
                    color: GameColors.sun,
                    blurRadius: 14,
                    spreadRadius: 3,
                  ),
              ],
            ),
            child: Icon(
              Icons.rotate_right_rounded,
              color: appStyle.outline,
              size: 34,
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final busy = moving != null || board == puzzle.goal;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
                child: Row(
                  children: [
                    ChunkyIconButton(
                      icon: Icons.home_rounded,
                      tooltip: 'Home',
                      onPressed: () => Navigator.pop(context),
                    ),
                    const Spacer(),
                    HudChip(child: Text('Level $level')),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.refresh_rounded,
                      tooltip: 'Restart',
                      color: GameColors.sky,
                      onPressed: busy
                          ? null
                          : () => setState(() {
                              board = puzzle.start;
                              history.clear();
                              hint = null;
                            }),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        GamePanel(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 22,
                            vertical: 6,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Column(
                                children: [
                                  const OutlinedText(
                                    'TARGET',
                                    color: GameColors.sun,
                                    size: 26,
                                  ),
                                  const SizedBox(height: 8),
                                  Text(
                                    'Turns  ${history.length}   /   Par  ${puzzle.par}',
                                    style: const TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(width: 24),
                              CustomPaint(
                                size: const Size.square(108),
                                painter: BoardArt(puzzle.goal),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                        Text(
                          hint != null || (tutorial)
                              ? 'Tap the gold arrow!'
                              : 'Spin four to match the target',
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 12),
                        GamePanel(
                          padding: const EdgeInsets.all(10),
                          child: SizedBox.square(
                            dimension: 300,
                            child: Stack(
                              children: [
                                AnimatedBuilder(
                                  animation: animation,
                                  builder: (_, _) => CustomPaint(
                                    size: const Size.square(300),
                                    painter: BoardArt(
                                      board,
                                      hub: moving,
                                      turn: Curves.easeInOut.transform(
                                        animation.value,
                                      ),
                                    ),
                                  ),
                                ),
                                for (var i = 0; i < 4; i++) _hub(i),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 26),
                        SizedBox(
                          width: 324,
                          child: Row(
                            children: [
                              ChunkyIconButton(
                                icon: Icons.undo_rounded,
                                size: 58,
                                tooltip: 'Undo',
                                color: GameColors.lilac,
                                onPressed: busy || history.isEmpty
                                    ? null
                                    : () => setState(() {
                                        board = history.removeLast();
                                        hint = null;
                                      }),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: ChunkyButton(
                                  label: progress.hints > 0
                                      ? 'Hint  ·  ${progress.hints}'
                                      : 'Ad for 3 hints',
                                  icon: progress.hints > 0
                                      ? Icons.lightbulb_rounded
                                      : Icons.ondemand_video_rounded,
                                  fontSize: 21,
                                  height: 58,
                                  onPressed: busy || tutorial || hint != null
                                      ? null
                                      : _hint,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 20),
                      ],
                    ),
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
