import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../services/progress.dart';
import '../theme.dart';

/// The last seven days, today on the right: which daily boards are cleared.
class WeekStrip extends StatelessWidget {
  const WeekStrip({super.key, required this.day});
  final int day;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [for (var d = day - 6; d <= day; d++) _dayDot(d)],
  );

  Widget _dayDot(int d) {
    final done = Progress.instance.dailyDone(d);
    // Day 0 (1 January 1970) was a Thursday.
    final letter = 'TFSSMTW'[d % 7];
    return Container(
      width: 32,
      height: 32,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: done ? GameColors.sun : const Color(0xFF08463A),
        shape: BoxShape.circle,
        border: Border.all(
          color: d == day ? Colors.white : AppColors.ink,
          width: 2.5,
        ),
      ),
      child: done
          ? const Icon(Icons.check_rounded, size: 20, color: AppColors.ink)
          : Text(
              letter,
              textScaler: TextScaler.noScaling,
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              ),
            ),
    );
  }
}
