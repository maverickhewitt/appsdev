import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/board_view.dart';
import '../game/generator.dart';
import '../game/model.dart';
import '../services/progress.dart';
import '../theme.dart';

const maxHearts = 3;

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late Board _board;
  int _hearts = maxHearts;
  int? _hintId;
  bool _locked = false;
  int _boardKey = 0;

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _board = generateLevel(level);
    _hearts = maxHearts;
    _hintId = null;
    _locked = false;
    _boardKey++;
  }

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  // ------------------------------------------------------------ board events

  void _onEscaped() {
    _haptic(HapticFeedback.lightImpact);
    if (_hintId != null && !_board.arrows.containsKey(_hintId)) {
      setState(() => _hintId = null);
    }
  }

  void _onBlocked() {
    _haptic(HapticFeedback.heavyImpact);
    setState(() => _hearts--);
    if (_hearts <= 0) {
      setState(() => _locked = true);
      _showOutOfHearts();
    }
  }

  void _onCleared() {
    Progress.instance.level = _level + 1;
    setState(() => _locked = true);
    _haptic(HapticFeedback.mediumImpact);
    _showLevelComplete();
  }

  // ------------------------------------------------------------------ actions

  void _restart() {
    void go() => setState(() => _startLevel(_level));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  void _useHint() {
    if (_locked) return;
    final p = Progress.instance;
    if (p.hints > 0) {
      p.hints = p.hints - 1;
      setState(() => _hintId = _board.findFreeArrow());
      return;
    }
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        p.hints = p.hints + 2; // watch 1 ad → 2 hints, use one now
        if (!mounted) return;
        _useHint();
      },
    );
    if (!shown) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No video available. Try again soon.')),
      );
    }
  }

  // ------------------------------------------------------------------ dialogs

  Future<void> _showLevelComplete() async {
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: 'LEVEL $_level\nCLEARED!',
      titleColor: GameColors.sun,
      message: _hearts == maxHearts ? 'Perfect — no mistakes!' : null,
      actions: (ctx) => [
        ChunkyButton(
          label: 'NEXT',
          icon: Icons.play_arrow_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    void next() => setState(() => _startLevel(_level + 1));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: next);
    } else {
      next();
    }
  }

  Future<void> _showOutOfHearts() async {
    final choice = await showGameDialog<String>(
      context: context,
      icon: Icons.heart_broken_rounded,
      iconColor: heartColor,
      title: 'OUT OF HEARTS',
      titleColor: GameColors.coral,
      message: 'Watch a short video to keep going?',
      actions: (ctx) => [
        ChunkyButton(
          label: '+1 Heart',
          icon: Icons.ondemand_video_rounded,
          color: GameColors.lime,
          onPressed: () => Navigator.of(ctx).pop('revive'),
        ),
        ChunkyButton(
          label: 'Restart',
          icon: Icons.refresh_rounded,
          color: GameColors.peach,
          height: 52,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop('retry'),
        ),
      ],
    );
    if (!mounted) return;
    if (choice == 'revive') {
      var revived = false;
      final shown = MavAds.instance.showRewarded(
        onReward: () => revived = true,
        onClosed: () {
          if (!mounted) return;
          if (revived) {
            setState(() {
              _hearts = 1;
              _locked = false;
            });
          } else {
            _showOutOfHearts();
          }
        },
      );
      if (!shown) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('No video available right now.')),
        );
        _showOutOfHearts();
      }
    } else {
      _restart();
    }
  }

  // ------------------------------------------------------------------- build

  @override
  Widget build(BuildContext context) {
    final hints = Progress.instance.hints;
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
                    HudChip(child: Text('Level $_level')),
                    const Spacer(),
                    HudChip(
                      child: Row(
                        children: [
                          for (var i = 0; i < maxHearts; i++)
                            Icon(
                              i < _hearts
                                  ? Icons.favorite_rounded
                                  : Icons.favorite_border_rounded,
                              color: heartColor,
                              size: 22,
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 10),
                    ChunkyIconButton(
                      icon: Icons.refresh_rounded,
                      size: 46,
                      tooltip: 'Restart',
                      onPressed: _locked ? null : _restart,
                    ),
                  ],
                ),
              ),
              if (_level <= 2)
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 14, 24, 0),
                  child: Text(
                    'Tap an arrow to slide it off the board.\n'
                    'Hit another arrow and you lose a heart!',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: Colors.white.withValues(alpha: 0.8),
                    ),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: BoardView(
                    key: ValueKey(_boardKey),
                    board: _board,
                    enabled: !_locked,
                    hintArrowId: _hintId,
                    onEscaped: _onEscaped,
                    onBlocked: _onBlocked,
                    onCleared: _onCleared,
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: ChunkyButton(
                  label: 'Hint',
                  icon: Icons.lightbulb_rounded,
                  width: 190,
                  height: 56,
                  color: GameColors.sun,
                  onPressed: _locked ? null : _useHint,
                  trailing: _CountBadge(
                    child: hints > 0
                        ? Text('$hints')
                        : const Icon(Icons.play_arrow_rounded, size: 18),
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

class _CountBadge extends StatelessWidget {
  const _CountBadge({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final outline = GameStyle.of(context).outline;
    return Container(
      constraints: const BoxConstraints(minWidth: 30, minHeight: 30),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: outline,
        borderRadius: BorderRadius.circular(15),
      ),
      child: DefaultTextStyle.merge(
        style: const TextStyle(
          fontWeight: FontWeight.w700,
          fontSize: 16,
          color: Colors.white,
        ),
        child: IconTheme.merge(
          data: const IconThemeData(color: Colors.white),
          child: child,
        ),
      ),
    );
  }
}
