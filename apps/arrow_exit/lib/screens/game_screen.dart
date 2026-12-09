import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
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
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => _ResultDialog(
        icon: Icons.emoji_events_rounded,
        iconColor: const Color(0xFFFFD54F),
        title: 'Level $_level cleared!',
        subtitle: _hearts == maxHearts ? 'Perfect — no mistakes!' : null,
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Next level'),
          ),
        ],
      ),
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
    final choice = await showDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => _ResultDialog(
        icon: Icons.heart_broken_rounded,
        iconColor: heartColor,
        title: 'Out of hearts',
        subtitle: 'Watch a short video to keep going?',
        actions: [
          FilledButton.icon(
            onPressed: () => Navigator.of(ctx).pop('revive'),
            icon: const Icon(Icons.ondemand_video_rounded),
            label: const Text('+1 heart'),
          ),
          const SizedBox(height: 8),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop('retry'),
            child: const Text('Restart level'),
          ),
        ],
      ),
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
                padding: const EdgeInsets.symmetric(horizontal: 4),
                child: Row(
                  children: [
                    IconButton(
                      icon: const Icon(Icons.arrow_back_rounded),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                    Text(
                      'Level $_level',
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const Spacer(),
                    for (var i = 0; i < maxHearts; i++)
                      Icon(
                        i < _hearts
                            ? Icons.favorite_rounded
                            : Icons.favorite_border_rounded,
                        color: heartColor,
                      ),
                    IconButton(
                      icon: const Icon(Icons.refresh_rounded),
                      tooltip: 'Restart',
                      onPressed: _locked ? null : _restart,
                    ),
                  ],
                ),
              ),
              if (_level <= 2)
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 8, 24, 0),
                  child: Text(
                    'Tap an arrow to slide it off the board.\n'
                    'Hit another arrow and you lose a heart!',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.75),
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
                padding: const EdgeInsets.only(bottom: 8),
                child: FilledButton.tonalIcon(
                  style: FilledButton.styleFrom(
                    minimumSize: const Size(160, 48),
                  ),
                  onPressed: _locked ? null : _useHint,
                  icon: Icon(
                    hints > 0
                        ? Icons.lightbulb_rounded
                        : Icons.ondemand_video_rounded,
                  ),
                  label: Text(hints > 0 ? 'Hint ($hints)' : 'Get hints'),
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

class _ResultDialog extends StatelessWidget {
  const _ResultDialog({
    required this.icon,
    required this.iconColor,
    required this.title,
    this.subtitle,
    required this.actions,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String? subtitle;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: bgTop,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 72, color: iconColor),
            const SizedBox(height: 12),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800),
            ),
            if (subtitle != null) ...[
              const SizedBox(height: 8),
              Text(subtitle!, textAlign: TextAlign.center),
            ],
            const SizedBox(height: 20),
            ...actions,
          ],
        ),
      ),
    );
  }
}
