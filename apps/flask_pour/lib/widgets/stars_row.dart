import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

/// Three stars, [count] of them lit.
class StarsRow extends StatelessWidget {
  const StarsRow(this.count, {super.key, this.size = 22, this.dim});
  final int count;
  final double size;
  final Color? dim;

  @override
  Widget build(BuildContext context) => Semantics(
    label: '$count of 3 stars',
    excludeSemantics: true,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < 3; i++)
          Icon(
            Icons.star_rounded,
            size: size,
            color: i < count ? GameColors.sun : dim ?? Colors.white24,
          ),
      ],
    ),
  );
}
