import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/wheel_themes.dart';
import '../services/feedback.dart';
import '../services/progress.dart';
import '../widgets/art.dart';
import '../widgets/common.dart';
import '../widgets/unlock.dart';

/// Wheel color sets; premium ones open with a video or streak stars.
class ThemesScreen extends StatefulWidget {
  const ThemesScreen({super.key});

  @override
  State<ThemesScreen> createState() => _ThemesScreenState();
}

class _ThemesScreenState extends State<ThemesScreen> {
  void _select(WheelTheme t) {
    Progress.instance.theme = t;
    if (mounted) setState(() {});
  }

  void _tap(WheelTheme t) {
    if (Progress.instance.themeOpen(t)) {
      Fx.play(Sfx.pop);
      _select(t);
      return;
    }
    offerUnlock(
      context,
      id: Progress.themeKey(t),
      name: t.name,
      cost: Progress.themeCost,
      onUnlocked: (_) => _select(t),
    );
  }

  @override
  Widget build(BuildContext context) {
    final p = Progress.instance;
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Column(
            children: [
              ScreenHeader(
                title: 'Wheel Colors',
                actions: [
                  HudChip(
                    child: Row(
                      children: [
                        const Icon(
                          Icons.star_rounded,
                          color: GameColors.sun,
                          size: 24,
                        ),
                        const SizedBox(width: 4),
                        Text('${p.streak.stars}'),
                      ],
                    ),
                  ),
                ],
              ),
              Expanded(
                child: GridView.extent(
                  maxCrossAxisExtent: 220,
                  mainAxisSpacing: 18,
                  crossAxisSpacing: 14,
                  childAspectRatio: 0.82,
                  padding: const EdgeInsets.fromLTRB(18, 12, 18, 28),
                  children: [
                    for (final t in wheelThemes)
                      Semantics(
                        button: true,
                        child: GestureDetector(
                          onTap: () => _tap(t),
                          child: GamePanel(
                            padding: const EdgeInsets.all(10),
                            radius: 24,
                            color: p.theme.id == t.id
                                ? const Color(0xFFA3174F)
                                : null,
                            child: Column(
                              children: [
                                Expanded(
                                  child: Stack(
                                    children: [
                                      Center(
                                        child: AspectRatio(
                                          aspectRatio: 1,
                                          child: CustomPaint(
                                            painter: _ThemePainter(t),
                                          ),
                                        ),
                                      ),
                                      if (!p.themeOpen(t))
                                        const Align(
                                          alignment: Alignment.topRight,
                                          child: LockBadge(),
                                        )
                                      else if (p.theme.id == t.id)
                                        const Align(
                                          alignment: Alignment.topRight,
                                          child: Icon(
                                            Icons.check_circle_rounded,
                                            color: GameColors.lime,
                                            size: 32,
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 6),
                                FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(
                                    t.name,
                                    style: const TextStyle(
                                      fontSize: 19,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ThemePainter extends CustomPainter {
  const _ThemePainter(this.theme);
  final WheelTheme theme;

  @override
  void paint(Canvas canvas, Size size) =>
      paintMiniWheel(canvas, size.width, slices: 12, theme: theme);

  @override
  bool shouldRepaint(_ThemePainter old) => old.theme != theme;
}
