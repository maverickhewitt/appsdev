import 'package:flutter/services.dart';
import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../ads_config.dart';
import '../game/model.dart';
import '../game/play_view.dart';
import '../services/progress.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key});

  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  late int _level;
  late Game _game;
  var _view = GlobalKey<PlayViewState>();
  int _undos = freeUndosPerLevel;
  bool _extraSlotUsed = false;
  bool _locked = false;
  int _serial = 0;

  @override
  void initState() {
    super.initState();
    _startLevel(Progress.instance.level);
  }

  void _startLevel(int level) {
    _level = level;
    _game = generateLevel(level);
    _undos = freeUndosPerLevel;
    _extraSlotUsed = false;
    _locked = false;
    _view = GlobalKey<PlayViewState>();
    _serial++;
  }

  bool get _adsAllowed => _level > firstInterstitialAfterLevel;

  void _haptic(Future<void> Function() f) {
    if (Progress.instance.vibration) f();
  }

  void _snack(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  void _onPicked(PickResult r, int settleMs) {
    _haptic(
      r.cleared.isNotEmpty
          ? HapticFeedback.mediumImpact
          : HapticFeedback.lightImpact,
    );
    setState(() {});
    final serial = ++_serial;
    if (_game.won) {
      Progress.instance.level = _level + 1;
      setState(() => _locked = true);
      Future.delayed(Duration(milliseconds: settleMs + 400), () {
        if (mounted && serial == _serial) _showWin();
      });
    } else if (_game.lost) {
      setState(() => _locked = true);
      Future.delayed(Duration(milliseconds: settleMs + 300), () {
        if (mounted && serial == _serial) _showLost();
      });
    }
  }

  void _undo() {
    if (!_game.canUndo) return;
    if (_undos <= 0) {
      final shown = MavAds.instance.showRewarded(
        onReward: () {
          if (mounted) setState(() => _undos += 3);
        },
      );
      if (!shown) _snack('No video available. Try again soon.');
      return;
    }
    final id = _game.undo();
    if (id == null) return;
    _haptic(HapticFeedback.selectionClick);
    _view.currentState?.syncUndo(id);
    setState(() {
      _undos--;
      _locked = false;
      _serial++;
    });
  }

  void _addSlot() {
    if (_extraSlotUsed) return;
    final shown = MavAds.instance.showRewarded(
      onReward: () {
        if (!mounted) return;
        setState(() {
          _game.trayCap++;
          _extraSlotUsed = true;
          _locked = false;
          _serial++;
        });
      },
    );
    if (!shown) _snack('No video available. Try again soon.');
  }

  void _restart() {
    void go() => setState(() => _startLevel(_level));
    if (_adsAllowed) {
      MavAds.instance.showInterstitial(onDone: go);
    } else {
      go();
    }
  }

  Future<void> _showWin() async {
    _haptic(HapticFeedback.heavyImpact);
    await showGameDialog<void>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: 'LEVEL $_level\nCOMPLETE!',
      titleColor: GameColors.sun,
      message: 'Board cleared!',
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

  Future<void> _showLost() async {
    _haptic(HapticFeedback.heavyImpact);
    final choice = await showGameDialog<String>(
      context: context,
      dismissible: false,
      icon: Icons.inventory_2_rounded,
      iconColor: GameColors.peach,
      title: 'TRAY FULL!',
      titleColor: GameColors.peach,
      message: _extraSlotUsed
          ? 'Undo a move or try the level again.'
          : 'Get one more slot and keep going!',
      actions: (ctx) => [
        if (!_extraSlotUsed)
          ChunkyButton(
            label: '+1 Slot',
            icon: Icons.ondemand_video_rounded,
            color: GameColors.lime,
            onPressed: () => Navigator.of(ctx).pop('slot'),
          ),
        Row(
          children: [
            Expanded(
              child: ChunkyButton(
                label: 'Undo',
                icon: _undos > 0
                    ? Icons.undo_rounded
                    : Icons.ondemand_video_rounded,
                color: GameColors.sky,
                height: 52,
                fontSize: 20,
                onPressed: () => Navigator.of(ctx).pop('undo'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: ChunkyButton(
                label: 'Restart',
                icon: Icons.refresh_rounded,
                color: GameColors.peach,
                height: 52,
                fontSize: 20,
                onPressed: () => Navigator.of(ctx).pop('restart'),
              ),
            ),
          ],
        ),
      ],
    );
    if (!mounted) return;
    switch (choice) {
      case 'slot':
        _addSlot();
      case 'undo':
        if (_undos > 0) {
          _undo();
        } else {
          // Watch a video for undos, then undo right away.
          final shown = MavAds.instance.showRewarded(
            onReward: () {
              if (!mounted) return;
              setState(() => _undos += 3);
              _undo();
            },
          );
          if (!shown) {
            _snack('No video available. Try again soon.');
            _showLostAgain();
          }
        }
      default:
        _restart();
    }
  }

  void _showLostAgain() {
    Future.delayed(const Duration(milliseconds: 600), () {
      if (mounted && _game.lost) _showLost();
    });
  }

  @override
  Widget build(BuildContext context) {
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
                            Icons.grid_view_rounded,
                            size: 18,
                            color: GameColors.sun,
                          ),
                          const SizedBox(width: 5),
                          Text('${_game.tilesLeft}'),
                        ],
                      ),
                    ),
                    const Spacer(),
                    ChunkyIconButton(
                      icon: Icons.refresh_rounded,
                      size: 46,
                      tooltip: 'Restart',
                      onPressed: _restart,
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(8, 10, 8, 6),
                  child: PlayView(
                    key: _view,
                    game: _game,
                    enabled: !_locked,
                    onPicked: _onPicked,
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
                      label: 'Undo',
                      child: ChunkyIconButton(
                        icon: Icons.undo_rounded,
                        size: 58,
                        color: GameColors.sky,
                        badge: _undos > 0 ? Text('$_undos') : adBadge(),
                        badgeColor: _undos > 0
                            ? GameColors.sun
                            : GameColors.lime,
                        onPressed: _game.canUndo && !_game.won ? _undo : null,
                      ),
                    ),
                    _Tool(
                      label: '+1 Slot',
                      child: ChunkyIconButton(
                        icon: Icons.add_rounded,
                        size: 58,
                        color: GameColors.mint,
                        badge: adBadge(),
                        badgeColor: GameColors.lime,
                        onPressed: _extraSlotUsed || _game.won
                            ? null
                            : _addSlot,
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
