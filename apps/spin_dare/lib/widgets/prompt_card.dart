import 'dart:async';

import 'package:mav_ui/mav_ui.dart';
import 'package:material_ui/material_ui.dart';

import '../game/decks.dart';
import '../services/feedback.dart';
import '../theme.dart';

/// The drawn truth or dare. Timed dares get a countdown button.
class PromptCard extends StatefulWidget {
  const PromptCard({
    super.key,
    required this.kind,
    required this.text,
    required this.deckName,
  });
  final PromptKind kind;
  final String text;
  final String deckName;

  @override
  State<PromptCard> createState() => _PromptCardState();
}

class _PromptCardState extends State<PromptCard> {
  late final int? _seconds = secondsIn(widget.text);
  Timer? _timer;
  int? _left;

  void _start() {
    _timer?.cancel();
    setState(() => _left = _seconds);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      setState(() => _left = _left! - 1);
      if (_left! <= 0) {
        t.cancel();
        Fx.play(Sfx.bonus);
        Fx.heavy();
      } else {
        Fx.play(Sfx.tick, volume: 0.5);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final truth = widget.kind == PromptKind.truth;
    final color = truth ? AppColors.truth : AppColors.dare;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420, maxHeight: 460),
        child: Container(
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: AppColors.cream,
            borderRadius: BorderRadius.circular(30),
            boxShadow: const [
              BoxShadow(color: AppColors.ink, offset: Offset(0, 8)),
            ],
          ),
          foregroundDecoration: BoxDecoration(
            borderRadius: BorderRadius.circular(30),
            border: Border.all(color: AppColors.ink, width: 4),
          ),
          child: Column(
            children: [
              Container(
                width: double.infinity,
                height: 60,
                padding: const EdgeInsets.symmetric(horizontal: 18),
                decoration: BoxDecoration(
                  color: color,
                  border: const Border(
                    bottom: BorderSide(color: AppColors.ink, width: 4),
                  ),
                ),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Row(
                    children: [
                      Icon(
                        truth ? Icons.chat_bubble_rounded : Icons.bolt_rounded,
                        color: AppColors.ink,
                        size: 30,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        truth ? 'TRUTH' : 'DARE',
                        style: const TextStyle(
                          fontSize: 28,
                          fontWeight: FontWeight.w700,
                          color: AppColors.ink,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(18),
                    child: Text(
                      widget.text,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 25,
                        height: 1.25,
                        fontWeight: FontWeight.w600,
                        color: AppColors.ink,
                      ),
                    ),
                  ),
                ),
              ),
              if (_seconds != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 0, 18, 16),
                  child: ChunkyButton(
                    label: _left == null
                        ? 'Start $_seconds s timer'
                        : _left == 0
                        ? 'Time is up!'
                        : '$_left',
                    icon: Icons.timer_rounded,
                    color: GameColors.sun,
                    height: 46,
                    fontSize: 19,
                    onPressed: _left == null || _left == 0 ? _start : null,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Big name plate for a player who was picked without a wheel.
class NameBadge extends StatelessWidget {
  const NameBadge({super.key, required this.name, required this.color});
  final String name;
  final Color color;

  @override
  Widget build(BuildContext context) => Center(
    child: GamePanel(
      color: color,
      radius: 34,
      padding: const EdgeInsets.fromLTRB(28, 22, 28, 26),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Column(
          children: [
            const Icon(
              Icons.emoji_people_rounded,
              size: 96,
              color: AppColors.ink,
            ),
            Text(
              name,
              style: const TextStyle(
                fontSize: 40,
                fontWeight: FontWeight.w700,
                color: AppColors.ink,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
