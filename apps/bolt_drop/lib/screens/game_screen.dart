import 'dart:isolate';

import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/generator.dart';
import '../game/model.dart';
import '../game/play_view.dart';
import '../services/progress.dart';

/// Top-level so the isolate closure captures nothing but the snapshot.
Future<int?> _findHint(GameState snapshot) =>
    Isolate.run(() => snapshot.smartHint(maxNodes: 60000));

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late GameState _game;
  bool _extraSlotUsed = false;
  int? _hint;
  bool _locked = false;
  bool _thinking = false;
  int _viewKey = 0;
  int _moveSerial = 0;

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _game = generateLevel(level);
    _extraSlotUsed = false;
    _hint = null;
    _locked = false;
    _viewKey++;
    _moveSerial++;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  // ----------------------------------------------------------------- events

  void _onMoved(MoveInfo info) {
    _haptic(HapticFeedback.lightImpact);
    if (info.plateFell || info.boxesDone > 0) {
      _haptic(HapticFeedback.mediumImpact);
    }
    setState(() => _hint = null);
    final serial = ++_moveSerial;
    if (_game.isWon) {
      Progress.instance.level = _level + 1;
      setState(() => _locked = true);
      Future.delayed(Duration(milliseconds: info.settleMs + 450), () {
        if (mounted && serial == _moveSerial) _showWin();
      });
    } else if (_game.isStuck) {
      Future.delayed(Duration(milliseconds: info.settleMs + 250), () {
        // Only if nothing changed meanwhile (e.g. a slot was added).
        if (mounted && serial == _moveSerial && _game.isStuck) _showStuck();
      });
    }
  }

  // ---------------------------------------------------------------- actions

  void _addSlot() {
    if (_extraSlotUsed || _locked) return;
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (!mounted) return;
        setState(() {
          _game.bufferSize++;
          _extraSlotUsed = true;
          _moveSerial++;
        });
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
    final snapshot = _game.clone();
    final serial = _moveSerial;
    final hint = await _findHint(snapshot);
    if (!mounted) return;
    setState(() => _thinking = false);
    if (serial != _moveSerial) return; // the board changed meanwhile
    if (hint == null) {
      _snack('No free screw fits right now.');
      return;
    }
    p.hints = p.hints - 1;
    setState(() => _hint = hint);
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
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: 'LEVEL $_level\nCOMPLETE!',
      titleColor: GameColors.sun,
      message: 'Every plate dropped!',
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

  Future<void> _showStuck() async {
    final choice = await showGameDialog<String>(
      context: context,
      dismissible: false,
      icon: Icons.inventory_2_rounded,
      iconColor: GameColors.peach,
      title: 'TRAY FULL!',
      titleColor: GameColors.peach,
      message: _extraSlotUsed
          ? 'No screw fits anywhere. Try the level again!'
          : 'Watch a short video for one more tray slot and keep going!',
      actions: (ctx) => [
        if (!_extraSlotUsed)
          ChunkyButton(
            label: '+1 Slot',
            icon: Icons.ondemand_video_rounded,
            color: GameColors.lime,
            onPressed: () => Navigator.of(ctx).pop('slot'),
          ),
        ChunkyButton(
          label: 'Restart',
          icon: Icons.refresh_rounded,
          color: GameColors.peach,
          height: 54,
          fontSize: 21,
          onPressed: () => Navigator.of(ctx).pop('restart'),
        ),
      ],
    );
    if (!mounted) return;
    switch (choice) {
      case 'slot':
        _addSlot();
      case 'restart':
        _restart();
    }
  }

  // ------------------------------------------------------------------ build

  @override
  Widget build(BuildContext context) {
    final hints = Progress.instance.hints;
    Widget adBadge() => const Icon(Icons.play_arrow_rounded);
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
                    const SizedBox(width: 8),
                    HudChip(
                      child: Row(
                        children: [
                          const Icon(
                            Icons.inventory_2_rounded,
                            size: 20,
                            color: GameColors.peach,
                          ),
                          const SizedBox(width: 5),
                          Text('${_game.boxesLeft}'),
                        ],
                      ),
                    ),
                    const Spacer(),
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
                  padding: const EdgeInsets.fromLTRB(24, 10, 24, 0),
                  child: Text(
                    'Tap a screw on top to remove it. Matching colors go in '
                    'the boxes, others wait in the tray.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: Colors.white.withValues(alpha: 0.8),
                    ),
                  ),
                ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(10, 10, 10, 6),
                  child: PlayView(
                    key: ValueKey(_viewKey),
                    game: _game,
                    enabled: !_locked,
                    hint: _hint,
                    onMoved: _onMoved,
                    onBlocked: () => _haptic(HapticFeedback.selectionClick),
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(24, 2, 24, 10),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: [
                    _Tool(
                      label: '+1 Slot',
                      child: ChunkyIconButton(
                        icon: Icons.add_rounded,
                        size: 58,
                        color: GameColors.mint,
                        badge: adBadge(),
                        badgeColor: GameColors.lime,
                        onPressed: _extraSlotUsed || _locked ? null : _addSlot,
                      ),
                    ),
                    _Tool(
                      label: 'Hint',
                      child: _thinking
                          ? const SizedBox(
                              width: 58,
                              height: 63,
                              child: Center(child: CircularProgressIndicator()),
                            )
                          : ChunkyIconButton(
                              icon: Icons.lightbulb_rounded,
                              size: 58,
                              color: GameColors.sun,
                              badge: hints > 0 ? Text('$hints') : adBadge(),
                              badgeColor: hints > 0
                                  ? GameColors.coral
                                  : GameColors.lime,
                              onPressed: _locked ? null : _useHint,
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

class _Tool extends StatelessWidget {
  const _Tool({required this.label, required this.child});
  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        child,
        const SizedBox(height: 6),
        Text(
          label,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        ),
      ],
    );
  }
}
