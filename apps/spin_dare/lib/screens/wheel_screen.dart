import 'dart:convert';
import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/wheel.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../widgets/common.dart';
import '../widgets/confetti.dart';
import '../widgets/spin_controller.dart';
import '../widgets/spin_wheel.dart';
import 'themes_screen.dart';
import 'wheel_editor_screen.dart';
import 'wheel_list_screen.dart';

class WheelScreen extends StatefulWidget {
  const WheelScreen({super.key, this.rng});
  final Random? rng;

  @override
  State<WheelScreen> createState() => _WheelScreenState();
}

class _WheelScreenState extends State<WheelScreen>
    with SingleTickerProviderStateMixin {
  late final _spin = SpinController(this);
  late final Random _rng = widget.rng ?? Random();
  late Wheel _wheel = Progress.instance.currentWheel;

  /// Slices taken out for now by "Remove it"; indexes into the wheel.
  final Set<int> _out = {};
  int _burst = 0;
  String? _last;
  bool _spinning = false;
  bool _dialog = false;

  List<int> get _in => [
    for (var i = 0; i < _wheel.slices.length; i++)
      if (!_out.contains(i)) i,
  ];

  @override
  void initState() {
    super.initState();
    showHelpOnce(this, HelpTopic.wheel);
  }

  @override
  void dispose() {
    _spin.dispose();
    super.dispose();
  }

  void _go([int? turns, int direction = 1]) {
    if (_spinning || _dialog) return;
    setState(() => _spinning = true);
    Fx.play(Sfx.whoosh);
    SpinWheel.spin(
      _spin,
      _in.length,
      rng: _rng,
      turns: turns ?? 4 + _rng.nextInt(3),
      direction: direction,
      onResult: _onResult,
    );
  }

  Future<void> _onResult(int slot) async {
    final index = _in[slot];
    final label = _wheel.slices[index].label;
    Fx.play(Sfx.win);
    Fx.heavy();
    setState(() {
      _spinning = false;
      _dialog = true;
      _last = label;
      _burst++;
    });
    // Let everyone see where the pointer rests first.
    await Future<void>.delayed(const Duration(milliseconds: 900));
    if (!mounted) return;
    final choice = await showPartyDialog<String>(
      context: context,
      icon: Icons.emoji_events_rounded,
      title: label,
      titleColor: GameColors.sun,
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'Spin again',
          icon: Icons.refresh_rounded,
          color: GameColors.lime,
          height: 54,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop('again'),
        ),
        if (_in.length > minSlices)
          ChunkyButton(
            label: 'Remove it',
            icon: Icons.remove_circle_outline_rounded,
            color: GameColors.peach,
            height: 50,
            fontSize: 20,
            onPressed: () => Navigator.of(ctx).pop('remove'),
          ),
        ChunkyButton(
          label: 'Done',
          color: GameColors.lilac,
          height: 46,
          fontSize: 18,
          onPressed: () => Navigator.of(ctx).pop(),
        ),
      ],
    );
    if (!mounted) return;
    setState(() {
      _dialog = false;
      if (choice == 'remove') _out.add(index);
    });
    if (choice == 'again') _go();
  }

  Future<void> _open(Widget screen) async {
    if (_spinning || _dialog) return;
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (!mounted) return;
    final now = Progress.instance.currentWheel;
    setState(() {
      if (jsonEncode(now) != jsonEncode(_wheel)) {
        _wheel = now;
        _out.clear();
        _last = null;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Progress.instance.theme;
    final all = looksFor(_wheel.slices, theme.colorFor);
    final idle = !_spinning && !_dialog;
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Stack(
            children: [
              Column(
                children: [
                  ScreenHeader(
                    title: 'Spin Wheel',
                    actions: [
                      ChunkyIconButton(
                        icon: Icons.palette_rounded,
                        size: 46,
                        color: GameColors.sky,
                        tooltip: 'Wheel colors',
                        onPressed: () => _open(const ThemesScreen()),
                      ),
                      const HelpButton(HelpTopic.wheel),
                    ],
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(18, 6, 18, 0),
                    child: Row(
                      children: [
                        Expanded(
                          child: ChunkyButton(
                            label: _wheel.name,
                            icon: Icons.unfold_more_rounded,
                            color: GameColors.lilac,
                            height: 46,
                            fontSize: 19,
                            onPressed: () => _open(const WheelListScreen()),
                          ),
                        ),
                        const SizedBox(width: 10),
                        ChunkyIconButton(
                          icon: Icons.edit_rounded,
                          size: 46,
                          color: GameColors.mint,
                          tooltip: 'Edit slices',
                          onPressed: () =>
                              _open(WheelEditorScreen(wheel: _wheel)),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(10, 10, 10, 6),
                      child: SpinWheel(
                        controller: _spin,
                        slices: [for (final i in _in) all[i]],
                        rim: Color(theme.rim),
                        onSpin: idle ? _go : null,
                      ),
                    ),
                  ),
                  SizedBox(
                    height: 34,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: _out.isNotEmpty
                            ? GestureDetector(
                                onTap: idle ? () => setState(_out.clear) : null,
                                child: HudChip(
                                  child: Text(
                                    '${_out.length} removed. Tap to restore',
                                  ),
                                ),
                              )
                            : Text(
                                _spinning
                                    ? 'Round and round...'
                                    : _last == null
                                    ? '${_wheel.slices.length} slices, equal '
                                          'chances'
                                    : 'Last result: $_last',
                                style: const TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(28, 6, 28, 12),
                    child: ChunkyButton(
                      label: 'SPIN',
                      icon: Icons.refresh_rounded,
                      fontSize: 28,
                      onPressed: _spinning ? null : _go,
                    ),
                  ),
                  const MavBannerAd(),
                ],
              ),
              Positioned.fill(child: ConfettiLayer(burst: _burst)),
            ],
          ),
        ),
      ),
    );
  }
}
