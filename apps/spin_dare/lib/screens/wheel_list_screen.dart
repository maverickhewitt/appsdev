import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/wheel.dart';
import '../services/progress.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/spin_wheel.dart';
import 'wheel_editor_screen.dart';

/// Presets and saved wheels.
class WheelListScreen extends StatefulWidget {
  const WheelListScreen({super.key});

  @override
  State<WheelListScreen> createState() => _WheelListScreenState();
}

class _WheelListScreenState extends State<WheelListScreen> {
  void _choose(Wheel w) {
    Progress.instance.wheelId = w.id;
    Navigator.of(context).pop();
  }

  Future<void> _create() async {
    if (Progress.instance.savedWheels.length >= maxSavedWheels) {
      showSnack(context, 'You have $maxSavedWheels wheels. Delete one first.');
      return;
    }
    final saved = await Navigator.of(context).push(
      MaterialPageRoute<bool>(
        builder: (_) => const WheelEditorScreen(wheel: customStarter),
      ),
    );
    if (saved == true && mounted) Navigator.of(context).pop();
  }

  Future<void> _delete(Wheel w) async {
    final yes = await showPartyDialog<bool>(
      context: context,
      icon: Icons.delete_rounded,
      iconColor: GameColors.coral,
      title: 'DELETE WHEEL?',
      message: '"${w.name}" will be gone for good.',
      dismissible: true,
      actions: (ctx) => [
        ChunkyButton(
          label: 'Delete',
          color: GameColors.coral,
          height: 54,
          onPressed: () => Navigator.of(ctx).pop(true),
        ),
        ChunkyButton(
          label: 'Keep it',
          color: GameColors.lime,
          height: 50,
          fontSize: 20,
          onPressed: () => Navigator.of(ctx).pop(false),
        ),
      ],
    );
    if (yes != true || !mounted) return;
    setState(() => Progress.instance.deleteWheel(w.id));
  }

  Widget _row(Wheel w, {bool canDelete = false}) {
    final p = Progress.instance;
    final current = p.currentWheel.id == w.id;
    final looks = looksFor(w.slices, p.theme.colorFor);
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Semantics(
        button: true,
        child: GestureDetector(
          onTap: () => _choose(w),
          child: GamePanel(
            color: current ? const Color(0xFFA3174F) : null,
            padding: const EdgeInsets.all(10),
            radius: 22,
            child: Row(
              children: [
                CustomPaint(
                  size: const Size.square(62),
                  painter: _ThumbPainter(looks, Color(p.theme.rim)),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        w.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        w.slices.map((s) => s.label).join(', '),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 15,
                          color: Colors.white70,
                        ),
                      ),
                    ],
                  ),
                ),
                if (canDelete) ...[
                  const SizedBox(width: 8),
                  ChunkyIconButton(
                    icon: Icons.delete_rounded,
                    size: 40,
                    color: GameColors.coral,
                    tooltip: 'Delete ${w.name}',
                    onPressed: () => _delete(w),
                  ),
                ] else if (current)
                  const Icon(
                    Icons.check_circle_rounded,
                    color: GameColors.lime,
                    size: 30,
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final mine = Progress.instance.savedWheels;
    Widget heading(String t) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(
        t,
        style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
      ),
    );
    return Scaffold(
      body: CarnivalBackground(
        child: SafeArea(
          child: Column(
            children: [
              const ScreenHeader(title: 'Wheels'),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(18, 8, 18, 24),
                  children: [
                    ChunkyButton(
                      label: 'Custom wheel',
                      icon: Icons.add_rounded,
                      color: GameColors.lime,
                      height: 54,
                      fontSize: 22,
                      onPressed: _create,
                    ),
                    const SizedBox(height: 18),
                    if (mine.isNotEmpty) ...[
                      heading('My wheels'),
                      for (final w in mine) _row(w, canDelete: true),
                    ],
                    heading('Ready to spin'),
                    for (final w in presetWheels) _row(w),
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

class _ThumbPainter extends CustomPainter {
  const _ThumbPainter(this.looks, this.rim);
  final List<SliceLook> looks;
  final Color rim;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width;
    final center = Offset(s / 2, s / 2);
    final r = s * 0.45;
    canvas.drawCircle(
      center + const Offset(0, 3),
      r + 2,
      Paint()..color = AppColors.ink,
    );
    canvas.drawCircle(center, r + 2, Paint()..color = AppColors.ink);
    canvas.drawCircle(center, r, Paint()..color = rim);
    final w = 6.283185 / looks.length;
    for (final (i, l) in looks.indexed) {
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: r * 0.86),
        -1.570796 + i * w,
        w,
        true,
        Paint()..color = l.color,
      );
    }
    canvas.drawCircle(center, r * 0.24, Paint()..color = AppColors.ink);
    canvas.drawCircle(center, r * 0.16, Paint()..color = AppColors.sunshine);
  }

  @override
  bool shouldRepaint(_ThumbPainter old) => old.looks != looks;
}
