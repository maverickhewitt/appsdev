import 'package:flutter/services.dart';
import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../services/progress.dart';
import '../theme.dart';

/// Carnival tent stripes over the app gradient.
class CarnivalBackground extends StatelessWidget {
  const CarnivalBackground({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => GameBackground(
    child: CustomPaint(
      painter: const _TentPainter(),
      isComplex: true,
      child: child,
    ),
  );
}

class _TentPainter extends CustomPainter {
  const _TentPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final top = Offset(size.width / 2, -size.height * 0.12);
    final far = (size.width + size.height) * 1.5;
    final ray = Paint()..color = Colors.white.withValues(alpha: 0.055);
    const n = 28;
    for (var i = 0; i < n; i += 2) {
      final a = 3.1416 * i / n, b = 3.1416 * (i + 1) / n;
      canvas.drawPath(
        Path()
          ..moveTo(top.dx, top.dy)
          ..lineTo(
            top.dx + Offset.fromDirection(a, far).dx,
            top.dy + Offset.fromDirection(a, far).dy,
          )
          ..lineTo(
            top.dx + Offset.fromDirection(b, far).dx,
            top.dy + Offset.fromDirection(b, far).dy,
          )
          ..close(),
        ray,
      );
    }
  }

  @override
  bool shouldRepaint(_TentPainter old) => false;
}

/// Back button, title and up to a few actions.
class ScreenHeader extends StatelessWidget {
  const ScreenHeader({
    super.key,
    required this.title,
    this.actions = const [],
    this.onBack,
  });

  final String title;
  final List<Widget> actions;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),
    child: Row(
      children: [
        ChunkyIconButton(
          icon: Icons.arrow_back_rounded,
          size: 46,
          tooltip: 'Back',
          onPressed: onBack ?? () => Navigator.of(context).maybePop(),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: OutlinedText(title, size: 28, color: GameColors.sun),
          ),
        ),
        for (final a in actions) ...[const SizedBox(width: 8), a],
      ],
    ),
  );
}

/// Text box in the look of the game kit: cream face, dark outline and lip.
class GameTextField extends StatefulWidget {
  const GameTextField({
    super.key,
    required this.controller,
    required this.hint,
    required this.maxLength,
    this.fontSize = 18,
    this.onChanged,
  });

  final TextEditingController controller;
  final String hint;
  final int maxLength;
  final double fontSize;
  final ValueChanged<String>? onChanged;

  @override
  State<GameTextField> createState() => _GameTextFieldState();
}

class _GameTextFieldState extends State<GameTextField> {
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(_onFocus);
  }

  void _onFocus() => setState(() {});

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final on = _focus.hasFocus;
    final style = TextStyle(
      fontFamily: gameFont,
      fontWeight: FontWeight.w600,
      fontSize: widget.fontSize,
      color: AppColors.ink,
    );
    return GestureDetector(
      onTap: _focus.requestFocus,
      child: Container(
        constraints: const BoxConstraints(minHeight: 46),
        alignment: Alignment.centerLeft,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        decoration: BoxDecoration(
          color: on ? const Color(0xFFFFF7D6) : AppColors.cream,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.ink, width: 3),
          boxShadow: [
            BoxShadow(
              color: on ? AppColors.sunshine : AppColors.ink,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Material(
          type: MaterialType.transparency,
          child: TextField(
            controller: widget.controller,
            focusNode: _focus,
            onChanged: widget.onChanged,
            style: style,
            cursorColor: AppColors.ink,
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.done,
            inputFormatters: [
              LengthLimitingTextInputFormatter(widget.maxLength),
            ],
            decoration: InputDecoration.collapsed(
              hintText: widget.hint,
              hintStyle: style.copyWith(
                color: AppColors.ink.withValues(alpha: 0.6),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A row of chunky buttons where one is chosen.
class ChoiceRow<T> extends StatelessWidget {
  const ChoiceRow({
    super.key,
    required this.options,
    required this.value,
    required this.onChanged,
  });

  final Map<T, String> options;
  final T value;
  final ValueChanged<T>? onChanged;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      for (final (i, o) in options.entries.indexed) ...[
        if (i > 0) const SizedBox(width: 8),
        Expanded(
          flex: 6 + o.value.length,
          child: _ChoiceButton(
            label: o.value,
            selected: o.key == value,
            onTap: onChanged == null ? null : () => onChanged!(o.key),
          ),
        ),
      ],
    ],
  );
}

class _ChoiceButton extends StatelessWidget {
  const _ChoiceButton({
    required this.label,
    required this.selected,
    this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    child: GestureDetector(
      onTap: onTap,
      child: Container(
        height: 48,
        alignment: Alignment.center,
        padding: const EdgeInsets.symmetric(horizontal: 6),
        decoration: BoxDecoration(
          color: selected ? AppColors.sunshine : const Color(0xFF8C1C4B),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.ink, width: 3),
          boxShadow: const [
            BoxShadow(color: AppColors.ink, offset: Offset(0, 4)),
          ],
        ),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            label,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: selected ? AppColors.ink : Colors.white,
            ),
          ),
        ),
      ),
    ),
  );
}

void showSnack(BuildContext context, String text) =>
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));

enum HelpTopic {
  wheel(
    Icons.track_changes_rounded,
    'SPIN WHEEL',
    'Flick the wheel or tap SPIN. Tap the wheel name to change wheels and '
        'the pencil to edit slices. Every slice has the same chance.',
  ),
  party(
    Icons.celebration_rounded,
    'TRUTH OR DARE',
    'Spin to pick a player, then choose. A truth is worth 1 point, a dare 2. '
        'Not comfortable? Skipping is always fine.',
  ),
  fingers(
    Icons.fingerprint_rounded,
    'FINGER CHOOSER',
    'Everyone holds one finger on the screen. Keep still for 3 seconds and '
        'the app picks at random. A new finger restarts the count.',
  ),
  bottle(
    Icons.sailing_rounded,
    'SPIN THE BOTTLE',
    'Put the phone in the middle and sit around it. Tap SPIN or flick the '
        'bottle. Turn on names to place players around it.',
  );

  const HelpTopic(this.icon, this.title, this.text);
  final IconData icon;
  final String title;
  final String text;
}

/// [showGameDialog] that drops the big icon when a short phone with large
/// text would not have room for it.
Future<T?> showPartyDialog<T>({
  required BuildContext context,
  required String title,
  String? message,
  IconData? icon,
  Color iconColor = GameColors.sun,
  Color? titleColor,
  bool dismissible = false,
  required List<Widget> Function(BuildContext ctx) actions,
}) {
  final tight =
      MediaQuery.sizeOf(context).height /
          MediaQuery.textScalerOf(context).scale(1) <
      480;
  return showGameDialog<T>(
    context: context,
    title: title,
    message: message,
    icon: tight ? null : icon,
    iconColor: iconColor,
    titleColor: titleColor,
    dismissible: dismissible,
    actions: actions,
  );
}

Future<void> showHelp(BuildContext context, HelpTopic topic) {
  Progress.instance.markHelpSeen(topic.name);
  return showPartyDialog<void>(
    context: context,
    icon: topic.icon,
    title: topic.title,
    titleColor: GameColors.sun,
    message: topic.text,
    dismissible: true,
    actions: (ctx) => [
      ChunkyButton(
        label: 'GOT IT',
        color: GameColors.lime,
        height: 54,
        onPressed: () => Navigator.of(ctx).pop(),
      ),
    ],
  );
}

/// Shows the how-to the first time a tool is opened.
void showHelpOnce(State state, HelpTopic topic) {
  if (Progress.instance.helpSeen(topic.name)) return;
  WidgetsBinding.instance.addPostFrameCallback((_) {
    if (state.mounted) showHelp(state.context, topic);
  });
}

class HelpButton extends StatelessWidget {
  const HelpButton(this.topic, {super.key});
  final HelpTopic topic;

  @override
  Widget build(BuildContext context) => ChunkyIconButton(
    icon: Icons.question_mark_rounded,
    size: 46,
    tooltip: 'How to play',
    onPressed: () => showHelp(context, topic),
  );
}
