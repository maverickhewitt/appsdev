import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'tool_button.dart';

/// Back button, title and an optional chip.
class ScreenHeader extends StatelessWidget {
  const ScreenHeader(this.title, {super.key, this.trailing});
  final String title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
    child: Row(
      children: [
        ToolButton(
          icon: Icons.arrow_back_rounded,
          tooltip: 'Back',
          color: Neon.iris,
          size: 48,
          onPressed: () => Navigator.of(context).pop(),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: FittedBox(
            alignment: Alignment.centerLeft,
            fit: BoxFit.scaleDown,
            child: OutlinedText(title, size: 32),
          ),
        ),
        const SizedBox(width: 12),
        ?trailing,
      ],
    ),
  );
}
