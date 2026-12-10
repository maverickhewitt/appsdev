import 'dart:isolate';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/board_view.dart';
import '../game/generator.dart';
import '../game/model.dart';
import '../game/solver.dart';
import '../services/progress.dart';
import '../theme.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late Puzzle _puzzle;
  final List<(int, int, int)> _history = [];
  int _undos = freeUndosPerLevel;
  bool _extraTubeUsed = false;
  (int, int)? _hint;
  bool _locked = false;
  bool _thinking = false;
  int _boardKey = 0;

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _puzzle = generateLevel(level);
    _history.clear();
    _undos = freeUndosPerLevel;
    _extraTubeUsed = false;
    _hint = null;
    _locked = false;
    _boardKey++;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  // ----------------------------------------------------------------- events

  void _onMoved(int from, int to, int count) {
    _haptic(HapticFeedback.lightImpact);
    setState(() {
      _history.add((from, to, count));
      _hint = null;
    });
    if (_puzzle.isTubeDone(to)) _haptic(HapticFeedback.mediumImpact);
    if (_puzzle.isSolved) {
      Progress.instance.level = _level + 1;
      setState(() => _locked = true);
      _showWin();
    } else if (!_puzzle.hasMoves) {
      _showStuck();
    }
  }

  // ---------------------------------------------------------------- actions

  void _undo() {
    if (_history.isEmpty || _locked) return;
    if (_undos <= 0) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          if (mounted) setState(() => _undos += freeUndosPerLevel);
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    final (from, to, count) = _history.removeLast();
    setState(() {
      for (var i = 0; i < count; i++) {
        _puzzle.tubes[from].add(_puzzle.tubes[to].removeLast());
      }
      _undos--;
      _hint = null;
      _boardKey++;
    });
  }

  void _addTube({VoidCallback? then}) {
    if (_extraTubeUsed || _locked) return;
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (!mounted) return;
        setState(() {
          _puzzle.tubes.add(<int>[]);
          _extraTubeUsed = true;
          _boardKey++;
        });
        then?.call();
      },
    );
    if (!shown) _snack('No video available. Try again soon.');
  }

  Future<void> _useHint() async {
    if (_locked || _thinking) return;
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
    setState(() => _thinking = true);
    final snapshot = [for (final t in _puzzle.tubes) List<int>.of(t)];
    final cap = _puzzle.capacity;
    final path = await Isolate.run(
      () => solve(Puzzle(snapshot, capacity: cap), maxNodes: 300000),
    );
    if (!mounted) return;
    setState(() => _thinking = false);
    if (path == null || path.isEmpty) {
      _snack(
        _extraTubeUsed
            ? 'No way out from here — try Undo or Restart.'
            : 'No way out from here — try Undo or add a tube.',
      );
      return;
    }
    p.hints = p.hints - 1;
    setState(() => _hint = path.first);
  }

  void _restart() {
    void go() => setState(() => _startLevel(_level));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  // ---------------------------------------------------------------- dialogs

  Future<void> _showWin() async {
    _haptic(HapticFeedback.heavyImpact);
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => _ResultDialog(
        icon: Icons.emoji_events_rounded,
        iconColor: const Color(0xFFFFD54F),
        title: 'Level $_level complete!',
        subtitle: '${_history.length} moves',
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

  Future<void> _showStuck() async {
    final choice = await showDialog<String>(
      context: context,
      builder: (ctx) => _ResultDialog(
        icon: Icons.block_rounded,
        iconColor: const Color(0xFFFF8C1A),
        title: 'No more moves',
        subtitle: _extraTubeUsed
            ? 'Undo a few moves or restart the level.'
            : 'Get an extra tube to keep going!',
        actions: [
          if (!_extraTubeUsed) ...[
            FilledButton.icon(
              onPressed: () => Navigator.of(ctx).pop('tube'),
              icon: const Icon(Icons.ondemand_video_rounded),
              label: const Text('+1 tube'),
            ),
            const SizedBox(height: 8),
          ],
          TextButton(
            onPressed: () => Navigator.of(ctx).pop('undo'),
            child: const Text('Undo'),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop('restart'),
            child: const Text('Restart level'),
          ),
        ],
      ),
    );
    if (!mounted) return;
    switch (choice) {
      case 'tube':
        _addTube();
      case 'undo':
        _undo();
      case 'restart':
        _restart();
    }
  }

  // ------------------------------------------------------------------ build

  @override
  Widget build(BuildContext context) {
    final hints = Progress.instance.hints;
    return Scaffold(
      body: GameBackground(
        child: SafeArea(
          child: Column(
            children: [
              Row(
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
                  IconButton(
                    icon: const Icon(Icons.refresh_rounded),
                    tooltip: 'Restart',
                    onPressed: _locked ? null : _restart,
                  ),
                ],
              ),
              if (_level <= 2)
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 4, 24, 0),
                  child: Text(
                    'Tap a tube, then tap another to pour.\n'
                    'A ball can only go on the same color or an empty tube.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: BoardView(
                    key: ValueKey(_boardKey),
                    puzzle: _puzzle,
                    enabled: !_locked,
                    hint: _hint,
                    onMoved: _onMoved,
                    onInvalid: () => _haptic(HapticFeedback.selectionClick),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 6,
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    _ToolButton(
                      icon: Icons.undo_rounded,
                      label: 'Undo',
                      badge: _undos > 0 ? '$_undos' : null,
                      ad: _undos <= 0,
                      onTap: _history.isEmpty || _locked ? null : _undo,
                    ),
                    _ToolButton(
                      icon: Icons.add_rounded,
                      label: 'Tube',
                      ad: true,
                      onTap: _extraTubeUsed || _locked ? null : _addTube,
                    ),
                    _ToolButton(
                      icon: Icons.lightbulb_rounded,
                      label: 'Hint',
                      badge: hints > 0 ? '$hints' : null,
                      ad: hints <= 0,
                      busy: _thinking,
                      onTap: _locked ? null : _useHint,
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

class _ToolButton extends StatelessWidget {
  const _ToolButton({
    required this.icon,
    required this.label,
    this.badge,
    this.ad = false,
    this.busy = false,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final String? badge;
  final bool ad;
  final bool busy;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null;
    return Opacity(
      opacity: enabled ? 1 : 0.4,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Badge(
                isLabelVisible: badge != null || ad,
                backgroundColor: ad ? const Color(0xFF3DDC84) : accent,
                label: ad
                    ? const Icon(
                        Icons.play_arrow_rounded,
                        size: 12,
                        color: Colors.black,
                      )
                    : Text(
                        badge ?? '',
                        style: const TextStyle(color: Colors.black),
                      ),
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: busy
                      ? const Padding(
                          padding: EdgeInsets.all(16),
                          child: CircularProgressIndicator(strokeWidth: 2.5),
                        )
                      : Icon(icon, size: 30),
                ),
              ),
              const SizedBox(height: 4),
              Text(label),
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
