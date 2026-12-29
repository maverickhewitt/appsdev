import 'dart:math';

import 'package:mav_ads/mav_ads.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/streak.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/art.dart';
import '../widgets/common.dart';
import 'bottle_screen.dart';
import 'finger_screen.dart';
import 'party_setup_screen.dart';
import 'settings_screen.dart';
import 'themes_screen.dart';
import 'wheel_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, this.now});

  /// Fixed clock for tests.
  final DateTime Function()? now;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance.addPostFrameCallback((_) => _visit());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // The app may stay open past midnight.
    if (state == AppLifecycleState.resumed) _visit();
  }

  void _visit() {
    if (!mounted) return;
    final won = Progress.instance.visit((widget.now ?? DateTime.now)());
    if (won > 0) setState(() {});
  }

  Future<void> _open(Widget screen) async {
    Fx.play(Sfx.tap);
    await Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (_) => screen));
    if (mounted) setState(() {});
  }

  Future<void> _showStars() async {
    final s = Progress.instance.streak;
    final toBonus = 7 - s.days % 7;
    final open = await showPartyDialog<bool>(
      context: context,
      icon: Icons.star_rounded,
      title: 'STREAK STARS',
      titleColor: GameColors.sun,
      message:
          '${s.days} ${s.days == 1 ? 'day' : 'days'} in a row, '
          '${s.stars} ${s.stars == 1 ? 'star' : 'stars'} to spend.\n'
          'Open the app daily for 1 star. The bonus of ${Streak.weekBonus} '
          'more comes in $toBonus ${toBonus == 1 ? 'day' : 'days'}.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'Wheel colors',
          icon: Icons.palette_rounded,
          height: 54,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'Close',
          color: GameColors.lilac,
          height: 46,
          fontSize: 18,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (open == true && mounted) await _open(const ThemesScreen());
  }

  @override
  Widget build(BuildContext context) {
    final streak = Progress.instance.streak;
    Widget row(Widget a, Widget b) => Expanded(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: a),
          const SizedBox(width: 14),
          Expanded(child: b),
        ],
      ),
    );
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Semantics(
                            button: true,
                            label: 'Streak stars',
                            child: GestureDetector(
                              onTap: _showStars,
                              child: HudChip(
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(
                                      Icons.local_fire_department_rounded,
                                      color: GameColors.peach,
                                      size: 22,
                                    ),
                                    const SizedBox(width: 4),
                                    Text('${streak.days}'),
                                    const SizedBox(width: 14),
                                    const Icon(
                                      Icons.star_rounded,
                                      color: GameColors.sun,
                                      size: 24,
                                    ),
                                    const SizedBox(width: 4),
                                    Text('${streak.stars}'),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.palette_rounded,
                      color: GameColors.sky,
                      tooltip: 'Wheel colors',
                      onPressed: () => _open(const ThemesScreen()),
                    ),
                    const SizedBox(width: 8),
                    ChunkyIconButton(
                      icon: Icons.settings_rounded,
                      tooltip: 'Settings',
                      onPressed: () => _open(const SettingsScreen()),
                    ),
                  ],
                ),
              ),
              const Expanded(
                flex: 3,
                child: Padding(
                  padding: EdgeInsets.fromLTRB(20, 10, 20, 8),
                  child: FittedBox(
                    child: Column(
                      children: [
                        OutlinedText(
                          'SPIN DARE',
                          size: 62,
                          color: AppColors.sunshine,
                        ),
                        SizedBox(height: 8),
                        Text(
                          'Pick a party tool and play!',
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Expanded(
                flex: 9,
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(
                      maxWidth: 480,
                      maxHeight: 520,
                    ),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 18),
                      child: Column(
                        children: [
                          row(
                            _ToolCard(
                              'Spin Wheel',
                              ToolArt.wheel,
                              const Color(0xFFFDE68A),
                              () => _open(const WheelScreen()),
                            ),
                            _ToolCard(
                              'Truth or Dare',
                              ToolArt.cards,
                              const Color(0xFFFECDD3),
                              () => _open(const PartySetupScreen()),
                            ),
                          ),
                          const SizedBox(height: 14),
                          row(
                            _ToolCard(
                              'Finger Chooser',
                              ToolArt.fingers,
                              const Color(0xFFDDD6FE),
                              () => _open(const FingerScreen()),
                            ),
                            _ToolCard(
                              'Spin the Bottle',
                              ToolArt.bottle,
                              const Color(0xFFBAE6FD),
                              () => _open(const BottleScreen()),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              const MavBannerAd(),
            ],
          ),
        ),
      ),
    );
  }
}

/// Big picture button with the same press feel as [ChunkyButton].
class _ToolCard extends StatefulWidget {
  const _ToolCard(this.label, this.art, this.color, this.onTap);
  final String label;
  final ToolArt art;
  final Color color;
  final VoidCallback onTap;

  @override
  State<_ToolCard> createState() => _ToolCardState();
}

class _ToolCardState extends State<_ToolCard> {
  bool _down = false;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: GestureDetector(
      onTapDown: (_) => setState(() => _down = true),
      onTapUp: (_) => setState(() => _down = false),
      onTapCancel: () => setState(() => _down = false),
      onTap: () {
        Fx.light();
        widget.onTap();
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 60),
        margin: EdgeInsets.only(top: _down ? 6 : 0, bottom: _down ? 1 : 7),
        padding: const EdgeInsets.fromLTRB(8, 10, 8, 8),
        decoration: BoxDecoration(
          color: widget.color,
          borderRadius: BorderRadius.circular(26),
          border: Border.all(color: AppColors.ink, width: 3.5),
          boxShadow: [
            BoxShadow(
              color: Color.lerp(widget.color, AppColors.ink, 0.75)!,
              offset: Offset(0, _down ? 1 : 7),
            ),
          ],
        ),
        child: Column(
          children: [
            Expanded(
              child: LayoutBuilder(
                builder: (_, box) => CustomPaint(
                  size: Size.square(min(box.maxWidth, box.maxHeight)),
                  painter: ToolArtPainter(widget.art),
                ),
              ),
            ),
            const SizedBox(height: 6),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                widget.label,
                style: const TextStyle(
                  color: AppColors.ink,
                  fontWeight: FontWeight.w700,
                  fontSize: 19,
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
